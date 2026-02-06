import axios from "axios";

/**
 * DuckDuckGo Search Integration
 * Free search API for OpenRouter users
 */

export interface SearchResult {
  title: string;
  snippet: string;
  url: string;
}

// DuckDuckGo Instant Answer API
// Note: This is a simple implementation. For production, consider using a proper search API
export async function searchDuckDuckGo(query: string, maxResults: number = 5): Promise<SearchResult[]> {
  try {
    console.log(`[DuckDuckGo] Searching for: "${query}"`);

    // Use DuckDuckGo's HTML search (we'll parse the results)
    // Note: DuckDuckGo doesn't have an official API, so we use their HTML endpoint
    const response = await axios.get("https://html.duckduckgo.com/html/", {
      params: {
        q: query,
      },
      headers: {
        "User-Agent": "Mozilla/5.0 (compatible; KompanionAI/1.0)",
      },
      timeout: 10000,
    });

    // Parse HTML response (basic extraction)
    const html = response.data;
    const results: SearchResult[] = [];

    // Extract results using regex (simplified parsing)
    // In production, consider using a proper HTML parser
    const resultRegex = /<a[^>]*class="result__a"[^>]*href="([^"]*)"[^>]*>([^<]*)<\/a>[\s\S]*?<a[^>]*class="result__snippet"[^>]*>([^<]*)<\/a>/gi;
    
    let match;
    while ((match = resultRegex.exec(html)) !== null && results.length < maxResults) {
      const url = match[1];
      const title = match[2].trim();
      const snippet = match[3].trim();

      if (url && title) {
        results.push({
          title: decodeHTMLEntities(title),
          snippet: decodeHTMLEntities(snippet),
          url: decodeURIComponent(url),
        });
      }
    }

    console.log(`[DuckDuckGo] Found ${results.length} results`);
    return results;
  } catch (error) {
    console.error("[DuckDuckGo] Search error:", error);
    return [];
  }
}

// Helper to decode HTML entities
function decodeHTMLEntities(text: string): string {
  return text
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, " ");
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
