'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { Panel } from '@/components/tui/Panel'
import { LLM_ROSTER, LLMPlayerConfig, LLMProvider } from '@/lib/types/ai-wars'
import { ScoringPreset } from '@/lib/types/game'

export function AIWarsCreateForm() {
  const router = useRouter()
  const [name, setName] = useState('')
  const [selectedPlayers, setSelectedPlayers] = useState<LLMPlayerConfig[]>([])
  const [scoringPreset, setScoringPreset] = useState<ScoringPreset>('balanced_growth')
  const [totalQuarters, setTotalQuarters] = useState(20)
  const [autoAdvanceDelayMs, setAutoAdvanceDelayMs] = useState(3000)
  const [creating, setCreating] = useState(false)
  const [error, setError] = useState('')
  const [availableProviders, setAvailableProviders] = useState<Record<LLMProvider, boolean>>({} as Record<LLMProvider, boolean>)
  const [userApiKeys, setUserApiKeys] = useState<Partial<Record<LLMProvider, string>>>({})

  useEffect(() => {
    fetch('/api/ai-wars/providers')
      .then(r => r.json())
      .then(setAvailableProviders)
      .catch(() => {})
  }, [])

  function togglePlayer(config: LLMPlayerConfig) {
    setSelectedPlayers(prev => {
      const exists = prev.find(p => p.model === config.model && p.provider === config.provider)
      if (exists) return prev.filter(p => !(p.model === config.model && p.provider === config.provider))
      if (prev.length >= 6) return prev
      return [...prev, config]
    })
  }

  function hasKey(provider: LLMProvider): boolean {
    return availableProviders[provider] || !!userApiKeys[provider]
  }

  async function handleCreate() {
    if (!name.trim()) {
      setError('Game name is required')
      return
    }
    if (selectedPlayers.length < 2) {
      setError('Select at least 2 LLM players')
      return
    }

    setCreating(true)
    setError('')

    try {
      const res = await fetch('/api/ai-wars/create', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: name.trim(),
          players: selectedPlayers,
          totalQuarters,
          scoringPreset,
          autoAdvanceDelayMs,
          userApiKeys: Object.keys(userApiKeys).length > 0 ? userApiKeys : undefined,
        }),
      })

      if (!res.ok) {
        const data = await res.json()
        throw new Error(data.error || 'Failed to create game')
      }

      const { gameId } = await res.json()
      router.push(`/ai-wars/${gameId}`)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create game')
      setCreating(false)
    }
  }

  return (
    <Panel title="CREATE AI WARS GAME" borderStyle="double">
      <div className="space-y-3 text-sm">
        {error && (
          <div className="text-terminal-red text-xs border border-terminal-red px-2 py-1">
            {error}
          </div>
        )}

        <div>
          <label className="text-terminal-cyan text-xs block mb-1">Game Name:</label>
          <input
            type="text"
            value={name}
            onChange={e => setName(e.target.value)}
            placeholder="e.g. Battle of the LLMs"
            className="w-full bg-terminal-background border border-terminal-border text-terminal-foreground px-3 py-2 text-sm"
          />
        </div>

        <div>
          <label className="text-terminal-cyan text-xs block mb-1">
            Select LLM Players ({selectedPlayers.length}/6):
          </label>
          <div className="space-y-1">
            {LLM_ROSTER.map(config => {
              const isSelected = selectedPlayers.some(p => p.model === config.model && p.provider === config.provider)
              const keyAvailable = hasKey(config.provider)

              return (
                <div key={`${config.provider}-${config.model}`} className="flex items-center gap-2">
                  <button
                    onClick={() => keyAvailable && togglePlayer(config)}
                    disabled={!keyAvailable && !isSelected}
                    className={`flex-1 text-left px-3 py-1 border text-xs ${
                      isSelected
                        ? 'border-terminal-green bg-terminal-bright-black text-terminal-green'
                        : keyAvailable
                        ? 'border-terminal-border text-terminal-foreground hover:border-terminal-bright-black'
                        : 'border-terminal-border text-terminal-bright-black opacity-50'
                    }`}
                  >
                    {config.emoji} {config.displayName}
                    <span className="text-terminal-bright-black ml-2">({config.provider})</span>
                    {isSelected && <span className="text-terminal-green ml-2">[SELECTED]</span>}
                    {!keyAvailable && <span className="text-terminal-red ml-2">[NO KEY]</span>}
                  </button>
                  {!availableProviders[config.provider] && (
                    <input
                      type="password"
                      placeholder={`${config.provider} API key`}
                      value={userApiKeys[config.provider] || ''}
                      onChange={e => setUserApiKeys(prev => ({ ...prev, [config.provider]: e.target.value || undefined }))}
                      className="w-48 bg-terminal-background border border-terminal-border text-terminal-foreground px-2 py-1 text-xs"
                    />
                  )}
                </div>
              )
            })}
          </div>
        </div>

        <div className="grid grid-cols-3 gap-3">
          <div>
            <label className="text-terminal-cyan text-xs block mb-1">Scoring:</label>
            <select
              value={scoringPreset}
              onChange={e => setScoringPreset(e.target.value as ScoringPreset)}
              className="w-full bg-terminal-background border border-terminal-border text-terminal-foreground px-2 py-2 text-xs"
            >
              <option value="balanced_growth">Balanced Growth</option>
              <option value="pure_prosperity">Pure Prosperity</option>
              <option value="population_power">Population Power</option>
              <option value="economic_powerhouse">Economic Powerhouse</option>
              <option value="stability_doctrine">Stability Doctrine</option>
            </select>
          </div>
          <div>
            <label className="text-terminal-cyan text-xs block mb-1">Quarters:</label>
            <select
              value={totalQuarters}
              onChange={e => setTotalQuarters(parseInt(e.target.value))}
              className="w-full bg-terminal-background border border-terminal-border text-terminal-foreground px-2 py-2 text-xs"
            >
              <option value={4}>4 (quick)</option>
              <option value={12}>12 (3 years)</option>
              <option value={20}>20 (5 years)</option>
              <option value={40}>40 (10 years)</option>
            </select>
          </div>
          <div>
            <label className="text-terminal-cyan text-xs block mb-1">Pace (delay):</label>
            <select
              value={autoAdvanceDelayMs}
              onChange={e => setAutoAdvanceDelayMs(parseInt(e.target.value))}
              className="w-full bg-terminal-background border border-terminal-border text-terminal-foreground px-2 py-2 text-xs"
            >
              <option value={1000}>1s (fast)</option>
              <option value={3000}>3s (normal)</option>
              <option value={5000}>5s (slow)</option>
              <option value={10000}>10s (relaxed)</option>
            </select>
          </div>
        </div>

        <div className="flex gap-2 pt-2">
          <button
            onClick={handleCreate}
            disabled={creating || selectedPlayers.length < 2}
            className="px-4 py-2 bg-terminal-green text-terminal-background font-bold text-sm disabled:opacity-50"
          >
            {creating ? 'Creating...' : 'Launch AI Wars'}
          </button>
        </div>
      </div>
    </Panel>
  )
}
