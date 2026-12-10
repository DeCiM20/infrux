# Infrux

Infrux is a self-hosted, local-first Docker & VPS control plane. It connects to your remote Linux servers over SSH-without requiring any agent installed on the target server-and gives you a unified web UI to bootstrap servers, deploy Docker Compose stacks with Traefik HTTPS, manage containers/images/files, and open browser-based SSH terminals.

---

## Features

- **Multi-Server Workspace:** Connect and switch between multiple VPS instances, edit connection details, test SSH reachability with latency reporting, and disconnect/remove servers.
- **Live Infrastructure Overview:** Monitor remote CPU (usage, vCPU cores, and `1m`/`5m`/`15m` load averages), Memory & Swap, Disk, and Network I/O (inbound/outbound rates and totals) with Redis-backed trend sparklines, OS/hostname/kernel/uptime metadata, computed stack readiness (`Docker`, `Traefik`, `UFW`, `Registry`), top running containers, recent deployment history, and a security/automation snapshot (Firewall, Cron jobs, and listening ports).
- **One-Click Server Setup:**
  - **Core Bootstrap:** Installs Docker & essential tools and prepares your remote `appsDir` (default `/srv/apps`, persisted per server on setup).
  - **UFW Firewall:** Denies incoming traffic by default and allows SSH, HTTP (`80`), and HTTPS (`443`).
  - **Traefik Reverse Proxy:** Creates `web` and `internal` Docker networks and deploys Traefik with Let's Encrypt ACME TLS.
- **Guided Stack Deployments & Rollbacks:**
  - Multi-service Compose builder with live discovery of existing Docker networks on the server.
  - Client-side `.env` drag-and-drop parser (extracts variables locally into `KEY=VALUE` inputs).
  - Optional per-service Traefik HTTPS routing, HTTP→HTTPS redirect, HSTS headers, published ports, `depends_on`, volumes, custom labels, healthchecks, CPU/memory limits, and `json-file` log rotation.
  - Live `compose.yaml` & `.env` preview before deploying, plus persisted deployment history, output logs, and 1-click rollback.
- **Cron Jobs (`/cron`):**
  - Manage native Linux `crontab` jobs over SSH with zero background agents.
  - Auto-detects missing `crontab` or stopped `cron`/`crond` daemons and provides one-click installation (`apt`, `dnf`, `yum`, `apk`).
  - Guided templates (**Docker Cleanup**, **Container Exec**, **Compose Project Action**, **HTTP Trigger**, and **Custom Shell**) with human-readable schedule pickers (`Every few minutes`, `Hourly`, `Daily`, `Weekly`, `Monthly`, or `Custom cron`) and live command preview.
  - Pause/resume without deleting, **Run now** over SSH, optional `flock` overlap prevention, timestamped output logs (`~/.infrux/cron/<id>.log`), and visibility into existing unmanaged `crontab` entries.
- **Projects Management:** Browse Compose projects under `appsDir`, inspect service status, edit project files, and manage `.env*` files from the **Environment** tab.
- **Containers & Images:**
  - Start, stop, restart, delete (single & bulk), inspect details/env/mounts, and stream/view logs.
  - **Container Terminal:** Interactive `docker exec` PTY shell inside any running container.
  - **Container File Browser:** Browse directories and view/edit text files inside running containers.
  - **Images:** List, pull, remove, and prune dangling images.
- **Browser SSH Terminal (`/terminal`):** Full `@xterm/xterm` PTY terminal over WebSockets supporting up to **5 concurrent sessions** per server and persistent per-server command history.
- **Stateless Container Registries:** Authenticate Docker on your VPS with GitHub Container Registry (`ghcr.io`), Docker Hub (`docker.io`), or custom registries using `docker login --password-stdin` (tokens are never stored on Infrux).

---

## Architecture

Infrux is a `pnpm` + Turborepo monorepo designed to run locally as a **single container** (Node.js + embedded Redis):

```text
infrux/
├── apps/
│   ├── backend/          # Express 5 + tRPC API + /ws/terminal WebSocket PTY server + SPA static host
│   ├── frontend/         # React 19 + Vite + Tailwind CSS + shadcn/ui + tRPC + xterm.js
│   └── site/             # Static landing site (React Router 7 + Tailwind CSS)
├── packages/
│   ├── storage/          # Atomic JSON/file persistence under DATA_DIR
│   ├── redis/            # Redis client, ephemeral caching, and API rate limiting
│   └── trpc/             # tRPC routers, Zod schemas, SSH service, and remote shell scripts
├── Dockerfile            # Unified multi-stage production build (frontend + backend + Redis)
├── docker-entrypoint.sh  # Starts embedded Redis and boots the server
├── compose.yaml          # Local Docker Compose service
└── .env.example          # Environment variable template
```

In production (`Dockerfile`), Express serves the built Vite frontend from `/app/public`, handles `/trpc`, `/health`, and `/ws/terminal` on the same origin (default port **`7420`**)-eliminating Nginx and CORS complexity.

---

## How Data Is Stored

Infrux uses **no external SQL database**. All persistent state lives on the filesystem under `DATA_DIR` (`./data` in local dev, `/app/data` in the `infrux_data` Docker volume), written atomically with strict path-traversal guards:

| Path | Contents | Notes |
| --- | --- | --- |
| `DATA_DIR/connections/<cid>.json` | Server `name`, `host`, `port`, `username`, `region`, `sshKeyId`, `appsDir`, and `registries` metadata | `appsDir` stays `null` until bootstrap runs; `registries` stores only provider/host/username (never tokens) |
| `DATA_DIR/ssh/<keyId>/` | `id_ed25519` (`0600`), `id_ed25519.pub` (`0644`), `known_hosts` (`0644`), `metadata.json` (`0600`) | Private keys are never returned to the frontend |
| `DATA_DIR/deployments/<cid>.json` | Up to 100 latest deployment records per server | Stores status, trigger, duration, bounded output (16 KB), and `compose.yaml` snapshot for rollbacks |

**Redis (`REDIS_URL`)** is used strictly for ephemeral data:
- Cached metrics (`300s` TTL, `600s` previous-sample baseline for CPU/network delta calculations, and `24h` bounded 36-point history ring buffer for Overview sparklines)
- Cached Docker lists (containers, images, projects, networks)
- Cached registry authentication status (`600s` TTL)
- Rate-limiting counters (`120 req/min` on `/trpc`)

---

## How Server Connections Work

Remote execution is handled by `SshService` (`packages/trpc/src/services/ssh.ts`) using `ssh2`:

1. **Strict Host Key Verification:** Every connection verifies the server's presented host key against the stored `known_hosts` entry (`strictHostKeyChecking: true`).
2. **Connection Pooling:** One pooled SSH client per `cid` with `15s` keepalives and a `60s` idle timeout (idle disconnect is paused while interactive PTY shells are open).
3. **Interactive Terminals:** Host shells (`client.shell`) and container shells (`docker exec -it ... bash || sh`) stream over `/ws/terminal` (`ws`) with dynamic resize support, capped at **5 concurrent shells** per server.
4. **Detached Background Tasks (`vps-task.ts`):** Long-running system installs (`setup` bootstrap/firewall/traefik and `cron.install`) are launched detached on the VPS via `nohup` (`~/.infrux/tasks/<taskKey>.{sh,pid,status,log}`). This prevents SSH/HTTP timeouts, blocks duplicate concurrent runs, and automatically resumes live progress/logs in the UI after page reloads.
5. **Action Logging:** Every mutating action across routers (`cron`, `setup`, `deployments`, `containers`, `images`, `projects`, `registry`, `instance`, `vps-task`, `ssh`) logs structured, non-sensitive operation summaries to stdout/stderr for `docker logs` debugging.
6. **Secret Handling:**
   - Key passphrases are used only during connection establishment and are never written to disk.
   - Registry access tokens are streamed over `stdin` (`--password-stdin`) directly to `docker login` on the VPS and discarded immediately.

---

## Running Locally with Docker (Recommended)

### Quick Start (Single Container)
Pull and run the pre-built image (includes embedded Redis):
```sh
docker run -d --name infrux -p 7420:7420 -v infrux_data:/app/data ghcr.io/decim20/infrux:latest
```
Then open **`http://localhost:7420`** in your browser.

### Building Locally with Docker Compose
1. *(Optional)* Copy `.env.example` to `.env` if you want to customize the port or registry settings:
   ```sh
   cp .env.example .env
   ```
2. Build and start Infrux:
   ```sh
   docker compose up -d --build
   ```
3. Open **`http://localhost:7420`** in your browser.

### Building & Pushing to a Registry
Set `REGISTRY`, `IMAGE_NAMESPACE`, and `TAG` in `.env`, authenticate, and push:
```sh
# Example for GitHub Container Registry (PAT requires write:packages)
echo "YOUR_GITHUB_PAT" | docker login ghcr.io -u your-github-username --password-stdin
docker compose build
docker compose push
```

---

## Local Development (Without Docker)

### Prerequisites
- **Node.js** `22+`
- **pnpm** `10.26+` (`corepack enable`)
- **Redis** running locally (default `redis://localhost:6379`)

### Setup
1. Install dependencies:
   ```sh
   pnpm install
   ```
2. Configure environment variables in `apps/backend/.env` and `apps/frontend/.env` (e.g. `REDIS_URL=redis://localhost:6379`, `CLIENT_URL=http://localhost:5173`, `VITE_BACKEND_URL=http://localhost:7420`).
3. Start development servers:
   ```sh
   pnpm dev
   ```

### Useful Scripts
| Command | Description |
| --- | --- |
| `pnpm dev` | Run workspace packages, backend, and frontend in dev mode |
| `pnpm build` | Build all packages and apps via Turborepo |
| `pnpm typecheck` | Run TypeScript typechecking across all workspaces |
| `pnpm lint` | Run Biome lint/format checks |

---

## Environment Variables

| Variable | Default | Description |
| --- | --- | --- |
| `PORT` | `7420` | Port the backend HTTP/WebSocket server listens on |
| `INFRUX_PORT` | `7420` | Host port mapped in `compose.yaml` |
| `CLIENT_URL` | `http://localhost:7420` | Allowed CORS origin(s) for the frontend |
| `DATA_DIR` | `./data` (`/app/data` in Docker) | Local directory for connections, SSH keys, and deployment history |
| `APPS_DIR` | `/srv/apps` | Default remote VPS directory for Compose projects when not set per server |
| `REDIS_URL` | `redis://127.0.0.1:6379` *(in Docker)* | Redis connection string (bundled in Docker; required for local dev without Docker) |
| `REGISTRY` | `ghcr.io` | Container registry host for `compose.yaml` image tagging |
| `IMAGE_NAMESPACE` | `decim20` | Registry username/org namespace |
| `TAG` | `latest` | Docker image tag |
