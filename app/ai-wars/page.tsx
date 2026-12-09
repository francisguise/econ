'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { Panel } from '@/components/tui/Panel'
import { AIWarsCreateForm } from '@/components/ai-wars/AIWarsCreateForm'

interface AIWarsGame {
  id: string
  name: string
  status: string
  current_quarter: number
  total_quarters: number
  created_at: string
  game_players: Array<{ player_name: string; player_emoji: string; player_score: number }>
}

export default function AIWarsLobbyPage() {
  const router = useRouter()
  const [games, setGames] = useState<AIWarsGame[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    async function loadGames() {
      try {
        const res = await fetch('/api/ai-wars/list', { cache: 'no-store' })
        if (res.ok) {
          setGames(await res.json())
        }
      } catch { /* ignore */ }
      setLoading(false)
    }
    loadGames()
  }, [])

  return (
    <div className="min-h-screen p-4 max-w-4xl mx-auto">
      <div className="text-center mb-6">
        <pre className="text-terminal-yellow text-xs leading-tight inline-block text-left">
{`╔══════════════════════════════════════╗
║        AI WARS                       ║
║        LLM vs LLM Spectator Games   ║
╚══════════════════════════════════════╝`}
        </pre>
      </div>

      <div className="mb-4">
        <button
          onClick={() => router.push('/')}
          className="text-terminal-bright-black hover:text-terminal-foreground text-xs"
        >
          &larr; Back to Main Menu
        </button>
      </div>

      <div className="space-y-4">
        <AIWarsCreateForm />

        <Panel title="RECENT AI WARS GAMES">
          {loading ? (
            <div className="text-terminal-bright-black text-xs text-center py-4">Loading...</div>
          ) : games.length === 0 ? (
            <div className="text-terminal-bright-black text-xs text-center py-4">
              No AI Wars games yet. Create one above!
            </div>
          ) : (
            <div className="space-y-1">
              {games.map(game => (
                <button
                  key={game.id}
                  onClick={() => router.push(`/ai-wars/${game.id}`)}
                  className="w-full text-left px-3 py-2 border border-terminal-border hover:border-terminal-bright-black text-xs flex items-center gap-3"
                >
                  <span className={`w-16 ${game.status === 'active' ? 'text-terminal-green' : 'text-terminal-bright-black'}`}>
                    [{game.status.toUpperCase()}]
                  </span>
                  <span className="flex-1 text-terminal-foreground">{game.name}</span>
                  <span className="text-terminal-bright-black">
                    Q{game.current_quarter}/{game.total_quarters}
                  </span>
                  <span className="text-terminal-bright-black">
                    {game.game_players?.map(p => p.player_emoji).join(' ')}
                  </span>
                </button>
              ))}
            </div>
          )}
        </Panel>
      </div>
    </div>
  )
}
