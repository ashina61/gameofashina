import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'

/** Read the URLs the worker actually computes; tests don't depend on list syntax. */
export function offlineBuildingInventory(): ReadonlySet<string> {
  const source = readFileSync('public/sw.js', 'utf8')
  const assets: string[] = runInNewContext(source + '\n;Array.from(ASSETS)', {
    URL,
    self: { registration: { scope: 'https://example.test/' }, addEventListener() {} },
  })
  return new Set(assets)
}
