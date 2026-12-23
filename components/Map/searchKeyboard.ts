export const NO_ACTIVE_RESULT = -1

export type SearchKeyAction =
  | { type: 'move'; index: number }
  | { type: 'choose'; index: number }
  | { type: 'close' }

/**
 * Maps a key pressed in the search input to what the result list does.
 * Returns null when the key belongs to the input itself.
 */
export function getSearchKeyAction(
  key: string,
  activeIndex: number,
  resultCount: number,
): SearchKeyAction | null {
  switch (key) {
    case 'ArrowDown':
      return resultCount > 0 ? { type: 'move', index: (activeIndex + 1) % resultCount } : null
    case 'ArrowUp':
      return resultCount > 0
        ? { type: 'move', index: activeIndex > 0 ? activeIndex - 1 : resultCount - 1 }
        : null
    case 'Enter':
      return activeIndex === NO_ACTIVE_RESULT ? null : { type: 'choose', index: activeIndex }
    case 'Escape':
    case 'Tab':
      return { type: 'close' }
    default:
      return null
  }
}
