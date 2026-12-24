/// <reference types="node" />
import { readdirSync, readFileSync } from 'fs'
import { join } from 'path'
import postcss from 'postcss'
import { compile } from 'tailwindcss'

const ROOT = join(__dirname, '..')
const STYLESHEET = join(__dirname, 'globals.css')
const CLASS_FOLDERS = ['app', 'components']
const IMPORTED_STYLESHEETS: Record<string, string> = {
  tailwindcss: 'tailwindcss/index.css',
  'tw-animate-css': 'tw-animate-css/dist/tw-animate.css',
}

const HSL_TOKEN = /--([\w-]+):\s*[\d.]+ [\d.]+% [\d.]+%;/g
const BRACKETS = String.raw`\[(?:[^\s[\]]|\[[^\s[\]]*\])*\]`
const CLASS_SELECTOR = /\.((?:\\[\da-f]{1,6} ?|\\.|[\w-])+)/g
const VARIANTS = String.raw`(?:(?:${BRACKETS}|[\w@*-])+:)*`

const stylesheet = readFileSync(STYLESHEET, 'utf8')
const colourTokens = [...new Set(Array.from(stylesheet.matchAll(HSL_TOKEN), (match) => match[1]))]

const sourceFiles = (folder: string) =>
  (readdirSync(join(ROOT, folder), { recursive: true }) as string[])
    .filter((file) => /\.tsx?$/.test(file) && !file.includes('.test.'))
    .map((file) => join(ROOT, folder, file))

const themeClassesInSource = () => {
  const themeClass = new RegExp(
    String.raw`(?<![\w/-])${VARIANTS}[a-z][a-z-]*-(?:${colourTokens.join('|')})(?:/\d+)?(?![\w-])`, 'g')
  const classes = CLASS_FOLDERS.flatMap(sourceFiles)
    .flatMap((file) => readFileSync(file, 'utf8').match(themeClass) ?? [])
  return [...new Set(classes)]
}

const unescapeCss = (name: string) =>
  name.replace(/\\([\da-f]{1,6}) ?|\\(.)/g, (_, hex, char) => char ?? String.fromCodePoint(parseInt(hex, 16)))

const loadStylesheet = async (id: string, base: string) => {
  const path = join(ROOT, 'node_modules', IMPORTED_STYLESHEETS[id])
  return { path, base, content: readFileSync(path, 'utf8') }
}

const classesWithoutRule = async (classes: string[]) => {
  const compiler = await compile(stylesheet, { base: __dirname, loadStylesheet })
  const withRule = new Set<string>()
  postcss.parse(compiler.build(classes)).walkRules(({ selector }) => {
    for (const [, name] of selector.matchAll(CLASS_SELECTOR)) withRule.add(unescapeCss(name))
  })
  return classes.filter((name) => !withRule.has(name))
}

describe('theme colours', () => {
  it('gives every colour token a class', async () => {
    const classes = colourTokens.map((token) => `bg-${token}`)

    const missing = await classesWithoutRule(classes)

    expect(classes.length).toBeGreaterThan(0)
    expect(missing).toEqual([])
  })

  it('gives every theme colour class in the source a CSS rule', async () => {
    const classes = themeClassesInSource()

    const missing = await classesWithoutRule(classes)

    expect(classes.length).toBeGreaterThan(0)
    expect(missing).toEqual([])
  })
})
