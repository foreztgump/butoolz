/// <reference types="node" />
import { readdirSync } from 'fs'
import { join, relative, sep } from 'path'
import robots from './robots'
import sitemap from './sitemap'

const SITE = 'https://butools.xyz'

const pageUrlsOnDisk = () =>
  (readdirSync(__dirname, { recursive: true }) as string[])
    .filter((file) => file.split(sep).pop() === 'page.tsx')
    .map((file) => relative(__dirname, join(__dirname, file, '..')))
    .map((route) => (route ? `${SITE}/${route}` : SITE))

describe('sitemap', () => {
  it('lists every page of the site and nothing else', () => {
    const expected = pageUrlsOnDisk()

    const urls = sitemap().map((entry) => entry.url)

    expect([...urls].sort()).toEqual(expected.sort())
  })
})

describe('robots', () => {
  it('points crawlers at the sitemap', () => {
    const file = robots()

    expect(file.sitemap).toBe(`${SITE}/sitemap.xml`)
  })
})
