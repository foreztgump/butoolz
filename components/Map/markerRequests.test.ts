import { readdirSync, readFileSync } from 'fs'
import { join } from 'path'

const MAP_COMPONENTS_DIR = join(process.cwd(), 'components/Map')

const componentSources = readdirSync(MAP_COMPONENTS_DIR)
  .filter((file) => /\.tsx?$/.test(file) && !file.includes('.test.'))
  .map((file) => ({ file, source: readFileSync(join(MAP_COMPONENTS_DIR, file), 'utf8') }))

// loadAllMarkerData requests each file once (lib/map-data.test.ts), so the map
// stays at one request per file while it is the only loader and is called once.
describe('marker file requests from the map components', () => {
  it('has no component that requests a marker file on its own', () => {
    const filesNamingMarkerData = componentSources
      .filter(({ source }) => source.includes('map-markers'))
      .map(({ file }) => file)

    expect(filesNamingMarkerData).toEqual([])
  })

  it('calls the marker loader in one place', () => {
    const loaderCalls = componentSources.flatMap(({ file, source }) =>
      Array.from(source.matchAll(/loadAllMarkerData\(/g), () => file),
    )

    expect(loaderCalls).toEqual(['Map.tsx'])
  })
})
