import assert from 'node:assert/strict'
import fs from 'node:fs'
import ts from 'typescript'

const source = fs.readFileSync(new URL('../src/lib/intermediate-usage.ts', import.meta.url), 'utf8')
const { outputText } = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 },
})
const { intermediateUsage, intermediateFoodCounts } = await import(`data:text/javascript;base64,${Buffer.from(outputText).toString('base64')}`)
const row = (batch, group, material, qty) => ({ batch_id: batch, group_id: group, material_id: material, qty })

// The same sauce is needed by two meals. Route stops must not multiply demand.
const rows = [row('meal-a', 'main', 'sauce', 3), row('meal-a', 'main', 'sauce', 3),
  row('meal-b', 'main', 'sauce', '2'), row('meal-a', 'main', 'raw-onion', 1)]
const shared = intermediateUsage(rows, [], new Set(['sauce']))
assert.equal(shared.get('meal-a').get('sauce'), 3)
assert.equal(shared.get('meal-b').get('sauce'), 2)
assert.equal([...shared.values()].reduce((sum, uses) => sum + uses.get('sauce'), 0), 5)
assert.equal(shared.get('meal-a').has('raw-onion'), false)

// Direct and nested uses add together; different recipe groups remain distinct.
const nested = intermediateUsage([
  ...rows, row('meal-a', 'side', 'sauce', 1), row('meal-a', 'main', 'stew', 4),
], [{ intermediate_id: 'stew', component_id: 'sauce', qty_per_output: 0.5 }], new Set(['sauce', 'stew']))
assert.equal(nested.get('meal-a').get('sauce'), 6)
assert.equal(nested.get('meal-a').get('stew'), 4)
assert.equal(nested.get('meal-b').get('sauce'), 2)

// Invalid cyclic recipe links terminate without counting the ancestor twice.
const cycle = intermediateUsage([row('meal-a', 'main', 'stew', 4)], [
  { intermediate_id: 'stew', component_id: 'sauce', qty_per_output: 0.5 },
  { intermediate_id: 'sauce', component_id: 'stew', qty_per_output: 1 },
], new Set(['sauce', 'stew']))
assert.equal(cycle.get('meal-a').get('stew'), 4)
assert.equal(cycle.get('meal-a').get('sauce'), 2)
assert.equal(intermediateUsage([], [], new Set()).size, 0)

const batches = [{ id: 'meal-a', product_id: 'food-a' }, { id: 'meal-b', product_id: 'food-b' }]
assert.equal(intermediateFoodCounts(shared, batches).get('sauce'), 2)
assert.equal(intermediateFoodCounts(nested, batches).get('stew'), 1)
// Two batches of the same food must stay inside that food's dropdowns.
assert.equal(intermediateFoodCounts(shared, batches.map(b => ({ ...b, product_id: 'food-a' }))).get('sauce'), 1)
// Only the selected day's batches count, and zero demand is not a consumer.
assert.equal(intermediateFoodCounts(shared, batches.slice(0, 1)).get('sauce'), 1)
assert.equal(intermediateFoodCounts(new Map([['meal-a', new Map([['sauce', 0]])]]), batches).size, 0)
assert.equal(intermediateFoodCounts(shared, []).size, 0)
console.log('PASS shared meal demand, distinct food counts, route deduplication, nested recipes, cycles and empty demand')
