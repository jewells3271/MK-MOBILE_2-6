import { useState, useEffect } from "react";
import {
  StyleSheet,
  TextInput,
  Pressable,
  ScrollView,
  Alert,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ThemedText } from "@/components/themed-text";
import { ThemedView } from "@/components/themed-view";
import { useThemeColor } from "@/hooks/use-theme-color";
import { settingsDb, memoryDb } from "@/lib/database";
import {
  startGoogleOAuth,
  disconnectGoogle,
  getGoogleUserInfo,
  isGoogleAuthenticated,
} from "@/lib/google-oauth";
import { DEFAULT_MODELS } from "@/lib/openrouter";
import {
  isTTSEnabled,
  setTTSEnabled,
  getAvailableVoices,
  getSelectedVoice,
  setSelectedVoice,
  speak,
  TTSVoice,
} from "@/lib/tts-service";

type ApiProvider = "openrouter" | "gemini";

export default function SettingsScreen() {
  const [apiProvider, setApiProvider] = useState<ApiProvider>("gemini");
  const [openrouterKey, setOpenrouterKey] = useState("");
  const [geminiKey, setGeminiKey] = useState("");
  const [selectedModel, setSelectedModel] = useState("");
  const [customModel, setCustomModel] = useState("");
  const [aiName, setAiName] = useState("Kompanion");
  const [googleConnected, setGoogleConnected] = useState(false);
  const [googleUserInfo, setGoogleUserInfo] = useState<{
    email?: string;
    name?: string;
    picture?: string;
  } | null>(null);
  const [connectingGoogle, setConnectingGoogle] = useState(false);
  const [autonomySettings, setAutonomySettings] = useState({
    confirmDriveDelete: true,
    confirmGmailSend: true,
    confirmCalendarCreate: true,
  });
  // TTS State
  const [ttsEnabled, setTtsEnabled] = useState(false);
  const [ttsVoices, setTtsVoices] = useState<TTSVoice[]>([]);
  const [ttsSelectedVoice, setTtsSelectedVoice] = useState<string | null>(null);
  const insets = useSafeAreaInsets();
  const backgroundColor = useThemeColor({}, "background");
  const cardBackground = useThemeColor({ dark: "#1A1F3A" }, "background");
  const accentColor = useThemeColor({ dark: "#FF006E" }, "tint");
  const secondaryColor = useThemeColor({ dark: "#00F5FF" }, "tint");
  const textColor = useThemeColor({}, "text");
  const textSecondary = useThemeColor({ dark: "#A0AEC0" }, "text");

  useEffect(() => {
    loadSettings();
    checkGoogleAuth();
    loadTTSSettings();
  }, []);

  const checkGoogleAuth = async () => {
    try {
      const authenticated = await isGoogleAuthenticated();
      setGoogleConnected(authenticated);
      if (authenticated) {
        const userInfo = await getGoogleUserInfo();
        setGoogleUserInfo(userInfo);
      }
    } catch (error) {
      console.error("Error checking Google auth:", error);
    }
  };

  const loadSettings = () => {
    try {
      const savedProvider = (settingsDb.get("api_provider") || "gemini") as ApiProvider;
      const savedOpenrouterKey = settingsDb.get("openrouter_api_key") || "";
      const savedGeminiKey = settingsDb.get("gemini_api_key") || "";
      const savedModel = settingsDb.get("selected_model") || DEFAULT_MODELS[0].id;
      const savedCustomModel = settingsDb.get("custom_model") || "";
      const savedAiName = settingsDb.get("ai_name") || "Kompanion";

      const confirmDriveDelete = settingsDb.get("confirm_drive_delete") !== "false";
      const confirmGmailSend = settingsDb.get("confirm_gmail_send") !== "false";
      const confirmCalendarCreate = settingsDb.get("confirm_calendar_create") !== "false";

      // Load notebook entries (max 10)
      const notebooks: string[] = [];
      for (let i = 1; i <= 10; i++) {
        const entry = memoryDb.get(`notebook${i}`) || "";
        notebooks.push(entry);
      }
      setNotebookEntries(notebooks);

      setApiProvider(savedProvider);
      setOpenrouterKey(savedOpenrouterKey);
      setGeminiKey(savedGeminiKey);
      setSelectedModel(savedModel);
      setCustomModel(savedCustomModel);
      setAiName(savedAiName);
      setAutonomySettings({
        confirmDriveDelete,
        confirmGmailSend,
        confirmCalendarCreate,
      });
    } catch (error) {
      console.error("Error loading settings:", error);
    }
  };

  const loadTTSSettings = async () => {
    try {
      setTtsEnabled(isTTSEnabled());
      setTtsSelectedVoice(getSelectedVoice());
      const voices = await getAvailableVoices();
      setTtsVoices(voices);
    } catch (error) {
      console.error("Error loading TTS settings:", error);
    }
  };

  const toggleTTS = () => {
    const newValue = !ttsEnabled;
    setTtsEnabled(newValue);
    setTTSEnabled(newValue);
    if (newValue) {
      speak("Text to speech is now enabled.");
    }
  };

  const handleVoiceSelect = (voiceId: string) => {
    setTtsSelectedVoice(voiceId);
    setSelectedVoice(voiceId);
    speak("This is how I sound.");
  };

  const selectProvider = (provider: ApiProvider) => {
    try {
      setApiProvider(provider);
      settingsDb.set("api_provider", provider);
      Alert.alert("Success", `Switched to ${provider === "gemini" ? "Google Gemini" : "OpenRouter"}`);
    } catch (error) {
      console.error("Error selecting provider:", error);
      Alert.alert("Error", "Failed to switch provider");
    }
  };

  const saveOpenRouterKey = () => {
    try {
      if (!openrouterKey.trim()) {
        Alert.alert("Error", "Please enter a valid API key");
        return;
      }
      settingsDb.set("openrouter_api_key", openrouterKey.trim());
      Alert.alert("Success", "OpenRouter API key saved successfully");
    } catch (error) {
      console.error("Error saving OpenRouter key:", error);
      Alert.alert("Error", "Failed to save API key");
    }
  };

  const saveGeminiKey = () => {
    try {
      if (!geminiKey.trim()) {
        Alert.alert("Error", "Please enter a valid API key");
        return;
      }
      settingsDb.set("gemini_api_key", geminiKey.trim());
      Alert.alert("Success", "Gemini API key saved successfully");
    } catch (error) {
      console.error("Error saving Gemini key:", error);
      Alert.alert("Error", "Failed to save API key");
    }
  };

  const selectModel = (modelId: string) => {
    try {
      setSelectedModel(modelId);
      settingsDb.set("selected_model", modelId);
      Alert.alert("Success", "Model selected");
    } catch (error) {
      console.error("Error selecting model:", error);
      Alert.alert("Error", "Failed to select model");
    }
  };

  const saveCustomModel = () => {
    try {
      if (!customModel.trim()) {
        Alert.alert("Error", "Please enter a valid model ID");
        return;
      }
      settingsDb.set("custom_model", customModel.trim());
      settingsDb.set("selected_model", customModel.trim());
      setSelectedModel(customModel.trim());
      Alert.alert("Success", "Custom model saved and selected");
    } catch (error) {
      console.error("Error saving custom model:", error);
      Alert.alert("Error", "Failed to save custom model");
    }
  };

  const handleGoogleConnect = async () => {
    try {
      setConnectingGoogle(true);
      const result = await startGoogleOAuth();
      if (result.success) {
        setGoogleConnected(true);
        setGoogleUserInfo({
          email: result.email,
          name: result.name,
          picture: result.picture,
        });
        Alert.alert("Success", "Connected to Google successfully!");
      } else {
        Alert.alert("Error", result.error || "Failed to connect to Google");
      }
    } catch (error: any) {
      console.error("Error connecting to Google:", error);
      Alert.alert("Error", error.message || "Failed to connect to Google");
    } finally {
      setConnectingGoogle(false);
    }
  };

  const handleGoogleDisconnect = async () => {
    try {
      await disconnectGoogle();
      setGoogleConnected(false);
      setGoogleUserInfo(null);
      Alert.alert("Success", "Disconnected from Google");
    } catch (error) {
      console.error("Error disconnecting from Google:", error);
      Alert.alert("Error", "Failed to disconnect from Google");
    }
  };

  const toggleAutonomy = (key: keyof typeof autonomySettings) => {
    try {
      const newValue = !autonomySettings[key];
      const dbKey = key === "confirmDriveDelete" ? "confirm_drive_delete" :
        key === "confirmGmailSend" ? "confirm_gmail_send" : "confirm_calendar_create";

      setAutonomySettings(prev => ({ ...prev, [key]: newValue }));
      settingsDb.set(dbKey, newValue.toString());
    } catch (error) {
      console.error("Error toggling autonomy:", error);
    }
  };

  // Notebook entry handling
  const [notebookEntries, setNotebookEntries] = useState<string[]>(Array(10).fill(""));

  const updateNotebookEntry = (index: number, text: string) => {
    const newEntries = [...notebookEntries];
    newEntries[index] = text;
    setNotebookEntries(newEntries);
    // Persist to DB
    memoryDb.set(`notebook${index + 1}`, text, 0);
  };

  return (
    <ScrollView
      style={[styles.container, { backgroundColor }]}
      contentContainerStyle={[
        styles.contentContainer,
        {
          paddingTop: Math.max(insets.top, 20),
          paddingBottom: Math.max(insets.bottom, 20),
        },
      ]}
    >
      <ThemedText type="title" style={styles.title}>
        Settings
      </ThemedText>

      {/* API Provider Selection */}
      <ThemedView style={[styles.section, { backgroundColor: cardBackground }]}>
        <ThemedText type="subtitle" style={styles.sectionTitle}>
          AI Provider
        </ThemedText>
        <ThemedText style={[styles.description, { color: textSecondary }]}>
          Choose your AI provider
        </ThemedText>

        <Pressable
          style={[
            styles.providerOption,
            {
              backgroundColor: apiProvider === "gemini" ? accentColor : backgroundColor,
              borderColor: accentColor,
            },
          ]}
          onPress={() => selectProvider("gemini")}
        >
          <ThemedView style={styles.providerInfo}>
            <ThemedText style={styles.providerName}>Google Gemini (Free)</ThemedText>
            <ThemedText style={[styles.providerDescription, { color: textSecondary }]}>
              Free API with generous limits
            </ThemedText>
          </ThemedView>
          {apiProvider === "gemini" && <ThemedText style={styles.checkmark}>✓</ThemedText>}
        </Pressable>

        <Pressable
          style={[
            styles.providerOption,
            {
              backgroundColor: apiProvider === "openrouter" ? accentColor : backgroundColor,
              borderColor: accentColor,
            },
          ]}
          onPress={() => selectProvider("openrouter")}
        >
          <ThemedView style={styles.providerInfo}>
            <ThemedText style={styles.providerName}>OpenRouter</ThemedText>
            <ThemedText style={[styles.providerDescription, { color: textSecondary }]}>
              Access to multiple AI models
            </ThemedText>
          </ThemedView>
          {apiProvider === "openrouter" && <ThemedText style={styles.checkmark}>✓</ThemedText>}
        </Pressable>
      </ThemedView>

      {/* AI Name Personalization */}
      <ThemedView style={[styles.section, { backgroundColor: cardBackground }]}>
        <ThemedText type="subtitle" style={styles.sectionTitle}>
          AI Name
        </ThemedText>
        <ThemedText style={[styles.description, { color: textSecondary }]}>
          Give your Kompanion a name
        </ThemedText>
        <TextInput
          style={[
            styles.input,
            {
              backgroundColor: backgroundColor,
              color: textColor,
              borderColor: secondaryColor,
            },
          ]}
          placeholder="Kompanion"
          placeholderTextColor={textSecondary}
          value={aiName}
          onChangeText={(text) => {
            setAiName(text);
            settingsDb.set("ai_name", text || "Kompanion");
          }}
          autoCapitalize="words"
        />
      </ThemedView>

      {/* Gemini API Key Section */}
      {apiProvider === "gemini" && (
        <ThemedView style={[styles.section, { backgroundColor: cardBackground }]}>
          <ThemedText type="subtitle" style={styles.sectionTitle}>
            Google Gemini API Key
          </ThemedText>
          <ThemedText style={[styles.description, { color: textSecondary }]}>
            Get your free API key at: ai.google.dev
          </ThemedText>
          <TextInput
            style={[
              styles.input,
              {
                backgroundColor: backgroundColor,
                color: textColor,
                borderColor: secondaryColor,
              },
            ]}
            placeholder="AIzaSy..."
            placeholderTextColor={textSecondary}
            value={geminiKey}
            onChangeText={setGeminiKey}
            secureTextEntry
            autoCapitalize="none"
            autoCorrect={false}
          />
          <Pressable
            style={[styles.button, { backgroundColor: secondaryColor }]}
            onPress={saveGeminiKey}
          >
            <ThemedText style={styles.buttonText}>Save Gemini Key</ThemedText>
          </Pressable>
        </ThemedView>
      )}

      {/* OpenRouter API Key Section */}
      {apiProvider === "openrouter" && (
        <>
          <ThemedView style={[styles.section, { backgroundColor: cardBackground }]}>
            <ThemedText type="subtitle" style={styles.sectionTitle}>
              OpenRouter API Key
            </ThemedText>
            <ThemedText style={[styles.description, { color: textSecondary }]}>
              Get your API key at: openrouter.ai
            </ThemedText>
            <TextInput
              style={[
                styles.input,
                {
                  backgroundColor: backgroundColor,
                  color: textColor,
                  borderColor: accentColor,
                },
              ]}
              placeholder="sk-or-v1-..."
              placeholderTextColor={textSecondary}
              value={openrouterKey}
              onChangeText={setOpenrouterKey}
              secureTextEntry
              autoCapitalize="none"
              autoCorrect={false}
            />
            <Pressable
              style={[styles.button, { backgroundColor: accentColor }]}
              onPress={saveOpenRouterKey}
            >
              <ThemedText style={styles.buttonText}>Save OpenRouter Key</ThemedText>
            </Pressable>
          </ThemedView>

          {/* Model Selection Section (OpenRouter only) */}
          <ThemedView style={[styles.section, { backgroundColor: cardBackground }]}>
            <ThemedText type="subtitle" style={styles.sectionTitle}>
              AI Model
            </ThemedText>
            <ThemedText style={[styles.description, { color: textSecondary }]}>
              Choose which AI model to use
            </ThemedText>

            {DEFAULT_MODELS.map((model) => (
              <Pressable
                key={model.id}
                style={[
                  styles.modelOption,
                  {
                    backgroundColor: selectedModel === model.id ? accentColor : backgroundColor,
                    borderColor: accentColor,
                  },
                ]}
                onPress={() => selectModel(model.id)}
              >
                <ThemedView style={styles.modelInfo}>
                  <ThemedText style={styles.modelName}>{model.name}</ThemedText>
                  <ThemedText style={[styles.modelDescription, { color: textSecondary }]}>
                    {model.description}
                  </ThemedText>
                </ThemedView>
                {selectedModel === model.id && <ThemedText style={styles.checkmark}>✓</ThemedText>}
              </Pressable>
            ))}
          </ThemedView>

          {/* Custom Model Section (OpenRouter only) */}
          <ThemedView style={[styles.section, { backgroundColor: cardBackground }]}>
            <ThemedText type="subtitle" style={styles.sectionTitle}>
              Custom Model
            </ThemedText>
            <ThemedText style={[styles.description, { color: textSecondary }]}>
              Enter a custom OpenRouter model ID
            </ThemedText>
            <TextInput
              style={[
                styles.input,
                {
                  backgroundColor: backgroundColor,
                  color: textColor,
                  borderColor: accentColor,
                },
              ]}
              placeholder="provider/model-name"
              placeholderTextColor={textSecondary}
              value={customModel}
              onChangeText={setCustomModel}
              autoCapitalize="none"
              autoCorrect={false}
            />
            <Pressable
              style={[styles.button, { backgroundColor: accentColor }]}
              onPress={saveCustomModel}
            >
              <ThemedText style={styles.buttonText}>Use Custom Model</ThemedText>
            </Pressable>
          </ThemedView>
        </>
      )}

      {/* AI Autonomy Section */}
      <ThemedView style={[styles.section, { backgroundColor: cardBackground }]}>
        <ThemedText type="subtitle" style={styles.sectionTitle}>
          AI Autonomy
        </ThemedText>
        <ThemedText style={[styles.description, { color: textSecondary }]}>
          Control which actions your Kompanion can perform automatically
        </ThemedText>

        <Pressable
          style={styles.toggleRow}
          onPress={() => toggleAutonomy("confirmDriveDelete")}
        >
          <ThemedText style={styles.toggleLabel}>Ask before deleting files</ThemedText>
          <ThemedView style={[styles.toggle, { backgroundColor: autonomySettings.confirmDriveDelete ? secondaryColor : backgroundColor }]}>
            <ThemedView style={[styles.toggleCircle, { marginLeft: autonomySettings.confirmDriveDelete ? 20 : 2 }]} />
          </ThemedView>
        </Pressable>

        <Pressable
          style={styles.toggleRow}
          onPress={() => toggleAutonomy("confirmGmailSend")}
        >
          <ThemedText style={styles.toggleLabel}>Ask before sending emails</ThemedText>
          <ThemedView style={[styles.toggle, { backgroundColor: autonomySettings.confirmGmailSend ? secondaryColor : backgroundColor }]}>
            <ThemedView style={[styles.toggleCircle, { marginLeft: autonomySettings.confirmGmailSend ? 20 : 2 }]} />
          </ThemedView>
        </Pressable>

        <Pressable
          style={styles.toggleRow}
          onPress={() => toggleAutonomy("confirmCalendarCreate")}
        >
          <ThemedText style={styles.toggleLabel}>Ask before creating events</ThemedText>
          <ThemedView style={[styles.toggle, { backgroundColor: autonomySettings.confirmCalendarCreate ? secondaryColor : backgroundColor }]}>
            <ThemedView style={[styles.toggleCircle, { marginLeft: autonomySettings.confirmCalendarCreate ? 20 : 2 }]} />
          </ThemedView>
        </Pressable>
      </ThemedView>

      {/* Text-to-Speech Section */}
      <ThemedView style={[styles.section, { backgroundColor: cardBackground }]}>
        <ThemedText type="subtitle" style={styles.sectionTitle}>
          Text-to-Speech
        </ThemedText>
        <ThemedText style={[styles.description, { color: textSecondary }]}>
          Have your Kompanion speak responses aloud
        </ThemedText>

        <Pressable style={styles.toggleRow} onPress={toggleTTS}>
          <ThemedText style={styles.toggleLabel}>Enable TTS</ThemedText>
          <ThemedView style={[styles.toggle, { backgroundColor: ttsEnabled ? secondaryColor : backgroundColor }]}>
            <ThemedView style={[styles.toggleCircle, { marginLeft: ttsEnabled ? 20 : 2 }]} />
          </ThemedView>
        </Pressable>

        {ttsEnabled && ttsVoices.length > 0 && (
          <>
            <ThemedText style={[styles.description, { color: textSecondary, marginTop: 8 }]}>
              Select Voice
            </ThemedText>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.voicePicker}>
              {ttsVoices.map((voice) => (
                <Pressable
                  key={voice.identifier}
                  style={[
                    styles.voiceOption,
                    {
                      backgroundColor: ttsSelectedVoice === voice.identifier ? secondaryColor : backgroundColor,
                      borderColor: secondaryColor,
                    },
                  ]}
                  onPress={() => handleVoiceSelect(voice.identifier)}
                >
                  <ThemedText style={styles.voiceName} numberOfLines={1}>
                    {voice.name.replace(/^com\..+\./, "").substring(0, 12)}
                  </ThemedText>
                </Pressable>
              ))}
            </ScrollView>
          </>
        )}
      </ThemedView>

      {/* Google OAuth Section */}
      <ThemedView style={[styles.section, { backgroundColor: cardBackground }]}>
        <ThemedText type="subtitle" style={styles.sectionTitle}>
          Google Integration
        </ThemedText>
        <ThemedText style={[styles.description, { color: textSecondary }]}>
          Connect your Google account to access Calendar, Drive, and Gmail
        </ThemedText>

        {googleConnected && googleUserInfo ? (
          <ThemedView style={styles.connectedInfo}>
            <ThemedText style={[styles.connectedText, { color: secondaryColor }]}>
              ✓ Connected as {googleUserInfo.name || googleUserInfo.email}
            </ThemedText>
            <Pressable
              style={[styles.button, { backgroundColor: "#FF3B30" }]}
              onPress={handleGoogleDisconnect}
            >
              <ThemedText style={styles.buttonText}>Disconnect Google</ThemedText>
            </Pressable>
          </ThemedView>
        ) : (
          <Pressable
            style={[styles.button, { backgroundColor: secondaryColor }]}
            onPress={handleGoogleConnect}
            disabled={connectingGoogle}
          >
            <ThemedText style={styles.buttonText}>
              {connectingGoogle ? "Connecting..." : "Connect Google Account"}
            </ThemedText>
          </Pressable>
        )}
      </ThemedView>

      {/* Info Section */}
      <ThemedView style={[styles.section, { backgroundColor: cardBackground }]}>
        <ThemedText type="subtitle" style={styles.sectionTitle}>
          About
        </ThemedText>
        <ThemedText style={[styles.description, { color: textSecondary }]}>
          KompanionAI is a local-first AI companion that keeps your data private and secure.
        </ThemedText>
        <ThemedText style={[styles.description, { color: textSecondary, marginTop: 8 }]}>
          {apiProvider === "gemini"
            ? "Get your free Gemini API key at: ai.google.dev"
            : "Get your OpenRouter API key at: openrouter.ai"}
        </ThemedText>
      </ThemedView>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  contentContainer: {
    padding: 16,
    gap: 16,
  },
  title: {
    marginBottom: 8,
  },
  section: {
    padding: 16,
    borderRadius: 12,
    gap: 12,
  },
  sectionTitle: {
    fontSize: 18,
  },
  description: {
    fontSize: 14,
    lineHeight: 20,
  },
  input: {
    height: 48,
    borderRadius: 8,
    borderWidth: 1,
    paddingHorizontal: 16,
    fontSize: 16,
  },
  button: {
    height: 48,
    borderRadius: 8,
    justifyContent: "center",
    alignItems: "center",
  },
  buttonText: {
    color: "#FFFFFF",
    fontSize: 16,
    fontWeight: "600",
  },
  providerOption: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    padding: 12,
    borderRadius: 8,
    borderWidth: 2,
  },
  providerInfo: {
    flex: 1,
    gap: 4,
  },
  providerName: {
    fontSize: 16,
    fontWeight: "600",
  },
  providerDescription: {
    fontSize: 14,
  },
  modelOption: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    padding: 12,
    borderRadius: 8,
    borderWidth: 1,
  },
  modelInfo: {
    flex: 1,
    gap: 4,
  },
  modelName: {
    fontSize: 16,
    fontWeight: "600",
  },
  modelDescription: {
    fontSize: 14,
  },
  checkmark: {
    fontSize: 20,
    marginLeft: 12,
  },
  connectedInfo: {
    gap: 12,
  },
  connectedText: {
    fontSize: 16,
    fontWeight: "600",
  },
  toggleRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 8,
  },
  toggleLabel: {
    fontSize: 16,
  },
  toggle: {
    width: 44,
    height: 24,
    borderRadius: 12,
    justifyContent: "center",
  },
  toggleCircle: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: "#FFFFFF",
  },
  voicePicker: {
    marginTop: 8,
  },
  voiceOption: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 8,
    borderWidth: 1,
    marginRight: 8,
  },
  voiceName: {
    fontSize: 14,
  },
});
