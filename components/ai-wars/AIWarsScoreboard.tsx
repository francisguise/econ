'use client'

import { Panel } from '@/components/tui/Panel'
import { GamePlayer } from '@/lib/types/game'

interface AIWarsScoreboardProps {
  players: GamePlayer[]
}

export function AIWarsScoreboard({ players }: AIWarsScoreboardProps) {
  const sorted = [...players].sort((a, b) => b.playerScore - a.playerScore)

  return (
    <Panel title="SCOREBOARD">
      <div className="space-y-1 text-xs">
        <div className="flex gap-2 text-terminal-bright-black border-b border-terminal-border pb-1 mb-1">
          <span className="w-6">#</span>
          <span className="w-6"></span>
          <span className="flex-1">Player</span>
          <span className="w-16 text-right">Score</span>
          <span className="w-20 text-right">GDP</span>
          <span className="w-14 text-right">Infl%</span>
          <span className="w-14 text-right">Debt%</span>
        </div>
        {sorted.map((p, i) => (
          <div
            key={p.id}
            className={`flex gap-2 ${i === 0 ? 'text-terminal-green font-bold' : 'text-terminal-foreground'}`}
          >
            <span className="w-6">{i + 1}.</span>
            <span className="w-6">{p.playerEmoji}</span>
            <span className="flex-1 truncate">{p.playerName}</span>
            <span className="w-16 text-right">{p.playerScore.toFixed(1)}</span>
            <span className="w-20 text-right">${(p.playerResources.gdp / 1e12).toFixed(3)}T</span>
            <span className={`w-14 text-right ${p.playerResources.inflation > 5 ? 'text-terminal-red' : ''}`}>
              {p.playerResources.inflation.toFixed(1)}
            </span>
            <span className={`w-14 text-right ${p.playerResources.debtToGdp > 100 ? 'text-terminal-yellow' : ''}`}>
              {p.playerResources.debtToGdp.toFixed(0)}
            </span>
          </div>
        ))}
      </div>
    </Panel>
  )
}
