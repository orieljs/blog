import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test } from 'vitest'

// The blog's own colours (resources/css/app.css, after the kit's stylesheet): set once for light (:root) and once for
// dark (.dark), as the kit's tokens are.
const css = readFileSync(join(import.meta.dirname, '..', '..', 'resources', 'css', 'app.css'), 'utf8')
const blog = css.slice(css.indexOf("/* The blog's own colours"))

function block(selector: string, source: string): Record<string, string> {
  const start = source.indexOf(`${selector} {`)
  if (start === -1) throw new Error(`no ${selector} block`)
  const body = source.slice(start, source.indexOf('}', start))
  return Object.fromEntries([...body.matchAll(/(--[\w-]+):\s*([^;]+);/g)].map((match) => [match[1]!, match[2]!.trim()]))
}

const kit = { light: block(':root', css), dark: block('.dark', css) }
const own = { light: block(':root', blog), dark: block('.dark', blog) }

/** WCAG relative luminance of a #rrggbb colour. */
function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4))
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!
}

function contrast(a: string, b: string): number {
  const [high, low] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (high! + 0.05) / (low! + 0.05)
}

/** A token's colour: its own hex, or the last hex of a gradient (the darker end on light, where text sits). */
function colour(value: string): string {
  const hexes = value.match(/#[0-9a-f]{6}/gi)
  if (hexes === null) throw new Error(`not a colour: ${value}`)
  return hexes.at(-1)!
}

const pairs: [text: string, background: string][] = [
  ['--blog-prose', '--page-bottom'],
  ['--blog-smoke', '--page-bottom'],
  ['--blog-tag-text', '--blog-tag-bg'],
  ['--blog-tag-current-text', '--blog-wash'],
  ['--blog-code-text', '--blog-code-bg'],
]

for (const theme of ['light', 'dark'] as const) {
  test.each(pairs)(`${theme}: %s on %s is at least 4.5:1`, (text, background) => {
    const value = (name: string) => own[theme][name] ?? kit[theme][name]
    expect(value(text), text).toBeDefined()
    expect(value(background), background).toBeDefined()
    expect(contrast(colour(value(text)!), colour(value(background)!))).toBeGreaterThanOrEqual(4.5)
  })
}

test('dark keeps the colours the blog had before light existed', () => {
  expect(own.dark).toMatchObject({
    '--blog-prose': '#cdd4f8',
    '--blog-smoke': '#b3b3b3',
    '--blog-window': '#301e4f',
    '--blog-mullion': '#1a1a1a',
    '--blog-wash': '#301e4f',
    '--blog-tag-bg': '#212121',
    '--blog-tag-text': '#c3c3c3',
    '--blog-tag-current-text': '#ba94ff',
    '--blog-code-bg': '#111111',
    '--blog-code-text': '#deccff',
    '--blog-quiet': '#666666',
  })
})
