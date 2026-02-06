import { memoryDb, messagesDb } from "./database";
import { estimateTokens } from "./model-config";

/**
 * MemoryKeep System
 * Preserves conversation context by saving recent exchanges before clearing history
 */

// Save last N exchanges OR last M lines to mental_health memory
export function saveToMemoryKeep(exchangeCount: number = 5, maxLines: number = 20): void {
  try {
    // Get recent messages (up to exchangeCount pairs)
    const recentMessages = messagesDb.getRecent(exchangeCount * 2); // *2 to get pairs
    
    if (recentMessages.length === 0) {
      console.log("[MemoryKeep] No messages to save");
      return;
    }

    // Reverse to get chronological order
    const chronological = recentMessages.reverse();
    
    // Format as conversation
    let contextSummary = "## Recent Conversation Context\n\n";
    let lineCount = 0;
    
    for (const msg of chronological) {
      const role = msg.role === "user" ? "User" : "AI";
      const lines = msg.content.split("\n").length;
      
      // Stop if we exceed maxLines
      if (lineCount + lines > maxLines && lineCount > 0) {
        break;
      }
      
      contextSummary += `**${role}**: ${msg.content}\n\n`;
      lineCount += lines;
    }

    // Calculate tokens
    const tokens = estimateTokens(contextSummary);

    // Save to mental_health memory
    memoryDb.set("mental_health", contextSummary, tokens);
    
    console.log(`[MemoryKeep] Saved ${chronological.length} messages (${tokens} tokens) to mental_health`);
  } catch (error) {
    console.error("[MemoryKeep] Error saving context:", error);
  }
}

// Clear conversation history (but keep mental_health)
export function clearConversationHistory(): void {
  try {
    messagesDb.clear();
    console.log("[MemoryKeep] Conversation history cleared");
  } catch (error) {
    console.error("[MemoryKeep] Error clearing history:", error);
  }
}

// Execute MemoryKeep: save context and clear history
export function executeMemoryKeep(exchangeCount: number = 5, maxLines: number = 20): void {
  console.log("[MemoryKeep] Executing context preservation...");
  saveToMemoryKeep(exchangeCount, maxLines);
  clearConversationHistory();
  console.log("[MemoryKeep] Context preserved, ready for fresh start");
}

// Get mental_health context for injection
export function getMemoryKeepContext(): string {
  try {
    const mentalHealth = memoryDb.get("mental_health");
    if (mentalHealth) {
      return `\n\n${mentalHealth}`;
    }
    return "";
  } catch (error) {
    console.error("[MemoryKeep] Error getting context:", error);
    return "";
  }
}

// Reset mental_health (clear preserved context)
export function resetMemoryKeep(): void {
  try {
    memoryDb.set("mental_health", "", 0);
    console.log("[MemoryKeep] Context reset");
  } catch (error) {
    console.error("[MemoryKeep] Error resetting:", error);
  }
}
