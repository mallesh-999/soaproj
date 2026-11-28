# Field Monitor (React frontend)

Needs Node 18+.

    npm install
    npm run dev        # http://localhost:5173

The dev server proxies /api/* to the API gateway at http://localhost:8080
(see vite.config.js), so no CORS setup is needed in development.
Start Eureka, the user, sensor and crop services, and the gateway first.

Production build: `npm run build`. Serving the build from a different origin than
the gateway needs CORS enabled on the gateway (globalcors in application.properties).
