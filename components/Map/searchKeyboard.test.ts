import { getSearchKeyAction, NO_ACTIVE_RESULT } from './searchKeyboard'

const RESULT_COUNT = 3
const LAST_INDEX = RESULT_COUNT - 1

describe('getSearchKeyAction', () => {
  it.each([
    ['ArrowDown', 'enters the list at the first result', NO_ACTIVE_RESULT, 0],
    ['ArrowDown', 'moves to the next result', 0, 1],
    ['ArrowDown', 'wraps from the last result to the first', LAST_INDEX, 0],
    ['ArrowUp', 'enters the list at the last result', NO_ACTIVE_RESULT, LAST_INDEX],
    ['ArrowUp', 'moves to the previous result', 1, 0],
    ['ArrowUp', 'wraps from the first result to the last', 0, LAST_INDEX],
  ])('%s %s', (key, _behavior, activeIndex, expectedIndex) => {
    const action = getSearchKeyAction(key, activeIndex, RESULT_COUNT)

    expect(action).toEqual({ type: 'move', index: expectedIndex })
  })

  it('chooses the active result on Enter', () => {
    const action = getSearchKeyAction('Enter', 1, RESULT_COUNT)

    expect(action).toEqual({ type: 'choose', index: 1 })
  })

  it.each(['Escape', 'Tab'])('closes the results on %s', (key) => {
    const action = getSearchKeyAction(key, 1, RESULT_COUNT)

    expect(action).toEqual({ type: 'close' })
  })

  it.each([
    ['Enter', 'no result is active', RESULT_COUNT],
    ['ArrowDown', 'there are no results', 0],
    ['ArrowUp', 'there are no results', 0],
    ['a', 'the user is typing', RESULT_COUNT],
  ])('ignores %s when %s', (key, _reason, resultCount) => {
    const action = getSearchKeyAction(key, NO_ACTIVE_RESULT, resultCount)

    expect(action).toBeNull()
  })
})
