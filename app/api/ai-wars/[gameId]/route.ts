import { NextResponse } from 'next/server'
import { createServiceClient } from '@/lib/supabase/server'

export const dynamic = 'force-dynamic'

export async function GET(
  _request: Request,
  { params }: { params: { gameId: string } }
) {
  const supabase = createServiceClient()

  // Fetch game with players
  const { data: gameWithPlayers, error: gameError } = await supabase
    .from('games')
    .select('*, game_players(*)')
    .eq('id', params.gameId)
    .single()

  if (gameError || !gameWithPlayers) {
    return NextResponse.json({ error: 'Game not found' }, { status: 404 })
  }

  const { game_players: players, ...game } = gameWithPlayers

  // Fetch LLM turn logs
  const { data: turnLogs } = await supabase
    .from('llm_turn_logs')
    .select('*')
    .eq('game_id', params.gameId)
    .order('quarter_number', { ascending: true })
    .order('created_at', { ascending: true })

  // Fetch snapshots
  const { data: snapshots } = await supabase
    .from('quarter_snapshots')
    .select('*')
    .eq('game_id', params.gameId)
    .order('created_at', { ascending: true })

  return NextResponse.json({
    game,
    players: (players || []).sort(
      (a: { player_score: number }, b: { player_score: number }) => b.player_score - a.player_score
    ),
    turnLogs: turnLogs || [],
    snapshots: snapshots || [],
  })
}
