const express = require('express');
const cors = require('cors');
const dotenv = require('dotenv');
const path = require('path');
const fs = require('fs');
const { google } = require('googleapis');
const cron = require('node-cron');
const { utcToZonedTime, format: tzFormat } = require('date-fns-tz');

dotenv.config();

const app = express();
const PORT = process.env.PORT || 5004;

app.use(cors());

app.get('/health', (_req, res) => res.json({ status: 'ok' }));

function loadDashboardsConfig() {
  const cfgPath = path.resolve(__dirname, 'config.json');
  if (fs.existsSync(cfgPath)) {
    try { return JSON.parse(fs.readFileSync(cfgPath, 'utf8')); } catch { return null; }
  }
  return null;
}

function normalizeRange(r) {
  if (!r || typeof r !== 'string') return 'Sheet1!A1:Z1000';
  const idx = r.indexOf('!'); if (idx === -1) return r;
  let sheet = r.slice(0, idx).trim(); const tail = r.slice(idx + 1);
  const hasQuotes = (sheet.startsWith("'") && sheet.endsWith("'")) || (sheet.startsWith('"') && sheet.endsWith('"'));
  const needsQuoting = /[^A-Za-z0-9_]/.test(sheet); if (!hasQuotes && needsQuoting) sheet = `'${sheet}'`;
  return `${sheet}!${tail}`;
}

function resolveSheetConfig(req) {
  const cfg = loadDashboardsConfig();
  const { dashboard, id, range } = req.query || {};
  if (id) return { spreadsheetId: String(id), range: normalizeRange(String(range || process.env.GOOGLE_SHEET_RANGE || 'Sheet1!A1:Z1000')), mapping: null };
  if (dashboard && cfg && cfg.dashboards && cfg.dashboards[dashboard]) {
    const d = cfg.dashboards[dashboard];
    return { spreadsheetId: d.spreadsheetId, range: normalizeRange(d.range || 'Sheet1!A1:Z1000'), mapping: d.mapping || null };
  }
  if (process.env.GOOGLE_SHEET_ID) return { spreadsheetId: process.env.GOOGLE_SHEET_ID, range: normalizeRange(process.env.GOOGLE_SHEET_RANGE || 'Sheet1!A1:Z1000'), mapping: null };
  return null;
}

function rowsToObjects(rows) {
  if (!rows || rows.length === 0) return [];
  const [headersRaw, ...dataRows] = rows; const headers = headersRaw.map((h) => String(h || '').trim());
  return dataRows.map((row) => { const obj = {}; headers.forEach((h, i) => { obj[h] = row[i] ?? null; }); return obj; });
}
function extractHeaders(rows) { if (!rows || rows.length === 0) return []; return (rows[0] || []).map((h) => String(h || '').trim()); }

const cache = new Map();
function getCacheKey(spreadsheetId, range) { return `${spreadsheetId}::${range}`; }
function getCacheTtlMs() {
  const cfg = loadDashboardsConfig(); const fromCfg = cfg && Number(cfg.cacheTtlMs);
  if (Number.isFinite(fromCfg) && fromCfg > 0) return fromCfg; const env = Number(process.env.CACHE_TTL_MS || '60000');
  return Number.isFinite(env) && env > 0 ? env : 60000;
}

app.get('/api/datos', async (req, res) => {
  try {
    const keyPath = path.resolve(__dirname, 'keys.json');
    if (!fs.existsSync(keyPath)) return res.status(500).json({ error: 'Falta keys.json' });
    const resolved = resolveSheetConfig(req);
    if (!resolved) return res.status(400).json({ error: 'No se configuró GOOGLE_SHEET_ID ni id/dashboard' });

    const nocache = ['1','true','yes','0'].includes(String(req.query.cache || '').toLowerCase()) ? req.query.cache === '0' : Boolean(req.query.nocache);
    const cacheKey = getCacheKey(resolved.spreadsheetId, resolved.range); const now = Date.now(); const ttl = getCacheTtlMs();
    if (!nocache && cache.has(cacheKey)) { const entry = cache.get(cacheKey); if (entry && now - entry.timestamp < ttl) return res.json({ ...entry.payload, cache: { hit: true, ttlMs: ttl } }); }

    const auth = new google.auth.GoogleAuth({ keyFile: keyPath, scopes: ['https://www.googleapis.com/auth/spreadsheets.readonly'] });
    const authClient = await auth.getClient(); const sheets = google.sheets({ version: 'v4', auth: authClient });
    const response = await sheets.spreadsheets.values.get({ spreadsheetId: resolved.spreadsheetId, range: resolved.range });
    const values = response.data.values || []; const objetos = rowsToObjects(values); const columns = extractHeaders(values);

    const payload = { datos: objetos, columns, mapping: resolved.mapping || null, source: { spreadsheetId: resolved.spreadsheetId, range: resolved.range } };
    cache.set(cacheKey, { timestamp: now, payload });
    return res.json({ ...payload, cache: { hit: false, ttlMs: ttl } });
  } catch (e) { console.error(e); res.status(500).json({ error: e.message || 'Error' }); }
});

app.get('/api/status', (req, res) => {
  const hasEnvId = Boolean(process.env.GOOGLE_SHEET_ID); const cfg = loadDashboardsConfig();
  const dashboards = cfg && cfg.dashboards ? Object.keys(cfg.dashboards) : []; const cacheTtlMs = getCacheTtlMs();
  const keyPath = path.resolve(__dirname, 'keys.json'); const hasKeys = fs.existsSync(keyPath);
  let resolved; try { resolved = resolveSheetConfig(req) || null; } catch { resolved = null; }
  const masked = resolved ? { spreadsheetId: String(resolved.spreadsheetId || '').replace(/^(....).*(.....)$/, '$1...$2'), range: resolved.range, hasMapping: Boolean(resolved.mapping) } : null;
  res.json({ env: { hasGOOGLE_SHEET_ID: hasEnvId }, config: { present: Boolean(cfg), dashboards, cacheTtlMs }, keys: { present: hasKeys }, resolved: masked });
});

// Snapshots (copiado y simplificado del backend principal)
const SNAP_DIR = path.resolve(__dirname, 'snapshots');
function ensureDir(p) { if (!fs.existsSync(p)) fs.mkdirSync(p, { recursive: true }); }
function sumByColumn(rows, colName) {
  if (!colName) return 0; let total = 0;
  for (const r of rows) { const v = parseFloat(String(r[colName] ?? '').replace(/[^0-9.,-]/g, '').replace(/,/g, '.')); if (Number.isFinite(v)) total += v; }
  return total;
}
async function fetchSheetObjectsForDashboard(dashboardName) {
  const keyPath = path.resolve(__dirname, 'keys.json'); const resolved = resolveSheetConfig({ query: { dashboard: dashboardName } });
  if (!resolved) throw new Error('No dashboard configured');
  const auth = new google.auth.GoogleAuth({ keyFile: keyPath, scopes: ['https://www.googleapis.com/auth/spreadsheets.readonly'] });
  const authClient = await auth.getClient(); const sheets = google.sheets({ version: 'v4', auth: authClient });
  const response = await sheets.spreadsheets.values.get({ spreadsheetId: resolved.spreadsheetId, range: resolved.range });
  const values = response.data.values || []; const objetos = rowsToObjects(values); const columns = extractHeaders(values);
  return { objetos, columns, mapping: resolved.mapping || null, source: { spreadsheetId: resolved.spreadsheetId, range: resolved.range } };
}
async function createWeeklySnapshot() {
  try {
    ensureDir(SNAP_DIR);
    const cfg = loadDashboardsConfig();
    const dashboards = (cfg && cfg.dashboards && Object.keys(cfg.dashboards)) || (process.env.GOOGLE_SHEET_ID ? ['default'] : []);
    if (!dashboards.length) return { ok: false, error: 'No dashboards configured' };
    const all = {};
    for (const name of dashboards) {
      const { objetos, columns } = await fetchSheetObjectsForDashboard(name);
      const col = (cands) => { const lower = columns.map((c) => String(c).toLowerCase()); for (const cand of cands) { const i = lower.indexOf(String(cand).toLowerCase()); if (i >= 0) return columns[i]; } return null; };
      const totals = {
        conquista: sumByColumn(objetos, col(['Necesidad Conquista'])),
        ceiba: sumByColumn(objetos, col(['Necesidad Ceiba'])),
        kroni: sumByColumn(objetos, col(['Necesidad KRONI', 'Necesidad Kroni'])),
        bodega: sumByColumn(objetos, col(['Necesidad Bodega'])),
      };
      totals.total = totals.conquista + totals.ceiba + totals.kroni + totals.bodega;
      all[name] = { totals };
    }
    const now = new Date(); const tz = 'America/Mazatlan'; const zoned = utcToZonedTime(now, tz);
    const stamp = tzFormat(zoned, "yyyy-MM-dd'T'HH:mmXXX", { timeZone: tz }); const week = tzFormat(zoned, 'yyyy-ww', { timeZone: tz });
    const file = path.join(SNAP_DIR, `weekly-${week}.json`); const payload = { timestamp: stamp, tz, dashboards: all };
    fs.writeFileSync(file, JSON.stringify(payload, null, 2), 'utf8'); return { ok: true, file };
  } catch (e) { console.error('Snapshot error:', e); return { ok: false, error: e.message }; }
}
try {
  cron.schedule('0 5 * * 1', async () => { const result = await createWeeklySnapshot(); if (!result.ok) console.error('Scheduled snapshot failed:', result.error); else console.log('Snapshot created:', result.file); }, { timezone: 'America/Mazatlan' });
} catch (e) { console.warn('Cron scheduler not initialized:', e.message); }

app.post('/api/snapshots/trigger', async (_req, res) => { res.json(await createWeeklySnapshot()); });
app.get('/api/snapshots', (_req, res) => { try { ensureDir(SNAP_DIR); const files = fs.readdirSync(SNAP_DIR).filter((f) => f.endsWith('.json')).sort(); res.json({ files: files.map((f) => ({ file: f, path: `/snapshots/${f}` })) }); } catch (e) { res.status(500).json({ error: e.message }); } });
app.get('/api/snapshots/latest', (_req, res) => { try { ensureDir(SNAP_DIR); const files = fs.readdirSync(SNAP_DIR).filter((f) => f.endsWith('.json')).sort(); if (!files.length) return res.json({ latest: null, previous: null }); const latest = JSON.parse(fs.readFileSync(path.join(SNAP_DIR, files[files.length - 1]), 'utf8')); const previous = files.length > 1 ? JSON.parse(fs.readFileSync(path.join(SNAP_DIR, files[files.length - 2]), 'utf8')) : null; res.json({ latest, previous }); } catch (e) { res.status(500).json({ error: e.message }); } });

// Serve SPA if built
try {
  const distPath = path.resolve(__dirname, '..', 'dist');
  if (fs.existsSync(distPath)) { app.use(express.static(distPath)); app.get('*', (_req, res) => { res.sendFile(path.join(distPath, 'index.html')); }); }
} catch {}

app.listen(PORT, '0.0.0.0', () => console.log(`Reabastecimiento backend on :${PORT}`));

