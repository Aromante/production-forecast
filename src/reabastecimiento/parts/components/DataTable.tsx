import React, { useEffect, useMemo, useState } from 'react'
import { findColumn, parseNumberLoose } from '../lib/columns'
import { toast } from '../../ui/sonner'

type Props = { columns: string[]; rows: Record<string, any>[] }

export default function DataTable({ columns, rows }: Props) {
  const colSKU = useMemo(() => findColumn(columns, ['SKU']), [columns])
  const colTier = useMemo(() => findColumn(columns, ['TIER', 'Tier']), [columns])
  const colExistBod = useMemo(() => findColumn(columns, ['Existencia bodega', 'Existencia Bodega']), [columns])
  const colExistConq = useMemo(() => findColumn(columns, ['Existencia Conquista', 'Existencias Conquista', 'Conquista Existencia']), [columns])
  const colExistCeiba = useMemo(() => findColumn(columns, ['Existencia Ceiba', 'Existencias Ceiba', 'Ceiba Existencia']), [columns])
  const colExistKroni = useMemo(() => findColumn(columns, ['Existencia KRONI', 'Existencia Kroni', 'Existencias KRONI', 'Existencias Kroni', 'Kroni Existencia']), [columns])
  const colNecConq = useMemo(() => findColumn(columns, ['Necesidad Conquista']), [columns])
  const colNecCeiba = useMemo(() => findColumn(columns, ['Necesidad Ceiba']), [columns])
  const colNecKroni = useMemo(() => findColumn(columns, ['Necesidad KRONI', 'Necesidad Kroni']), [columns])
  const colNecBod = useMemo(() => findColumn(columns, ['Necesidad Bodega']), [columns])

  const tierValues = useMemo(() => {
    const set = new Set<string>()
    rows.forEach((r) => { const t = String(r?.[colTier || ''] || '').trim(); if (t) set.add(t) })
    return Array.from(set.values()).sort()
  }, [rows, colTier])

  const [filterSKU, setFilterSKU] = useState('')
  const [filterTiers, setFilterTiers] = useState<string[]>([])
  const [hideZero, setHideZero] = useState(false)
  const [hideKroniZero, setHideKroniZero] = useState(false)
  const [visible, setVisible] = useState<Record<string, boolean>>({
    sku: true,
    existBod: Boolean(colExistBod),
    existConq: Boolean(colExistConq),
    existCeiba: Boolean(colExistCeiba),
    existKroni: Boolean(colExistKroni),
    necConq: true,
    necCeiba: Boolean(colNecCeiba),
    necKroni: true,
    necBod: Boolean(colNecBod),
  })

  // Persistir visibilidad en localStorage
  useEffect(() => {
    try {
      const saved = localStorage.getItem('pf.table.visibility')
      if (saved) {
        const parsed = JSON.parse(saved)
        if (parsed && typeof parsed === 'object') {
          // SKU siempre visible
          if ('sku' in parsed) delete parsed.sku
          setVisible((prev) => ({ ...prev, ...parsed }))
        }
      }
    } catch {}
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  useEffect(() => {
    try { localStorage.setItem('pf.table.visibility', JSON.stringify(visible)) } catch {}
  }, [visible])

  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    filterSKU ? params.set('sku', filterSKU) : params.delete('sku')
    filterTiers.length ? params.set('tiers', filterTiers.join(',')) : params.delete('tiers')
    hideZero ? params.set('hideZero', '1') : params.delete('hideZero')
    hideKroniZero ? params.set('hideKroniZero', '1') : params.delete('hideKroniZero')
    const url = `${window.location.pathname}?${params.toString()}`
    window.history.replaceState({}, '', url)
  }, [filterSKU, filterTiers.join(','), hideZero, hideKroniZero])

  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    const sku = params.get('sku') || ''
    const tiers = params.get('tiers') || ''
    const hz = params.get('hideZero') === '1'
    const hk = params.get('hideKroniZero') === '1'
    if (sku) setFilterSKU(sku)
    if (tiers) setFilterTiers(tiers.split(','))
    if (hz) setHideZero(true)
    if (hk) setHideKroniZero(true)
  }, [])

  const filtered = useMemo(() => {
    return rows.filter((r) => {
      const okSku = filterSKU ? String(r?.[colSKU || ''] || '').toLowerCase().includes(filterSKU.toLowerCase()) : true
      const okTier = filterTiers.length ? filterTiers.includes(String(r?.[colTier || ''] || '')) : true
      let okZero = true
      if (hideZero) {
        let sum = 0
        const keys = [colNecConq, colNecCeiba, colNecKroni, colNecBod].filter(Boolean) as string[]
        for (const k of keys) sum += parseNumberLoose(r[k]) || 0
        okZero = sum > 0
      }
      let okKroni = true
      if (hideKroniZero && colNecKroni) {
        okKroni = (parseNumberLoose(r[colNecKroni]) || 0) > 0
      }
      return okSku && okTier && okZero && okKroni
    })
  }, [rows, filterSKU, filterTiers, hideZero, hideKroniZero, colSKU, colTier, colNecConq, colNecCeiba, colNecKroni, colNecBod])

  // Orden de columnas solicitado: SKU (siempre visible) →
  // Existencia bodega, Existencia KRONI, Necesidad KRONI, Existencia Ceiba,
  // Necesidad Ceiba, Existencia Conquista, Necesidad Conquista, (y luego Necesidad Bodega)
  const cols: { key: string; label: string; colName: string | null; fmt?: (v: any) => string }[] = [
    { key: 'sku', label: 'SKU', colName: colSKU },
    { key: 'existBod', label: 'Existencia bodega', colName: colExistBod, fmt: (v) => (Number.isFinite(parseNumberLoose(v)) ? parseNumberLoose(v).toLocaleString() : String(v || '')) },
    { key: 'existKroni', label: 'Existencia KRONI', colName: colExistKroni, fmt: (v) => (Number.isFinite(parseNumberLoose(v)) ? parseNumberLoose(v).toLocaleString() : String(v || '')) },
    { key: 'necKroni', label: 'Necesidad KRONI', colName: colNecKroni, fmt: (v) => (Number.isFinite(parseNumberLoose(v)) ? parseNumberLoose(v).toLocaleString() : String(v || '')) },
    { key: 'existCeiba', label: 'Existencia Ceiba', colName: colExistCeiba, fmt: (v) => (Number.isFinite(parseNumberLoose(v)) ? parseNumberLoose(v).toLocaleString() : String(v || '')) },
    { key: 'necCeiba', label: 'Necesidad Ceiba', colName: colNecCeiba, fmt: (v) => (Number.isFinite(parseNumberLoose(v)) ? parseNumberLoose(v).toLocaleString() : String(v || '')) },
    { key: 'existConq', label: 'Existencia Conquista', colName: colExistConq, fmt: (v) => (Number.isFinite(parseNumberLoose(v)) ? parseNumberLoose(v).toLocaleString() : String(v || '')) },
    { key: 'necConq', label: 'Necesidad Conquista', colName: colNecConq, fmt: (v) => (Number.isFinite(parseNumberLoose(v)) ? parseNumberLoose(v).toLocaleString() : String(v || '')) },
    { key: 'necBod', label: 'Necesidad Bodega', colName: colNecBod, fmt: (v) => (Number.isFinite(parseNumberLoose(v)) ? parseNumberLoose(v).toLocaleString() : String(v || '')) },
  ]

  const renderCell = (row: Record<string, any>, c: (typeof cols)[number]) => {
    if (!c.colName) return ''
    const raw = row[c.colName]
    return c.fmt ? c.fmt(raw) : String(raw || '')
  }

  return (
    <section className="rounded-lg border bg-white p-4">
      <div className="mb-2 flex flex-wrap items-center gap-3">
        <h2 className="text-base font-medium">Tabla de SKUs</h2>
        <div className="flex items-center gap-2 text-xs">
          <span className="text-gray-500">SKU:</span>
          <input className="h-8 rounded-md border bg-white px-2 text-sm" placeholder="Buscar SKU…" value={filterSKU} onChange={e=>setFilterSKU(e.target.value)} />
        </div>
        <div className="flex items-center gap-2 text-xs">
          <span className="text-gray-500">TIER:</span>
          <div className="flex flex-wrap gap-1">
            {(() => { const all = filterTiers.length === tierValues.length && tierValues.length>0; return (
              <button className="border rounded px-2 py-1 text-xs" onClick={()=> all ? setFilterTiers([]) : setFilterTiers(tierValues)}>
                {all? 'Desmarcar todo':'Marcar todo'}
              </button>
            )})()}
            {tierValues.map(t => (
              <label key={t} className={`border rounded px-2 py-1 text-xs cursor-pointer ${filterTiers.includes(t)?'bg-blue-600 text-white':''}`}>
                <input className="mr-1" type="checkbox" checked={filterTiers.includes(t)} onChange={()=> setFilterTiers((prev)=> prev.includes(t)? prev.filter(x=>x!==t) : [...prev, t])} />{t}
              </label>
            ))}
          </div>
        </div>
        <label className="flex items-center gap-1 text-xs">
          <input type="checkbox" checked={hideZero} onChange={(e)=> setHideZero(e.target.checked)} /> Ocultar suma = 0
        </label>
        {colNecKroni && (
          <label className="flex items-center gap-1 text-xs">
            <input type="checkbox" checked={hideKroniZero} onChange={(e)=> setHideKroniZero(e.target.checked)} /> KRONI = 0
          </label>
        )}

        {/* Toggles de visibilidad por columna (SKU siempre visible y sin toggle) */}
        <div className="flex items-center gap-2 text-xs">
          <span className="text-gray-500">Columnas:</span>
          {[
            'existBod',
            'existKroni',
            'necKroni',
            'existCeiba',
            'necCeiba',
            'existConq',
            'necConq',
          ].map((key) => {
            const c = cols.find((x) => x.key === key)
            if (!c || !c.colName) return null
            return (
              <label key={c.key} className="border rounded px-2 py-1 text-xs cursor-pointer select-none">
                <input className="mr-1" type="checkbox" checked={visible[c.key] !== false} onChange={()=> setVisible(v => ({ ...v, [c.key]: !(v[c.key] !== false) }))} />{c.label}
              </label>
            )
          })}
        </div>
      </div>

      <div className="rounded-md border bg-white overflow-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-gray-500">
              {cols.filter(c=> c.key === 'sku' || visible[c.key] !== false).map(c => (
                <th key={c.key} className="py-1 px-2 whitespace-nowrap">{c.label}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {filtered.map((r, i) => (
              <tr key={i} className={i % 2 === 0 ? 'bg-gray-50' : ''}>
                {cols.filter(c=> c.key === 'sku' || visible[c.key] !== false).map(c => (
                  <td key={c.key} className="py-1 px-2 whitespace-nowrap tabular-nums">{renderCell(r, c)}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  )
}

