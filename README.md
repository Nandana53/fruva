# FRUVA

Requires Node.js 22.13 or newer (the backend uses the built-in `node:sqlite`).

## Run (two terminals)

    cd backend
    npm install
    npm run dev          # http://localhost:5000/api

    cd frontend
    npm install
    npm run dev          # http://localhost:5173

`npm run seed` in `backend` wipes orders and carts and restores stock.
Set `ADMIN_KEY` to keep the same admin key between restarts.

## Environment variables

The project-root `.env` file is used for local development. It is ignored by Git, so do not commit it. `.env.example` documents the variables for a fresh checkout. The backend scripts load the root file, and Vite reads its `VITE_API_URL` value.

Vercel does not use this local `.env` file for deployments. Set the Vercel project's root directory to `frontend`, then add `VITE_API_URL` under **Settings → Environment Variables**. Its value should be your deployed API URL ending in `/api`, such as `https://your-api.example.com/api`. Redeploy after saving the variable.

The API must run separately on a Node host with persistent storage for SQLite. In that host's environment settings, set `DB_FILE` to a file on its persistent disk, `CORS_ORIGIN` to the deployed frontend origin, and `ADMIN_KEY` to a production secret. Do not expose backend secrets with `VITE_` variables.

## If port 5000 is busy (common on macOS because of AirPlay Receiver)
Start the backend with `PORT=5050 npm run dev`, and the frontend with
`VITE_API_URL=http://localhost:5050/api npm run dev`.
(PowerShell: `$env:PORT=5050; npm run dev`.)

## API
GET /api/flavors · GET /api/flavors/:slug · PATCH /api/flavors/:id/stock (header x-admin-key)
GET/POST /api/cart · DELETE /api/cart/:id (header x-cart-id)
POST /api/orders · GET /api/orders/:orderNumber

## Before going live
- Prices (INR) and nutrition values in `backend/db.js` are samples. The Variety Box price is also written in `frontend/src/App.jsx`.
- Verify the "Real Fruit Extract" and "Zero Artificial Dyes" claims.
- No payment gateway, user accounts or rate limiting. Order numbers are 4 digits, so there are at most 9000.
