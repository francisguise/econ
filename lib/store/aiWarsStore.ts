import { create } from 'zustand'
import { Game, GamePlayer, QuarterSnapshot } from '@/lib/types/game'
import { LLMTurnLog } from '@/lib/types/ai-wars'

interface AIWarsStore {
  game: Game | null
  players: GamePlayer[]
  snapshots: QuarterSnapshot[]
  turnLogs: LLMTurnLog[]
  selectedQuarter: number
  selectedPlayer: string | null

  setGameData: (data: {
    game: Game
    players: GamePlayer[]
    snapshots: QuarterSnapshot[]
    turnLogs: LLMTurnLog[]
  }) => void
  addTurnLog: (log: LLMTurnLog) => void
  updatePlayers: (players: GamePlayer[]) => void
  updateGame: (game: Game) => void
  addSnapshots: (snapshots: QuarterSnapshot[]) => void
  setSelectedQuarter: (q: number) => void
  setSelectedPlayer: (id: string | null) => void
  reset: () => void
}

export const useAIWarsStore = create<AIWarsStore>((set, get) => ({
  game: null,
  players: [],
  snapshots: [],
  turnLogs: [],
  selectedQuarter: 1,
  selectedPlayer: null,

  setGameData: ({ game, players, snapshots, turnLogs }) => {
    const state = get()
    set({
      game,
      players,
      snapshots,
      turnLogs,
      selectedPlayer: state.selectedPlayer || (players.length > 0 ? players[0].userId : null),
      selectedQuarter: game.currentQuarter || 1,
    })
  },

  addTurnLog: (log) => set(state => ({
    turnLogs: [...state.turnLogs, log],
  })),

  updatePlayers: (players) => set({ players }),

  updateGame: (game) => set(state => ({
    game,
    selectedQuarter: game.currentQuarter || state.selectedQuarter,
  })),

  addSnapshots: (newSnapshots) => set(state => {
    const existingIds = new Set(state.snapshots.map(s => s.id))
    const unique = newSnapshots.filter(s => !existingIds.has(s.id))
    return { snapshots: [...state.snapshots, ...unique] }
  }),

  setSelectedQuarter: (q) => set({ selectedQuarter: q }),
  setSelectedPlayer: (id) => set({ selectedPlayer: id }),

  reset: () => set({
    game: null,
    players: [],
    snapshots: [],
    turnLogs: [],
    selectedQuarter: 1,
    selectedPlayer: null,
  }),
}))
