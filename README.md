# TransPrice

TransPrice is a React/Vite and Node/Express/MySQL platform for transparent transport routes and fare information in Rwanda.

## Requirements

- Node.js 20+
- MySQL 8+
- Google Maps API key for the browser map experience
- Optional AI provider API key

## Frontend

```bash
npm install
cp .env.example .env
npm run dev
```

Frontend scripts:

```bash
npm run build
npm run lint
npm run preview
```

Set `VITE_API_URL=http://localhost:5000/api` and `VITE_GOOGLE_MAPS_API_KEY` in `.env`.

## Backend

```bash
cd backend
npm install
cp .env.example .env
npm run setup:db
npm run seed
npm run init:admin
npm run dev
```

The API listens on `http://localhost:5000` by default.

## Database setup

Create a MySQL database and application user, then configure `backend/.env`:

```sql
CREATE DATABASE transprice CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci;
CREATE USER 'transprice'@'localhost' IDENTIFIED BY 'change_me_strong_password';
GRANT ALL PRIVILEGES ON transprice.* TO 'transprice'@'localhost';
FLUSH PRIVILEGES;
```

Run `npm run setup:db` to initialize the schema, `npm run seed` for sample operational data, and `npm run init:admin` to create the first super administrator securely.

Do not commit real passwords or API keys.

## Google Maps

Enable Maps JavaScript API, Places API, and Directions API in Google Cloud. Create a browser-restricted API key for the frontend and restrict it to the frontend origins and required APIs. Route markers use saved database coordinates; road paths are calculated from Google Directions and are not represented as verified official geometry.

## Production

- Set strong `JWT_SECRET`, database credentials, CORS origins, and `NODE_ENV=production`.
- Configure `FRONTEND_URL` and `ALLOWED_ORIGINS`.
- Set `AI_API_KEY` only on the backend to enable the AI provider.
- Use HTTPS and secure secret management.
- Run `npm run build` in the frontend and `npm start` in the backend.
