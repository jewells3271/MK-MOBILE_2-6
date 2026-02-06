import { StyleSheet, ScrollView, TextInput, Pressable, Alert, View } from "react-native";
import { ThemedText } from "@/components/themed-text";
import { ThemedView } from "@/components/themed-view";
import { useThemeColor } from "@/hooks/use-theme-color";
import { memoryDb } from "@/lib/database";
import { useEffect, useState } from "react";
import { useSafeAreaInsets } from "react-native-safe-area-context";

export default function NotebookScreen() {
    const [entries, setEntries] = useState<string[]>(Array(10).fill(""));
    const [hasChanges, setHasChanges] = useState(false);
    const insets = useSafeAreaInsets();
    const backgroundColor = useThemeColor({}, "background");
    const cardBackground = useThemeColor({ dark: "#1A1F3A" }, "background");
    const textColor = useThemeColor({}, "text");
    const textSecondary = useThemeColor({ dark: "#A0AEC0" }, "text");
    const accentColor = useThemeColor({ dark: "#FF006E" }, "tint");
    const secondaryColor = useThemeColor({ dark: "#00F5FF" }, "tint");

    // Load notebook entries on mount
    useEffect(() => {
        const loaded: string[] = [];
        for (let i = 1; i <= 10; i++) {
            const val = memoryDb.get(`notebook${i}`) as string;
            loaded.push(val ?? "");
        }
        setEntries(loaded);
    }, []);

    // Update local state only (don't save yet)
    const handleTextChange = (index: number, text: string) => {
        const newEntries = [...entries];
        newEntries[index] = text;
        setEntries(newEntries);
        setHasChanges(true);
    };

    // Save all entries to database
    const handleSaveAll = () => {
        let savedCount = 0;
        entries.forEach((text, index) => {
            memoryDb.set(`notebook${index + 1}`, text, 0);
            if (text.trim()) savedCount++;
        });
        setHasChanges(false);
        Alert.alert("Saved", `All notebook entries saved! (${savedCount} with content)`);
        console.log(`[Notebook] All entries saved`);
    };

    return (
        <ThemedView style={[styles.container, { backgroundColor }]}>
            <ScrollView
                contentContainerStyle={[
                    styles.content,
                    {
                        paddingTop: Math.max(insets.top, 20),
                        paddingBottom: Math.max(insets.bottom, 100),
                    },
                ]}
                keyboardShouldPersistTaps="handled"
            >
                <ThemedText type="title">Notebook</ThemedText>
                <ThemedText style={[styles.description, { color: textSecondary }]}>
                    These are your 10 Notebook memories. Use these for important things your Kompanion should always know about you.
                </ThemedText>
                {entries.map((val, idx) => (
                    <View key={idx} style={styles.entryContainer}>
                        <ThemedText style={[styles.entryLabel, { color: textSecondary }]}>
                            #{idx + 1}
                        </ThemedText>
                        <TextInput
                            style={[
                                styles.input,
                                {
                                    backgroundColor: cardBackground,
                                    color: textColor,
                                    borderColor: accentColor,
                                },
                            ]}
                            placeholder={`Enter note ${idx + 1}...`}
                            placeholderTextColor={textSecondary}
                            value={val}
                            onChangeText={text => handleTextChange(idx, text)}
                            multiline
                        />
                    </View>
                ))}
            </ScrollView>

            {/* Floating Save Button */}
            <Pressable
                style={[
                    styles.saveButton,
                    {
                        backgroundColor: hasChanges ? accentColor : secondaryColor,
                        bottom: Math.max(insets.bottom, 20),
                    },
                ]}
                onPress={handleSaveAll}
            >
                <ThemedText style={styles.saveButtonText}>
                    {hasChanges ? "💾 Save All" : "✓ Saved"}
                </ThemedText>
            </Pressable>
        </ThemedView>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
    },
    content: {
        padding: 16,
        gap: 8,
    },
    description: {
        marginTop: 8,
        marginBottom: 16,
        fontSize: 14,
        lineHeight: 20,
    },
    entryContainer: {
        marginVertical: 4,
    },
    entryLabel: {
        fontSize: 12,
        fontWeight: "600",
        marginBottom: 4,
        marginLeft: 4,
    },
    input: {
        borderWidth: 1,
        borderRadius: 12,
        padding: 12,
        fontSize: 14,
        minHeight: 70,
        textAlignVertical: "top",
    },
    saveButton: {
        position: "absolute",
        left: 16,
        right: 16,
        height: 50,
        borderRadius: 25,
        justifyContent: "center",
        alignItems: "center",
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.3,
        shadowRadius: 8,
        elevation: 8,
    },
    saveButtonText: {
        color: "#FFFFFF",
        fontSize: 16,
        fontWeight: "bold",
    },
});

