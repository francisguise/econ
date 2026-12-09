'use client'

import { useParams, useRouter } from 'next/navigation'
import { useAIWarsGame } from '@/lib/hooks/useAIWarsGame'
import { useAIWarsStore } from '@/lib/store/aiWarsStore'
import { AIWarsScoreboard } from '@/components/ai-wars/AIWarsScoreboard'
import { LLMReasoningPanel } from '@/components/ai-wars/LLMReasoningPanel'
import { QuarterTimeline } from '@/components/ai-wars/QuarterTimeline'
import { AIWarsEconomicsChart } from '@/components/ai-wars/AIWarsEconomicsChart'
import { ScoreChart } from '@/components/game/ScoreChart'
import { MapView } from '@/components/tui/MapView'
import { Panel } from '@/components/tui/Panel'

export default function AIWarsSpectatorPage() {
  const params = useParams()
  const router = useRouter()
  const gameId = params.gameId as string

  useAIWarsGame(gameId)

  const game = useAIWarsStore(s => s.game)
  const players = useAIWarsStore(s => s.players)
  const snapshots = useAIWarsStore(s => s.snapshots)
  const turnLogs = useAIWarsStore(s => s.turnLogs)
  const selectedQuarter = useAIWarsStore(s => s.selectedQuarter)
  const selectedPlayer = useAIWarsStore(s => s.selectedPlayer)
  const setSelectedQuarter = useAIWarsStore(s => s.setSelectedQuarter)
  const setSelectedPlayer = useAIWarsStore(s => s.setSelectedPlayer)

  if (!game) {
    return (
      <div className="min-h-screen p-4 flex items-center justify-center">
        <div className="text-terminal-bright-black text-sm">Loading AI Wars game...</div>
      </div>
    )
  }

  const chartPlayers = players.map(p => ({
    ...p,
    userId: p.userId,
  }))

  const mapPlayers = players.map(p => ({
    id: p.userId,
    gameId: p.gameId,
    userId: p.userId,
    playerName: p.playerName,
    playerEmoji: p.playerEmoji,
    playerScore: Math.round(p.playerScore),
    playerResources: p.playerResources,
    joinedAt: p.joinedAt,
    isActive: p.isActive,
  }))

  const statusColor = game.status === 'active' ? 'text-terminal-green' : game.status === 'completed' ? 'text-terminal-cyan' : 'text-terminal-yellow'

  return (
    <div className="min-h-screen p-2">
      {/* Top bar */}
      <div className="flex items-center justify-between mb-2 px-2 py-1 border border-terminal-border">
        <div className="flex items-center gap-2 md:gap-4 text-xs overflow-x-auto">
          <span className="text-terminal-yellow font-bold shrink-0">AI WARS</span>
          <span className="text-terminal-bright-black shrink-0">|</span>
          <span className="text-terminal-foreground truncate">{game.name}</span>
          <span className="text-terminal-bright-black shrink-0">|</span>
          <span className="text-terminal-cyan shrink-0">Q{game.currentQuarter}/{game.totalQuarters}</span>
          <span className="text-terminal-bright-black shrink-0">|</span>
          <span className={`${statusColor} shrink-0`}>{game.status.toUpperCase()}</span>
        </div>
        <button onClick={() => router.push('/ai-wars')} className="text-terminal-bright-black hover:text-terminal-foreground text-xs shrink-0 ml-2">
          [ESC] Back
        </button>
      </div>

      {/* Game completed banner */}
      {game.status === 'completed' && players.length > 0 && (
        <div className="mb-2">
          <Panel title="FINAL RESULTS" borderStyle="double">
            <div className="text-center space-y-1">
              <div className="text-lg">{players[0]?.playerEmoji}</div>
              <div className="text-terminal-green font-bold text-sm">
                WINNER: {players[0]?.playerName}
              </div>
              <div className="text-terminal-foreground text-xs">
                Score: {players[0]?.playerScore.toFixed(1)} pts
              </div>
            </div>
          </Panel>
        </div>
      )}

      {/* Scoreboard + Quarter Timeline (always visible) */}
      <div className="space-y-2 mb-2">
        <AIWarsScoreboard players={players} />

        <QuarterTimeline
          totalQuarters={game.totalQuarters}
          currentQuarter={game.currentQuarter}
          selectedQuarter={selectedQuarter}
          onSelectQuarter={setSelectedQuarter}
        />
      </div>

      {/* LLM Reasoning */}
      <div className="mb-2">
        <LLMReasoningPanel
          players={players}
          turnLogs={turnLogs}
          selectedQuarter={selectedQuarter}
          selectedPlayer={selectedPlayer}
          onSelectPlayer={setSelectedPlayer}
        />
      </div>

      {/* Charts — full width, always visible on mobile */}
      <div className="space-y-2 mb-2">
        <ScoreChart players={chartPlayers} snapshots={snapshots} />

        <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
          <AIWarsEconomicsChart players={chartPlayers} snapshots={snapshots} metric="gdp" />
          <AIWarsEconomicsChart players={chartPlayers} snapshots={snapshots} metric="inflation" />
          <AIWarsEconomicsChart players={chartPlayers} snapshots={snapshots} metric="unemployment" />
          <AIWarsEconomicsChart players={chartPlayers} snapshots={snapshots} metric="debtToGdp" />
        </div>
      </div>

      {/* Map */}
      <div className="mb-2">
        <MapView players={mapPlayers} currentQuarter={game.currentQuarter} />
      </div>

      {/* Bottom status bar */}
      <div className="mt-2 px-2 py-1 border border-terminal-border text-xs text-terminal-bright-black flex justify-between">
        <span className="truncate">AI Wars Spectator | Click quarters to browse | Click players for reasoning</span>
        <span className="shrink-0 ml-2">{players.length}P | {turnLogs.length}L | {snapshots.length}S</span>
      </div>
    </div>
  )
}
