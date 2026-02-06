import { settingsDb } from "./database";
import { searchDuckDuckGo, formatSearchResults as formatDDGResults } from "./search-duckduckgo";
import { searchGoogle, formatSearchResults as formatGoogleResults, isGoogleSearchConfigured } from "./search-google";

/**
 * Unified Search Interface
 * Automatically selects search provider based on API configuration
 */

export interface SearchResult {
  title: string;
  snippet: string;
  url: string;
}

// Main search function - automatically selects provider
export async function search(query: string, maxResults: number = 5): Promise<SearchResult[]> {
  try {
    const apiProvider = settingsDb.get("api_provider") || "gemini";
    
    // Use Google Search for Gemini users (if configured)
    if (apiProvider === "gemini") {
      const geminiApiKey = settingsDb.get("gemini_api_key");
      
      if (isGoogleSearchConfigured(geminiApiKey)) {
        console.log("[Search] Attempting Google Search API");
        const googleResults = await searchGoogle(query, geminiApiKey!, undefined, maxResults);
        
        // If Google returns results, use them
        if (googleResults.length > 0) {
          return googleResults;
        }
        
        // If Google returns empty (quota exhausted or error), fallback to DuckDuckGo
        console.log("[Search] Google quota exhausted or error, falling back to DuckDuckGo");
      }
    }
    
    // Fallback to DuckDuckGo for everyone
    console.log("[Search] Using DuckDuckGo");
    return await searchDuckDuckGo(query, maxResults);
  } catch (error) {
    console.error("[Search] Error:", error);
    // Final fallback to DuckDuckGo on any error
    try {
      console.log("[Search] Error occurred, falling back to DuckDuckGo");
      return await searchDuckDuckGo(query, maxResults);
    } catch (fallbackError) {
      console.error("[Search] Fallback also failed:", fallbackError);
      return [];
    }
  }
}

// Format results for AI
export function formatSearchResultsForAI(results: SearchResult[]): string {
  if (results.length === 0) {
    return "No search results found.";
  }

  let formatted = "## Web Search Results\n\n";
  results.forEach((result, index) => {
    formatted += `**${index + 1}. ${result.title}**\n`;
    formatted += `${result.snippet}\n`;
    formatted += `URL: ${result.url}\n\n`;
  });

  return formatted;
}

// Function calling schema for search
export const searchFunctionSchema = {
  name: "web_search",
  description: "Search the web for current information, facts, news, or answers to questions. Use this when you need up-to-date information or when the user asks about something you don't know.",
  parameters: {
    type: "object",
    properties: {
      query: {
        type: "string",
        description: "The search query. Be specific and concise.",
      },
      max_results: {
        type: "number",
        description: "Maximum number of results to return (default: 5)",
        default: 5,
      },
    },
    required: ["query"],
  },
};

// Execute search function call
export async function executeSearchFunction(args: { query: string; max_results?: number }): Promise<string> {
  const results = await search(args.query, args.max_results || 5);
  return formatSearchResultsForAI(results);
}
