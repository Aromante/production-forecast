Production Forecast (standalone)
================================

Panel de reabastecimiento/semanal de producción extraído como app independiente (frontend + backend Sheets + snapshots).

Estructura
- Frontend (Vite/React): raíz del proyecto.
- Backend (Express + Google Sheets): `backend/`.

Configuración
1) Copia `.env.example` a `.env` si quieres definir `VITE_API_BASE` o `VITE_DEFAULT_DASHBOARD` (en dev no es necesario).
2) Backend:
   - Coloca `backend/config.json` con tu dashboard por nombre (default incluido).
   - Coloca `backend/keys.json` (Service Account) y comparte la hoja con el `client_email`.

Desarrollo
- `npm install`
- `npm run dev` (levanta backend en :5004 y frontend en :8084)

Producción
- `npm run build` genera `dist/`
- `npm --prefix backend run serve:prod` servirá la API y (si existe) el SPA desde `../dist`.
