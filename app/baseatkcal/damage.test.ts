import { calculateAverageDamageOutput, calculateFinalDamage } from './damage'

const HIT = { totalAttack: 1000, critRate: 100, critDmgBonus: 50, allDmg: 10 }

describe('calculateAverageDamageOutput', () => {
  it('applies crit rate, crit damage bonus and all damage', () => {
    const stats = { ...HIT, critRate: 50 }

    const damage = calculateAverageDamageOutput(stats)

    expect(damage).toBeCloseTo(1650)
  })

  it('treats a crit rate above 100% as 100%', () => {
    const stats = { ...HIT, critRate: 150 }

    const damage = calculateAverageDamageOutput(stats)

    expect(damage).toBeCloseTo(2200)
  })
})

describe('calculateFinalDamage', () => {
  it('reduces the average damage by the target mitigation', () => {
    const target = { defense: '5000', level: '45' }

    const damage = calculateFinalDamage(2000, 0.25, target)

    expect(damage).toBe(1500)
  })

  it.each([
    ['defense', { defense: '', level: '45' }],
    ['level', { defense: '5000', level: '' }],
    ['defense and level', { defense: '', level: '' }],
  ])('gives no damage figure while target %s is blank', (_blank, target) => {
    const damage = calculateFinalDamage(2000, 0, target)

    expect(damage).toBeNull()
  })

  it('counts a typed 0 as filled in', () => {
    const target = { defense: '0', level: '0' }

    const damage = calculateFinalDamage(2000, 0, target)

    expect(damage).toBe(2000)
  })
})
