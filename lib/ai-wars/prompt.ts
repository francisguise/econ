import { PlayerResources, ScoringWeights } from '@/lib/types/game'
import { ministerDefinitions } from '@/lib/assets/minister-roles'

interface PlayerSummary {
  playerId: string
  displayName: string
  provider: string
  score: number
  resources: PlayerResources
}

export function buildSystemPrompt(scoringWeights: ScoringWeights): string {
  // Build minister assignments section
  const ministerSection = Object.entries(ministerDefinitions)
    .map(([role, def]) => {
      const assignments = def.assignments.map(a => {
        const minFocus = a.minFocus ? ` (requires focus ${a.minFocus}+)` : ''
        return `    - "${a.id}": ${a.name} — ${a.description}${minFocus}`
      }).join('\n')
      return `  ${role} (${def.title}):\n${assignments}`
    }).join('\n\n')

  return `You are an AI playing an economics strategy game. You control a nation's economic policy each quarter.

## Scoring Weights
- GDP Growth: ${(scoringWeights.gdpGrowth * 100).toFixed(0)}%
- GDP Per Capita Growth: ${(scoringWeights.gdpPerCapitaGrowth * 100).toFixed(0)}%
- Population Growth: ${(scoringWeights.populationGrowth * 100).toFixed(0)}%
- Stability Score: ${(scoringWeights.stabilityScore * 100).toFixed(0)}%

## Policy Constraints
- Interest Rate: -1% to 20%
- Tax Rate: 15% to 45%
- Total Gov Spending (education + healthcare + infrastructure): max 30% of GDP
- Education Spending: 0-10%
- Healthcare Spending: 0-15%
- Infrastructure Spending: 0-10%
- Tariff Rate: 0% to 25%
- Immigration Policy: "restrictive" | "moderate" | "open"
- QE Stance: "tightening" | "neutral" | "easing"
- Capital Controls: "open" | "moderate" | "strict"
- CBRF Autopilot (cbrfAutopilot): true = central bank sets interest rate via Taylor Rule; false = you set interestRate manually

## Cabinet System
You have 4 ministers. Allocate exactly 10 focus points total, max 4 per minister.
Each minister has an assignment. Some assignments require minimum focus.

${ministerSection}

## Required Response Format
Respond with ONLY a JSON object (no markdown, no explanation outside the JSON):
{
  "reasoning": "Your strategic analysis (1-3 sentences explaining your decisions)",
  "policies": {
    "cabinetAssignment": {
      "warrior": { "focus": <0-4>, "assignment": "<assignment_id>" },
      "mage": { "focus": <0-4>, "assignment": "<assignment_id>" },
      "engineer": { "focus": <0-4>, "assignment": "<assignment_id>" },
      "diplomat": { "focus": <0-4>, "assignment": "<assignment_id>" }
    },
    "interestRate": <number>,
    "cbrfAutopilot": <boolean>,
    "govSpendingEducation": <number>,
    "govSpendingHealthcare": <number>,
    "govSpendingInfrastructure": <number>,
    "taxRate": <number>,
    "immigrationPolicy": "<restrictive|moderate|open>",
    "qeStance": "<tightening|neutral|easing>",
    "tariffs": {},
    "capitalControls": "<open|moderate|strict>",
    "tariffRate": <number>
  }
}`
}

export function buildUserMessage(
  quarterNumber: number,
  totalQuarters: number,
  playerResources: PlayerResources,
  allPlayers: PlayerSummary[],
  currentPlayerId: string,
): string {
  const resourceLines = formatResources(playerResources)

  const playersTable = allPlayers.map(p => {
    const marker = p.playerId === currentPlayerId ? ' (YOU)' : ''
    return `  ${p.displayName}${marker} [${p.provider}]: Score=${p.score.toFixed(1)}, GDP=$${(p.resources.gdp / 1e12).toFixed(3)}T, Inflation=${p.resources.inflation.toFixed(1)}%, Unemployment=${p.resources.unemployment.toFixed(1)}%, Debt/GDP=${p.resources.debtToGdp.toFixed(0)}%, Pop=${(p.resources.population / 1e6).toFixed(1)}M, ExRate=${p.resources.exchangeRate.toFixed(3)}`
  }).join('\n')

  return `Quarter ${quarterNumber} of ${totalQuarters}

YOUR ECONOMY:
${resourceLines}

ALL PLAYERS:
${playersTable}

Respond with your policy choices as JSON.`
}

function formatResources(r: PlayerResources): string {
  return [
    `  GDP: $${(r.gdp / 1e12).toFixed(3)}T`,
    `  GDP Per Capita: $${r.gdpPerCapita.toLocaleString('en-US', { maximumFractionDigits: 0 })}`,
    `  Population: ${(r.population / 1e6).toFixed(1)}M`,
    `  Inflation: ${r.inflation.toFixed(1)}%`,
    `  Interest Rate: ${r.interestRate.toFixed(1)}%`,
    `  Debt/GDP: ${r.debtToGdp.toFixed(0)}%`,
    `  Exchange Rate: ${r.exchangeRate.toFixed(3)}`,
    `  Unemployment: ${r.unemployment.toFixed(1)}%`,
    `  Education Index: ${r.educationIndex.toFixed(1)}`,
    `  Healthcare Index: ${r.healthcareIndex.toFixed(1)}`,
    `  Infrastructure Index: ${r.infrastructureIndex.toFixed(1)}`,
    `  Tax Rate: ${r.taxRate.toFixed(0)}%`,
    `  Potential GDP: $${(r.potentialGdp / 1e12).toFixed(3)}T`,
    `  Trade Balance: ${r.tradeBalance.toFixed(1)}`,
    `  Money Supply Index: ${r.moneySupplyIndex.toFixed(1)}`,
    `  Quality of Life: ${r.qualityOfLife.toFixed(3)}`,
  ].join('\n')
}
