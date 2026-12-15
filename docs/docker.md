# Running code with Docker

The host machine has Node 18, which is too old for Next.js 16 (needs >=20.9) and must not be upgraded. Run everything that needs Node 20+ in the `node:22` container from [docker-compose.yml](docker-compose.yml). Do not run `npm run dev`, `build` or `lint` directly on the host.

- Start the dev server: `UID=$(id -u) GID=$(id -g) docker compose up -d`. It runs `npm install && npm run dev` on http://localhost:3000, with the repo bind-mounted at `/app` and polling file watch.
- Logs: `docker compose logs -f web`. Stop: `docker compose down`.
- One-off commands in the running container: `docker compose exec web npm run lint` or `docker compose exec web npm run build`. Without a running container, use `docker compose run --rm web npm run lint`. `run` replaces the default command and does not publish port 3000.
- The container shares the host `node_modules`. Install packages through the container (`docker compose exec web npm install <pkg>`), not on the host. If installs misbehave, delete `node_modules` and restart.
- `.env.local` is read from the bind mount. A plain `exec ... node -e` does not load it into the shell env, so test Supabase through the app (e.g. `curl localhost:3000`) rather than a bare script.
