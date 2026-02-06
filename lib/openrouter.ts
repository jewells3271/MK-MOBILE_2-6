import { settingsDb, memoryDb } from "./database";

export interface ChatMessage {
  role: "user" | "assistant" | "system";
  content: string;
}

export interface OpenRouterResponse {
  id: string;
  model: string;
  choices: Array<{
    message: {
      role: string;
      content: string;
    };
    finish_reason: string;
  }>;
  usage?: {
    prompt_tokens: number;
    completion_tokens: number;
    total_tokens: number;
  };
}

// Default models
export const DEFAULT_MODELS = [
  {
    id: "deepseek/deepseek-v3.2-exp",
    name: "DeepSeek V3.2",
    description: "Fast and capable",
  },
  {
    id: "x-ai/grok-4.1-fast:free",
    name: "Grok 4.1 Fast (Free)",
    description: "Free tier model",
  },
  {
    id: "anthropic/claude-3.5-sonnet",
    name: "Claude 3.5 Sonnet",
    description: "High quality responses",
  },
  {
    id: "google/gemini-2.5-flash-thinking",
    name: "Gemini 2.5 Flash",
    description: "Google's latest",
  },
];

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

// Send chat completion request to OpenRouter
export async function sendChatCompletion(
  messages: ChatMessage[],
  model?: string,
  tools?: any[],
  tool_choice?: string
): Promise<OpenRouterResponse> {
  try {
    // Get API key from settings
    const apiKey = settingsDb.get("openrouter_api_key");
    if (!apiKey) {
      throw new Error("OpenRouter API key not found. Please add it in Settings.");
    }

    // Get selected model or use default
    const selectedModel = model || settingsDb.get("selected_model") || DEFAULT_MODELS[0].id;

    // Build system message with memory context
    const memoryContext = buildMemoryContext();
    const systemMessage: ChatMessage = {
      role: "system",
      content: `You are KompanionAI, a helpful AI companion with memory.${memoryContext}`,
    };

    // Prepare messages with system context
    const allMessages = [systemMessage, ...messages];

    console.log("[OpenRouter] Sending request to model:", selectedModel);

    const requestBody: any = {
      model: selectedModel,
      messages: allMessages,
    };

    // Add function calling if tools provided
    if (tools && tools.length > 0) {
      requestBody.tools = tools;
      if (tool_choice) {
        requestBody.tool_choice = tool_choice;
      }
    }

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 30000); // 30s timeout

    try {
      const response = await fetch("https://openrouter.ai/api/v1/chat/completions", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
          "HTTP-Referer": "https://kompanionai.app",
          "X-Title": "KompanionAI",
        },
        signal: controller.signal,
        body: JSON.stringify(requestBody),
      });

      clearTimeout(timeoutId);

      if (!response.ok) {
        const errorText = await response.text();
        console.error("[OpenRouter] API error:", errorText);
        throw new Error(`OpenRouter API error: ${response.status} ${errorText}`);
      }

      const data: OpenRouterResponse = await response.json();
      console.log("[OpenRouter] Response received:", {
        model: data.model,
        tokens: data.usage?.total_tokens,
      });

      return data;
    } catch (error: any) {
      clearTimeout(timeoutId);
      if (error.name === 'AbortError') {
        throw new Error("Request timed out. Please check your connection.");
      }
      throw error;
    }
  } catch (error) {
    console.error("[OpenRouter] Error:", error);
    throw error;
  }
}

// Generate image using OpenRouter
export async function generateImage(prompt: string): Promise<string> {
  try {
    const apiKey = settingsDb.get("openrouter_api_key");
    if (!apiKey) {
      throw new Error("OpenRouter API key not found");
    }

    const response = await fetch("https://openrouter.ai/api/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
        "HTTP-Referer": "https://kompanionai.app",
        "X-Title": "KompanionAI",
      },
      body: JSON.stringify({
        model: "black-forest-labs/flux-1.1-pro",
        messages: [
          {
            role: "user",
            content: prompt,
          },
        ],
      }),
    });

    if (!response.ok) {
      throw new Error(`Image generation failed: ${response.status}`);
    }

    const data = await response.json();
    // Extract image URL from response
    const imageUrl = data.choices[0]?.message?.content || "";
    return imageUrl;
  } catch (error) {
    console.error("[OpenRouter] Image generation error:", error);
    throw error;
  }
}
