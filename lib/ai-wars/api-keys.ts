import { LLMProvider } from '@/lib/types/ai-wars'

const ENV_KEY_MAP: Record<LLMProvider, string> = {
  anthropic: 'ANTHROPIC_API_KEY',
  openai: 'OPENAI_API_KEY',
  google: 'GOOGLE_AI_API_KEY',
  qwen: 'QWEN_API_KEY',
  deepseek: 'DEEPSEEK_API_KEY',
}

export function resolveApiKey(
  provider: LLMProvider,
  userKeys?: Partial<Record<LLMProvider, string>>
): string | null {
  return userKeys?.[provider] || process.env[ENV_KEY_MAP[provider]] || null
}

export function getAvailableProviders(): Record<LLMProvider, boolean> {
  const providers = Object.keys(ENV_KEY_MAP) as LLMProvider[]
  const result = {} as Record<LLMProvider, boolean>
  for (const provider of providers) {
    result[provider] = !!process.env[ENV_KEY_MAP[provider]]
  }
  return result
}
