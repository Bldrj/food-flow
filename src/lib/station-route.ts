import type { StationCode, StationIntermediateRow } from "@/lib/types"

/** The nearest work station before this stop; later stops are never suppliers. */
export function previousWorkStation(
  station: StationCode,
  route: ReadonlySet<StationCode>,
  stationOrder: readonly StationCode[],
): StationCode | null {
  const currentIndex = stationOrder.indexOf(station)
  for (let i = currentIndex - 1; i >= 0; i--) {
    const candidate = stationOrder[i]
    if (candidate !== "packaging" && route.has(candidate)) return candidate
  }
  return null
}

/** A finished intermediate may arrive from its producer, only in the forward direction. */
export function upstreamMaterialStation(
  station: StationCode,
  route: ReadonlySet<StationCode>,
  stationOrder: readonly StationCode[],
  producer: StationCode | null,
): StationCode | null {
  if (producer && stationOrder.indexOf(producer) >= 0
    && stationOrder.indexOf(producer) < stationOrder.indexOf(station)) return producer
  return previousWorkStation(station, route, stationOrder)
}

/** Ingredient suppliers shown at the station assembling this intermediate. */
export function intermediateInputStations(
  station: StationCode,
  producer: StationCode | null,
  rows: readonly Pick<StationIntermediateRow, "station" | "component_id" | "sort_order" | "qty">[],
  stationOrder: readonly StationCode[],
): StationCode[] {
  if (station !== producer) return []
  const routes = new Map<string, Set<StationCode>>()
  for (const row of rows) {
    if (!row.component_id || !row.station || Number(row.qty) <= 0) continue
    const key = `${row.component_id}|${row.sort_order}`
    const route = routes.get(key) ?? new Set<StationCode>()
    route.add(row.station)
    routes.set(key, route)
  }
  const incoming = new Set<StationCode>()
  for (const route of routes.values()) {
    const previous = previousWorkStation(station, route, stationOrder)
    if (previous) incoming.add(previous)
  }
  return stationOrder.filter(s => incoming.has(s))
}
