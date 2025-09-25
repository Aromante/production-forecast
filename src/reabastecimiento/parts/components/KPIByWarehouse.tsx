import React, { useMemo } from 'react'
import { findColumn, parseNumberLoose } from '../lib/columns'

type Props = { columns: string[]; rows: Record<string, any>[] }
type GlobalFilters = { tiers: string[]; sizes: string[]; include: { conquista: boolean; ceiba: boolean; kroni: boolean; bodega?: boolean } }

export default function KPIByWarehouse({ columns, rows, filters }: Props & { filters: GlobalFilters }) {
  const { tiers, sizes, include } = filters
  const colTier = useMemo(() => findColumn(columns, ['TIER', 'Tier']), [columns])
  const colTam = useMemo(() => findColumn(columns, ['Tamaño', 'Tamano', 'Tamanio', 'Size']), [columns])

  const needs = useMemo(() => ({
    conquista: findColumn(columns, ['Necesidad Conquista']),
    ceiba: findColumn(columns, ['Necesidad Ceiba']),
    kroni: findColumn(columns, ['Necesidad KRONI', 'Necesidad Kroni']),
    bodega: findColumn(columns, ['Necesidad Bodega'])
  }), [columns])

  const totals = useMemo(() => {
    const result: Record<string, number> = { conquista: 0, ceiba: 0, kroni: 0, bodega: 0 }
    for (const r of rows) {
      if (tiers.length && !tiers.includes(String(r?.[colTier || ''] || ''))) continue
      if (sizes.length && colTam && !sizes.includes(String(r?.[colTam] || ''))) continue
      for (const [key, k] of Object.entries(needs) as [keyof typeof needs, string | null][]) {
        if (!include[key] || !k) continue
        const v = parseNumberLoose(r[k])
        if (Number.isFinite(v)) result[key] += v
      }
    }
    return result
  }, [rows, include, tiers, sizes, colTier, colTam, needs])

  const Card = ({ title, value }: { title: string; value: number }) => (
    <div className="rounded-md border bg-white p-3">
      <div className="text-xs text-gray-500">{title}</div>
      <div className="text-2xl font-semibold tabular-nums">{value.toLocaleString()}</div>
    </div>
  )

  return (
    <section className="rounded-lg border bg-white p-4">
      <div className="mb-2 flex items-center justify-between">
        <h2 className="text-base font-medium">KPIs por almacén</h2>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {include.conquista && needs.conquista && (<Card title="Necesidad Conquista" value={totals.conquista} />)}
        {include.ceiba && needs.ceiba && (<Card title="Necesidad Ceiba" value={totals.ceiba} />)}
        {include.kroni && needs.kroni && (<Card title="Necesidad KRONI" value={totals.kroni} />)}
        {include.bodega && needs.bodega && (<Card title="Necesidad Bodega" value={totals.bodega} />)}
      </div>
    </section>
  )
}

