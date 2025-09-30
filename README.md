Production Forecast (standalone)
================================

Panel de reabastecimiento/semanal de producción extraído como app independiente (frontend + backend Sheets + snapshots).

Estructura
- Frontend (Vite/React): raíz del proyecto.
- Backend (Express + Google Sheets): `backend/`.

Configuración
1) Frontend:
   - Copia `.env.example` a `.env` y, si tu backend no corre en `:5004`, define `VITE_API_BASE` (p. ej. `http://127.0.0.1:5000`).
   - Opcional: `VITE_DEFAULT_DASHBOARD=default`.
2) Backend:
   - Copia `backend/.env.example` a `backend/.env` y define `PORT` (p. ej. `5000`).
   - Coloca `backend/keys.json` (Service Account) y comparte la hoja con el `client_email`.
   - Opcional: usa `backend/config.json` para declarar `spreadsheetId` y `range` por dashboard, o usa variables de entorno `GOOGLE_SHEET_ID`/`GOOGLE_SHEET_RANGE`.

Desarrollo
- `npm install`
- `npm run dev` (levanta backend con `backend/.env` y frontend en :8084)
  - Backend salud: `http://localhost:PORT/health` (ej. `http://localhost:5000/health`).
  - Via frontend: `http://localhost:8084/api/status`.

Producción
- `npm run build` genera `dist/`
- `npm --prefix backend run serve:prod` servirá la API y (si existe) el SPA desde `../dist`.
