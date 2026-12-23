/// <reference types="node" />
import type { Metadata } from 'next'
import sitemap from './sitemap'
import { SITE_URL } from '../lib/site'

jest.mock('@/components/Map/MapWrapper', () => ({}), { virtual: true })

const toolRoutes = sitemap()
  .map((entry) => entry.url.slice(SITE_URL.length + 1))
  .filter(Boolean)

const metadataOf = (route: string): Metadata => {
  const source = route === 'map' ? 'page' : 'layout'
  return require(`./${route}/${source}`).metadata
}

describe('tool page metadata', () => {
  it.each(toolRoutes)('gives /%s a title and a description', (route) => {
    const metadata = metadataOf(route)

    expect(metadata.title).toBeTruthy()
    expect(metadata.description).toBeTruthy()
  })

  it('gives every tool page a different title and description', () => {
    const all = toolRoutes.map(metadataOf)

    const titles = new Set(all.map((metadata) => metadata.title))
    const descriptions = new Set(all.map((metadata) => metadata.description))

    expect(titles.size).toBe(toolRoutes.length)
    expect(descriptions.size).toBe(toolRoutes.length)
  })
})
