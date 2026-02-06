import * as WebBrowser from "expo-web-browser";
import * as Linking from "expo-linking";
import { settingsDb, calendarTokensDb } from "./database";

import { getApiBaseUrl } from "@/constants/oauth";

// Use dynamic backend URL
const BACKEND_URL = getApiBaseUrl();

// Complete OAuth flow in browser
WebBrowser.maybeCompleteAuthSession();

/**
 * Start Google OAuth flow
 */
export async function startGoogleOAuth(): Promise<{
  success: boolean;
  email?: string;
  name?: string;
  picture?: string;
  error?: string;
}> {
  try {
    const state = Math.random().toString(36).substring(7);
    const redirectUrl = Linking.createURL("oauth/callback");
    console.log("[OAuth] Using redirect URL:", redirectUrl);

    const response = await fetch(`${BACKEND_URL}/auth/google/url?state=${state}&redirect_uri=${encodeURIComponent(redirectUrl)}`);

    if (!response.ok) {
      throw new Error(`Backend returned ${response.status}: ${response.statusText}`);
    }

    const data = await response.json();
    console.log("[OAuth] Backend response:", data);

    const url = data.url;

    if (!url) {
      console.error("[OAuth] No URL in response:", data);
      throw new Error("Failed to get OAuth URL from backend");
    }

    console.log("[OAuth] Opening auth URL:", url);

    // Open OAuth flow in browser
    const result = await WebBrowser.openAuthSessionAsync(
      url,
      redirectUrl,
      {
        preferEphemeralSession: false,
        showInRecents: true,
      }
    );

    console.log("[OAuth] WebBrowser result:", result);

    if (result.type === "success" && result.url) {
      // Parse tokens from URL (could be in query params or hash fragment)
      let params: URLSearchParams;

      try {
        const urlObj = new URL(result.url);

        // Try hash fragment first (for updated backend)
        if (urlObj.hash) {
          const hashParams = urlObj.hash.substring(1); // Remove leading #
          params = new URLSearchParams(hashParams);
          console.log("[OAuth] Parsed from hash:", Object.fromEntries(params.entries()));
        } else {
          // Fall back to query params
          params = urlObj.searchParams;
          console.log("[OAuth] Parsed from query:", Object.fromEntries(params.entries()));
        }
      } catch (error) {
        console.error("[OAuth] Failed to parse URL:", error);
        throw new Error("Failed to parse OAuth response");
      }

      const accessToken = params.get("access_token");
      const refreshToken = params.get("refresh_token");
      const expiresIn = params.get("expires_in");
      const email = params.get("email");
      const name = params.get("name");
      const picture = params.get("picture");

      console.log("[OAuth] Extracted tokens:", {
        hasAccessToken: !!accessToken,
        hasRefreshToken: !!refreshToken,
        email,
        name,
      });

      if (!accessToken) {
        throw new Error("No access token received");
      }

      // Store tokens in database
      await calendarTokensDb.set(
        accessToken,
        refreshToken || "",
        expiresIn ? parseInt(expiresIn) : Date.now() + 3600000
      );

      // Store user info in settings
      if (email) {
        await settingsDb.set("google_email", email);
      }
      if (name) {
        // Decode name if it's URL encoded
        const decodedName = decodeURIComponent(name);
        await settingsDb.set("google_name", decodedName);
      }
      if (picture) {
        await settingsDb.set("google_picture", picture);
      }

      console.log("[OAuth] Successfully stored tokens and user info");

      return {
        success: true,
        email: email || undefined,
        name: name ? decodeURIComponent(name) : undefined,
        picture: picture || undefined,
      };
    }

    if (result.type === "cancel") {
      return {
        success: false,
        error: "OAuth cancelled by user",
      };
    }

    return {
      success: false,
      error: "OAuth failed - no URL returned",
    };
  } catch (error: any) {
    console.error("[Google OAuth] Error:", error);
    return {
      success: false,
      error: error.message || "OAuth failed",
    };
  }
}

/**
 * Get current access token (refresh if needed)
 */
export async function getAccessToken(): Promise<string | null> {
  try {
    const tokens = await calendarTokensDb.get();
    if (!tokens) {
      return null;
    }

    // Check if token is expired
    const now = Date.now();
    if (tokens.expires_at && tokens.expires_at < now) {
      // Token expired, refresh it
      if (!tokens.refresh_token) {
        // No refresh token, user needs to re-authenticate
        return null;
      }

      const response = await fetch(`${BACKEND_URL}/auth/google/refresh`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          refresh_token: tokens.refresh_token,
        }),
      });

      if (!response.ok) {
        throw new Error("Failed to refresh token");
      }

      const { access_token, expires_in } = await response.json();

      // Update tokens in database
      await calendarTokensDb.set(
        access_token,
        tokens.refresh_token,
        expires_in || Date.now() + 3600000
      );

      return access_token;
    }

    return tokens.access_token;
  } catch (error) {
    console.error("[Google OAuth] Failed to get access token:", error);
    return null;
  }
}

/**
 * Check if user is authenticated with Google
 */
export async function isGoogleAuthenticated(): Promise<boolean> {
  const token = await getAccessToken();
  return token !== null;
}

/**
 * Disconnect Google account
 */
export async function disconnectGoogle(): Promise<void> {
  await calendarTokensDb.clear();
  await settingsDb.set("google_email", "");
  await settingsDb.set("google_name", "");
  await settingsDb.set("google_picture", "");
}

/**
 * Get stored Google user info
 */
export async function getGoogleUserInfo(): Promise<{
  email?: string;
  name?: string;
  picture?: string;
} | null> {
  const email = await settingsDb.get("google_email");
  const name = await settingsDb.get("google_name");
  const picture = await settingsDb.get("google_picture");

  if (!email) {
    return null;
  }

  return {
    email: email || undefined,
    name: name || undefined,
    picture: picture || undefined,
  };
}
