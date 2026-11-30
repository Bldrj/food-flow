type WorkRow = {
  batch_id: string
  group_id: string
  material_id: string
  qty: number | string
}

type RecipeRow = {
  intermediate_id: string
  component_id: string
  qty_per_output: number | string
}

/** Count distinct meals, not batches or station-route rows, for each intermediate. */
export function intermediateFoodCounts(
  usage: ReadonlyMap<string, ReadonlyMap<string, number>>,
  batches: readonly { id: string; product_id: string }[],
) {
  const foods = new Map<string, Set<string>>()
  for (const batch of batches) {
    for (const [id, qty] of usage.get(batch.id) ?? []) {
      if (qty <= 0) continue
      const ids = foods.get(id) ?? new Set<string>()
      ids.add(batch.product_id)
      foods.set(id, ids)
    }
  }
  return new Map([...foods].map(([id, ids]) => [id, ids.size]))
}

/** Per-meal demand, counting each recipe item once across its station route. */
export function intermediateUsage(
  work: readonly WorkRow[],
  recipes: readonly RecipeRow[],
  intermediateIds: ReadonlySet<string>,
) {
  const byBatch = new Map<string, Map<string, number>>()
  const seen = new Set<string>()
  for (const row of work) {
    if (!intermediateIds.has(row.material_id)) continue
    const key = `${row.batch_id}|${row.group_id}|${row.material_id}`
    if (seen.has(key)) continue
    seen.add(key)
    const uses = byBatch.get(row.batch_id) ?? new Map<string, number>()
    uses.set(row.material_id, (uses.get(row.material_id) ?? 0) + Number(row.qty))
    byBatch.set(row.batch_id, uses)
  }
  for (const uses of byBatch.values()) {
    const expand = (id: string, qty: number, path: Set<string>) => {
      if (path.has(id)) return
      const next = new Set(path).add(id)
      for (const recipe of recipes.filter(row => row.intermediate_id === id)) {
        if (!intermediateIds.has(recipe.component_id) || next.has(recipe.component_id)) continue
        const childQty = qty * Number(recipe.qty_per_output)
        uses.set(recipe.component_id, (uses.get(recipe.component_id) ?? 0) + childQty)
        expand(recipe.component_id, childQty, next)
      }
    }
    for (const [id, qty] of [...uses]) expand(id, qty, new Set())
  }
  return byBatch
}
