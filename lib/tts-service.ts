import * as Speech from "expo-speech";
import { settingsDb } from "./database";

/**
 * TTS Service using expo-speech
 * Free, device-native text-to-speech with no API keys required
 */

export interface TTSVoice {
    identifier: string;
    name: string;
    language: string;
}

// Get available voices
export async function getAvailableVoices(): Promise<TTSVoice[]> {
    try {
        const voices = await Speech.getAvailableVoicesAsync();
        // Filter to English voices for simplicity
        return voices
            .filter((v) => v.language.startsWith("en"))
            .map((v) => ({
                identifier: v.identifier,
                name: v.name,
                language: v.language,
            }));
    } catch (error) {
        console.error("[TTS] Error getting voices:", error);
        return [];
    }
}

// Check if TTS is enabled
export function isTTSEnabled(): boolean {
    const enabled = settingsDb.get("tts_enabled");
    return enabled === "true";
}

// Enable/disable TTS
export function setTTSEnabled(enabled: boolean): void {
    settingsDb.set("tts_enabled", enabled ? "true" : "false");
}

// Get selected voice
export function getSelectedVoice(): string | null {
    return settingsDb.get("tts_voice");
}

// Set selected voice
export function setSelectedVoice(voiceId: string): void {
    settingsDb.set("tts_voice", voiceId);
}

// Get speech rate (0.5 to 2.0, default 1.0)
export function getSpeechRate(): number {
    const rate = settingsDb.get("tts_rate");
    return rate ? parseFloat(rate) : 1.0;
}

// Set speech rate
export function setSpeechRate(rate: number): void {
    settingsDb.set("tts_rate", rate.toString());
}

// Speak text
export async function speak(text: string): Promise<void> {
    if (!isTTSEnabled()) {
        console.log("[TTS] TTS is disabled");
        return;
    }

    try {
        // Stop any ongoing speech
        await stop();

        const options: Speech.SpeechOptions = {
            rate: getSpeechRate(),
            pitch: 1.0,
            onError: (error) => console.error("[TTS] Speech error:", error),
        };

        // Add selected voice if available
        const selectedVoice = getSelectedVoice();
        if (selectedVoice) {
            options.voice = selectedVoice;
        }

        await Speech.speak(text, options);
        console.log("[TTS] Speaking:", text.substring(0, 50) + "...");
    } catch (error) {
        console.error("[TTS] Error speaking:", error);
    }
}

// Stop speaking
export async function stop(): Promise<void> {
    try {
        await Speech.stop();
    } catch (error) {
        console.error("[TTS] Error stopping:", error);
    }
}

// Check if currently speaking
export async function isSpeaking(): Promise<boolean> {
    try {
        return await Speech.isSpeakingAsync();
    } catch (error) {
        console.error("[TTS] Error checking speaking status:", error);
        return false;
    }
}
