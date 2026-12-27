
# Krikbuzz Live

A mobile-first, real-time cricket match centre combining live ball-by-ball updates over WebSockets, over-by-over run predictions with a live leaderboard, rate-limited and AI-moderated fan chat, and grounded AI match commentary and Q&A.

---

## Project Overview

- **What it is**: A full-stack real-time cricket match application built with a Next.js App Router frontend (`client/`) and an Express + TypeScript + WebSocket + Prisma/PostgreSQL backend (`server/`).
- **Problem it solves**: During live matches, fans need scores and deliveries delivered in under a second, reliable catch-up when mobile networks drop and reconnect, and interactive match-room features (predictions, fan chat, and match Q&A) backed by verified delivery data rather than fabricated numbers.
- **Primary users & use cases**:
  - **Fans (`FAN`)**: Browse live, upcoming, and completed matches; follow the live scoreboard and ball-by-ball timeline; predict run buckets (`0-5`, `6-10`, `11+`) before each over; track leaderboard rankings; participate in real-time match chat; and ask match-specific questions.
  - **Admins (`ADMIN`)**: Manually advance a live match one delivery at a time via `POST /api/matches/:id/simulate` (in addition to the automatic `demo` match simulator).
- **Key differentiators**:
  - Monotonically sequenced deliveries (`Match.lastSeq`, unique `(matchId, seq)`) enabling ordered WebSocket catch-up and REST replay via `?since=<seq>`.
  - Non-blocking per-ball commentary: deliveries commit to PostgreSQL and broadcast over `/ws` immediately while Gemini commentary generates asynchronously.
  - Two-stage chat moderation (local link/term filter + Gemini classifier returning HTTP `422`) paired with sliding-window rate limiting (`5` messages per `10s`).
  - Grounded "Ask the match" Q&A that aggregates verified stats from persisted `Ball` and `Innings` rows before invoking Gemini, refusing unrecorded or predictive questions.

---

## Live Demo

| Component | URL |
| --- | --- |
| **Frontend (Vercel)** | https://krikbuzz-blond-rho.vercel.app/ |
| **Backend API (Render)** | https://krikbuzz-zec0.onrender.com |

---

## Tech Stack

| Layer | Technologies Found in Codebase |
| --- | --- |
| **Frontend (`client/`)** | Next.js, React, TypeScript, Tailwind CSS, SWR, Zod, lucide-react |
| **Backend (`server/`)** | Node.js, Express, TypeScript, ws, Zod, jsonwebtoken, bcryptjs, cors|
| **Database & ORM** | PostgreSQL, Prisma |
| **Rate Limiting / Cache Store** | Upstash Redis |
| **AI Provider** | Google Gemini REST API |
| **Hosting (configured/deployed)** | Vercel (frontend), Render (backend & WebSocket server) |

---

## Features and Implementation Status

| Feature | Description |
| --- | --- |
| **Authentication & authorization** | Signup, login, token restoration, and server-side `FAN`/`ADMIN` enforcement |
| **Live match centre** | Match listing, live/upcoming/completed views, match switcher, and tabbed room |
| **Scoreboard & ball-by-ball feed** | Live runs, wickets, legal-ball overs, CRR/RRR, batter/bowler stats, reverse-chronological timeline |
| **Automatic ball simulator** | Auto-advancing `demo` match every 2.5s + admin manual trigger, looping indefinitely | 
| **WebSocket broadcasting** | Real-time push to connected match clients (`ball`, `commentary`, `chat`, `over_scored`, `match_update`) |
| **Ball catch-up & replay** | Reconnecting clients receive missed balls in `seq` order before live deliveries | 
| **Predictions & scoring** | One prediction per user per over (`0-5`, `6-10`, `11+`), locked at over start, scored 10/3/0 after 6 legal balls |
| **Leaderboard** | Ranked match points and correct-call counts per user | 
| **Fan chat & moderation** | Per-match real-time chat, 5 msgs / 10s rate limit, link/term + Gemini moderation (`422`) |
| **AI-generated commentary** | Non-blocking one-line commentary per ball stored in `BallCommentary` and pushed over WS | =
| **Ask the Match** | Grounded Q&A over stored match/ball statistics with explicit refusals for unsupported questions |

---

## Installation and Local Setup

### Prerequisites
- Node.js (v20+ recommended; `client` and `server` use modern ESM/Next.js 16)
- PostgreSQL database (local or hosted)
- Optional: Google Gemini API key (`GEMINI_API_KEY`) and Upstash Redis REST credentials (`UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN`)

### 1. Clone the repository
```bash
git clone https://github.com/Vidhi-Mathur/Krikbuzz.git
cd Krikbuzz
```

### 2. Install dependencies
```bash
cd server
npm install

cd ../client
npm install
```

### 3. Configure environment variables
Example environment files are provided in `server/.env.example` and `client/.env.example`. The tables below document each environment variable, its purpose, and the expected value.

### 4. Generate Prisma client, run migrations, and seed data
Run from `server/` (note that Prisma uses `prisma7.config.ts`):
```bash
cd server
npx prisma generate --config prisma7.config.ts
npx prisma migrate deploy --config prisma7.config.ts
npx tsx prisma/seed.ts
```
*(If developing locally against a fresh database and creating new migrations, `npx prisma migrate dev --config prisma7.config.ts` can be used instead of `migrate deploy`.)*

### 5. Start the backend
```bash
cd server
npm run dev
```
For a production build and run:
```bash
cd server
npm run build
npm start
```
The server listens on `PORT` (defaults to `5000`), exposes REST routes under `/api`, attaches WebSockets at `/ws`, and automatically starts the `demo` simulator if the seeded `demo` match has `status = "LIVE"`.

### 6. Start the frontend
```bash
cd client
npm run dev
```
Open http://localhost:3000 in your browser.

---

## Environment Variables

### Server Environment Variables (`server/.env.example`)

| Variable | Description | Example |
|---|---|---|
| `ACCESS_SECRET_KEY` | Secret key used to sign and verify JWT access tokens. | `your_access_secret_key` |
| `DATABASE_URL` | PostgreSQL database connection string used by Prisma. | `postgresql://USER:PASSWORD@HOST:PORT/DATABASE` |
| `GEMINI_API_KEY` | Google Gemini API key for AI features. | `your_gemini_api_key` |
| `UPSTASH_REDIS_REST_URL` | Upstash Redis REST API endpoint. | `https://your-redis.upstash.io` |
| `UPSTASH_REDIS_REST_TOKEN` | Authentication token for Upstash Redis. | `your_upstash_redis_token` |
| `CLIENT_URL` | Frontend origin allowed by backend CORS. | `http://localhost:3000` |
| `PORT` | Port on which the Express server runs. | `5000` |

### Client Environment Variables (`client/.env.example`)

| Variable | Description | Example |
|---|---|---|
| `NEXT_PUBLIC_API_BASE_URL` | Base URL of the backend REST API. | `http://localhost:5000/api` |

---

## Test Logins

`server/prisma/seed.ts` seeds **only sample matches** (`demo`, `match-2`, `match-3`) and does **not** create any user or admin accounts.

- **No pre-seeded demo credentials exist in the repository.**
- **Fan account**: Register a new account via the `/signup` page or `POST /api/auth/signup` (all signups default to `role: "FAN"`).
- **Admin account** (needed only for `POST /api/matches/:id/simulate`): Sign up a user, then update `role` to `'ADMIN'` directly in PostgreSQL (e.g., via `psql` or Prisma Studio).

---

## API Documentation

All routes are mounted under `/api` in `server/src/routes/route.ts`. Authenticated routes require `Authorization: Bearer <token>`. Validation errors from Zod middleware (`server/src/middlewares/validate.ts`) return HTTP `400` with `{ message, code: "validation_error", fieldErrors }`.

### Health

#### `GET /api/health`
- **Auth**: Public
- **Response (`200`)**:
  ```json
  { "status": "ok" }
  ```
- **Notes**: Executes `SELECT 1` via Prisma to verify database connectivity; returns `500` if the database check fails.

---

### Authentication (`server/src/routes/auth.ts`)

#### `POST /api/auth/signup`
- **Auth**: Public
- **Body** (`signupSchema`):
  - `name`: string (trimmed, 2–40 chars)
  - `email`: valid email (trimmed, lowercased)
  - `password`: string (8–128 chars)
- **Example**:
  ```json
  {
    "name": "Aarav Sharma",
    "email": "aarav@example.com",
    "password": "password123"
  }
  ```
- **Response (`201`)**:
  ```json
  {
    "token": "<jwt>",
    "user": { "id": "uuid", "name": "Aarav Sharma", "email": "aarav@example.com", "role": "FAN" }
  }
  ```
- **Errors**: `400` validation error, `409` email already exists.

#### `POST /api/auth/login`
- **Auth**: Public
- **Body** (`loginSchema`): `{ "email": "...", "password": "..." }` (password 8–128 chars)
- **Response (`200`)**:
  ```json
  {
    "token": "<jwt>",
    "user": { "id": "uuid", "name": "Aarav Sharma", "email": "aarav@example.com", "role": "FAN" }
  }
  ```
- **Errors**: `400` validation error, `401` incorrect password, `404` user not found.

#### `GET /api/auth/me`
- **Auth**: Bearer token (`FAN` or `ADMIN`)
- **Response (`200`)**: `{ "user": { "id": "uuid", "name": "...", "email": "...", "role": "FAN" } }`
- **Errors**: `401` missing/expired/invalid token or user not found.

---

### Matches & Live Feed (`server/src/routes/match.ts`)

`:id` accepts either a match UUID (`Match.id`) or slug (`Match.slug`, e.g., `demo`).

#### `GET /api/matches`
- **Auth**: Public
- **Response (`200`)**: `{ "matches": [ ... ] }` ordered by `createdAt DESC`, each including ordered `innings` summaries (`id`, `inningsNumber`, `battingTeam`, `bowlingTeam`, `runs`, `wickets`, `legalBalls`, `status`).

#### `GET /api/matches/:id/balls?since=<seq>`
- **Auth**: Public
- **Query**: `since` (optional, non-negative integer, defaults to `0`)
- **Response (`200`)**:
  ```json
  {
    "balls": [
      {
        "id": "uuid",
        "matchId": "uuid",
        "inningsId": "uuid",
        "seq": 14,
        "overNumber": 3,
        "deliveryNumber": 2,
        "batsman": "Rohit Sharma",
        "bowler": "Mitchell Starc",
        "batsmanRuns": 4,
        "extras": 0,
        "totalRuns": 4,
        "extraType": null,
        "isLegal": true,
        "isWicket": false,
        "wicketType": null,
        "createdAt": "2026-12-26T10:00:00.000Z",
        "innings": { "inningsNumber": 1 },
        "commentary": { "content": "FOUR! ...", "status": "GENERATED" }
      }
    ],
    "lastSeq": 14
  }
  ```
- **Errors**: `400` invalid `:id` or `since`, `404` match not found.

#### `POST /api/matches/:id/simulate`
- **Auth**: Bearer token with `role === "ADMIN"`
- **Response (`201`)**: `{ "message": "Ball simulated successfully", "ball": { ... } }`
- **Errors**: `401` unauthorized, `403` forbidden (non-admin), `404` match not found, `500` if match is not `LIVE` or has no active innings (plain `Error` thrown in `generate.ts`).

---

### Predictions & Leaderboard

#### `GET /api/matches/:id/predictions`
- **Auth**: Bearer token
- **Response (`200`)**: `{ "predictions": [ ... ] }` for the authenticated user on the specified match, enriched with derived `status` (`"pending" | "locked" | "settled"`) and `actualRuns` (for settled overs).
- **Errors**: `401` unauthorized, `404` match not found.

#### `POST /api/matches/:id/predictions`
- **Auth**: Bearer token
- **Body** (`predictionSchema`):
  ```json
  { "innings": 1, "over": 6, "bucket": "6-10" }
  ```
  - `innings`: integer `1` or `2`
  - `over`: integer `1..20`
  - `bucket`: `"0-5"` | `"6-10"` | `"11+"`
- **Response (`201`)**: `{ "message": "Prediction submitted", "prediction": { ... } }`
- **Errors**: `400` validation error, `401` unauthorized, `404` match not found. *(Note: business-rule rejections such as over already started, match not live, or duplicate prediction currently throw plain `Error` / Prisma `P2002` inside `submitPrediction` and surface as `500`.)*

#### `GET /api/matches/:id/leaderboard`
- **Auth**: Public
- **Response (`200`)**:
  ```json
  {
    "leaderboard": [
      { "rank": 1, "userId": "uuid", "name": "Aarav", "points": 23, "correct": 3 }
    ],
    "updatedAt": "2026-12-26T10:00:00.000Z"
  }
  ```
- **Errors**: `404` match not found.

---

### Fan Chat & Ask the Match

#### `GET /api/matches/:id/chat`
- **Auth**: Public
- **Response (`200`)**: `{ "messages": [ ... ] }` (latest 50 messages ordered ascending by `createdAt`, each with `id`, `matchId`, `text`, `createdAt`, `user: { id, name }`).
- **Errors**: `404` match not found.

#### `POST /api/matches/:id/chat`
- **Auth**: Bearer token
- **Rate limit**: `5` messages per `10s` per user (`chatRateLimitMiddleware`)
- **Body** (`chatSchema`): `{ "text": "Great yorker!" }` (trimmed, 1–500 chars on server; UI caps input at 240 chars)
- **Response (`201`)**: `{ "message": { "id": "...", "matchId": "...", "text": "...", "createdAt": "...", "user": { "id": "...", "name": "..." } } }`
- **Errors**: `400` validation error, `401` unauthorized, `404` match not found, `422` blocked by moderation (`code: "moderation"`), `429` rate limited (`code: "rate_limited"`, `retryAfterMs`, `Retry-After` header).

#### `POST /api/matches/:id/ask`
- **Auth**: Public
- **Rate limit**: `5` requests per `1m` per user/IP (`aiRateLimitMiddleware`)
- **Body** (`askSchema`): `{ "question": "Who is the top scorer?" }` (trimmed, 1–400 chars)
- **Response (`200`)**:
  ```json
  {
    "answer": "Top run-scorers from stored deliveries: Rohit Sharma 42* (24 balls).",
    "available": true,
    "disclaimer": null,
    "answeredAt": "2026-12-26T10:00:00.000Z"
  }
  ```
- **Errors**: `400` validation error, `404` match not found, `429` rate limited.

---

## WebSocket Documentation

- **Connection URL**:
  `ws://<host>/ws?matchId=<idOrSlug>&since=<seq>` (production: `wss://krikbuzz-zec0.onrender.com/ws?matchId=demo&since=0`)
- **Handshake Validation**:
  - `matchId` must resolve to an existing match (`id` or `slug`); otherwise closes with `1008`.
  - `since` must be a non-negative safe integer (defaults to `0`); otherwise closes with `1008`.

### Supported Server → Client Events

| `type` | Trigger | Payload Structure |
| --- | --- | --- |
| `"ball"` | Replay on connect (`seq > since`) or new delivery committed in `simulateNextBall` | `{ "type": "ball", "seq": number, "ball": BallRecord, "match"?: MatchSummary }` (`match` included on live broadcasts) |
| `"commentary"` | Async AI/fallback commentary persisted in `generateBallCommentary` | `{ "type": "commentary", "ballId": string, "seq": number, "content": string }` |
| `"chat"` | Approved chat message persisted in `postChat` | `{ "type": "chat", "message": { "id": string, "matchId": string, "text": string, "createdAt": string, "user": { "id": string, "name": string } } }` |
| `"over_scored"` | 6th legal ball of an over completes and predictions are scored | `{ "type": "over_scored", "inningsNumber": number, "overNumber": number, "totalRuns": number }` |
| `"match_update"` | `demo` match finishes innings 2 and resets to innings 1 | `{ "type": "match_update", "match": MatchSummary }` |

### Broadcasting, Reconnection & Catch-up Behaviour
1. **Server-side buffer-then-drain (`server/src/services/broadcast.ts`)**:
   - New sockets are registered in `clients` with `replaying: true` and an empty `buffer: []` *before* querying PostgreSQL.
   - Any live ball broadcast while the DB query is running is pushed into `client.buffer`.
   - Missed balls (`seq > since`) are sent in ascending `seq` order, then `client.buffer` is sorted and drained skipping any `seq <= client.lastSeq`, before `client.replaying` flips to `false`.
2. **Client-side reconnect (`client/src/lib/api/socket.ts`)**:
   - Listens to `window` `online`/`offline` events and reconnects with exponential backoff (`1s` → capped at `15s` + random jitter).
   - If `lastSeq > 0`, calls `GET /api/matches/:id/balls?since=<lastSeq>` before opening the new socket and merges balls via `mergeBalls` (deduplicating by `seq`).
   - Both the homepage (`HomeScreen`) and match room (`MatchRoomProvider`) subscribe to `/ws` when a match is `LIVE`.

---

## AI Usage Log

This section documents how AI coding assistants were used during the development of Krikbuzz Live, based on work performed in this repository:

| Area | How AI Was Used | Outcomes & Human Review |
| --- | --- | --- |
| **Architecture & Schema Review** | Reviewed [schema.prisma](file:///c:/Practice/both/Krikbuzz/server/prisma/schema.prisma) against project requirements; discussed ball simulator state transitions, `demo` loop handling, and replay-safe WebSocket buffering. | Used to refine `Match.lastSeq`, `Innings` counters, `BallCommentary` async decoupling, and `broadcast.ts` buffer-then-drain design. |
| **Implementation Assistance** | Assisted with TypeScript NodeNext `.ts` import emission (`tsconfig.json`), frontend/backend API adapter alignment (`adapters.ts`, `client.ts`, `socket.ts`), `GET /api/auth/me` session restoration, Zod schemas (`server/src/schemas/*`, `client/src/lib/validation.ts`), Upstash rate-limit middleware (`ratelimit.ts`), reverse-chronological timeline sorting (`timeline-tab.tsx`), and homepage WebSocket sync (`home-screen.tsx`). | All generated changes were checked with `tsc`, `next build` / `prisma validate` where applicable, and reviewed directly against existing Express/Next.js code. |
| **Debugging & Diagnostics** | Identified root causes for page-reload sign-outs (in-memory token + stubbed `restore()`), `demo` slug lookup failures (`findMatchById`), homepage vs `/matches/:id` score drift (30s/15s SWR polling vs WebSocket), Next.js `cacheComponents` prerender errors, and Zod v4 optional query parsing. | Targeted fixes applied incrementally while keeping existing auth and UI styling intact. |
| **Code Review & Auditing** | Audited the repository against the specification to surface gaps (plain `Error` `500` responses in `prediction.ts`/`generate.ts`, `simulator.ts` loop re-throw, single-instance WS state, missing automated tests, and `PredictionBucket` `@map` migration drift). | Documented transparently in **Known Limitations** and [ARCHITECTURE.md](file:///c:/Practice/both/Krikbuzz/ARCHITECTURE.md). |
| **Documentation** | Drafted [README.md](file:///c:/Practice/both/Krikbuzz/README.md) and [ARCHITECTURE.md](file:///c:/Practice/both/Krikbuzz/ARCHITECTURE.md) directly from source files, Prisma schema, and package scripts (including Mermaid system and ER diagrams). | Cross-checked paths, endpoints, schemas, and environment variable names against the codebase. |

> **Note on runtime AI**: Separately from development tooling, the application itself integrates Google Gemini (`gemini-3.8-flash`) in `server/src/services/ai.ts` for non-blocking per-ball commentary, second-stage chat moderation, and grounded "Ask the Match" Q&A (see [ARCHITECTURE.md](file:///c:/Practice/both/Krikbuzz/ARCHITECTURE.md#ai-integration)).

---

## Known Limitations

1. **No automated test suite**: Contract tests, unit tests, and the 50-client WebSocket <1s benchmark test have not been added.
2. **Prediction & simulation error status codes**: `submitPrediction` (`server/src/services/prediction.ts`) and `simulateNextBall` (`server/src/services/generate.ts`) throw plain `Error` instances (and don't catch Prisma `P2002` duplicate errors), causing business-rule rejections (locked over, duplicate prediction, non-live match) to return HTTP `500` instead of `400`/`409`.
3. **Simulator error loop vulnerability**: In `server/src/services/simulator.ts`, `catch (err) { throw err }` inside `run()` leaves the next `setTimeout(run, INTERVAL)` unscheduled if any tick throws an exception, permanently stopping the `demo` simulator until server restart.
4. **`demo` loop clears history**: When `demo` completes its 2nd innings, `generate.ts` deletes all `Ball` and `Prediction` rows for `demo` while keeping `Match.lastSeq` incrementing. A client offline across an entire match reset will start cleanly on the next cycle without replaying the finished match.
5. **Single-instance WebSocket state**: `broadcast.ts` holds `clients` in an in-memory `Set`; horizontal scaling across 2+ backend instances without Redis pub/sub (`G1`) would isolate WebSocket rooms per process.
6. **Prisma `PredictionBucket` enum `@map` migration drift**: `server/prisma/schema.prisma` defines `@map("0-5")`, `@map("6-10")`, `@map("11+")` on `PredictionBucket`, whereas the initial migration SQL created `('RUNS_0_5', 'RUNS_6_10', 'RUNS_11_PLUS')` without a follow-up migration.
7. **Single-origin CORS configuration**: `server/src/server.ts` passes `process.env.CLIENT_URL ?? "http://localhost:3000"` as a single string rather than parsing comma-separated origins.
8. **Chat moderation cost per message**: Every chat message passing the local filter triggers a synchronous Gemini call (bounded by the 5 msgs / 10s rate limit), which adds latency and external API dependency to `POST /api/matches/:id/chat`.
9. **Missing `.env.example` & seeded test users**: Developers setting up locally must infer env vars from code/docs and create/promote test users manually.
10. **Hosting constraints**: Free/hobby Render tiers may sleep after inactivity, pausing the in-process `demo` ball simulator until woken by an HTTP request.