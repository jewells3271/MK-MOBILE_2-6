/**
 * Gemini Function Calling Utilities
 * Converts OpenRouter-style function schemas to Gemini format
 */

// Convert OpenRouter function schema to Gemini format
export function convertToGeminiFormat(openRouterSchemas: any[]): any {
  console.log("[GeminiFunctions] Converting", openRouterSchemas.length, "function schemas");

  const functionDeclarations = openRouterSchemas.map((schema) => {
    // Extract the function definition
    const func = schema.function || schema;

    console.log("[GeminiFunctions] Adding function:", func.name);

    return {
      name: func.name,
      description: func.description,
      parameters: func.parameters,
    };
  });

  console.log("[GeminiFunctions] Total functions:", functionDeclarations.length);

  return {
    functionDeclarations,
  };
}

// Check if Gemini response contains function calls
export function hasGeminiFunctionCalls(data: any): boolean {
  const parts = data.candidates?.[0]?.content?.parts || [];
  const hasFunctionCall = parts.some((part: any) => part.functionCall);

  console.log("[GeminiFunctions] Checking for function calls in response...");
  console.log("[GeminiFunctions] Parts count:", parts.length);

  if (hasFunctionCall) {
    const calls = parts.filter((p: any) => p.functionCall);
    console.log("[GeminiFunctions] ✅ Found function calls:", calls.map((c: any) => c.functionCall?.name));
  } else {
    console.log("[GeminiFunctions] ❌ No function calls - Gemini responded with text only");
    // Log what Gemini actually returned
    const textParts = parts.filter((p: any) => p.text);
    if (textParts.length > 0) {
      console.log("[GeminiFunctions] Text response preview:", textParts[0].text?.substring(0, 100));
    }
  }

  return hasFunctionCall;
}

// Extract function calls from Gemini response
export function extractGeminiFunctionCalls(data: any): Array<{ name: string; args: any }> {
  const parts = data.candidates?.[0]?.content?.parts || [];
  return parts
    .filter((part: any) => part.functionCall)
    .map((part: any) => ({
      name: part.functionCall.name,
      args: part.functionCall.args || {},
    }));
}
