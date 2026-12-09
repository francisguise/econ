import { LLMProvider } from '@/lib/types/ai-wars'

export interface LLMCallResult {
  content: string
  promptTokens: number
  completionTokens: number
  latencyMs: number
}

interface LLMCallOptions {
  provider: LLMProvider
  model: string
  apiKey: string
  systemPrompt: string
  userMessage: string
  temperature?: number
}

const TIMEOUT_MS = 30_000

export async function callLLM(options: LLMCallOptions): Promise<LLMCallResult> {
  const { provider, model, apiKey, systemPrompt, userMessage, temperature = 0.7 } = options
  const start = Date.now()

  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), TIMEOUT_MS)

  try {
    if (provider === 'anthropic') {
      return await callAnthropic({ model, apiKey, systemPrompt, userMessage, temperature, signal: controller.signal, start })
    }
    // OpenAI, Google, Qwen, DeepSeek all use OpenAI-compatible APIs
    return await callOpenAICompatible({ provider, model, apiKey, systemPrompt, userMessage, temperature, signal: controller.signal, start })
  } finally {
    clearTimeout(timeout)
  }
}

interface ProviderCallOptions {
  model: string
  apiKey: string
  systemPrompt: string
  userMessage: string
  temperature: number
  signal: AbortSignal
  start: number
  provider?: LLMProvider
}

async function callAnthropic(opts: ProviderCallOptions): Promise<LLMCallResult> {
  const { model, apiKey, systemPrompt, userMessage, temperature, signal, start } = opts

  const res = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': apiKey,
      'anthropic-version': '2023-06-01',
    },
    body: JSON.stringify({
      model,
      max_tokens: 2048,
      temperature,
      system: systemPrompt,
      messages: [{ role: 'user', content: userMessage }],
    }),
    signal,
  })

  if (!res.ok) {
    const body = await res.text()
    throw new Error(`Anthropic API error ${res.status}: ${body}`)
  }

  const data = await res.json()
  return {
    content: data.content?.[0]?.text || '',
    promptTokens: data.usage?.input_tokens || 0,
    completionTokens: data.usage?.output_tokens || 0,
    latencyMs: Date.now() - start,
  }
}

const OPENAI_COMPATIBLE_URLS: Record<string, string> = {
  openai: 'https://api.openai.com/v1/chat/completions',
  google: 'https://generativelanguage.googleapis.com/v1beta/openai/chat/completions',
  qwen: 'https://dashscope-intl.aliyuncs.com/compatible-mode/v1/chat/completions',
  deepseek: 'https://api.deepseek.com/v1/chat/completions',
}

async function callOpenAICompatible(opts: ProviderCallOptions & { provider?: LLMProvider }): Promise<LLMCallResult> {
  const { provider, model, apiKey, systemPrompt, userMessage, temperature, signal, start } = opts
  const url = OPENAI_COMPATIBLE_URLS[provider || 'openai']

  const res = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model,
      temperature,
      max_tokens: 2048,
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userMessage },
      ],
    }),
    signal,
  })

  if (!res.ok) {
    const body = await res.text()
    throw new Error(`${provider} API error ${res.status}: ${body}`)
  }

  const data = await res.json()
  const choice = data.choices?.[0]
  return {
    content: choice?.message?.content || '',
    promptTokens: data.usage?.prompt_tokens || 0,
    completionTokens: data.usage?.completion_tokens || 0,
    latencyMs: Date.now() - start,
  }
}
