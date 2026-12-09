import { PolicyChoices } from '@/lib/types/game'
import { validatePolicies } from '@/lib/game-logic/validation'

export interface ParsedLLMResponse {
  reasoning: string
  policies: PolicyChoices
}

export interface ParseResult {
  success: boolean
  data?: ParsedLLMResponse
  errors?: string[]
}

export function parseLLMResponse(rawResponse: string): ParseResult {
  const parsed = extractJSON(rawResponse)
  if (!parsed) {
    return { success: false, errors: ['Could not extract JSON from response'] }
  }

  if (typeof parsed.reasoning !== 'string') {
    return { success: false, errors: ['Missing "reasoning" field'] }
  }

  if (!parsed.policies || typeof parsed.policies !== 'object') {
    return { success: false, errors: ['Missing "policies" object'] }
  }

  const policies = parsed.policies as PolicyChoices

  // Ensure tariffs object exists
  if (!policies.tariffs) {
    policies.tariffs = {}
  }

  // Validate policies
  const validationErrors = validatePolicies(policies)
  if (validationErrors.length > 0) {
    return {
      success: false,
      data: { reasoning: parsed.reasoning, policies },
      errors: validationErrors.map(e => `${e.field}: ${e.message}`),
    }
  }

  return {
    success: true,
    data: { reasoning: parsed.reasoning, policies },
  }
}

function extractJSON(text: string): Record<string, unknown> | null {
  // Strategy 1: Direct parse
  try {
    const parsed = JSON.parse(text)
    if (typeof parsed === 'object' && parsed !== null) return parsed
  } catch { /* continue */ }

  // Strategy 2: Extract from ```json ... ``` code block
  const codeBlockMatch = text.match(/```(?:json)?\s*\n?([\s\S]*?)\n?```/)
  if (codeBlockMatch) {
    try {
      const parsed = JSON.parse(codeBlockMatch[1].trim())
      if (typeof parsed === 'object' && parsed !== null) return parsed
    } catch { /* continue */ }
  }

  // Strategy 3: Find JSON object containing "reasoning" and "policies"
  const jsonMatch = text.match(/\{[\s\S]*"reasoning"[\s\S]*"policies"[\s\S]*\}/)
  if (jsonMatch) {
    try {
      const parsed = JSON.parse(jsonMatch[0])
      if (typeof parsed === 'object' && parsed !== null) return parsed
    } catch { /* continue */ }
  }

  // Strategy 4: Find any JSON object with braces
  const braceMatch = text.match(/\{[\s\S]+\}/)
  if (braceMatch) {
    try {
      const parsed = JSON.parse(braceMatch[0])
      if (typeof parsed === 'object' && parsed !== null) return parsed
    } catch { /* continue */ }
  }

  return null
}
