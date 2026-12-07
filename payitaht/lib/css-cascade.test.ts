import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import test from 'node:test'
import postcss from 'postcss'

test('local style layers do not repeat exact plain rules in the same viewport condition', () => {
  const globals = postcss.parse(readFileSync('app/globals.css', 'utf8'))
  const seen = new Map<string, string>()
  const duplicates: string[] = []
  globals.walkAtRules('import', statement => {
    const local = /^['"](\.\/[^'"]+\.css)['"]$/.exec(statement.params)
    if (!local) return
    const file = resolve('app', local[1])
    const css = postcss.parse(readFileSync(file, 'utf8'), { from: file })
    css.walkRules(rule => {
      const context: string[] = []
      let parent = rule.parent
      while (parent && parent.type !== 'root') {
        // Named/anonymous layers and nested selectors have other cascade semantics.
        if (parent.type !== 'atrule' || !['media', 'supports'].includes(parent.name)) return
        context.unshift(parent.name + ' ' + parent.params)
        parent = parent.parent
      }
      const decls = []
      for (const item of rule.nodes) {
        if (item.type !== 'decl' || /url\(/i.test(item.value)) return
        decls.push([item.prop, item.value, Boolean(item.important)])
      }
      if (!decls.length) return
      const key = JSON.stringify([context, rule.selector, decls])
      const location = local[1] + ':' + rule.source?.start?.line
      const first = seen.get(key)
      if (first) duplicates.push(first + ' → ' + location)
      seen.set(key, location)
    })
  })
  assert.deepEqual(duplicates, [])
})
