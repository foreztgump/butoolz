import {
  calculateGearScore,
  W_GEAR_SCORES,
  OH_GEAR_SCORES,
  HEAD_GEAR_SCORES,
  CHEST_GEAR_SCORES,
  PANTS_GEAR_SCORES,
  BOOTS_GEAR_SCORES,
  GLOVES_GEAR_SCORES,
  SHOULDER_GEAR_SCORES,
  BELT_GEAR_SCORES,
  type GearSelection,
} from './gearScore'

const ALL_TABLES = [
  W_GEAR_SCORES,
  OH_GEAR_SCORES,
  HEAD_GEAR_SCORES,
  CHEST_GEAR_SCORES,
  PANTS_GEAR_SCORES,
  BOOTS_GEAR_SCORES,
  GLOVES_GEAR_SCORES,
  SHOULDER_GEAR_SCORES,
  BELT_GEAR_SCORES,
]

/** Every complete selection the page's selects can produce. */
const COMPLETE_SELECTIONS: GearSelection[] = ['1', '2'].flatMap((gearRank) =>
  ['1', '2'].flatMap((fortRank) =>
    ['1', '2', '3', '4', '5', '6'].map((fortLevel) => ({ gearRank, fortRank, fortLevel })),
  ),
)

/** The score the old inline formula gave for a complete selection. */
function oldScore(table: number[], selection: GearSelection): number {
  const gear = Number.parseInt(selection.gearRank)
  const fort = Number.parseInt(selection.fortRank)
  const level = Number.parseInt(selection.fortLevel)
  if (gear === 1) {
    return fort === 1 ? table[level] : table[level + 6]
  }
  return fort === 1 ? table[level + 12] : table[level + 18]
}

describe('calculateGearScore', () => {
  it('returns 0 for every unset field in every table', () => {
    const unsetSelections: GearSelection[] = [
      { gearRank: '0', fortRank: '1', fortLevel: '1' },
      { gearRank: '1', fortRank: '0', fortLevel: '1' },
      { gearRank: '1', fortRank: '1', fortLevel: '0' },
      { gearRank: '0', fortRank: '0', fortLevel: '0' },
    ]

    for (const table of ALL_TABLES) {
      for (const selection of unsetSelections) {
        expect(calculateGearScore(table, selection)).toBe(0)
      }
    }
  })

  it('returns 0 for every incomplete selection', () => {
    for (const table of ALL_TABLES) {
      for (const { gearRank, fortRank } of COMPLETE_SELECTIONS) {
        expect(calculateGearScore(table, { gearRank, fortRank, fortLevel: '0' })).toBe(0)
        expect(calculateGearScore(table, { gearRank, fortRank: '0', fortLevel: '1' })).toBe(0)
        expect(calculateGearScore(table, { gearRank: '0', fortRank, fortLevel: '1' })).toBe(0)
      }
    }
  })

  it('matches the old formula for all 24 complete selections in all nine tables', () => {
    for (const table of ALL_TABLES) {
      for (const selection of COMPLETE_SELECTIONS) {
        expect(calculateGearScore(table, selection)).toBe(oldScore(table, selection))
      }
    }
  })

  it('scores Weapon A gear, Legendary, +0 as 217', () => {
    const selection: GearSelection = { gearRank: '1', fortRank: '1', fortLevel: '1' }

    expect(calculateGearScore(W_GEAR_SCORES, selection)).toBe(217)
  })

  it('returns 0 for values outside the selects', () => {
    expect(calculateGearScore(W_GEAR_SCORES, { gearRank: '', fortRank: '1', fortLevel: '1' })).toBe(0)
    expect(calculateGearScore(W_GEAR_SCORES, { gearRank: '1', fortRank: '3', fortLevel: '1' })).toBe(0)
    expect(calculateGearScore(W_GEAR_SCORES, { gearRank: '1', fortRank: '1', fortLevel: '7' })).toBe(0)
  })
})
