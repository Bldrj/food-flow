import assert from 'node:assert/strict'
import fs from 'node:fs'
import ts from 'typescript'

const source = fs.readFileSync(new URL('../src/lib/station-route.ts', import.meta.url), 'utf8')
const { outputText } = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 },
})
const { previousWorkStation, upstreamMaterialStation, intermediateInputStations } = await import(`data:text/javascript;base64,${Buffer.from(outputText).toString('base64')}`)
const order = ['prep', 'hot_aux', 'hot', 'packaging']
const previous = (station, route) => previousWorkStation(station, new Set(route), order)

// Raw Udon ingredients start in prep, then move to hot, then packaging.
const udon = ['prep', 'hot', 'packaging']
assert.equal(previous('prep', udon), null)
assert.equal(previous('hot', udon), 'prep')
assert.equal(previous('packaging', udon), 'hot')

// A middle station must receive from its predecessor, not its successor.
assert.equal(previous('hot_aux', order), 'prep')
assert.equal(previous('hot', order), 'hot_aux')
assert.equal(previous('packaging', order), 'hot')

// Routes may skip prep or hot; raw items at the first stop have no upstream badge.
assert.equal(previous('hot_aux', ['hot_aux', 'hot']), null)
assert.equal(previous('hot', ['hot']), null)
assert.equal(previous('packaging', ['prep', 'packaging']), 'prep')
assert.equal(previous('packaging', ['packaging']), null)
assert.equal(previous('prep', []), null)
// Set insertion order is not the processing order.
assert.equal(previous('hot', ['packaging', 'hot', 'prep']), 'prep')
assert.equal(upstreamMaterialStation('prep', new Set(udon), order, 'hot'), null)
assert.equal(upstreamMaterialStation('hot_aux', new Set(order), order, 'hot'), 'prep')
assert.equal(upstreamMaterialStation('packaging', new Set(['packaging']), order, 'hot'), 'hot')

const ingredient = (station, component_id = 'pork', sort_order = 0, qty = 1) => ({station, component_id, sort_order, qty})
const jeyug = [ingredient('prep'), ingredient('hot'), ingredient('prep', 'onion'),
  ingredient('hot', 'onion'), ingredient('hot', 'sauce'), ingredient('hot', null)]
assert.deepEqual(intermediateInputStations('hot', 'hot', jeyug, order), ['prep'])
assert.deepEqual(intermediateInputStations('prep', 'hot', jeyug, order), [])
assert.deepEqual(intermediateInputStations('packaging', 'hot', jeyug, order), [])
assert.deepEqual(intermediateInputStations('prep', 'prep', [ingredient('prep')], order), [])
// Ingredients may end their explicit route before assembly; count their final prior stop.
assert.deepEqual(intermediateInputStations('hot', 'hot', [ingredient('prep')], order), ['prep'])
assert.deepEqual(intermediateInputStations('hot', 'hot', [...jeyug, ingredient('hot_aux')], order), ['prep', 'hot_aux'])
assert.deepEqual(intermediateInputStations('hot', 'hot', [ingredient('prep', 'pork', 0, 0)], order), [])
assert.deepEqual(intermediateInputStations('hot', null, jeyug, order), [])
console.log('PASS forward-only upstream routes and ingredient suppliers at the assembly station')
