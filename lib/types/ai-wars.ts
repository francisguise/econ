import { PolicyChoices, ScoringPreset } from './game'

export type LLMProvider = 'anthropic' | 'openai' | 'google' | 'qwen' | 'deepseek'

export interface LLMPlayerConfig {
  provider: LLMProvider
  model: string
  displayName: string
  emoji: string
  temperature?: number
}

export interface LLMTurnLog {
  id: string
  gameId: string
  quarterNumber: number
  playerId: string
  provider: string
  model: string
  promptTokens?: number
  completionTokens?: number
  latencyMs?: number
  reasoning: string | null
  rawResponse?: string
  policiesChosen: PolicyChoices | null
  fallbackUsed: boolean
  errorMessage: string | null
  createdAt: string
}

export const LLM_ROSTER: LLMPlayerConfig[] = [
  { provider: 'anthropic', model: 'claude-sonnet-4-5-20250929', displayName: 'Claude Sonnet 4.5', emoji: '🟠' },
  { provider: 'openai', model: 'gpt-4o', displayName: 'GPT-4o', emoji: '🟢' },
  { provider: 'google', model: 'gemini-2.5-pro', displayName: 'Gemini 2.5 Pro', emoji: '🔵' },
  { provider: 'qwen', model: 'qwen-max', displayName: 'Qwen Max', emoji: '🟣' },
  { provider: 'deepseek', model: 'deepseek-chat', displayName: 'DeepSeek V3', emoji: '⚫' },
  { provider: 'openai', model: 'o3-mini', displayName: 'o3-mini', emoji: '🟡' },
]

export interface AIWarsGameConfig {
  name: string
  players: LLMPlayerConfig[]
  totalQuarters: number
  scoringPreset: ScoringPreset
  autoAdvanceDelayMs: number
  userApiKeys?: Partial<Record<LLMProvider, string>>
}
