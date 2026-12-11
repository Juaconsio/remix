# Remix — juego de timeline musical

Monorepo **Vite + Express/Socket.io** (multijugador en tiempo real). Adivina el orden
cronológico de canciones por su año. No es Next.js.

```
frontend/   React + Vite + TypeScript   (dev :3000)
backend/    Express + Socket.io + TS     (dev :4000, sirve el front en producción)
```

## Desarrollo

```bash
# Con Docker (ambos servicios)
pnpm dev            # docker compose -f docker-compose.dev.yml up
pnpm dev:build      # primera vez o tras cambios en Dockerfile
pnpm down

# Sin Docker
cd backend && pnpm dev     # :4000 (tsx watch)
cd frontend && pnpm dev    # :3000 (Vite HMR, proxea /api y /socket.io al backend)
```

Copia `.env.example` → `backend/.env` antes del primer arranque. El proveedor por
defecto (**Deezer**) no necesita claves; YouTube/Spotify sí.

## Producción — un solo servicio

En producción el backend Express sirve el frontend compilado (`./public`) y expone
Socket.io en el **mismo origen**, así que es un único contenedor sin CORS ni proxy.
El cliente conecta a `window.location.origin` (no hace falta `VITE_BACKEND_URL`).

```bash
# Probar el build de producción localmente
docker compose up --build      # → http://localhost:4000
```

### Desplegar en Render

1. En [render.com](https://render.com): *New → Blueprint* y elige este repo. Render lee
   [`render.yaml`](./render.yaml): servicio web gratis desde el [`Dockerfile`](./Dockerfile) raíz,
   healthcheck en `/health` y deploy automático en cada push a `main`.
2. Render pide los valores de `YOUTUBE_API_KEY` (necesaria para buscar canciones) y de
   `SPOTIFY_CLIENT_ID` / `SPOTIFY_CLIENT_SECRET` (opcionales). El resto de las variables
   está en [`backend/.env.example`](./backend/.env.example); `PORT` la inyecta Render.
3. La URL pública (`https://remix-….onrender.com`) sirve front + API + WebSocket juntos.

> **Plan gratis:** el servicio se duerme tras 15 min sin tráfico y tarda ~1 min en despertar.
> Antes de jugar con un grupo, abre la URL un par de minutos antes. Render puede reiniciarlo
> cuando quiera, y un reinicio borra las salas abiertas.

> **Nota de escala:** el estado de las salas vive en memoria (una sola instancia).
> Para playtests es suficiente. Para escalar a varias réplicas habría que mover el
> estado a Redis con `@socket.io/redis-adapter`.
