import React, { useMemo, useState } from 'react'
import { findColumn, parseNumberLoose } from '../lib/columns'
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts'

type Props = { columns: string[]; rows: Record<string, any>[] }
type GlobalFilters = { tiers: string[]; sizes: string[] }

export default function TopSkus({ columns, rows, filters }: Props & { filters?: GlobalFilters }) {
  const colSKU = useMemo(() => findColumn(columns, ['SKU']), [columns])
  const colTier = useMemo(() => findColumn(columns, ['TIER', 'Tier']), [columns])
  const colTam = useMemo(() => findColumn(columns, ['Tamaño', 'Tamano', 'Tamanio', 'Size']), [columns])
  const needs = useMemo(() => ({
    conquista: findColumn(columns, ['Necesidad Conquista']),
    ceiba: findColumn(columns, ['Necesidad Ceiba']),
    kroni: findColumn(columns, ['Necesidad KRONI', 'Necesidad Kroni']),
    bodega: findColumn(columns, ['Necesidad Bodega'])
  }), [columns])

  const options = (Object.entries(needs) as [keyof typeof needs, string | null][]).filter(([,v]) => v).map(([k]) => k)
  const [site, setSite] = useState<keyof typeof needs>(options[0] || 'conquista')
  const [hideZero, setHideZero] = useState(true)
  const [topN, setTopN] = useState(10)

  const data = useMemo(() => {
    const key = needs[site]
    if (!key || !colSKU) return [] as { name: string; value: number }[]
    const list: { name: string; value: number }[] = []
    for (const r of rows) {
      if (filters?.tiers?.length && !filters.tiers.includes(String(r?.[colTier || ''] || ''))) continue
      if (filters?.sizes?.length && colTam && !filters.sizes.includes(String(r?.[colTam] || ''))) continue
      const name = String(r[colSKU] ?? '')
      const v = parseNumberLoose(r[key])
      const value = Number.isFinite(v) ? v : 0
      if (hideZero && value <= 0) continue
      list.push({ name, value })
    }
    list.sort((a,b)=> b.value - a.value)
    return list.slice(0, Math.max(1, topN))
  }, [rows, site, needs, colSKU, colTier, colTam, filters?.tiers?.join(','), filters?.sizes?.join(','), hideZero, topN])

  return (
    <section className="rounded-lg border bg-white p-4">
      <div className="mb-3 flex flex-wrap items-center gap-3">
        <h2 className="text-base font-medium">Top SKUs por necesidad</h2>
        <div className="flex items-center gap-2 text-xs">
          <span className="text-gray-500">Sede:</span>
          <select className="h-8 rounded-md border bg-white px-2 text-sm" value={site} onChange={(e)=> setSite(e.target.value as any)}>
            {options.map((k) => (
              <option key={k} value={k}>{k === 'kroni' ? 'KRONI' : k[0].toUpperCase()+k.slice(1)}</option>
            ))}
          </select>
        </div>
        <div className="flex items-center gap-2 text-xs">
          <span className="text-gray-500">Top N:</span>
          <select className="h-8 rounded-md border bg-white px-2 text-sm" value={topN} onChange={(e)=> setTopN(parseInt(e.target.value) || 10)}>
            {[5,10,20,50].map(n => <option key={n} value={n}>{n}</option>)}
          </select>
        </div>
        <label className="flex items-center gap-1 text-xs">
          <input type="checkbox" checked={hideZero} onChange={(e)=> setHideZero(e.target.checked)} /> Ocultar = 0
        </label>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="h-80 rounded-md border bg-white p-2">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data} margin={{ left: 8, right: 8, top: 8, bottom: 8 }}>
              <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.2} />
              <XAxis dataKey="name" tick={{ fontSize: 12 }} interval={0} height={40} angle={0} />
              <YAxis tick={{ fontSize: 12 }} />
              <Tooltip formatter={(v: any) => (typeof v === 'number' ? v.toLocaleString() : v)} />
              <Bar dataKey="value" fill="#2563eb" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
        <div className="rounded-md border bg-white p-2 overflow-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-gray-500">
                <th className="py-1 pr-2">SKU</th>
                <th className="py-1">Necesidad</th>
              </tr>
            </thead>
            <tbody>
              {data.map((r, i) => (
                <tr key={i} className={i % 2 === 0 ? 'bg-gray-50' : ''}>
                  <td className="py-1 pr-2">{r.name}</td>
                  <td className="py-1 tabular-nums">{r.value.toLocaleString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  )
}

