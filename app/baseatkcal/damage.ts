export const BASE_CRIT_MULTIPLIER = 1.5 // Assume 150% base crit damage (Adjust if known)
const MAX_CRIT_RATE_PCT = 100

export interface HitStats {
  totalAttack: number
  critRate: number
  critDmgBonus: number
  allDmg: number
}

export interface TargetInput {
  defense: string
  level: string
}

// Average damage output, before mitigation
export const calculateAverageDamageOutput = ({ totalAttack, critRate, critDmgBonus, allDmg }: HitStats): number => {
  const cr = Math.min(critRate, MAX_CRIT_RATE_PCT) / 100
  const nonCritDamage = totalAttack * (1 - cr)
  const critDamage = totalAttack * (BASE_CRIT_MULTIPLIER + critDmgBonus / 100) * cr // Add bonus CD to base multiplier

  return (nonCritDamage + critDamage) * (1 + allDmg / 100)
}

// Final damage, after mitigation. A blank target field gives no figure; a typed 0 counts as filled in.
export const calculateFinalDamage = (avgDamageOutput: number, mitigationFactor: number, target: TargetInput): number | null => {
  if (target.defense === "" || target.level === "") return null

  return avgDamageOutput * (1 - mitigationFactor)
}
