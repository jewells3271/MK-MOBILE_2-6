import { settingsDb, memoryDb } from "./database";
import { convertToGeminiFormat } from "./gemini-functions";

export interface GeminiMessage {
  role: "user" | "model";
  parts: Array<{ text: string }>;
}

export interface GeminiResponse {
  candidates: Array<{
    content: {
      parts: Array<{ text: string }>;
      role: string;
    };
    finishReason: string;
  }>;
  usageMetadata?: {
    promptTokenCount: number;
    candidatesTokenCount: number;
    totalTokenCount: number;
  };
}

// Build context from memory
export function buildMemoryContext(): string {
  try {
    const memories = memoryDb.getAll();
    let context = "";

    // Add core memory
    const core = memories.find((m) => m.type === "core");
    if (core?.content) {
      context += `\n\n## Core Identity\n${core.content}`;
    }

    // NOTE: mental_health memory is NOT loaded here - it only loads on reboot after MemoryKeep extraction
    // This saves massive amounts of tokens since it contains the full extraction context

    // Add notebook entries
    const notebooks = memories.filter((m) => m.type.startsWith("notebook"));
    if (notebooks.length > 0) {
      context += "\n\n## Notebook (Important Information)";
      notebooks.forEach((nb) => {
        if (nb.content && nb.content.trim()) {
          context += `\n- ${nb.content}`;
        }
      });
    }

    // Add contacts
    const contacts = memories.find((m) => m.type === "contact");
    if (contacts?.content) {
      context += `\n\n## Contacts\n${contacts.content}`;
    }

    return context;
  } catch (error) {
    console.error("Error building memory context:", error);
    return "";
  }
}

// Send chat completion request to Gemini
export async function sendGeminiChat(
  messages: Array<{ role: "user" | "assistant"; content: string }>,
  tools?: any[]
): Promise<any> {
  try {
    // Get API key from settings
    const apiKey = settingsDb.get("gemini_api_key");
    if (!apiKey) {
      throw new Error("Gemini API key not found. Please add it in Settings.");
    }

    // Build system instruction with memory context
    const memoryContext = buildMemoryContext();
    const aiName = settingsDb.get("ai_name") || "Kompanion";
    const systemInstruction = `You are a friendly AI companion, ${aiName}.${memoryContext}`;

    // Convert messages to Gemini format
    const geminiMessages: GeminiMessage[] = messages.map((msg) => ({
      role: msg.role === "assistant" ? "model" : "user",
      parts: [{ text: msg.content }],
    }));

    console.log("[Gemini] Sending request with", geminiMessages.length, "messages");

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 30000); // 30s timeout

    try {
      // Build request body
      const requestBody: any = {
        contents: geminiMessages,
        systemInstruction: {
          parts: [{ text: systemInstruction + "\n\nIMPORTANT: When the user asks about vault files, email, calendar, or searches, you MUST use the appropriate function/tool. Do not make up information - always call the function to get real data." }],
        },
        generationConfig: {
          temperature: 0.7,
          topK: 40,
          topP: 0.95,
          maxOutputTokens: 8192,
        },
      };

      // Add tools if provided
      if (tools && tools.length > 0) {
        requestBody.tools = [convertToGeminiFormat(tools)];
        // Use AUTO mode - only call functions when actually needed
        requestBody.toolConfig = {
          functionCallingConfig: {
            mode: "AUTO",
          },
        };
        console.log("[Gemini] Tool mode: AUTO (smart)");
      }

      console.log("[Gemini] Request has tools:", !!requestBody.tools);

      const response = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash-exp:generateContent?key=${apiKey}`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          signal: controller.signal,
          body: JSON.stringify(requestBody),
        }
      );

      clearTimeout(timeoutId);

      if (!response.ok) {
        const errorText = await response.text();
        console.error("[Gemini] API error:", errorText);
        throw new Error(`Gemini API error: ${response.status} ${errorText}`);
      }

      const data: GeminiResponse = await response.json();
      console.log("[Gemini] Response received");

      // Return full response for function calling support
      return data;
    } catch (error: any) {
      clearTimeout(timeoutId);
      if (error.name === 'AbortError') {
        throw new Error("Request timed out. Please check your connection.");
      }
      throw error;
    }
  } catch (error) {
    console.error("[Gemini] Error:", error);
    throw error;
  }
}
