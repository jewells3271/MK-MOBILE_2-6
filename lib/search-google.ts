import axios from "axios";

/**
 * Google Custom Search API Integration
 * Free tier: 100 queries per day
 */

export interface SearchResult {
  title: string;
  snippet: string;
  url: string;
}

// Google Custom Search API
export async function searchGoogle(
  query: string,
  apiKey: string,
  searchEngineId: string = "017576662512468239146:omuauf_lfve", // Programmable Search Engine ID
  maxResults: number = 5
): Promise<SearchResult[]> {
  try {
    console.log(`[Google Search] Searching for: "${query}"`);

    const response = await axios.get("https://www.googleapis.com/customsearch/v1", {
      params: {
        key: apiKey,
        cx: searchEngineId,
        q: query,
        num: Math.min(maxResults, 10), // Google API max is 10
      },
      timeout: 10000,
    });

    const results: SearchResult[] = [];

    if (response.data.items) {
      response.data.items.forEach((item: any) => {
        results.push({
          title: item.title || "",
          snippet: item.snippet || "",
          url: item.link || "",
        });
      });
    }

    console.log(`[Google Search] Found ${results.length} results`);
    return results;
  } catch (error: any) {
    console.error("[Google Search] Search error:", error.response?.data || error.message);
    
    // Handle quota exceeded
    if (error.response?.status === 429) {
      console.error("[Google Search] Daily quota exceeded (100 queries/day)");
    }
    
    return [];
  }
}

// Format search results for AI consumption
export function formatSearchResults(results: SearchResult[]): string {
  if (results.length === 0) {
    return "No search results found.";
  }

  let formatted = "## Search Results\n\n";
  results.forEach((result, index) => {
    formatted += `**${index + 1}. ${result.title}**\n`;
    formatted += `${result.snippet}\n`;
    formatted += `Source: ${result.url}\n\n`;
  });

  return formatted;
}

// Check if Google Search is configured
export function isGoogleSearchConfigured(apiKey: string | null): boolean {
  return !!apiKey && apiKey.startsWith("AIza");
}
