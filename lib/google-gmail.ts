import { getAccessToken } from "./google-oauth";

const GMAIL_API_BASE = "https://www.googleapis.com/gmail/v1";

export interface GmailMessage {
  id: string;
  threadId: string;
  snippet: string;
  from?: string;
  to?: string;
  subject?: string;
  date?: string;
  body?: string;
  labelIds?: string[];
}

/**
 * Get recent emails
 */
export async function getRecentEmails(
  maxResults: number = 10,
  query?: string
): Promise<GmailMessage[]> {
  try {
    const accessToken = await getAccessToken();
    if (!accessToken) {
      throw new Error("Not authenticated with Google");
    }

    let url = `${GMAIL_API_BASE}/users/me/messages?maxResults=${maxResults}`;
    if (query) {
      url += `&q=${encodeURIComponent(query)}`;
    }

    const response = await fetch(url, {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    });

    if (!response.ok) {
      const error = await response.json();
      throw new Error(error.error?.message || "Failed to fetch emails");
    }

    const data = await response.json();
    const messages = data.messages || [];

    // Fetch full details for each message
    const detailedMessages = await Promise.all(
      messages.map(async (msg: any) => {
        return await getEmailById(msg.id);
      })
    );

    return detailedMessages;
  } catch (error) {
    console.error("[Gmail] Failed to get emails:", error);
    throw error;
  }
}

/**
 * Get email by ID
 */
export async function getEmailById(messageId: string): Promise<GmailMessage> {
  try {
    const accessToken = await getAccessToken();
    if (!accessToken) {
      throw new Error("Not authenticated with Google");
    }

    const response = await fetch(
      `${GMAIL_API_BASE}/users/me/messages/${messageId}?format=full`,
      {
        headers: {
          Authorization: `Bearer ${accessToken}`,
        },
      }
    );

    if (!response.ok) {
      const error = await response.json();
      throw new Error(error.error?.message || "Failed to fetch email");
    }

    const data = await response.json();
    return parseGmailMessage(data);
  } catch (error) {
    console.error("[Gmail] Failed to get email:", error);
    throw error;
  }
}

/**
 * Send an email
 */
export async function sendEmail(params: {
  to: string | string[];
  subject: string;
  body: string;
  cc?: string | string[];
  bcc?: string | string[];
}): Promise<GmailMessage> {
  try {
    const accessToken = await getAccessToken();
    if (!accessToken) {
      throw new Error("Not authenticated with Google");
    }

    // Format recipients
    const toAddresses = Array.isArray(params.to) ? params.to.join(", ") : params.to;
    const ccAddresses = params.cc
      ? Array.isArray(params.cc)
        ? params.cc.join(", ")
        : params.cc
      : "";
    const bccAddresses = params.bcc
      ? Array.isArray(params.bcc)
        ? params.bcc.join(", ")
        : params.bcc
      : "";

    // Create RFC 2822 formatted email
    const email = [
      `To: ${toAddresses}`,
      ccAddresses ? `Cc: ${ccAddresses}` : "",
      bccAddresses ? `Bcc: ${bccAddresses}` : "",
      `Subject: ${params.subject}`,
      "Content-Type: text/plain; charset=utf-8",
      "",
      params.body,
    ]
      .filter(Boolean)
      .join("\r\n");

    // Base64url encode the email
    const encodedEmail = btoa(email)
      .replace(/\+/g, "-")
      .replace(/\//g, "_")
      .replace(/=+$/, "");

    const response = await fetch(`${GMAIL_API_BASE}/users/me/messages/send`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        raw: encodedEmail,
      }),
    });

    if (!response.ok) {
      const error = await response.json();
      throw new Error(error.error?.message || "Failed to send email");
    }

    const data = await response.json();
    return parseGmailMessage(data);
  } catch (error) {
    console.error("[Gmail] Failed to send email:", error);
    throw error;
  }
}

/**
 * Search emails
 */
export async function searchEmails(
  query: string,
  maxResults: number = 10
): Promise<GmailMessage[]> {
  return getRecentEmails(maxResults, query);
}

/**
 * Mark email as read
 */
export async function markAsRead(messageId: string): Promise<void> {
  try {
    const accessToken = await getAccessToken();
    if (!accessToken) {
      throw new Error("Not authenticated with Google");
    }

    const response = await fetch(
      `${GMAIL_API_BASE}/users/me/messages/${messageId}/modify`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          removeLabelIds: ["UNREAD"],
        }),
      }
    );

    if (!response.ok) {
      const error = await response.json();
      throw new Error(error.error?.message || "Failed to mark as read");
    }
  } catch (error) {
    console.error("[Gmail] Failed to mark as read:", error);
    throw error;
  }
}

/**
 * Delete email
 */
export async function deleteEmail(messageId: string): Promise<void> {
  try {
    const accessToken = await getAccessToken();
    if (!accessToken) {
      throw new Error("Not authenticated with Google");
    }

    const response = await fetch(
      `${GMAIL_API_BASE}/users/me/messages/${messageId}/trash`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${accessToken}`,
        },
      }
    );

    if (!response.ok) {
      const error = await response.json();
      throw new Error(error.error?.message || "Failed to delete email");
    }
  } catch (error) {
    console.error("[Gmail] Failed to delete email:", error);
    throw error;
  }
}

/**
 * Parse Gmail API message format to our format
 */
function parseGmailMessage(data: any): GmailMessage {
  const headers = data.payload?.headers || [];
  const getHeader = (name: string) => {
    const header = headers.find(
      (h: any) => h.name.toLowerCase() === name.toLowerCase()
    );
    return header?.value || "";
  };

  // Extract body
  let body = "";
  if (data.payload?.body?.data) {
    body = atob(data.payload.body.data.replace(/-/g, "+").replace(/_/g, "/"));
  } else if (data.payload?.parts) {
    // Multi-part message, find text/plain part
    const textPart = data.payload.parts.find(
      (part: any) => part.mimeType === "text/plain"
    );
    if (textPart?.body?.data) {
      body = atob(textPart.body.data.replace(/-/g, "+").replace(/_/g, "/"));
    }
  }

  return {
    id: data.id,
    threadId: data.threadId,
    snippet: data.snippet || "",
    from: getHeader("From"),
    to: getHeader("To"),
    subject: getHeader("Subject"),
    date: getHeader("Date"),
    body,
    labelIds: data.labelIds || [],
  };
}
