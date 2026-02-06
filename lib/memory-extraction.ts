import { memoryDb, messagesDb } from "./database";
import { settingsDb } from "./database";

/**
 * Memory Extraction System
 * At 85% token threshold, AI scans entire conversation and extracts important information
 */

// Build extraction prompt for the AI
export function buildExtractionPrompt(messages: Array<{ role: string; content: string }>): string {
  // Format conversation for analysis
  let conversation = "## Full Conversation History\n\n";
  messages.forEach((msg, idx) => {
    const role = msg.role === "user" ? "User" : "AI";
    conversation += `[${idx + 1}] **${role}**: ${msg.content}\n\n`;
  });

  const prompt = `${conversation}

---

**TASK**: You are approaching your token limit (85%). Before resetting, analyze the ENTIRE conversation above and extract important information to preserve in your memory.

**Extract and format as JSON:**

\`\`\`json
{
  "contacts": [
    {
      "name": "string",
      "relationship": "string (friend, family, colleague, etc.)",
      "details": "string (phone, email, or other relevant info)"
    }
  ],
  "experiences": [
    {
      "summary": "string (brief description of the experience)",
      "significance": "string (why this matters)",
      "date": "string (if mentioned, otherwise 'recent')"
    }
  ],
  "important_facts": [
    {
      "fact": "string (e.g., 'User's dog is named Spot')",
      "category": "string (personal, preference, goal, etc.)"
    }
  ]
}
\`\`\`

**Rules:**
- Only extract information that would be useful to remember long-term
- Be concise but preserve key details
- If nothing noteworthy, return empty arrays
- Focus on facts that help you be a better companion

Return ONLY the JSON, no other text.`;

  return prompt;
}

// Parse extraction response from AI
export function parseExtractionResponse(response: string): {
  contacts: Array<{ name: string; relationship: string; details: string }>;
  experiences: Array<{ summary: string; significance: string; date: string }>;
  important_facts: Array<{ fact: string; category: string }>;
} | null {
  try {
    // Extract JSON from response (handle markdown code blocks)
    let jsonStr = response.trim();
    
    // Remove markdown code blocks if present
    if (jsonStr.startsWith("```json")) {
      jsonStr = jsonStr.replace(/```json\n?/g, "").replace(/```\n?/g, "");
    } else if (jsonStr.startsWith("```")) {
      jsonStr = jsonStr.replace(/```\n?/g, "");
    }

    const parsed = JSON.parse(jsonStr);
    return {
      contacts: parsed.contacts || [],
      experiences: parsed.experiences || [],
      important_facts: parsed.important_facts || [],
    };
  } catch (error) {
    console.error("[Extraction] Failed to parse response:", error);
    return null;
  }
}

// Save extracted information to memory
export function saveExtractedMemory(extracted: {
  contacts: Array<{ name: string; relationship: string; details: string }>;
  experiences: Array<{ summary: string; significance: string; date: string }>;
  important_facts: Array<{ fact: string; category: string }>;
}): void {
  try {
    // Save contacts
    if (extracted.contacts.length > 0) {
      const existingContacts = memoryDb.get("contact") || "";
      let contactsText = existingContacts;

      extracted.contacts.forEach((contact) => {
        const entry = `\n- **${contact.name}** (${contact.relationship}): ${contact.details}`;
        // Avoid duplicates
        if (!contactsText.includes(contact.name)) {
          contactsText += entry;
        }
      });

      memoryDb.set("contact", contactsText.trim(), Math.ceil(contactsText.length / 4));
      console.log(`[Extraction] Saved ${extracted.contacts.length} contacts`);
    }

    // Save experiences
    if (extracted.experiences.length > 0) {
      const existingExperiences = memoryDb.get("experience") || "";
      let experiencesText = existingExperiences;

      extracted.experiences.forEach((exp) => {
        const entry = `\n\n**[${exp.date}]** ${exp.summary}\n*Significance*: ${exp.significance}`;
        experiencesText += entry;
      });

      memoryDb.set("experience", experiencesText.trim(), Math.ceil(experiencesText.length / 4));
      console.log(`[Extraction] Saved ${extracted.experiences.length} experiences`);
    }

    // Save important facts to a general "facts" memory type
    if (extracted.important_facts.length > 0) {
      const existingFacts = memoryDb.get("facts") || "";
      let factsText = existingFacts;

      extracted.important_facts.forEach((fact) => {
        const entry = `\n- [${fact.category}] ${fact.fact}`;
        factsText += entry;
      });

      memoryDb.set("facts", factsText.trim(), Math.ceil(factsText.length / 4));
      console.log(`[Extraction] Saved ${extracted.important_facts.length} facts`);
    }
  } catch (error) {
    console.error("[Extraction] Error saving memory:", error);
  }
}

// Get all messages for extraction
export function getAllMessagesForExtraction(): Array<{ role: string; content: string }> {
  try {
    const messages = messagesDb.getAll();
    return messages.map((msg) => ({
      role: msg.role,
      content: msg.content,
    }));
  } catch (error) {
    console.error("[Extraction] Error getting messages:", error);
    return [];
  }
}
