import { NextResponse } from 'next/server'
import { createServiceClient } from '@/lib/supabase/server'
import { getAuthUser } from '@/lib/supabase/auth-helpers'
import { SCORING_PRESETS, DEFAULT_PLAYER_RESOURCES, ScoringPreset } from '@/lib/types/game'
import { LLMPlayerConfig, LLMProvider, AIWarsGameConfig } from '@/lib/types/ai-wars'
import { resolveApiKey } from '@/lib/ai-wars/api-keys'
import { runAIWarsGame } from '@/lib/ai-wars/orchestrator'

export const dynamic = 'force-dynamic'

export async function POST(request: Request) {
  const user = await getAuthUser()
  if (!user) {
    return NextResponse.json({ error: 'Not authenticated' }, { status: 401 })
  }

  const body = await request.json()
  const {
    name,
    players,
    totalQuarters = 20,
    scoringPreset = 'balanced_growth',
    autoAdvanceDelayMs = 3000,
    userApiKeys,
  } = body as AIWarsGameConfig

  if (!name?.trim()) {
    return NextResponse.json({ error: 'Game name is required' }, { status: 400 })
  }

  if (!players || players.length < 2 || players.length > 6) {
    return NextResponse.json({ error: 'Select 2-6 LLM players' }, { status: 400 })
  }

  // Resolve API keys and verify all providers have keys
  const resolvedKeys: Record<string, string> = {}
  for (const player of players as LLMPlayerConfig[]) {
    if (resolvedKeys[player.provider]) continue
    const key = resolveApiKey(player.provider, userApiKeys as Partial<Record<LLMProvider, string>>)
    if (!key) {
      return NextResponse.json(
        { error: `No API key available for ${player.provider}` },
        { status: 400 }
      )
    }
    resolvedKeys[player.provider] = key
  }

  const weights = SCORING_PRESETS[scoringPreset as ScoringPreset] || SCORING_PRESETS.balanced_growth
  const supabase = createServiceClient()

  // Create game
  const { data: game, error: gameError } = await supabase
    .from('games')
    .insert({
      name: name.trim(),
      status: 'active',
      current_quarter: 0,
      total_quarters: totalQuarters,
      quarter_duration_seconds: 60,
      visibility_mode: 'full',
      resolution_mode: 'all_submit',
      max_players: players.length,
      scoring_preset: scoringPreset,
      scoring_weights: weights,
      game_mode: 'ai_wars',
      created_by: user.id,
    })
    .select()
    .single()

  if (gameError || !game) {
    return NextResponse.json({ error: gameError?.message || 'Failed to create game' }, { status: 500 })
  }

  // Create game_players for each LLM
  for (const player of players as LLMPlayerConfig[]) {
    const playerId = `llm-${player.provider}-${player.model}`.replace(/[^a-zA-Z0-9-]/g, '-')

    await supabase.from('game_players').insert({
      game_id: game.id,
      user_id: playerId,
      player_name: player.displayName,
      player_emoji: player.emoji,
      player_score: 0,
      player_resources: DEFAULT_PLAYER_RESOURCES,
      llm_config: player,
    })
  }

  // Spawn orchestrator as detached promise
  const gameConfig: AIWarsGameConfig = {
    name: name.trim(),
    players,
    totalQuarters,
    scoringPreset,
    autoAdvanceDelayMs,
  }

  const promise = runAIWarsGame(game.id, gameConfig, resolvedKeys)
  promise.catch(err => console.error(`AI Wars game ${game.id} failed:`, err))

  return NextResponse.json({ gameId: game.id }, { status: 201 })
}
