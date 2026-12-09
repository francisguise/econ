import { PlayerResources, PolicyChoices, ScoringWeights } from '@/lib/types/game'
import { CabinetAssignment } from '@/lib/types/cabinet'

export interface AIPersonality {
  stimulateOutputGap: number
  stabilizeInflation: number
  stabilizeDebt: number
  protectTradeBalance: number
  spendingBias: 'education' | 'healthcare' | 'infrastructure'
  immigrationBias: 'restrictive' | 'moderate' | 'open'
  startingPolicies: {
    taxRate: number
    edu: number; health: number; infra: number
    immigration: 'restrictive' | 'moderate' | 'open'
    tariffRate: number
  }
}

export const AI_PERSONALITIES: Record<string, AIPersonality> = {
  growth: {
    stimulateOutputGap: -0.01,
    stabilizeInflation: 5,
    stabilizeDebt: 110,
    protectTradeBalance: -5,
    spendingBias: 'infrastructure',
    immigrationBias: 'open',
    startingPolicies: { taxRate: 25, edu: 4, health: 5, infra: 6, immigration: 'moderate', tariffRate: 3 },
  },
  stability: {
    stimulateOutputGap: -0.05,
    stabilizeInflation: 3,
    stabilizeDebt: 90,
    protectTradeBalance: -5,
    spendingBias: 'healthcare',
    immigrationBias: 'moderate',
    startingPolicies: { taxRate: 30, edu: 4, health: 7, infra: 4, immigration: 'moderate', tariffRate: 5 },
  },
  trade: {
    stimulateOutputGap: -0.03,
    stabilizeInflation: 4,
    stabilizeDebt: 100,
    protectTradeBalance: -3,
    spendingBias: 'education',
    immigrationBias: 'moderate',
    startingPolicies: { taxRate: 28, edu: 4, health: 5, infra: 6, immigration: 'moderate', tariffRate: 8 },
  },
}

export type MacroStance = 'STIMULATE' | 'STABILIZE' | 'PROTECT' | 'GROW'

export function nudge(current: number, target: number, step: number): number {
  if (current < target) return Math.min(current + step, target)
  if (current > target) return Math.max(current - step, target)
  return current
}

export const ORDERED_IMMIGRATION = ['restrictive', 'moderate', 'open'] as const
export const ORDERED_CONTROLS = ['open', 'moderate', 'strict'] as const
export const ORDERED_QE = ['tightening', 'neutral', 'easing'] as const

export function stepCategorical<T extends string>(current: T, target: T, ordered: readonly T[]): T {
  const ci = ordered.indexOf(current)
  const ti = ordered.indexOf(target)
  if (ci === ti || ci === -1 || ti === -1) return current
  return ordered[ci + (ti > ci ? 1 : -1)]
}

export interface AIPolicyInput {
  resources: PlayerResources
  policies: PolicyChoices
  aiStrategy: string
}

export function makeAIPolicies(player: AIPolicyInput, _quarter: number, scoringWeights: ScoringWeights): PolicyChoices {
  const r = player.resources
  const p = player.policies
  const personality = AI_PERSONALITIES[player.aiStrategy] || AI_PERSONALITIES.growth

  // --- Phase 1: Diagnose ---
  const outputGap = (r.gdp - r.potentialGdp) / r.potentialGdp
  const indices = { education: r.educationIndex, healthcare: r.healthcareIndex, infrastructure: r.infrastructureIndex }
  const lowestIndex = (Object.keys(indices) as (keyof typeof indices)[])
    .reduce((a, b) => indices[a] <= indices[b] ? a : b)

  // --- Phase 2: Choose Macro Stance ---
  let stance: MacroStance = 'GROW'
  if (r.inflation > personality.stabilizeInflation || r.debtToGdp > personality.stabilizeDebt) {
    stance = 'STABILIZE'
  } else if (r.exchangeRate < 0.8 || r.tradeBalance < personality.protectTradeBalance) {
    stance = 'PROTECT'
  } else if (outputGap < personality.stimulateOutputGap || r.unemployment > 7) {
    stance = 'STIMULATE'
  }

  // --- Phase 3: Set All Policies from Stance ---

  // Fiscal policy
  const fiscalTargets: Record<MacroStance, { tax: number; total: number }> = {
    STIMULATE: { tax: 23, total: 18 },
    STABILIZE: { tax: 33, total: 12 },
    PROTECT:   { tax: 28, total: 15 },
    GROW:      { tax: 26, total: 16 },
  }
  const ft = fiscalTargets[stance]
  const taxRate = nudge(p.taxRate, ft.tax, 2)

  // Spending allocation weighted toward lowest index + personality bias
  const biasWeight: Record<string, Record<string, number>> = {
    education:      { education: 3, healthcare: 1, infrastructure: 1 },
    healthcare:     { education: 1, healthcare: 3, infrastructure: 1 },
    infrastructure: { education: 1, healthcare: 1, infrastructure: 3 },
  }
  const lowestWeight: Record<string, number> = { education: 0, healthcare: 0, infrastructure: 0 }
  lowestWeight[lowestIndex] = 2
  const weights = {
    education: (biasWeight[personality.spendingBias]?.education ?? 1) + lowestWeight.education,
    healthcare: (biasWeight[personality.spendingBias]?.healthcare ?? 1) + lowestWeight.healthcare,
    infrastructure: (biasWeight[personality.spendingBias]?.infrastructure ?? 1) + lowestWeight.infrastructure,
  }
  const totalWeight = weights.education + weights.healthcare + weights.infrastructure
  const targetEdu = Math.round(ft.total * weights.education / totalWeight)
  const targetHealth = Math.round(ft.total * weights.healthcare / totalWeight)
  const targetInfra = ft.total - targetEdu - targetHealth

  const govSpendingEducation = nudge(p.govSpendingEducation, targetEdu, 1)
  const govSpendingHealthcare = nudge(p.govSpendingHealthcare, targetHealth, 1)
  const govSpendingInfrastructure = nudge(p.govSpendingInfrastructure, targetInfra, 1)

  // Debt guard-rail
  const finalTax = r.debtToGdp > 110
    ? Math.max(taxRate, govSpendingEducation + govSpendingHealthcare + govSpendingInfrastructure)
    : taxRate

  // Cabinet assignment
  const cabinetFocus: Record<MacroStance, [number, number, number, number]> = {
    STIMULATE: [1, 2, 4, 3],
    STABILIZE: [2, 4, 2, 2],
    PROTECT:   [3, 2, 2, 3],
    GROW:      [2, 3, 3, 2],
  }
  const [wFocus, mFocus, eFocus, dFocus] = cabinetFocus[stance]

  // Minister assignments
  const engineerMap: Record<string, string> = {
    education: 'education_reform',
    healthcare: 'healthcare_system',
    infrastructure: 'infrastructure',
  }
  const allAbove70 = r.educationIndex > 70 && r.healthcareIndex > 70 && r.infrastructureIndex > 70
  const engineerAssignment = allAbove70 ? 'infrastructure' : (engineerMap[lowestIndex] || 'infrastructure')
  const mageAssignment = mFocus >= 3 ? 'inflation_targeting' : 'interest_rate_control'
  const diplomatAssignment = scoringWeights.populationGrowth >= 0.2 ? 'immigration_policy' : 'trade_negotiations'
  const warriorAssignment = stance === 'PROTECT' ? 'currency_defense' : 'tariff_management'

  const cabinetAssignment: CabinetAssignment = {
    warrior:  { focus: wFocus, assignment: warriorAssignment },
    mage:     { focus: mFocus, assignment: mageAssignment },
    engineer: { focus: eFocus, assignment: engineerAssignment },
    diplomat: { focus: dFocus, assignment: diplomatAssignment },
  }

  // Monetary / Trade / Migration
  const stanceMon: Record<MacroStance, { qe: 'tightening' | 'neutral' | 'easing'; controls: 'open' | 'moderate' | 'strict'; imm: 'restrictive' | 'moderate' | 'open'; tariffTarget: number }> = {
    STIMULATE: { qe: 'easing',     controls: 'open',     imm: 'open',        tariffTarget: 3 },
    STABILIZE: { qe: 'tightening', controls: 'moderate', imm: 'moderate',    tariffTarget: 5 },
    PROTECT:   { qe: 'neutral',    controls: 'strict',   imm: 'restrictive', tariffTarget: Math.min(25, p.tariffRate + 2) },
    GROW:      { qe: 'neutral',    controls: 'open',     imm: 'open',        tariffTarget: 5 },
  }
  const sm = stanceMon[stance]

  // Immigration: scoring-aware override for STIMULATE and GROW
  let immTarget = sm.imm
  if (stance === 'STIMULATE' || stance === 'GROW') {
    if (scoringWeights.populationGrowth >= 0.3) immTarget = 'open'
    else if (scoringWeights.populationGrowth >= 0.15) immTarget = 'moderate'
    else immTarget = personality.immigrationBias
  }
  if (r.unemployment > 8) immTarget = 'restrictive'

  const qeStance = stepCategorical(p.qeStance, sm.qe, ORDERED_QE)
  const capitalControls = stepCategorical(p.capitalControls, sm.controls, ORDERED_CONTROLS)
  const immigrationPolicy = stepCategorical(p.immigrationPolicy, immTarget, ORDERED_IMMIGRATION)
  const tariffRate = nudge(p.tariffRate, sm.tariffTarget, 2)

  return {
    ...p,
    cabinetAssignment,
    cbrfAutopilot: true,
    taxRate: finalTax,
    govSpendingEducation,
    govSpendingHealthcare,
    govSpendingInfrastructure,
    immigrationPolicy,
    qeStance,
    capitalControls,
    tariffRate,
  }
}
