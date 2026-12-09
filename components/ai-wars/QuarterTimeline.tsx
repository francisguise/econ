'use client'

import { Panel } from '@/components/tui/Panel'

interface QuarterTimelineProps {
  totalQuarters: number
  currentQuarter: number
  selectedQuarter: number
  onSelectQuarter: (q: number) => void
}

export function QuarterTimeline({
  totalQuarters,
  currentQuarter,
  selectedQuarter,
  onSelectQuarter,
}: QuarterTimelineProps) {
  return (
    <Panel title="QUARTERS">
      <div className="flex flex-wrap gap-1">
        {Array.from({ length: totalQuarters }, (_, i) => i + 1).map(q => {
          const isResolved = q < currentQuarter
          const isCurrent = q === currentQuarter
          const isFuture = q > currentQuarter
          const isSelected = q === selectedQuarter

          return (
            <button
              key={q}
              onClick={() => !isFuture && onSelectQuarter(q)}
              disabled={isFuture}
              className={`w-8 h-6 text-xs border ${
                isSelected
                  ? 'border-terminal-green bg-terminal-green text-terminal-background font-bold'
                  : isCurrent
                  ? 'border-terminal-yellow text-terminal-yellow'
                  : isResolved
                  ? 'border-terminal-border text-terminal-foreground hover:border-terminal-bright-black'
                  : 'border-terminal-border text-terminal-bright-black opacity-30'
              }`}
            >
              {q}
            </button>
          )
        })}
      </div>
    </Panel>
  )
}
