import { iconConfigMapping, loadAllMarkerData } from './map-data'

// Leaflet needs a DOM at import time, and the loader does not use it.
jest.mock('leaflet', () => ({}))

const CATEGORY_SLUGS = Object.keys(iconConfigMapping).filter((slug) => slug !== 'fallback')
const markerUrl = (slug: string) => `/data/map-markers/${slug}.json`
const markerResponse = (title: string) =>
  ({ ok: true, json: async () => [{ lat: 1, lng: 2, popup: '', title, img: '' }] }) as Response

const originalFetch = global.fetch
const fetchMock = jest.fn<Promise<Response>, [string]>()

beforeEach(() => {
  fetchMock.mockReset()
  global.fetch = fetchMock as unknown as typeof fetch
  jest.spyOn(console, 'warn').mockImplementation(() => {})
  jest.spyOn(console, 'error').mockImplementation(() => {})
})

afterEach(() => {
  global.fetch = originalFetch
  jest.restoreAllMocks()
})

describe('loadAllMarkerData', () => {
  it('requests each marker file exactly once', async () => {
    fetchMock.mockImplementation(async (url) => markerResponse(url))

    await loadAllMarkerData()

    const requestedUrls = fetchMock.mock.calls.map(([url]) => url)
    expect(requestedUrls.sort()).toEqual(CATEGORY_SLUGS.map(markerUrl).sort())
  })

  it('starts every request before the first one resolves and keeps the category order', async () => {
    const resolvers: Array<() => void> = []
    fetchMock.mockImplementation(
      (url) => new Promise((resolve) => resolvers.push(() => resolve(markerResponse(url)))),
    )

    const loading = loadAllMarkerData()
    const startedBeforeFirstResponse = fetchMock.mock.calls.length
    resolvers.reverse().forEach((resolve) => resolve())

    expect(startedBeforeFirstResponse).toBe(CATEGORY_SLUGS.length)
    const { markers, hasFailures } = await loading
    expect(hasFailures).toBe(false)
    expect(markers.map((marker) => marker.categorySlug)).toEqual(CATEGORY_SLUGS)
  })

  it('keeps the other categories and reports the failure when one file is missing and one request fails', async () => {
    const [missingSlug, failingSlug, ...loadedSlugs] = CATEGORY_SLUGS
    fetchMock.mockImplementation(async (url) => {
      if (url === markerUrl(missingSlug)) return { ok: false, statusText: 'Not Found' } as Response
      if (url === markerUrl(failingSlug)) throw new Error('network down')
      return markerResponse(url)
    })

    const { markers, hasFailures } = await loadAllMarkerData()

    expect(hasFailures).toBe(true)
    expect(markers.map((marker) => marker.categorySlug)).toEqual(loadedSlugs)
  })
})
