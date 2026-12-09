'use client'

import { Panel } from '@/components/tui/Panel'
import { GamePlayer, PolicyChoices } from '@/lib/types/game'
import { LLMTurnLog } from '@/lib/types/ai-wars'

interface LLMReasoningPanelProps {
  players: GamePlayer[]
  turnLogs: LLMTurnLog[]
  selectedQuarter: number
  selectedPlayer: string | null
  onSelectPlayer: (id: string) => void
}

export function LLMReasoningPanel({
  players,
  turnLogs,
  selectedQuarter,
  selectedPlayer,
  onSelectPlayer,
}: LLMReasoningPanelProps) {
  const quarterLogs = turnLogs.filter(l => l.quarterNumber === selectedQuarter)
  const selectedLog = quarterLogs.find(l => l.playerId === selectedPlayer)

  return (
    <Panel title={`LLM REASONING — Q${selectedQuarter}`}>
      <div className="space-y-2">
        {/* Player tabs */}
        <div className="flex flex-wrap gap-1">
          {players.map(p => {
            const log = quarterLogs.find(l => l.playerId === p.userId)
            const isSelected = p.userId === selectedPlayer
            return (
              <button
                key={p.userId}
                onClick={() => onSelectPlayer(p.userId)}
                className={`px-2 py-1 text-xs border ${
                  isSelected
                    ? 'border-terminal-green bg-terminal-bright-black text-terminal-green'
                    : 'border-terminal-border text-terminal-bright-black hover:text-terminal-foreground'
                }`}
              >
                {p.playerEmoji} {p.playerName}
                {log?.fallbackUsed && <span className="text-terminal-yellow ml-1">[FB]</span>}
              </button>
            )
          })}
        </div>

        {/* Selected player's reasoning */}
        {selectedLog ? (
          <div className="text-xs space-y-2">
            <div className="text-terminal-foreground whitespace-pre-wrap border border-terminal-border p-2">
              {selectedLog.reasoning || '(no reasoning provided)'}
            </div>

            {selectedLog.policiesChosen && (
              <div className="text-terminal-bright-black">
                <PolicySummary policies={selectedLog.policiesChosen} />
              </div>
            )}

            <div className="flex gap-4 text-terminal-bright-black">
              {selectedLog.latencyMs != null && (
                <span>Latency: {(selectedLog.latencyMs / 1000).toFixed(1)}s</span>
              )}
              {selectedLog.promptTokens != null && selectedLog.completionTokens != null && (
                <span>Tokens: {selectedLog.promptTokens + selectedLog.completionTokens}</span>
              )}
              <span>Provider: {selectedLog.provider}</span>
              {selectedLog.fallbackUsed && (
                <span className="text-terminal-yellow">FALLBACK USED</span>
              )}
            </div>

            {selectedLog.errorMessage && (
              <div className="text-terminal-red text-xs border border-terminal-red p-1">
                Error: {selectedLog.errorMessage}
              </div>
            )}
          </div>
        ) : (
          <div className="text-terminal-bright-black text-xs py-4 text-center">
            {quarterLogs.length === 0 ? 'Waiting for this quarter to resolve...' : 'Select a player to view reasoning'}
          </div>
        )}
      </div>
    </Panel>
  )
}

function PolicySummary({ policies }: { policies: PolicyChoices }) {
  return (
    <div className="grid grid-cols-2 gap-x-4 gap-y-0.5 text-xs">
      <span>Tax: {policies.taxRate}%</span>
      <span>Interest: {policies.interestRate?.toFixed(1)}%{policies.cbrfAutopilot ? ' (auto)' : ''}</span>
      <span>Edu: {policies.govSpendingEducation}% | Health: {policies.govSpendingHealthcare}% | Infra: {policies.govSpendingInfrastructure}%</span>
      <span>Tariff: {policies.tariffRate}%</span>
      <span>Immigration: {policies.immigrationPolicy}</span>
      <span>QE: {policies.qeStance} | Capital: {policies.capitalControls}</span>
    </div>
  )
}
