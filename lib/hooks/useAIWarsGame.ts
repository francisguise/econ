'use client'

import { useEffect, useCallback, useRef } from 'react'
import { createBrowserSupabase } from '@/lib/supabase/client'
import { useAIWarsStore } from '@/lib/store/aiWarsStore'
import { Game, GamePlayer, QuarterSnapshot } from '@/lib/types/game'
import { LLMTurnLog } from '@/lib/types/ai-wars'

function mapGame(data: Record<string, unknown>): Game {
  return {
    id: data.id as string,
    name: data.name as string,
    status: data.status as Game['status'],
    currentQuarter: data.current_quarter as number,
    totalQuarters: data.total_quarters as number,
    quarterDurationSeconds: data.quarter_duration_seconds as number,
    visibilityMode: data.visibility_mode as Game['visibilityMode'],
    resolutionMode: (data.resolution_mode || 'all_submit') as Game['resolutionMode'],
    gameMode: (data.game_mode || 'ai_wars') as Game['gameMode'],
    maxPlayers: data.max_players as number,
    scoringPreset: data.scoring_preset as Game['scoringPreset'],
    scoringWeights: data.scoring_weights as Game['scoringWeights'],
    createdBy: data.created_by as string,
    createdAt: data.created_at as string,
    updatedAt: data.updated_at as string,
  }
}

function mapPlayer(p: Record<string, unknown>): GamePlayer {
  return {
    id: p.id as string,
    gameId: p.game_id as string,
    userId: p.user_id as string,
    playerName: p.player_name as string,
    playerEmoji: p.player_emoji as string,
    playerScore: p.player_score as number,
    playerResources: p.player_resources as GamePlayer['playerResources'],
    joinedAt: p.joined_at as string,
    isActive: p.is_active as boolean,
  }
}

function mapTurnLog(t: Record<string, unknown>): LLMTurnLog {
  return {
    id: t.id as string,
    gameId: t.game_id as string,
    quarterNumber: t.quarter_number as number,
    playerId: t.player_id as string,
    provider: t.provider as string,
    model: t.model as string,
    promptTokens: t.prompt_tokens as number | undefined,
    completionTokens: t.completion_tokens as number | undefined,
    latencyMs: t.latency_ms as number | undefined,
    reasoning: t.reasoning as string | null,
    policiesChosen: t.policies_chosen as LLMTurnLog['policiesChosen'],
    fallbackUsed: t.fallback_used as boolean,
    errorMessage: t.error_message as string | null,
    createdAt: t.created_at as string,
  }
}

function mapSnapshot(s: Record<string, unknown>): QuarterSnapshot {
  return {
    id: s.id as string,
    quarterId: s.quarter_id as string,
    gameId: s.game_id as string,
    playerId: s.player_id as string,
    metrics: s.metrics as QuarterSnapshot['metrics'],
    createdAt: s.created_at as string,
  }
}

export function useAIWarsGame(gameId: string) {
  const supabaseRef = useRef(createBrowserSupabase())
  const supabase = supabaseRef.current

  const loadData = useCallback(async () => {
    try {
      const res = await fetch(`/api/ai-wars/${gameId}`, { cache: 'no-store' })
      if (!res.ok) return

      const data = await res.json()
      if (!data.game) return

      useAIWarsStore.getState().setGameData({
        game: mapGame(data.game),
        players: (data.players || []).map((p: Record<string, unknown>) => mapPlayer(p)),
        turnLogs: (data.turnLogs || []).map((t: Record<string, unknown>) => mapTurnLog(t)),
        snapshots: (data.snapshots || []).map((s: Record<string, unknown>) => mapSnapshot(s)),
      })
    } catch (err) {
      console.error('Failed to load AI Wars game:', err)
    }
  }, [gameId])

  const loadDataRef = useRef(loadData)
  loadDataRef.current = loadData

  // Initial load
  useEffect(() => {
    loadData()
  }, [loadData])

  // Polling fallback while game is active
  const gameStatus = useAIWarsStore(state => state.game?.status)
  useEffect(() => {
    if (gameStatus !== 'active') return

    const interval = setInterval(() => {
      loadDataRef.current()
    }, 3000)

    return () => clearInterval(interval)
  }, [gameStatus])

  // Realtime subscriptions
  useEffect(() => {
    const channel = supabase
      .channel(`ai-wars:${gameId}`)
      .on('postgres_changes', {
        event: 'UPDATE',
        schema: 'public',
        table: 'games',
        filter: `id=eq.${gameId}`,
      }, (payload) => {
        useAIWarsStore.getState().updateGame(mapGame(payload.new as Record<string, unknown>))
      })
      .on('postgres_changes', {
        event: '*',
        schema: 'public',
        table: 'game_players',
        filter: `game_id=eq.${gameId}`,
      }, () => {
        loadDataRef.current()
      })
      .on('postgres_changes', {
        event: 'INSERT',
        schema: 'public',
        table: 'llm_turn_logs',
        filter: `game_id=eq.${gameId}`,
      }, (payload) => {
        useAIWarsStore.getState().addTurnLog(mapTurnLog(payload.new as Record<string, unknown>))
      })
      .on('postgres_changes', {
        event: 'INSERT',
        schema: 'public',
        table: 'quarter_snapshots',
        filter: `game_id=eq.${gameId}`,
      }, (payload) => {
        useAIWarsStore.getState().addSnapshots([mapSnapshot(payload.new as Record<string, unknown>)])
      })
      .subscribe()

    return () => {
      supabase.removeChannel(channel)
    }
  }, [gameId, supabase])

  return { refetch: loadData }
}
