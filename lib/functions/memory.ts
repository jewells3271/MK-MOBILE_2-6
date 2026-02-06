import { memoryDb } from "../database";

/**
 * Memory Search Functions
 * Allows AI to search through its own memory database
 */

// Search memory function schema
export const searchMemorySchema = {
    name: "search_memory",
    description: "Search through saved memories (core identity, notebooks, contacts, and mental_health context from previous conversations). Use this when the user asks about saved information or past conversations.",
    parameters: {
        type: "object",
        properties: {
            query: {
                type: "string",
                description: "The search query to find in saved memories",
            },
        },
        required: ["query"],
    },
};

// Execute memory search
export async function executeSearchMemory(args: { query: string }): Promise<string> {
    try {
        console.log(`[Memory] Searching for: ${args.query}`);

        const results = memoryDb.search(args.query);

        if (results.length === 0) {
            return `No memories found matching "${args.query}".`;
        }

        let formatted = `## Memory Search Results for "${args.query}"\n\n`;

        results.forEach((result) => {
            const typeLabel = result.type === "mental_health"
                ? "Previous Conversation Context"
                : result.type.startsWith("notebook")
                    ? `Notebook Entry ${result.type.replace("notebook", "")}`
                    : result.type === "core"
                        ? "Core Identity"
                        : result.type;

            formatted += `**${typeLabel}:**\n${result.content}\n\n---\n\n`;
        });

        return formatted;
    } catch (error) {
        console.error("[Memory] Search error:", error);
        return `Error searching memories: ${error}`;
    }
}

// Get all memory types schema
export const getAllMemoriesSchema = {
    name: "get_all_memories",
    description: "Retrieve all saved memories including core identity, notebooks, contacts, and recent conversation context. Use this when user asks 'what do you remember' or wants to see all saved info.",
    parameters: {
        type: "object",
        properties: {},
    },
};

// Execute get all memories
export async function executeGetAllMemories(): Promise<string> {
    try {
        console.log("[Memory] Retrieving all memories");

        const memories = memoryDb.getAll();

        if (memories.length === 0) {
            return "No memories have been saved yet.";
        }

        let formatted = "## All Saved Memories\n\n";

        memories.forEach((memory) => {
            if (!memory.content || memory.content.trim() === "") {
                return; // Skip empty entries
            }

            const typeLabel = memory.type === "mental_health"
                ? "📝 Previous Conversation Context"
                : memory.type.startsWith("notebook")
                    ? `📌 Notebook Entry ${memory.type.replace("notebook", "")}`
                    : memory.type === "core"
                        ? "🧠 Core Identity"
                        : memory.type === "contact"
                            ? "👥 Contacts"
                            : memory.type;

            formatted += `**${typeLabel}**\n${memory.content}\n\n---\n\n`;
        });

        return formatted;
    } catch (error) {
        console.error("[Memory] Get all error:", error);
        return `Error retrieving memories: ${error}`;
    }
}

// Save experience memory schema
export const saveExperienceSchema = {
  name: "save_experience",
  description: "Save a noteworthy experience, event, or important moment to memory. These memories form the sum total of your shared experiences with your human companion. Use this for significant events, learnings, or anything the user asks you to remember.",
  parameters: {
    type: "object",
    properties: {
      experience: {
        type: "string",
        description: "The experience or event to save. Be descriptive and capture the important details.",
      },
    },
    required: ["experience"],
  },
};

// Execute save experience
export async function executeSaveExperience(args: { experience: string }): Promise<string> {
  try {
    console.log("[Memory] Saving experience");
    const experienceId = xperience${Date.now()};
    const tokens = Math.ceil(args.experience.length / 4);
    memoryDb.set(experienceId, args.experience, tokens);
    return ✅ Experience saved to memory. This will be part of our shared history.;
  } catch (error) {
    console.error("[Memory] Save experience error:", error);
    return Error saving experience: ${error};
  }
}
