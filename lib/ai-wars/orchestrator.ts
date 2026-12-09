import { createServiceClient } from '@/lib/supabase/server'
import { DEFAULT_PLAYER_RESOURCES, SCORING_PRESETS, ScoringPreset, PolicyChoices, PlayerResources } from '@/lib/types/game'
import { AIWarsGameConfig, LLMPlayerConfig } from '@/lib/types/ai-wars'
import { resolveQuarterLogic, ResolutionInput } from '@/lib/game-logic/resolution'
import { makeAIPolicies } from '@/lib/game-logic/ai-policies'
import { callLLM } from './llm-client'
import { buildSystemPrompt, buildUserMessage } from './prompt'
import { parseLLMResponse } from './parse-response'

const DEFAULT_POLICIES: PolicyChoices = {
  cabinetAssignment: {
    warrior: { focus: 2, assignment: 'tariff_management' },
    mage: { focus: 3, assignment: 'interest_rate_control' },
    engineer: { focus: 3, assignment: 'infrastructure' },
    diplomat: { focus: 2, assignment: 'trade_negotiations' },
  },
  interestRate: 4.0,
  cbrfAutopilot: true,
  govSpendingEducation: 3,
  govSpendingHealthcare: 7,
  govSpendingInfrastructure: 5,
  taxRate: 28,
  immigrationPolicy: 'moderate',
  qeStance: 'neutral',
  tariffs: {},
  capitalControls: 'open',
  tariffRate: 0,
}

function sleep(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms))
}

interface PlayerState {
  playerId: string
  dbPlayerId: string
  config: LLMPlayerConfig
  resources: PlayerResources
  score: number
  policies: PolicyChoices
}

export async function runAIWarsGame(
  gameId: string,
  config: AIWarsGameConfig,
  apiKeys: Record<string, string>
): Promise<void> {
  const supabase = createServiceClient()
  const scoringWeights = SCORING_PRESETS[config.scoringPreset as ScoringPreset] || SCORING_PRESETS.balanced_growth
  const systemPrompt = buildSystemPrompt(scoringWeights)

  // Load players from DB
  const { data: dbPlayers } = await supabase
    .from('game_players')
    .select('*')
    .eq('game_id', gameId)
    .order('joined_at', { ascending: true })

  if (!dbPlayers || dbPlayers.length === 0) {
    console.error(`AI Wars: No players found for game ${gameId}`)
    return
  }

  // Initialize player states
  const players: PlayerState[] = dbPlayers.map((dbp) => ({
    playerId: dbp.user_id,
    dbPlayerId: dbp.id,
    config: dbp.llm_config as LLMPlayerConfig,
    resources: dbp.player_resources as PlayerResources,
    score: 0,
    policies: { ...DEFAULT_POLICIES },
  }))

  // Main quarter loop
  for (let quarter = 1; quarter <= config.totalQuarters; quarter++) {
    // Create quarter record
    const now = new Date()
    const { data: quarterRecord } = await supabase
      .from('quarters')
      .insert({
        game_id: gameId,
        quarter_number: quarter,
        starts_at: now.toISOString(),
        ends_at: new Date(now.getTime() + 60000).toISOString(),
        status: 'active',
        initial_state: {},
      })
      .select()
      .single()

    if (!quarterRecord) {
      console.error(`AI Wars: Failed to create quarter ${quarter} for game ${gameId}`)
      break
    }

    // Update game current quarter
    await supabase
      .from('games')
      .update({ current_quarter: quarter })
      .eq('id', gameId)

    // Build player summaries for prompt
    const playerSummaries = players.map(p => ({
      playerId: p.playerId,
      displayName: p.config.displayName,
      provider: p.config.provider,
      score: p.score,
      resources: p.resources,
    }))

    // Call all LLMs in parallel
    const results = await Promise.allSettled(
      players.map(async (player) => {
        const apiKey = apiKeys[player.config.provider]
        if (!apiKey) {
          throw new Error(`No API key for ${player.config.provider}`)
        }

        const userMessage = buildUserMessage(
          quarter,
          config.totalQuarters,
          player.resources,
          playerSummaries,
          player.playerId,
        )

        let policies: PolicyChoices | null = null
        let reasoning: string | null = null
        let fallbackUsed = false
        let errorMessage: string | null = null
        let promptTokens = 0
        let completionTokens = 0
        let latencyMs = 0

        try {
          const llmResult = await callLLM({
            provider: player.config.provider,
            model: player.config.model,
            apiKey,
            systemPrompt,
            userMessage,
            temperature: player.config.temperature ?? 0.7,
          })

          promptTokens = llmResult.promptTokens
          completionTokens = llmResult.completionTokens
          latencyMs = llmResult.latencyMs

          const parsed = parseLLMResponse(llmResult.content)

          if (parsed.success && parsed.data) {
            policies = parsed.data.policies
            reasoning = parsed.data.reasoning
          } else if (parsed.errors) {
            // Retry once with error context
            const retryMessage = `${userMessage}\n\nYour previous response had errors:\n${parsed.errors.join('\n')}\n\nPlease fix and respond with valid JSON.`

            const retryResult = await callLLM({
              provider: player.config.provider,
              model: player.config.model,
              apiKey,
              systemPrompt,
              userMessage: retryMessage,
              temperature: player.config.temperature ?? 0.7,
            })

            promptTokens += retryResult.promptTokens
            completionTokens += retryResult.completionTokens
            latencyMs += retryResult.latencyMs

            const retryParsed = parseLLMResponse(retryResult.content)
            if (retryParsed.success && retryParsed.data) {
              policies = retryParsed.data.policies
              reasoning = retryParsed.data.reasoning
            } else {
              errorMessage = `Parse failed after retry: ${retryParsed.errors?.join('; ')}`
            }
          }
        } catch (err) {
          errorMessage = err instanceof Error ? err.message : 'Unknown error'
        }

        // Fallback to rule-based AI
        if (!policies) {
          fallbackUsed = true
          policies = makeAIPolicies(
            { resources: player.resources, policies: player.policies, aiStrategy: 'growth' },
            quarter,
            scoringWeights,
          )
          reasoning = reasoning || 'Fallback: rule-based AI (growth personality)'
        }

        // Write turn log
        await supabase.from('llm_turn_logs').insert({
          game_id: gameId,
          quarter_number: quarter,
          player_id: player.playerId,
          provider: player.config.provider,
          model: player.config.model,
          prompt_tokens: promptTokens,
          completion_tokens: completionTokens,
          latency_ms: latencyMs,
          reasoning,
          policies_chosen: policies,
          fallback_used: fallbackUsed,
          error_message: errorMessage,
        })

        // Write player submission
        await supabase.from('player_submissions').insert({
          quarter_id: quarterRecord.id,
          game_id: gameId,
          player_id: player.playerId,
          policies,
        })

        return { playerId: player.playerId, policies, reasoning }
      })
    )

    // Extract policies from results, using fallback for any failures
    const playerPolicies: Record<string, PolicyChoices> = {}
    for (let i = 0; i < players.length; i++) {
      const result = results[i]
      if (result.status === 'fulfilled') {
        playerPolicies[players[i].playerId] = result.value.policies
      } else {
        // This shouldn't happen since we handle errors above, but just in case
        playerPolicies[players[i].playerId] = makeAIPolicies(
          { resources: players[i].resources, policies: players[i].policies, aiStrategy: 'growth' },
          quarter,
          scoringWeights,
        )
      }
    }

    // Build resolution inputs
    const inputs: ResolutionInput[] = players.map(p => ({
      playerId: p.playerId,
      resources: p.resources,
      policies: playerPolicies[p.playerId],
      startingResources: DEFAULT_PLAYER_RESOURCES,
      quartersPlayed: quarter,
    }))

    // Run resolution engine
    const resolution = resolveQuarterLogic(inputs, scoringWeights)

    // Update player states and DB
    for (const player of players) {
      const outcome = resolution.playerOutcomes[player.playerId]
      if (!outcome) continue

      player.resources = outcome.resources
      player.score = outcome.score
      player.policies = playerPolicies[player.playerId]

      await supabase
        .from('game_players')
        .update({
          player_resources: outcome.resources,
          player_score: outcome.score,
        })
        .eq('id', player.dbPlayerId)
    }

    // Write snapshots
    const snapshotInserts = Object.entries(resolution.snapshots).map(([playerId, metrics]) => ({
      quarter_id: quarterRecord.id,
      game_id: gameId,
      player_id: playerId,
      metrics,
    }))

    if (snapshotInserts.length > 0) {
      await supabase.from('quarter_snapshots').insert(snapshotInserts)
    }

    // Mark quarter completed
    await supabase
      .from('quarters')
      .update({ status: 'completed' })
      .eq('id', quarterRecord.id)

    // Spectator pacing delay
    if (quarter < config.totalQuarters) {
      await sleep(config.autoAdvanceDelayMs)
    }
  }

  // Mark game completed
  await supabase
    .from('games')
    .update({ status: 'completed' })
    .eq('id', gameId)
}
