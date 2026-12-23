/// <reference types="node" />
import { readFileSync } from 'fs'
import { join } from 'path'
import sitemap from '../app/sitemap'
import { SITE_URL } from '../lib/site'

const NAVIGATION_FILES = ['components/header.tsx', 'app/page.tsx']

const internalHrefs = (file: string) =>
  Array.from(readFileSync(join(__dirname, '..', file), 'utf8').matchAll(/href="([^"]*)"/g))
    .map((match) => match[1])
    .filter((href) => !href.startsWith('https://'))

describe('navigation links', () => {
  it.each(NAVIGATION_FILES)('all open a real page in %s', (file) => {
    const realPages = sitemap().map((entry) => entry.url.slice(SITE_URL.length) || '/')

    const hrefs = internalHrefs(file)

    expect(hrefs.length).toBeGreaterThan(0)
    expect(hrefs.filter((href) => !realPages.includes(href))).toEqual([])
  })
})
