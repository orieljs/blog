import type { TestResponse } from '@orieljs/framework/testing'
import type { TestCase } from '../../TestCase'

const ENTITIES: Record<string, string> = { '&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"', '&#039;': "'" }

/** The snapshot of the Live component on a page, as the browser runtime reads it from its o:snapshot attribute. */
export function snapshotOn(html: string): string {
  const attribute = /o:snapshot="([^"]*)"/.exec(html)?.[1]
  if (attribute === undefined) throw new Error('The page has no Live component.')
  return attribute.replace(/&(amp|lt|gt|quot|#039);/g, (entity) => ENTITIES[entity]!)
}

/** One click, as the browser runtime sends it: POST /oriel/live/update with the snapshot and the action to call. */
export function clickOn(t: TestCase, snapshot: string, method: string, ...params: unknown[]): Promise<TestResponse> {
  return t.postJson('/oriel/live/update', { components: [{ snapshot, updates: {}, calls: [{ method, params }] }] }, { 'X-Oriel-Live': 'true' })
}
