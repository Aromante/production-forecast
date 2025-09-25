import React, { useMemo } from 'react'
import { findColumn, parseNumberLoose } from '../lib/columns'

type Props = { columns: string[]; rows: Record<string, any>[] }
type GlobalFilters = { tiers: string[]; sizes: string[]; include: { conquista: boolean; ceiba: boolean; kroni: boolean; bodega?: boolean } }

export default function WeeklySummary({ columns, rows, filters }: Props & { filters: GlobalFilters }) {
  const { tiers, sizes, include } = filters
  const colTier = useMemo(() => findColumn(columns, ['TIER', 'Tier']), [columns])
  const colTam = useMemo(() => findColumn(columns, ['Tamaño', 'Tamano', 'Tamanio', 'Size']), [columns])
  const cNeed = useMemo(() => ({
    conquista: findColumn(columns, ['Necesidad Conquista']),
    ceiba: findColumn(columns, ['Necesidad Ceiba']),
    kroni: findColumn(columns, ['Necesidad KRONI', 'Necesidad Kroni']),
    bodega: findColumn(columns, ['Necesidad Bodega'])
  }), [columns])

  const totals = useMemo(() => {
    let total = 0
    for (const r of rows) {
      if (tiers.length && !tiers.includes(String(r?.[colTier || ''] || ''))) continue
      if (sizes.length && colTam && !sizes.includes(String(r?.[colTam] || ''))) continue
      for (const [key, k] of Object.entries(cNeed) as [keyof typeof cNeed, string | null][]) {
        if (!include[key]) continue
        if (!k) continue
        total += parseNumberLoose(r[k]) || 0
      }
    }
    return total
  }, [rows, cNeed, include, tiers, sizes, colTier, colTam])

  const byTier = useMemo(() => {
    const m = new Map<string, number>()
    for (const r of rows) {
      const tier = String(r?.[colTier || ''] ?? '').trim() || 'Sin TIER'
      if (tiers.length && !tiers.includes(tier)) continue
      if (sizes.length && colTam && !sizes.includes(String(r?.[colTam] || ''))) continue
      if (!m.has(tier)) m.set(tier, 0)
      for (const [key, k] of Object.entries(cNeed) as [keyof typeof cNeed, string | null][]) {
        if (!include[key]) continue
        if (!k) continue
        const v = parseNumberLoose(r[k])
        if (Number.isFinite(v)) m.set(tier, (m.get(tier) || 0) + v)
      }
    }
    return Array.from(m.entries()).map(([name, value]) => ({ name, value }))
  }, [rows, colTier, colTam, cNeed, include, tiers, sizes])

  const bySize = useMemo(() => {
    if (!colTam) return [] as { name: string; value: number }[]
    const m = new Map<string, number>()
    for (const r of rows) {
      const size = String(r?.[colTam] ?? '').trim() || 'Sin tamaño'
      if (sizes.length && !sizes.includes(size)) continue
      if (tiers.length && !tiers.includes(String(r?.[colTier || ''] || ''))) continue
      if (!m.has(size)) m.set(size, 0)
      for (const [key, k] of Object.entries(cNeed) as [keyof typeof cNeed, string | null][]) {
        if (!include[key]) continue
        if (!k) continue
        const v = parseNumberLoose(r[k])
        if (Number.isFinite(v)) m.set(size, (m.get(size) || 0) + v)
      }
    }
    return Array.from(m.entries()).map(([name, value]) => ({ name, value }))
  }, [rows, colTam, colTier, cNeed, include, tiers, sizes])

  return (
    <section className="rounded-lg border bg-white p-4">
      <h2 className="text-base font-medium mb-3">Resumen de fabricación semanal</h2>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-start">
        <div className="rounded-md border bg-white p-3">
          <div className="text-xs text-gray-500">Total perfumes a reabastecer</div>
          <div className="text-2xl font-semibold">{totals.toLocaleString()}</div>
          <div className="text-xs text-gray-500 mt-1">
            Suma de necesidades {['conquista','ceiba','kroni','bodega'].filter(k=> (cNeed as any)[k]).join(', ')}
          </div>
        </div>
        <div className="rounded-md border bg-white p-3">
          <div className="text-xs text-gray-500 mb-1">Necesidad por TIER</div>
          <ul className="max-h-28 overflow-auto text-sm space-y-1">
            {byTier.sort((a,b)=>b.value-a.value).slice(0,8).map((t) => (
              <li key={t.name} className="flex justify-between"><span>{t.name}</span><span className="tabular-nums">{t.value.toLocaleString()}</span></li>
            ))}
          </ul>
        </div>
        <div className="rounded-md border bg-white p-3">
          <div className="text-xs text-gray-500 mb-1">Necesidad por tamaño</div>
          {colTam ? (
            <ul className="max-h-28 overflow-auto text-sm space-y-1">
              {bySize.sort((a,b)=>b.value-a.value).slice(0,8).map((t) => (
                <li key={t.name} className="flex justify-between"><span>{t.name}</span><span className="tabular-nums">{t.value.toLocaleString()}</span></li>
              ))}
            </ul>
          ) : (
            <div className="text-xs text-gray-500">No se encontró columna de tamaño</div>
          )}
        </div>
      </div>
    </section>
  )
}

