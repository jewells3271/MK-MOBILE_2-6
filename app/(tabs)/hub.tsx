import { useState, useEffect, useCallback } from "react";
import {
  StyleSheet,
  ScrollView,
  Pressable,
  ActivityIndicator,
  Linking,
  RefreshControl,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ThemedText } from "@/components/themed-text";
import { ThemedView } from "@/components/themed-view";
import { IconSymbol } from "@/components/ui/icon-symbol";
import { useThemeColor } from "@/hooks/use-theme-color";
import { getUpcomingEvents, type CalendarEvent } from "@/lib/google-calendar";
import { getRecentEmails, type GmailMessage } from "@/lib/google-gmail";
import { listVaultFiles, type DriveFile } from "@/lib/google-drive";
import { isGoogleAuthenticated } from "@/lib/google-oauth";

export default function HubScreen() {
  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [emails, setEmails] = useState<GmailMessage[]>([]);
  const [files, setFiles] = useState<DriveFile[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [authenticated, setAuthenticated] = useState(false);

  const insets = useSafeAreaInsets();
  const backgroundColor = useThemeColor({}, "background");
  const cardBackground = useThemeColor({ dark: "#1A1F3A" }, "background");
  const accentColor = useThemeColor({ dark: "#FF006E" }, "tint");
  const secondaryColor = useThemeColor({ dark: "#00F5FF" }, "tint");
  const textColor = useThemeColor({}, "text");
  const textSecondary = useThemeColor({ dark: "#A0AEC0" }, "text");

  const loadData = useCallback(async () => {
    try {
      const isAuth = await isGoogleAuthenticated();
      setAuthenticated(isAuth);

      if (isAuth) {
        const [eventData, emailData, fileData] = await Promise.all([
          getUpcomingEvents(5).catch(() => []),
          getRecentEmails(5).catch(() => []),
          listVaultFiles().catch(() => []),
        ]);
        setEvents(eventData);
        setEmails(emailData);
        setFiles(fileData);
      }
    } catch (error) {
      console.error("[Hub] Error loading data:", error);
    } finally {
      setIsLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const onRefresh = () => {
    setRefreshing(true);
    loadData();
  };

  const openCalendar = () => {
    Linking.openURL("content://com.android.calendar/time/").catch(() => {
      Linking.openURL("https://calendar.google.com");
    });
  };

  const renderSectionHeader = (title: string, icon: any, onPress?: () => void) => (
    <View style={styles.sectionHeader}>
      <View style={styles.sectionTitleRow}>
        <IconSymbol name={icon} size={20} color={secondaryColor} />
        <ThemedText type="subtitle" style={styles.sectionTitle}>{title}</ThemedText>
      </View>
      {onPress && (
        <Pressable onPress={onPress}>
          <ThemedText style={[styles.seeAll, { color: secondaryColor }]}>Open App</ThemedText>
        </Pressable>
      )}
    </View>
  );

  if (isLoading) {
    return (
      <ThemedView style={[styles.container, styles.centered, { backgroundColor }]}>
        <ActivityIndicator size="large" color={accentColor} />
      </ThemedView>
    );
  }

  return (
    <ScrollView
      style={[styles.container, { backgroundColor }]}
      contentContainerStyle={{
        paddingTop: Math.max(insets.top, 20),
        paddingBottom: Math.max(insets.bottom, 20),
        paddingHorizontal: 16,
        gap: 20,
      }}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={accentColor} />
      }
    >
      <ThemedText type="title">Hub</ThemedText>

      {!authenticated ? (
        <ThemedView style={[styles.card, { backgroundColor: cardBackground }]}>
          <ThemedText style={styles.emptyText}>
            Connect your Google account in Settings to see your briefing.
          </ThemedText>
        </ThemedView>
      ) : (
        <>
          {/* Agenda Widget */}
          <ThemedView style={[styles.card, { backgroundColor: cardBackground }]}>
            {renderSectionHeader("Today's Agenda", "calendar", openCalendar)}
            {events.length === 0 ? (
              <ThemedText style={[styles.emptyText, { color: textSecondary }]}>No upcoming events</ThemedText>
            ) : (
              events.map((event) => (
                <View key={event.id} style={styles.itemRow}>
                  <View style={styles.timeDot} />
                  <View style={{ flex: 1 }}>
                    <ThemedText style={styles.itemTitle} numberOfLines={1}>{event.summary}</ThemedText>
                    <ThemedText style={[styles.itemSub, { color: textSecondary }]}>
                      {event.start.dateTime ? new Date(event.start.dateTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : "All Day"}
                    </ThemedText>
                  </View>
                </View>
              ))
            )}
          </ThemedView>

          {/* Inbox Widget */}
          <ThemedView style={[styles.card, { backgroundColor: cardBackground }]}>
            {renderSectionHeader("Recent Mail", "message.fill")}
            {emails.length === 0 ? (
              <ThemedText style={[styles.emptyText, { color: textSecondary }]}>No recent emails</ThemedText>
            ) : (
              emails.map((email) => (
                <View key={email.id} style={styles.itemRow}>
                  <IconSymbol name="envelope" size={16} color={textSecondary} style={{ marginRight: 8 }} />
                  <View style={{ flex: 1 }}>
                    <ThemedText style={styles.itemTitle} numberOfLines={1}>{email.subject || "(No Subject)"}</ThemedText>
                    <ThemedText style={[styles.itemSub, { color: textSecondary }]} numberOfLines={1}>{email.from}</ThemedText>
                  </View>
                </View>
              ))
            )}
          </ThemedView>

          {/* Vault Widget */}
          <ThemedView style={[styles.card, { backgroundColor: cardBackground }]}>
            {renderSectionHeader("Kompanion Vault", "folder.fill")}
            {files.length === 0 ? (
              <ThemedText style={[styles.emptyText, { color: textSecondary }]}>No files in vault</ThemedText>
            ) : (
              files.map((file) => (
                <View key={file.id} style={styles.itemRow}>
                  <IconSymbol name="photo.fill" size={16} color={textSecondary} style={{ marginRight: 8 }} />
                  <View style={{ flex: 1 }}>
                    <ThemedText style={styles.itemTitle} numberOfLines={1}>{file.name}</ThemedText>
                    <ThemedText style={[styles.itemSub, { color: textSecondary }]}>
                      {new Date(file.createdTime || Date.now()).toLocaleDateString()}
                    </ThemedText>
                  </View>
                </View>
              ))
            )}
          </ThemedView>
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  centered: {
    justifyContent: "center",
    alignItems: "center",
  },
  card: {
    padding: 16,
    borderRadius: 16,
    gap: 12,
  },
  sectionHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 4,
  },
  sectionTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: "bold",
  },
  seeAll: {
    fontSize: 12,
    fontWeight: "600",
  },
  itemRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: "rgba(255,255,255,0.05)",
  },
  timeDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: "#FF006E",
    marginRight: 10,
  },
  itemTitle: {
    fontSize: 14,
    fontWeight: "500",
  },
  itemSub: {
    fontSize: 12,
    marginTop: 2,
  },
  emptyText: {
    fontSize: 14,
    textAlign: "center",
    opacity: 0.7,
    paddingVertical: 10,
  },
});
