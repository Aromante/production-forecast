import React, { useEffect, useState } from 'react'

type Totals = { conquista: number; ceiba: number; kroni: number; bodega: number; total: number }
type Snapshot = { timestamp: string; tz: string; dashboards: Record<string, { totals: Totals }> }

function Delta({ now, prev }: { now: number; prev: number }) {
  const diff = now - prev
  const pct = prev ? (diff / prev) * 100 : 0
  const up = diff >= 0
  const sign = up ? '+' : ''
  const color = up ? 'text-emerald-600' : 'text-red-600'
  return <span className={`text-xs ${color}`}>{sign}{diff.toLocaleString()} ({sign}{pct.toFixed(1)}%)</span>
}

export default function VariationKPIs() {
  const [latest, setLatest] = useState<Snapshot | null>(null)
  const [previous, setPrevious] = useState<Snapshot | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    fetch('/api/snapshots/latest').then(async (r) => {
      const j = await r.json()
      if (!r.ok) throw new Error(j?.error || 'Error snapshots')
      setLatest(j.latest)
      setPrevious(j.previous)
    }).catch((e: any) => setError(e?.message || 'Error snapshots'))
  }, [])

  if (!latest || !previous) return null

  const dash = Object.keys(latest.dashboards)[0]
  const now = latest.dashboards[dash]?.totals
  const prev = previous.dashboards[dash]?.totals
  if (!now || !prev) return null

  const Card = ({ title, a, b }: { title: string; a: number; b: number }) => (
    <div className="rounded-md border bg-white p-3">
      <div className="text-xs text-gray-500">{title}</div>
      <div className="text-2xl font-semibold tabular-nums">{a.toLocaleString()}</div>
      <Delta now={a} prev={b} />
    </div>
  )

  return (
    <section className="rounded-lg border bg-white p-4">
      <div className="mb-2 flex items-center justify-between">
        <h2 className="text-base font-medium">Variación vs. periodo anterior</h2>
        <div className="text-xs text-gray-500">Actualizado: {new Date(latest.timestamp).toLocaleString()}</div>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <Card title="Total" a={now.total} b={prev.total} />
        <Card title="Conquista" a={now.conquista} b={prev.conquista} />
        <Card title="Ceiba" a={now.ceiba} b={prev.ceiba} />
        <Card title="KRONI" a={now.kroni} b={prev.kroni} />
        <Card title="Bodega" a={now.bodega} b={prev.bodega} />
      </div>
      {error && <div className="text-xs text-red-600 mt-2">{error}</div>}
    </section>
  )
}

