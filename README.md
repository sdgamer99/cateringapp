# Restaurant Catering Order Form (Single Azure App Service)

This project contains:
- `client/` React (Vite) frontend
- `server/` Node/Express API that also serves the built frontend from `server/public/`

## Run locally (dev mode: client + server separate)
Terminal 1:
```bash
cd server
cp .env.example .env
# Fill SENDGRID_* values in .env
npm install
npm run dev
```

Terminal 2:
```bash
cd client
npm install
npm run dev
```

Open: http://localhost:5173

## Run locally (single-server production-like)
```bash
cd server
cp .env.example .env
# Fill SENDGRID_* values in .env
npm install
npm run build
npm start
```

Open: http://localhost:8080

## Deploy to Azure (Single App Service)
Deploy the whole repo (both `client/` and `server/`) so the server build can build the client.

- Build command: `cd server && npm run build`
- Startup command: `cd server && npm start`

In Azure App Service -> Configuration -> Application settings, set:
- SENDGRID_API_KEY
- SENDER_EMAIL (must be verified in SendGrid)
- RESTAURANT_EMAIL
# cateringapp
