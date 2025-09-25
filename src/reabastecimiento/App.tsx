import React, { useEffect, useState } from 'react'
import WeeklySummary from './parts/components/WeeklySummary'
import DataTable from './parts/components/DataTable'
import KPIByWarehouse from './parts/components/KPIByWarehouse'
import TopSkus from './parts/components/TopSkus'
import { findColumn } from './parts/lib/columns'
import VariationKPIs from './parts/components/VariationKPIs'

type ApiRow = Record<string, any>
type ApiResponse = { datos: ApiRow[]; columns: string[]; mapping?: { labelColumn?: string; valueColumn?: string; op?: 'sum'|'count' } | null }

export default function App() {
  const [data, setData] = useState<ApiResponse | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const ctrl = new AbortController()
    const apiBase = (import.meta.env.VITE_API_BASE as string) || ''
    const dashboard = (import.meta.env.VITE_DEFAULT_DASHBOARD as string) || 'default'
    const url = `${apiBase}/api/datos?dashboard=${encodeURIComponent(dashboard)}`
    setLoading(true)
    fetch(url, { signal: ctrl.signal }).then(async (res) => {
      const ctype = (res.headers.get('content-type') || '').toLowerCase()
      const payload = ctype.includes('application/json') ? await res.json() : { error: await res.text() }
      if (!res.ok) throw new Error(payload?.error || `HTTP ${res.status}`)
      if (!ctrl.signal.aborted) setData(payload)
    }).catch((e: any) => {
      const msg = String(e?.message || '').toLowerCase()
      if (e?.name === 'AbortError' || msg.includes('aborted')) return
      setError(e?.message || 'Error de API')
    }).finally(() => { if (!ctrl.signal.aborted) setLoading(false) })
    return () => ctrl.abort()
  }, [])

  const rows = data?.datos || []
  const columns = data?.columns || []

  // Global filters
  const colTier = findColumn(columns, ['TIER','Tier'])
  const colSize = findColumn(columns, ['Tamaño','Tamano','Tamanio','Size'])
  const [sku, setSku] = useState('')
  const [tiers, setTiers] = useState<string[]>([])
  const [sizes, setSizes] = useState<string[]>([])
  const [include, setInclude] = useState({ conquista: true, ceiba: true, kroni: true, bodega: false })

  const allTierOptions = React.useMemo(() => {
    const set = new Set<string>()
    rows.forEach(r => { const t = String(r?.[colTier || ''] || '').trim(); if (t) set.add(t) })
    const order = ['SS','S','A','B','C','T']
    const rest = Array.from(set).filter(x => !order.includes(x)).sort()
    return [...order.filter(x => set.has(x)), ...rest]
  }, [rows, colTier])

  const allSizeOptions = React.useMemo(() => {
    const set = new Set<string>()
    rows.forEach(r => { const s = String(r?.[colSize || ''] || '').trim(); if (s) set.add(s) })
    const common = ['30ml','100ml']
    const rest = Array.from(set).filter(x => !common.includes(x)).sort()
    return [...common.filter(x => set.has(x)), ...rest]
  }, [rows, colSize])

  const filteredRows = React.useMemo(() => {
    return rows.filter(r => {
      const okSku = sku ? String(r['SKU'] || '').toLowerCase().includes(sku.toLowerCase()) : true
      const okTier = tiers.length ? tiers.includes(String(r?.[colTier || ''] || '')) : true
      const okSize = sizes.length && colSize ? sizes.includes(String(r?.[colSize] || '')) : (!sizes.length)
      return okSku && okTier && okSize
    })
  }, [rows, sku, tiers.join(','), sizes.join(','), colTier, colSize])

  return (
    <div className="space-y-6 text-left p-4">
      <div className="rounded-xl p-4 shadow-sm bg-white border">
        <div className="container mx-auto">
          <h1 className="text-2xl font-semibold tracking-tight">Dashboard de reabastecimiento semanal</h1>
          <p className="text-sm text-gray-500">Indicadores y herramientas de reabastecimiento</p>
        </div>
      </div>
      <div className="container mx-auto space-y-6">
      <div className="container mx-auto">
        <div className="rounded-xl border bg-white p-3 flex flex-wrap gap-3 items-center">
          <div className="flex items-center gap-2">
            <span className="text-xs text-gray-500">SKU:</span>
            <input className="h-8 rounded-md border bg-white px-2 text-sm" placeholder="Buscar SKU…" value={sku} onChange={e=>setSku(e.target.value)} />
          </div>
          <div className="flex items-center gap-2 text-xs">
            <span className="text-gray-500">TIER:</span>
            <div className="flex flex-wrap gap-1">
              {(() => { const all = tiers.length === allTierOptions.length && allTierOptions.length>0; return (
                <button className="border rounded px-2 py-1" onClick={()=> all ? setTiers([]) : setTiers(allTierOptions)}>{all? 'Desmarcar todo':'Marcar todo'}</button>
              )})()}
              {allTierOptions.map(t => (
                <label key={t} className={`border rounded px-2 py-1 cursor-pointer ${tiers.includes(t)?'bg-blue-600 text-white':''}`}>
                  <input className="mr-1" type="checkbox" checked={tiers.includes(t)} onChange={()=> setTiers(prev=> prev.includes(t)? prev.filter(x=>x!==t): [...prev,t])} />{t}
                </label>
              ))}
            </div>
          </div>
          <div className="flex items-center gap-2 text-xs">
            <span className="text-gray-500">Almacén:</span>
            <div className="flex flex-wrap gap-1">
              {(() => { const all = include.conquista && include.ceiba && include.kroni; return (
                <button className="border rounded px-2 py-1" onClick={()=> setInclude({ conquista: !all, ceiba: !all, kroni: !all, bodega: false })}>{(include.conquista&&include.ceiba&&include.kroni)?'Desmarcar todo':'Marcar todo'}</button>
              )})()}
              {(['conquista','ceiba','kroni'] as const).map(k => (
                <label key={k} className={`border rounded px-2 py-1 cursor-pointer ${include[k]?'bg-blue-600 text-white':''}`}>
                  <input className="mr-1" type="checkbox" checked={include[k]} onChange={()=> setInclude(prev=> ({...prev, [k]: !prev[k]}))} />{k==='kroni'?'KRONI': (k[0].toUpperCase()+k.slice(1))}
                </label>
              ))}
            </div>
          </div>
          <div className="flex items-center gap-2 text-xs">
            <span className="text-gray-500">Tamaño:</span>
            <div className="flex flex-wrap gap-1">
              {(() => { const all = sizes.length === allSizeOptions.length && allSizeOptions.length>0; return (
                <button className="border rounded px-2 py-1" onClick={()=> all ? setSizes([]) : setSizes(allSizeOptions)}>{all? 'Desmarcar todo':'Marcar todo'}</button>
              )})()}
              {allSizeOptions.map(s => (
                <label key={s} className={`border rounded px-2 py-1 cursor-pointer ${sizes.includes(s)?'bg-blue-600 text-white':''}`}>
                  <input className="mr-1" type="checkbox" checked={sizes.includes(s)} onChange={()=> setSizes(prev=> prev.includes(s)? prev.filter(x=>x!==s): [...prev,s])} />{s}
                </label>
              ))}
            </div>
          </div>
        </div>
      </div>

      {loading && <p className="text-sm text-gray-500">Cargando datos…</p>}
      {error && <p className="text-sm text-red-600">{error}</p>}
      {!loading && !error && (
        <>
          <WeeklySummary columns={columns} rows={filteredRows} filters={{ tiers, sizes, include }} />
          <DataTable columns={columns} rows={filteredRows} />
          <VariationKPIs />
          <KPIByWarehouse columns={columns} rows={filteredRows} filters={{ tiers, sizes, include }} />
          <TopSkus columns={columns} rows={filteredRows} filters={{ tiers, sizes }} />
        </>
      )}
      </div>
    </div>
  )
}

