// Model token limits and configurations

export interface ModelConfig {
  id: string;
  name: string;
  provider: "openrouter" | "gemini";
  maxTokens: number;
  threshold: number; // 85% of maxTokens
}

// Pre-configured models with token limits
export const MODEL_CONFIGS: ModelConfig[] = [
  // Gemini
  {
    id: "gemini-2.0-flash-exp",
    name: "Gemini 2.0 Flash",
    provider: "gemini",
    maxTokens: 1000000, // 1M context window
    threshold: 850000, // 85%
  },
  
  // OpenRouter models
  {
    id: "deepseek/deepseek-v3.2-exp",
    name: "DeepSeek V3.2",
    provider: "openrouter",
    maxTokens: 64000,
    threshold: 54400,
  },
  {
    id: "x-ai/grok-4.1-fast:free",
    name: "Grok 4.1 Fast (Free)",
    provider: "openrouter",
    maxTokens: 131072,
    threshold: 111411,
  },
  {
    id: "anthropic/claude-3.5-sonnet",
    name: "Claude 3.5 Sonnet",
    provider: "openrouter",
    maxTokens: 200000,
    threshold: 170000,
  },
  {
    id: "google/gemini-2.5-flash-thinking",
    name: "Gemini 2.5 Flash",
    provider: "openrouter",
    maxTokens: 1000000,
    threshold: 850000,
  },
];

// Get model config by ID
export function getModelConfig(modelId: string): ModelConfig | null {
  return MODEL_CONFIGS.find((m) => m.id === modelId) || null;
}

// Get threshold for a model (returns 85% of max tokens)
export function getModelThreshold(modelId: string, customThreshold?: number): number {
  if (customThreshold) {
    return Math.floor(customThreshold * 0.85);
  }
  
  const config = getModelConfig(modelId);
  return config?.threshold || 8000; // Default fallback
}

// Estimate token count (rough approximation: 1 token ≈ 4 characters)
export function estimateTokens(text: string): number {
  return Math.ceil(text.length / 4);
}

// Calculate total tokens in conversation
export function calculateConversationTokens(messages: Array<{ content: string }>): number {
  return messages.reduce((total, msg) => total + estimateTokens(msg.content), 0);
}

// Check if we've hit the threshold
export function shouldTriggerMemoryKeep(
  currentTokens: number,
  modelId: string,
  customThreshold?: number
): boolean {
  const threshold = getModelThreshold(modelId, customThreshold);
  return currentTokens >= threshold;
}
