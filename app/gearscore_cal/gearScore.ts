export const W_GEAR_SCORES = [
  0, 217, 221, 229, 234, 240, 246, 257, 263, 268, 274, 280, 286, 246, 251, 257, 263, 268, 274, 286, 291, 297, 303, 308,
  314,
]

export const OH_GEAR_SCORES = [
  0, 46, 47, 48, 49, 51, 52, 54, 55, 57, 58, 59, 60, 52, 53, 54, 55, 57, 58, 60, 61, 62, 63, 64, 65,
]

export const HEAD_GEAR_SCORES = [
  0, 123, 129, 132, 136, 139, 142, 149, 152, 155, 158, 162, 165, 142, 146, 149, 152, 155, 158, 165, 169, 172, 175, 178,
  182,
]

export const CHEST_GEAR_SCORES = [
  0, 171, 176, 180, 185, 189, 194, 203, 207, 212, 216, 221, 225, 194, 198, 203, 207, 212, 216, 225, 230, 234, 239, 243,
  248,
]

export const PANTS_GEAR_SCORES = [
  0, 171, 176, 180, 185, 189, 194, 203, 207, 212, 216, 221, 225, 194, 198, 203, 207, 212, 216, 225, 230, 234, 239, 243,
  248,
]

export const BOOTS_GEAR_SCORES = [
  0, 114, 117, 120, 123, 126, 129, 135, 138, 141, 144, 147, 150, 129, 132, 135, 138, 141, 144, 150, 153, 156, 159, 162,
  165,
]

export const GLOVES_GEAR_SCORES = [
  0, 91, 94, 96, 99, 101, 103, 108, 111, 113, 115, 118, 120, 103, 106, 108, 111, 113, 115, 120, 123, 125, 127, 130, 132,
]

export const SHOULDER_GEAR_SCORES = [
  0, 91, 94, 96, 99, 101, 103, 108, 111, 113, 115, 118, 120, 103, 106, 108, 111, 113, 115, 120, 123, 125, 127, 130, 132,
]

export const BELT_GEAR_SCORES = [
  0, 114, 117, 120, 123, 126, 129, 135, 138, 141, 144, 147, 150, 129, 132, 135, 138, 141, 144, 150, 153, 156, 159, 162,
  165,
]

export interface GearSelection {
  gearRank: string
  fortRank: string
  fortLevel: string
}

const GEAR_RANK_A = 1
const GEAR_RANK_S = 2
const FORT_RANK_LEGENDARY = 1
const FORT_RANK_MYSTIC = 2
const MIN_FORT_LEVEL = 1
const MAX_FORT_LEVEL = 6
const S_GEAR_OFFSET = 12
const MYSTIC_OFFSET = 6

export function calculateGearScore(table: readonly number[], selection: GearSelection): number {
  const gear = Number.parseInt(selection.gearRank)
  const fort = Number.parseInt(selection.fortRank)
  const level = Number.parseInt(selection.fortLevel)

  const isValidGear = gear === GEAR_RANK_A || gear === GEAR_RANK_S
  const isValidFort = fort === FORT_RANK_LEGENDARY || fort === FORT_RANK_MYSTIC
  const isValidLevel = level >= MIN_FORT_LEVEL && level <= MAX_FORT_LEVEL
  if (!isValidGear || !isValidFort || !isValidLevel) return 0

  const index =
    level +
    (gear === GEAR_RANK_S ? S_GEAR_OFFSET : 0) +
    (fort === FORT_RANK_LEGENDARY ? 0 : MYSTIC_OFFSET)
  return table[index] ?? 0
}
