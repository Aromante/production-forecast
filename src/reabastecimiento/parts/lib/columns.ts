export function findColumn(columns: string[] = [], candidates: string[]): string | null {
  const lower = columns.map(c => String(c).toLowerCase())
  for (const cand of candidates) {
    const idx = lower.indexOf(String(cand).toLowerCase())
    if (idx >= 0) return columns[idx]
  }
  return null
}

export function parseNumberLoose(v: any): number {
  if (v == null) return NaN
  if (typeof v === 'number') return Number.isFinite(v) ? v : NaN
  let s = String(v).trim()
  if (!s) return NaN
  s = s.replace(/[\$€%]/g, '')
  s = s.replace(/\s+/g, '')
  if (s.includes('.') && s.includes(',')) {
    s = s.replace(/\./g, '').replace(/,/g, '.')
  } else if (s.includes(',')) {
    const parts = s.split(',')
    if (parts.length === 2) s = parts[0].replace(/\./g, '') + '.' + parts[1]
    else s = s.replace(/,/g, '')
  } else {
    const idx = s.lastIndexOf('.')
    if (idx > 0) s = s.slice(0, idx).replace(/\./g, '') + s.slice(idx)
  }
  const n = parseFloat(s)
  return Number.isFinite(n) ? n : NaN
}

