import {
  getRecentEmails,
  sendEmail,
  searchEmails,
  type GmailMessage,
} from "../google-gmail";
import { isGoogleAuthenticated } from "../google-oauth";

/**
 * Gmail Function Calling Schemas and Executors
 */

// Read recent emails
export const readGmailSchema = {
  name: "read_gmail",
  description:
    "Read recent emails from the user's Gmail inbox. Use this when the user asks to check their email, read recent messages, or see what's in their inbox.",
  parameters: {
    type: "object",
    properties: {
      max_results: {
        type: "number",
        description: "Maximum number of emails to retrieve (default: 10)",
        default: 10,
      },
      query: {
        type: "string",
        description:
          "Optional search query to filter emails (e.g., 'from:john@example.com', 'subject:meeting', 'is:unread')",
      },
    },
    required: [],
  },
};

export async function executeReadGmail(args: {
  max_results?: number;
  query?: string;
}): Promise<string> {
  try {
    // Check if authenticated
    const authenticated = await isGoogleAuthenticated();
    if (!authenticated) {
      return "Error: Not connected to Google. Please go to Settings and connect your Google account first.";
    }

    const maxResults = args.max_results || 10;
    const emails = await getRecentEmails(maxResults, args.query);

    if (emails.length === 0) {
      return args.query
        ? `No emails found matching: ${args.query}`
        : "No recent emails found.";
    }

    // Format emails for AI
    let formatted = `## Recent Emails (${emails.length})\n\n`;
    emails.forEach((email, index) => {
      formatted += `**${index + 1}. ${email.subject || "(No subject)"}**\n`;
      formatted += `From: ${email.from || "Unknown"}\n`;
      formatted += `Date: ${email.date || "Unknown"}\n`;
      formatted += `Snippet: ${email.snippet}\n\n`;
    });

    return formatted;
  } catch (error: any) {
    console.error("[Gmail] Read error:", error);
    return `Error reading Gmail: ${error.message || "Unknown error"}`;
  }
}

// Send email
export const sendGmailSchema = {
  name: "send_gmail",
  description:
    "Send an email from the user's Gmail account. Use this when the user asks you to send an email, compose a message, or email someone.",
  parameters: {
    type: "object",
    properties: {
      to: {
        type: "string",
        description: "Recipient email address (or comma-separated list for multiple recipients)",
      },
      subject: {
        type: "string",
        description: "Email subject line",
      },
      body: {
        type: "string",
        description: "Email body content (plain text)",
      },
      cc: {
        type: "string",
        description: "CC recipients (comma-separated)",
      },
      bcc: {
        type: "string",
        description: "BCC recipients (comma-separated)",
      },
    },
    required: ["to", "subject", "body"],
  },
};

export async function executeSendGmail(args: {
  to: string;
  subject: string;
  body: string;
  cc?: string;
  bcc?: string;
}): Promise<string> {
  try {
    // Check if authenticated
    const authenticated = await isGoogleAuthenticated();
    if (!authenticated) {
      return "Error: Not connected to Google. Please go to Settings and connect your Google account first.";
    }

    const result = await sendEmail({
      to: args.to,
      subject: args.subject,
      body: args.body,
      cc: args.cc,
      bcc: args.bcc,
    });

    return `✓ Email sent successfully to ${args.to}\nSubject: ${args.subject}`;
  } catch (error: any) {
    console.error("[Gmail] Send error:", error);
    return `Error sending email: ${error.message || "Unknown error"}`;
  }
}

// Search emails
export const searchGmailSchema = {
  name: "search_gmail",
  description:
    "Search through the user's Gmail messages. Use this when the user wants to find specific emails by sender, subject, content, or date.",
  parameters: {
    type: "object",
    properties: {
      query: {
        type: "string",
        description:
          "Gmail search query (e.g., 'from:john@example.com', 'subject:meeting', 'after:2024/01/01', 'has:attachment')",
      },
      max_results: {
        type: "number",
        description: "Maximum number of results (default: 10)",
        default: 10,
      },
    },
    required: ["query"],
  },
};

export async function executeSearchGmail(args: {
  query: string;
  max_results?: number;
}): Promise<string> {
  try {
    // Check if authenticated
    const authenticated = await isGoogleAuthenticated();
    if (!authenticated) {
      return "Error: Not connected to Google. Please go to Settings and connect your Google account first.";
    }

    const maxResults = args.max_results || 10;
    const emails = await searchEmails(args.query, maxResults);

    if (emails.length === 0) {
      return `No emails found matching: ${args.query}`;
    }

    // Format results for AI
    let formatted = `## Search Results for "${args.query}" (${emails.length})\n\n`;
    emails.forEach((email, index) => {
      formatted += `**${index + 1}. ${email.subject || "(No subject)"}**\n`;
      formatted += `From: ${email.from || "Unknown"}\n`;
      formatted += `Date: ${email.date || "Unknown"}\n`;
      formatted += `Snippet: ${email.snippet}\n\n`;
    });

    return formatted;
  } catch (error: any) {
    console.error("[Gmail] Search error:", error);
    return `Error searching Gmail: ${error.message || "Unknown error"}`;
  }
}
