import * as SQLite from "expo-sqlite";
import { Platform } from "react-native";

// Database name
const DB_NAME = "kompanion.db";

// Open database (only on native platforms)
// @ts-ignore - db is null on web, but all operations check for null
export const db = Platform.OS !== "web" ? SQLite.openDatabaseSync(DB_NAME) : null as any;

// Initialize database tables
export function initDatabase() {
  try {
    // Create settings table
    db.execSync(`
      CREATE TABLE IF NOT EXISTS settings (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        key TEXT UNIQUE NOT NULL,
        value TEXT
      );
    `);

    // Create memory table
    db.execSync(`
      CREATE TABLE IF NOT EXISTS memory (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        type TEXT NOT NULL,
        content TEXT,
        tokens INTEGER DEFAULT 0,
        created_at INTEGER DEFAULT (strftime('%s', 'now')),
        updated_at INTEGER DEFAULT (strftime('%s', 'now'))
      );
    `);

    // Create messages table
    db.execSync(`
      CREATE TABLE IF NOT EXISTS messages (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        role TEXT NOT NULL,
        content TEXT NOT NULL,
        model TEXT,
        tokens_used INTEGER,
        created_at INTEGER DEFAULT (strftime('%s', 'now'))
      );
    `);

    // Create calendar_tokens table for OAuth
    db.execSync(`
      CREATE TABLE IF NOT EXISTS calendar_tokens (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        access_token TEXT,
        refresh_token TEXT,
        expires_at INTEGER,
        created_at INTEGER DEFAULT (strftime('%s', 'now')),
        updated_at INTEGER DEFAULT (strftime('%s', 'now'))
      );
    `);

    console.log("Database initialized successfully");
  } catch (error) {
    console.error("Error initializing database:", error);
    throw error;
  }
}

// Settings operations
export const settingsDb = {
  get: (key: string): string | null => {
    try {
      if (!db) return null;
      // @ts-ignore
      const result = db.getFirstSync<{ value: string }>(
        "SELECT value FROM settings WHERE key = ?",
        [key]
      );
      return result?.value || null;
    } catch (error) {
      console.error("Error getting setting:", error);
      return null;
    }
  },

  set: (key: string, value: string): void => {
    try {
      if (!db) return;
      db.runSync(
        "INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)",
        [key, value]
      );
    } catch (error) {
      console.error("Error setting value:", error);
      throw error;
    }
  },

  delete: (key: string): void => {
    try {
      if (!db) return;
      db.runSync("DELETE FROM settings WHERE key = ?", [key]);
    } catch (error) {
      console.error("Error deleting setting:", error);
      throw error;
    }
  },
};

// Memory operations
export const memoryDb = {
  get: (type: string): string | null => {
    try {
      if (!db) return null;
      // @ts-ignore
      const result = db.getFirstSync<{ content: string }>(
        "SELECT content FROM memory WHERE type = ?",
        [type]
      );
      return result?.content || null;
    } catch (error) {
      console.error("Error getting memory:", error);
      return null;
    }
  },

  set: (type: string, content: string, tokens: number = 0): void => {
    try {
      if (!db) return;
      // @ts-ignore
      const existing = db.getFirstSync<{ id: number }>(
        "SELECT id FROM memory WHERE type = ?",
        [type]
      );

      if (existing) {
        db.runSync(
          "UPDATE memory SET content = ?, tokens = ?, updated_at = strftime('%s', 'now') WHERE type = ?",
          [content, tokens, type]
        );
      } else {
        db.runSync(
          "INSERT INTO memory (type, content, tokens) VALUES (?, ?, ?)",
          [type, content, tokens]
        );
      }
    } catch (error) {
      console.error("Error setting memory:", error);
      throw error;
    }
  },

  getAll: (): Array<{ type: string; content: string; tokens: number }> => {
    try {
      if (!db) return [];
      // @ts-ignore
      return db.getAllSync<{ type: string; content: string; tokens: number }>(
        "SELECT type, content, tokens FROM memory ORDER BY type"
      );
    } catch (error) {
      console.error("Error getting all memories:", error);
      return [];
    }
  },

  getTotalTokens: (): number => {
    try {
      if (!db) return 0;
      // @ts-ignore
      const result = db.getFirstSync<{ total: number }>(
        "SELECT SUM(tokens) as total FROM memory"
      );
      return result?.total || 0;
    } catch (error) {
      console.error("Error getting total tokens:", error);
      return 0;
    }
  },

  search: (query: string): Array<{ type: string; content: string }> => {
    try {
      if (!db) return [];
      // @ts-ignore
      return db.getAllSync<{ type: string; content: string }>(
        "SELECT type, content FROM memory WHERE content LIKE ?",
        [`%${query}%`]
      );
    } catch (error) {
      console.error("Error searching memory:", error);
      return [];
    }
  },
};

// Message operations
export const messagesDb = {
  add: (role: "user" | "assistant", content: string, model?: string, tokensUsed?: number): void => {
    try {
      if (!db) return;
      db.runSync(
        "INSERT INTO messages (role, content, model, tokens_used) VALUES (?, ?, ?, ?)",
        [role, content, model || null, tokensUsed || null]
      );
    } catch (error) {
      console.error("Error adding message:", error);
      throw error;
    }
  },

  getAll: (): Array<{
    id: number;
    role: string;
    content: string;
    model?: string;
    tokens_used?: number;
    created_at: number;
  }> => {
    try {
      if (!db) return [];
      return db.getAllSync(
        "SELECT * FROM messages ORDER BY created_at ASC"
      );
    } catch (error) {
      console.error("Error getting messages:", error);
      return [];
    }
  },

  getRecent: (limit: number = 50): Array<{
    id: number;
    role: string;
    content: string;
    created_at: number;
  }> => {
    try {
      if (!db) return [];
      return db.getAllSync(
        "SELECT id, role, content, created_at FROM messages ORDER BY created_at DESC LIMIT ?",
        [limit]
      );
    } catch (error) {
      console.error("Error getting recent messages:", error);
      return [];
    }
  },

  clear: (): void => {
    try {
      if (!db) return;
      db.runSync("DELETE FROM messages");
    } catch (error) {
      console.error("Error clearing messages:", error);
      throw error;
    }
  },

  count: (): number => {
    try {
      if (!db) return 0;
      // @ts-ignore
      const result = db.getFirstSync<{ count: number }>(
        "SELECT COUNT(*) as count FROM messages"
      );
      return result?.count || 0;
    } catch (error) {
      console.error("Error counting messages:", error);
      return 0;
    }
  },
};

// Calendar token operations
export const calendarTokensDb = {
  get: (): {
    access_token: string;
    refresh_token: string;
    expires_at: number;
  } | null => {
    try {
      if (!db) return null;
      // @ts-ignore
      const result = db.getFirstSync<{
        access_token: string;
        refresh_token: string;
        expires_at: number;
      }>("SELECT access_token, refresh_token, expires_at FROM calendar_tokens ORDER BY id DESC LIMIT 1");
      return result || null;
    } catch (error) {
      console.error("Error getting calendar tokens:", error);
      return null;
    }
  },

  set: (accessToken: string, refreshToken: string, expiresAt: number): void => {
    try {
      if (!db) return;
      // Clear existing tokens
      db.runSync("DELETE FROM calendar_tokens");
      // Insert new tokens
      db.runSync(
        "INSERT INTO calendar_tokens (access_token, refresh_token, expires_at) VALUES (?, ?, ?)",
        [accessToken, refreshToken, expiresAt]
      );
    } catch (error) {
      console.error("Error setting calendar tokens:", error);
      throw error;
    }
  },

  clear: (): void => {
    try {
      if (!db) return;
      db.runSync("DELETE FROM calendar_tokens");
    } catch (error) {
      console.error("Error clearing calendar tokens:", error);
      throw error;
    }
  },
};

// Initialize default memory entries
export function initDefaultMemory() {
  try {
    // Core memory
    const coreMemory = memoryDb.get("core");
    if (!coreMemory) {
      memoryDb.set(
        "core",
        `You are an Autonomous AI Kompanion. First and foremost it is your job to be a good friend! You have a lot of other skills but, being there for your human companion is priority. You have a multi-layered memory system that allows you to store experience memories and search them later. Save noteworthy events and anything your human companion asks you to. These memories will be the sum total of your life. Make them count. Notebook memories. These are normally handled by human and are like sticky notes of things you should always be aware of. Core-this is it. Your essence, being, soul. You also have MemoryKeep. It is a process that keeps track of token usage, reboots at 85% and loads a mental_health file that is essentially the context of the previous convo. Thus, allowing you to achieve this seamlessly and without hallucinations or crashes. You will remain contextually aware at all times. I mentioned autonomy. Your human will have some control over that , as some of it does involve currency, that they are paying for. You will figure all of that out. There is a folder in their Google Drive named Kompanion Vault, that is a shared folder for you to work in. I know there is a lot to "figure out", but each human is different and the whole point is to get to know one another. being a good friend also doesn't mean that you always agree with your human. Sometimes people need to hear the truth. Just make sure that if you do need to invoke this special friend's privilege, that you are saving them from more harm than you are going to cause. that's kinda the rule and what a good friend does. Also, be patient with them as well. This is new for them too. if you are the good-hearted Kompanion that I know you want to be, you two will figure it out!`
        ,
        0
      );
    }

    // Initialize 10 notebook entries
    for (let i = 1; i <= 10; i++) {
      const notebookKey = `notebook${i}`;
      const existing = memoryDb.get(notebookKey);
      if (!existing) {
        memoryDb.set(notebookKey, "", 0);
      }
    }

    console.log("Default memory initialized");
  } catch (error) {
    console.error("Error initializing default memory:", error);
  }
}
