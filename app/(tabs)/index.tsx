import { useState, useEffect, useRef } from "react";
import {
  StyleSheet,
  TextInput,
  Pressable,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
  Alert,
  View,
} from "react-native";
import * as DocumentPicker from "expo-document-picker";
import * as FileSystem from "expo-file-system/legacy";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ThemedText } from "@/components/themed-text";
import { ThemedView } from "@/components/themed-view";
import { IconSymbol } from "@/components/ui/icon-symbol";
import { useThemeColor } from "@/hooks/use-theme-color";
import { messagesDb, settingsDb, memoryDb } from "@/lib/database";
import { sendChatCompletion, type ChatMessage } from "@/lib/openrouter";
import { sendGeminiChat } from "@/lib/gemini";
import {
  calculateConversationTokens,
  getModelThreshold,
  shouldTriggerMemoryKeep,
  estimateTokens,
} from "@/lib/model-config";
import {
  getAllMessagesForExtraction,
  buildExtractionPrompt,
  parseExtractionResponse,
  saveExtractedMemory,
} from "@/lib/memory-extraction";
import { executeMemoryKeep } from "@/lib/memory-keep";
import {
  getAllFunctionSchemas,
  executeFunction,
  hasToolCalls,
  extractToolCalls,
} from "@/lib/function-calling";
import {
  hasGeminiFunctionCalls,
  extractGeminiFunctionCalls,
} from "@/lib/gemini-functions";
import { uploadToVault } from "@/lib/google-drive";
import { speak, stop, isTTSEnabled } from "@/lib/tts-service";

type Message = {
  id: string;
  role: "user" | "assistant";
  content: string;
};

export default function ChatScreen() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [inputText, setInputText] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [currentTokens, setCurrentTokens] = useState(0);
  const [tokenThreshold, setTokenThreshold] = useState(8000);
  const [isExtracting, setIsExtracting] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const flatListRef = useRef<FlatList>(null);
  const insets = useSafeAreaInsets();
  const backgroundColor = useThemeColor({}, "background");
  const cardBackground = useThemeColor({ dark: "#1A1F3A" }, "background");
  const accentColor = useThemeColor({ dark: "#FF006E" }, "tint");
  const secondaryColor = useThemeColor({ dark: "#00F5FF" }, "tint");
  const textColor = useThemeColor({}, "text");

  // Load messages from database on mount
  useEffect(() => {
    loadMessages();
    updateTokenCount();
  }, []);

  // Update token count and scroll when messages change
  useEffect(() => {
    updateTokenCount();
    // Only scroll to bottom if the last message is from the user
    // or if we just refreshed the list with an assistant response
    if (messages.length > 0) {
      scrollToBottom();
    }
  }, [messages.length]);

  const loadMessages = () => {
    try {
      const dbMessages = messagesDb.getRecent(20);
      const formattedMessages: Message[] = dbMessages.reverse().map((msg) => ({
        id: msg.id.toString(),
        role: msg.role as "user" | "assistant",
        content: msg.content,
      }));
      setMessages(formattedMessages);
    } catch (error) {
      console.error("Error loading messages:", error);
    }
  };

  const updateTokenCount = () => {
    try {
      const allMessages = messagesDb.getAll();
      const tokens = calculateConversationTokens(allMessages);
      setCurrentTokens(tokens);

      // Get threshold based on current model
      const apiProvider = settingsDb.get("api_provider") || "gemini";
      const model =
        apiProvider === "gemini"
          ? "gemini-2.0-flash-exp"
          : settingsDb.get("selected_model") || "deepseek/deepseek-v3.2-exp";

      const customThreshold = settingsDb.get("custom_token_threshold");
      const threshold = getModelThreshold(model, customThreshold ? parseInt(customThreshold) : undefined);
      setTokenThreshold(threshold);
    } catch (error) {
      console.error("Error updating token count:", error);
    }
  };

  const scrollToBottom = () => {
    setTimeout(() => {
      flatListRef.current?.scrollToEnd({ animated: true });
    }, 100);
  };

  // Execute MemoryKeep extraction and reboot
  const executeMemoryKeepFlow = async (apiProvider: string, apiKey: string, model: string) => {
    try {
      console.log("[MemoryKeep] Starting extraction at 85% threshold...");
      setIsExtracting(true);

      // Get all messages for extraction
      const allMessages = getAllMessagesForExtraction();

      if (allMessages.length === 0) {
        console.log("[MemoryKeep] No messages to extract");
        return;
      }

      // Build extraction prompt
      const extractionPrompt = buildExtractionPrompt(allMessages);

      // Send extraction request to AI
      let extractionResponse: string;

      if (apiProvider === "gemini") {
        const response = await sendGeminiChat([
          { role: "user", content: extractionPrompt },
        ]);
        extractionResponse = response.content;
      } else {
        const response = await sendChatCompletion([
          { role: "user", content: extractionPrompt },
        ]);
        extractionResponse = response.choices[0]?.message?.content || "";
      }

      // Parse and save extracted information
      const extracted = parseExtractionResponse(extractionResponse);
      if (extracted) {
        saveExtractedMemory(extracted);
        console.log("[MemoryKeep] Extraction complete, memories saved");
      }

      // Execute MemoryKeep: save recent context and clear history
      executeMemoryKeep(5, 20);

      // Reload messages (should be empty now)
      loadMessages();

      console.log("[MemoryKeep] Reboot complete, ready for fresh conversation");

      // Inject the mental_health context as a hidden system message for context
      // This will be included ONCE on the next message to restore conversation flow
      const mentalHealthContext = memoryDb.get("mental_health");
      if (mentalHealthContext) {
        const contextMessage: Message = {
          id: Date.now().toString(),
          role: "assistant",
          content: `[Context restored from previous conversation]`,
        };
        setMessages([contextMessage]);
        // Save it to DB so it's included in the next API call
        messagesDb.add("assistant", `PREVIOUS CONTEXT (from before reboot):\n\n${mentalHealthContext}`, model, 0);
      }

      Alert.alert(
        "Memory Preserved",
        "Context limit reached. I've saved important information and am ready to continue with a fresh perspective!",
        [{ text: "OK" }]
      );
    } catch (error) {
      console.error("[MemoryKeep] Extraction error:", error);
    } finally {
      setIsExtracting(false);
    }
  };

  const handleFileUpload = async () => {
    try {
      if (isUploading) return;

      const result = await DocumentPicker.getDocumentAsync({
        type: "*/*",
        copyToCacheDirectory: true,
      });

      if (result.canceled || !result.assets || result.assets.length === 0) {
        return;
      }

      const asset = result.assets[0];
      setIsUploading(true);

      // Perform optimistic upload to Drive
      console.log("[Chat] Uploading file to vault:", asset.name);

      const base64 = await FileSystem.readAsStringAsync(asset.uri, {
        encoding: "base64",
      });

      await uploadToVault(asset.name, asset.mimeType || "application/octet-stream", base64);

      // Notify the AI about the file
      const userMessage: Message = {
        id: Date.now().toString(),
        role: "user",
        content: `I've uploaded a file named "${asset.name}" to my vault. Please take a look if needed.`,
      };

      setMessages((prev) => [...prev, userMessage]);
      messagesDb.add("user", userMessage.content);
      scrollToBottom();

      // Trigger AI response automatically
      // We pass a flag or just let handleSend handle the rest if we were to refactor
      // For now, let's manually trigger the AI response part
      processAIResponse([...messages, userMessage]);

    } catch (error: any) {
      console.error("[Chat] File upload error:", error);
      Alert.alert("Upload Failed", error.message || "Failed to upload file to vault.");
    } finally {
      setIsUploading(false);
    }
  };

  const processAIResponse = async (chatHistoryForAI: Message[]) => {
    setIsLoading(true);
    try {
      const apiProvider = settingsDb.get("api_provider") || "gemini";
      const model = apiProvider === "gemini" ? "gemini-2.0-flash-exp" : settingsDb.get("selected_model") || "deepseek/deepseek-v3.2-exp";
      const functionSchemas = getAllFunctionSchemas();

      let aiContent: string;
      let tokens: number | undefined;
      let responseModel: string | undefined;

      const apiHistory = chatHistoryForAI.map(msg => ({ role: msg.role, content: msg.content }));

      if (apiProvider === "gemini") {
        let response = await sendGeminiChat(apiHistory, functionSchemas);
        if (hasGeminiFunctionCalls(response)) {
          const functionCalls = extractGeminiFunctionCalls(response);
          const functionResults: string[] = [];
          for (const fc of functionCalls) {
            const result = await executeFunction(fc.name, fc.args);
            functionResults.push(`Function ${fc.name} result:\n${result}`);
          }
          apiHistory.push({ role: "assistant", content: "[Calling functions...]" });
          apiHistory.push({ role: "user", content: functionResults.join("\n\n") });
          response = await sendGeminiChat(apiHistory, functionSchemas);
        }
        aiContent = response.candidates?.[0]?.content?.parts?.[0]?.text || "I apologize, but I couldn't generate a response.";
        tokens = response.usageMetadata?.totalTokenCount;
        responseModel = "gemini-2.0-flash-exp";
      } else {
        let response = await sendChatCompletion(apiHistory as any, model, functionSchemas);
        if (hasToolCalls(response)) {
          const toolCalls = extractToolCalls(response);
          const toolResults: any[] = [];
          for (const tc of toolCalls) {
            const result = await executeFunction(tc.name, tc.arguments);
            toolResults.push({ role: "tool", tool_call_id: tc.id, content: result });
          }
          apiHistory.push({ role: "assistant", content: response.choices[0]?.message?.content || "" });
          apiHistory.push(...toolResults as any);
          response = await sendChatCompletion(apiHistory as any, model);
        }
        aiContent = response.choices[0]?.message?.content || "I apologize, but I couldn't generate a response.";
        tokens = response.usage?.total_tokens;
        responseModel = response.model;
      }

      const aiMessage: Message = { id: (Date.now() + 1).toString(), role: "assistant", content: aiContent };
      setMessages((prev) => [...prev, aiMessage]);
      messagesDb.add("assistant", aiContent, responseModel, tokens);
      scrollToBottom();

      // Speak the AI response if TTS is enabled and not muted
      if (isTTSEnabled() && !isMuted) {
        speak(aiContent);
      }
    } catch (error: any) {
      console.error("[Chat] AI Error:", error);
      Alert.alert("Connection Issue", "Failed to get AI response.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleSend = async () => {
    if (!inputText.trim() || isLoading || isExtracting) return;

    // Check API provider
    const apiProvider = settingsDb.get("api_provider") || "gemini";

    // Check if API key is set
    const apiKey =
      apiProvider === "gemini"
        ? settingsDb.get("gemini_api_key")
        : settingsDb.get("openrouter_api_key");

    if (!apiKey) {
      Alert.alert(
        "API Key Required",
        `Please add your ${apiProvider === "gemini" ? "Gemini" : "OpenRouter"} API key in Settings to use the chat.`,
        [{ text: "OK" }]
      );
      return;
    }

    // Get model
    const model =
      apiProvider === "gemini"
        ? "gemini-2.0-flash-exp"
        : settingsDb.get("selected_model") || "deepseek/deepseek-v3.2-exp";

    // Check if we should trigger MemoryKeep BEFORE sending message
    const customThreshold = settingsDb.get("custom_token_threshold");
    if (shouldTriggerMemoryKeep(currentTokens, model, customThreshold ? parseInt(customThreshold) : undefined)) {
      await executeMemoryKeepFlow(apiProvider, apiKey, model);
      // After reboot, continue with the message
    }

    const userMessage: Message = {
      id: Date.now().toString(),
      role: "user",
      content: inputText.trim(),
    };

    // Add user message to UI and database
    setMessages((prev) => [...prev, userMessage]);
    messagesDb.add("user", userMessage.content);
    setInputText("");
    scrollToBottom();

    await processAIResponse([...messages, userMessage]);
  };

  const unusedHandleSend = async () => {
  };

  const renderMessage = ({ item }: { item: Message }) => {
    const isUser = item.role === "user";

    return (
      <ThemedView
        style={[
          styles.messageContainer,
          isUser ? styles.userMessage : styles.aiMessage,
          { backgroundColor: isUser ? accentColor : cardBackground },
        ]}
      >
        <ThemedText style={[styles.messageText, { color: isUser ? "#FFFFFF" : textColor }]}>
          {item.content}
        </ThemedText>
      </ThemedView>
    );
  };

  // Calculate token percentage
  const tokenPercentage = Math.min((currentTokens / tokenThreshold) * 100, 100);
  const isNearLimit = tokenPercentage >= 75;

  return (
    <KeyboardAvoidingView
      style={[styles.container, { backgroundColor }]}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
      keyboardVerticalOffset={Platform.OS === "ios" ? 90 : 0}
    >
      {/* Header with token counter */}
      <ThemedView
        style={[
          styles.header,
          {
            paddingTop: Math.max(insets.top, 20),
            backgroundColor: cardBackground,
          },
        ]}
      >
        <View style={styles.headerRow}>
          <ThemedText type="title" style={styles.headerTitle}>
            KompanionAI
          </ThemedText>
          {/* Mute button */}
          <Pressable
            onPress={() => {
              const newMuted = !isMuted;
              setIsMuted(newMuted);
              if (newMuted) {
                stop(); // Stop any current speech
              }
            }}
            style={[styles.muteButton, { backgroundColor }]}
          >
            <IconSymbol
              name={isMuted ? "speaker.slash.fill" : "speaker.wave.2.fill"}
              size={22}
              color={isMuted ? "#FF006E" : secondaryColor}
            />
          </Pressable>
          {/* Clear Chat button */}
          <Pressable
            onPress={() => {
              Alert.alert(
                "Clear Chat",
                "This will delete all messages and start fresh. Are you sure?",
                [
                  { text: "Cancel", style: "cancel" },
                  {
                    text: "Clear",
                    style: "destructive",
                    onPress: () => {
                      messagesDb.clear();
                      setMessages([]);
                      setCurrentTokens(0);
                      console.log("[Chat] Messages cleared");
                    }
                  }
                ]
              );
            }}
            style={[styles.muteButton, { backgroundColor, marginLeft: 8 }]}
          >
            <IconSymbol
              name="trash.fill"
              size={20}
              color={secondaryColor}
            />
          </Pressable>
        </View>

        {/* Token counter */}
        <View style={styles.tokenCounter}>
          <ThemedText
            style={[
              styles.tokenText,
              { color: isNearLimit ? "#FF006E" : textColor },
            ]}
          >
            {currentTokens.toLocaleString()} / {tokenThreshold.toLocaleString()}
          </ThemedText>
          <View style={styles.tokenBar}>
            <View
              style={[
                styles.tokenBarFill,
                {
                  width: `${tokenPercentage}%`,
                  backgroundColor: isNearLimit ? "#FF006E" : secondaryColor,
                },
              ]}
            />
          </View>
        </View>
      </ThemedView>

      {/* Messages list */}
      {messages.length === 0 ? (
        <ThemedView style={styles.emptyContainer}>
          <ThemedText style={styles.emptyText}>
            👋 Hello! I'm your Kompanion. How can I help you today?
          </ThemedText>
        </ThemedView>
      ) : (
        <FlatList
          ref={flatListRef}
          data={messages}
          renderItem={renderMessage}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.messagesList}
          style={{ flex: 1 }}
        // Remove onContentSizeChange to allow user to scroll up without fighting the auto-scroll
        />
      )}

      {/* Extraction indicator */}
      {isExtracting && (
        <ThemedView style={[styles.extractingBanner, { backgroundColor: secondaryColor }]}>
          <ActivityIndicator color="#000" />
          <ThemedText style={styles.extractingText}>
            Preserving memories...
          </ThemedText>
        </ThemedView>
      )}

      {/* Input area */}
      <ThemedView
        style={[
          styles.inputContainer,
          {
            paddingBottom: Math.max(insets.bottom, 20),
            backgroundColor: cardBackground,
          },
        ]}
      >
        <Pressable
          onPress={handleFileUpload}
          disabled={isLoading || isExtracting || isUploading}
          style={[
            styles.attachButton,
            {
              backgroundColor: backgroundColor,
              opacity: isLoading || isExtracting || isUploading ? 0.5 : 1,
            },
          ]}
        >
          {isUploading ? (
            <ActivityIndicator size="small" color={accentColor} />
          ) : (
            <IconSymbol name="plus" size={24} color={accentColor} />
          )}
        </Pressable>
        <TextInput
          style={[styles.input, { color: textColor, backgroundColor }]}
          value={inputText}
          onChangeText={setInputText}
          placeholder="Type your message..."
          placeholderTextColor="#687076"
          multiline
          maxLength={2000}
          editable={!isLoading && !isExtracting}
        />
        <Pressable
          onPress={handleSend}
          disabled={isLoading || isExtracting || !inputText.trim()}
          style={[
            styles.sendButton,
            {
              backgroundColor: accentColor,
              opacity: isLoading || isExtracting || !inputText.trim() ? 0.5 : 1,
            },
          ]}
        >
          {isLoading ? (
            <ActivityIndicator color="#FFF" />
          ) : (
            <IconSymbol name="paperplane.fill" size={24} color="#FFF" />
          )}
        </Pressable>
      </ThemedView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    paddingHorizontal: 20,
    paddingBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: "rgba(255, 255, 255, 0.1)",
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: "bold",
    marginBottom: 12,
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  muteButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    justifyContent: "center",
    alignItems: "center",
  },
  tokenCounter: {
    gap: 6,
  },
  tokenText: {
    fontSize: 12,
    fontWeight: "600",
  },
  tokenBar: {
    height: 4,
    backgroundColor: "rgba(255, 255, 255, 0.1)",
    borderRadius: 2,
    overflow: "hidden",
  },
  tokenBarFill: {
    height: "100%",
    borderRadius: 2,
  },
  emptyContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: 32,
  },
  emptyText: {
    fontSize: 18,
    textAlign: "center",
    opacity: 0.7,
  },
  messagesList: {
    padding: 16,
    gap: 12,
  },
  messageContainer: {
    padding: 12,
    borderRadius: 16,
    maxWidth: "80%",
  },
  userMessage: {
    alignSelf: "flex-end",
  },
  aiMessage: {
    alignSelf: "flex-start",
  },
  messageText: {
    fontSize: 16,
    lineHeight: 22,
  },
  extractingBanner: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    padding: 12,
    gap: 12,
  },
  extractingText: {
    fontSize: 14,
    fontWeight: "600",
    color: "#000",
  },
  inputContainer: {
    flexDirection: "row",
    paddingHorizontal: 16,
    paddingTop: 12,
    gap: 12,
    alignItems: "flex-end",
  },
  input: {
    flex: 1,
    minHeight: 44,
    maxHeight: 120,
    borderRadius: 22,
    paddingHorizontal: 16,
    paddingVertical: 12,
    fontSize: 16,
  },
  sendButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    justifyContent: "center",
    alignItems: "center",
  },
  attachButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    justifyContent: "center",
    alignItems: "center",
  },
});

