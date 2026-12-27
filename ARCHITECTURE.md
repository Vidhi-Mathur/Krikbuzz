# Krikbuzz Live — Technical Architecture

This document describes the implemented system architecture, data model, request and WebSocket lifecycles, ball simulator, AI integration, engineering trade-offs, and scalability characteristics of **Krikbuzz Live** based on direct inspection of `client/` and `server/`.

---

## System Architecture

```mermaid
flowchart TB
    Browser["Next.js Web Client (Vercel / localhost:3000)"]
    REST["Express 5 REST API (/api)"]
    WS["ws WebSocket Server (/ws)"]
    Sim["Ball Simulator Loop (setTimeout 2500ms)"]
    Prisma["Prisma 7 Client (@prisma/adapter-pg)"]
    PG[("PostgreSQL (krikbuzz)")]
    Upstash[("Upstash Redis (Rate Limiting)")]
    MemRL["In-Memory Rate Limit Fallback"]
    Gemini["Google Gemini API (gemini-3.8-flash)"]

    Browser -- "HTTPS / REST (Bearer JWT)" --> REST
    Browser -- "WSS /ws?matchId=...&since=..." --> WS

    REST --> Prisma
    REST -- "chat & ask rate limits" --> Upstash
    REST -. "fallback if Upstash unset/error" .-> MemRL
    REST -- "chat broadcast" --> WS
    REST -- "chat moderation & Ask Match" --> Gemini

    Sim -- "simulateNextBall()" --> Prisma
    Sim -- "broadcastBall / match_update / over_scored" --> WS
    Sim -. "async fire-and-forget commentary" .-> Gemini

    WS -- "since replay query" --> Prisma
    Prisma --> PG
```

### Component Responsibilities
- **Next.js Frontend (`client/`)**: App Router SPA/SSR hybrid using SWR for REST state caching, a centralized normalization layer (`adapters.ts`), `localStorage`-backed Bearer token persistence, and a native `WebSocket` client (`socket.ts`) used on both the homepage (`HomeScreen`) and match room (`MatchRoomProvider`).
- **Express Backend (`server/src/server.ts`)**: Single Node.js HTTP server hosting REST routes under `/api` (`routes/route.ts`, `routes/auth.ts`, `routes/match.ts`) and sharing the underlying `http.Server` instance with `ws`.
- **WebSocket Server (`server/src/services/broadcast.ts`)**: Attaches at `/ws`, tracks connected clients per canonical `matchId` in an in-memory `Set<Client>`, performs replay catch-up from PostgreSQL on connect, and fans out live deliveries, commentary, chat, and over-scoring notifications.
- **Ball Simulator (`server/src/services/simulator.ts` & `generate.ts`)**: Starts automatically at server boot for the `demo` match if `status === "LIVE"`, generating one weighted delivery every `2500 ms` and supporting admin-triggered single-ball stepping via `POST /api/matches/:id/simulate`.
- **PostgreSQL + Prisma 7 (`server/prisma/schema.prisma`)**: Source of truth for users, matches, innings, sequenced balls, ball commentary, predictions, and fan chat, connected via `@prisma/adapter-pg`.
- **Upstash Redis (`server/src/config/ratelimit.ts`)**: Used exclusively for sliding-window rate limiting on fan chat (`5 / 10s`) and Ask Match (`5 / 1m`), with an automatic per-process in-memory fallback when Upstash env vars are absent or unreachable. (Redis is **not** used for WebSocket pub/sub or response caching.)
- **Google Gemini (`server/src/services/ai.ts`)**: Called via `fetch` to `gemini-3.8-flash` for per-ball commentary, second-stage chat moderation, and open-ended grounded Q&A.

---

## Project Structure

### Backend (`server/`)
| Path | Responsibility |
| --- | --- |
| `src/server.ts` | Express app initialization, CORS, JSON/URL-encoded parsers, error middleware, HTTP server startup, auto-start of `demo` simulator, WebSocket attachment |
| `src/routes/route.ts` | Mounts `/health`, `/auth`, and `/matches` under `/api` |
| `src/routes/auth.ts` | Auth routes (`/signup`, `/login`, `/me`) with Zod body validation and JWT guard |
| `src/routes/match.ts` | Match, ball, prediction, leaderboard, chat, ask, and admin simulate routes |
| `src/controllers/auth.ts` | `signup`, `login`, `me` handlers (bcryptjs hashing, JWT signing) |
| `src/controllers/match.ts` | REST handlers for match listing, ball replay, predictions, leaderboard, chat, ask, and simulation |
| `src/controllers/controller.ts` | `checkHealth` (`SELECT 1` DB check) |
| `src/middlewares/auth.ts` | `authorizationMiddleware` verifying Bearer JWT and populating `req.user` |
| `src/middlewares/validate.ts` | `validateBody`, `validateParams`, `validateQuery` using Zod schemas |
| `src/middlewares/ratelimit.ts` | `chatRateLimitMiddleware` and `aiRateLimitMiddleware` (Upstash + memory fallback) |
| `src/schemas/auth.ts`, `src/schemas/match.ts` | Zod request validation schemas |
| `src/services/simulator.ts` | `ballSimulator` (`2500 ms` `setTimeout` loop) and `stopMatchSimulator` |
| `src/services/generate.ts` | `simulateNextBall` transaction, weighted outcome generation, strike/bowler rotation, innings transitions, `demo` loop reset |
| `src/services/broadcast.ts` | `attachWebsocket`, replay-safe buffering, `broadcastBall`, `broadcastChat`, `broadcastCommentary`, `broadcastMatchUpdate`, `broadcastOverScored` |
| `src/services/prediction.ts` | `submitPrediction`, `getUserPredictions`, `calculateLeaderboard`, `scorePredictions` |
| `src/services/ai.ts` | `generateBallCommentary`, `moderateChatMessage`, `askMatchQuestion`, `callLlmText` |
| `src/services/matchLookup.ts` | `findMatchById` (UUID or slug lookup) and `fetchMatchWithInnings` |
| `src/config/prisma.ts`, `src/config/ratelimit.ts` | PrismaPg client singleton and Upstash Redis/Ratelimit singletons |
| `src/utils/constant.ts`, `type.ts`, `express.d.ts` | Outcome weights, rosters, moderation terms, shared types, Express `Request.user` augmentation |
| `prisma/schema.prisma`, `prisma/seed.ts`, `prisma7.config.ts` | Database schema, seed script (`demo`, `match-2`, `match-3`), Prisma 7 CLI config |

### Frontend (`client/`)
| Path | Responsibility |
| --- | --- |
| `src/app/layout.tsx`, `providers.tsx` | Root dark-theme layout, `Suspense` boundaries for Next 16 `cacheComponents`, SWR global config, `AuthProvider` |
| `src/app/page.tsx`, `login/page.tsx`, `signup/page.tsx`, `matches/[id]/page.tsx` | App Router entry pages |
| `src/lib/api/config.ts` | Resolves `API_BASE_URL` and derives `WS_BASE_URL` |
| `src/lib/api/client.ts` | Fetch wrapper, Bearer token `localStorage` persistence, normalized API namespace (`api.auth`, `api.matches`, `api.balls`, `api.predictions`, `api.leaderboard`, `api.chat`, `api.ask`) |
| `src/lib/api/adapters.ts` | Central DTO normalization (`normalizeMatch`, `normalizeBall`, `withScoreAfter`, `mergeBalls`, `enrichMatchWithBalls`, `normalizePrediction`, `normalizeChatMessage`, `normalizeLeaderboard`) |
| `src/lib/api/socket.ts` | WebSocket connection manager with REST `?since=` replay, online/offline detection, exponential backoff |
| `src/lib/api/errors.ts`, `types.ts` | `ApiError` class and frontend domain types |
| `src/lib/validation.ts`, `constant.ts`, `match.ts`, `format.ts` | Client-side Zod schemas, cricket UI constants, prediction window calculation, formatters |
| `src/hooks/use-auth.tsx` | Auth context (`loading` / `authenticated` / `guest`), restore on mount, `login`, `signup`, `logout` |
| `src/hooks/use-matches.ts`, `use-match-room.tsx`, `use-match-features.ts` | SWR hooks and live WebSocket room state synchronization |
| `src/components/home/home-screen.tsx` | Match centre landing view with live WebSocket sync for featured match |
| `src/components/match/*` | `match-room.tsx`, `scoreboard.tsx`, `overview-tab.tsx`, `timeline-tab.tsx`, `prediction-tab.tsx`, `leaderboard-tab.tsx`, `chat-tab.tsx`, `ask-tab.tsx`, `match-card.tsx`, `bits.tsx`, `feed-status.tsx` |

---

## Data Model

Defined in `server/prisma/schema.prisma` (PostgreSQL).

```mermaid
erDiagram
    User ||--o{ Prediction : "submits"
    User ||--o{ Chat : "sends"
    Match ||--o{ Innings : "has"
    Match ||--o{ Ball : "records"
    Match ||--o{ Prediction : "scopes"
    Match ||--o{ Chat : "hosts"
    Innings ||--o{ Ball : "contains"
    Innings ||--o{ Prediction : "targets"
    Ball ||--o| BallCommentary : "has"

    User {
        string id PK
        string name
        string email UK
        string password
        UserRole role
        datetime createdAt
        datetime updatedAt
    }

    Match {
        string id PK
        string slug UK
        string name
        string team1
        string team2
        MatchStatus status
        int currentInnings
        int lastSeq
        datetime createdAt
        datetime updatedAt
    }

    Innings {
        string id PK
        string matchId FK
        int inningsNumber
        string battingTeam
        string bowlingTeam
        InningsStatus status
        int runs
        int wickets
        int legalBalls
        datetime createdAt
        datetime updatedAt
    }

    Ball {
        string id PK
        string matchId FK
        string inningsId FK
        int seq
        int overNumber
        int deliveryNumber
        string batsman
        string bowler
        int batsmanRuns
        int extras
        int totalRuns
        ExtraType extraType
        boolean isLegal
        boolean isWicket
        string wicketType
        datetime createdAt
    }

    BallCommentary {
        string id PK
        string ballId FK
        string content
        CommentaryStatus status
        datetime createdAt
        datetime updatedAt
    }

    Prediction {
        string id PK
        string userId FK
        string matchId FK
        string inningsId FK
        int inningsNumber
        int overNumber
        PredictionBucket bucket
        int points
        datetime scoredAt
        datetime createdAt
    }

    Chat {
        string id PK
        string userId FK
        string matchId FK
        string text
        datetime createdAt
    }
```

### Models, Constraints & Indexes
- **`User`**: `id` (UUID PK), `email` (unique), `password` (bcrypt hash), `role` (`UserRole`: `FAN` default | `ADMIN`).
- **`Match`**: `id` (UUID PK), `slug` (unique, e.g. `"demo"`), `status` (`MatchStatus`: `UPCOMING` | `LIVE` | `COMPLETED`), `currentInnings` (default `1`), `lastSeq` (default `0`). Indexed on `[status]`.
- **`Innings`**: Unique on `[matchId, inningsNumber]`, indexed on `[matchId]`, cascading delete from `Match`. Stores cached counters (`runs`, `wickets`, `legalBalls`) and `status` (`InningsStatus`: `NOT_STARTED` | `IN_PROGRESS` | `COMPLETED`).
- **`Ball`**: Unique on `[matchId, seq]`, indexed on `[matchId, seq]` and `[inningsId, seq]`, cascading delete from `Match` and `Innings`. Uses `ExtraType` (`WIDE`, `NO_BALL`, `BYE`, `LEG_BYE`, `PENALTY`).
- **`BallCommentary`**: `ballId` unique FK to `Ball` (cascade delete), `content` (nullable), `status` (`CommentaryStatus`: `PENDING` default | `GENERATED` | `FAILED`).
- **`Prediction`**: Unique on `[userId, matchId, inningsNumber, overNumber]` (enforces 1 prediction per fan per over per innings at the DB level). Indexed on `[matchId, inningsNumber, overNumber]` (for over-end scoring) and `[userId, matchId]`. Uses `PredictionBucket` (`RUNS_0_5`, `RUNS_6_10`, `RUNS_11_PLUS`).
  - **Schema/Migration Note**: `schema.prisma` specifies `@map("0-5")`, `@map("6-10")`, `@map("11+")` on `PredictionBucket`, while the applied migration (`20261222072304_init/migration.sql`) created the Postgres enum with values `'RUNS_0_5'`, `'RUNS_6_10'`, `'RUNS_11_PLUS'`.
- **`Chat`**: Indexed on `[matchId, createdAt]` and `[userId, createdAt]`, cascading delete from `User` and `Match`.

---

## Request Lifecycle

### 1. User Authentication & Reload Restoration
1. **Signup / Login**: Client validates fields with Zod (`client/src/lib/validation.ts`), then `POST /api/auth/signup` or `POST /api/auth/login` validates via `validateBody` (`server/src/schemas/auth.ts`). Password hashing/verification uses `bcryptjs` (`12` rounds on signup). Server issues a `1d` JWT (`{ sub: userId, role }`) signed with `ACCESS_SECRET_KEY`.
2. **Persistence & Reload**: `client/src/lib/api/client.ts` stores the JWT in `localStorage` (`krikbuzz.auth.token`). On page reload, `AuthProvider` calls `api.auth.restore()`, which sends the stored Bearer token to `GET /api/auth/me`. `authorizationMiddleware` verifies the JWT and `me()` re-fetches the user from PostgreSQL (clearing `localStorage` on `401`/`403`/`404`).

### 2. Fetching Matches & Initial Scorecard Hydration
1. `useMatches()` polls `GET /api/matches` (via SWR, `30s` background interval) and normalizes each row via `normalizeMatch`.
2. Both `HomeScreen` and `MatchRoomProvider` fetch `GET /api/matches/:id/balls?since=0`, normalize deliveries (`normalizeBall` + `withScoreAfter`), and pass them through `enrichMatchWithBalls(match, balls)` to derive batter/bowler lines, extras, and synchronized score/equation text.

### 3. Receiving Live Ball Updates
1. When a match is `LIVE`, `openMatchSocket` opens `/ws?matchId=<id>&since=<lastSeq>`.
2. On every incoming `"ball"` event, `mergeBalls` deduplicates by `seq`, recomputes `scoreAfter`, and updates SWR `['balls', matchId]` + `MATCHES_KEY` immediately (`revalidate: false`).
3. When `"commentary"` arrives asynchronously for a `seq`, the client updates `ball.text` in place.

### 4. Submitting & Settling Predictions
1. `openPredictionOver(match)` determines the open over (`legalBalls % 6 === 0 ? legalBalls / 6 + 1 : Math.floor(legalBalls / 6) + 2`).
2. `POST /api/matches/:id/predictions` authenticates the user, validates `{ innings, over, bucket }` via `predictionSchema`, and calls `submitPrediction`.
3. Inside `prisma.$transaction`, `submitPrediction` locks the `Innings` row (`FOR UPDATE`), confirms `status === 'IN_PROGRESS'`, checks whether any `Ball` already exists for `over` (handling illegal first balls that don't increment `legalBalls`), and inserts `Prediction` (protected by `@@unique([userId, matchId, inningsNumber, overNumber])`).
4. When the 6th legal delivery of an over commits in `simulateNextBall`, `scorePredictions` sums `totalRuns` for that over and awards `10` points (exact bucket), `3` points (adjacent bucket), or `0` points, then broadcasts `"over_scored"`.

### 5. Sending & Moderating Chat Messages
1. Authenticated `POST /api/matches/:id/chat` passes through `chatRateLimitMiddleware` (`5` requests / `10s` per `userId` via Upstash or memory fallback), then `validateBody(chatSchema)`.
2. `moderateChatMessage` checks `LINK_PATTERN` and `BLOCKED_TERMS` locally, then calls Gemini (`ALLOW`/`BLOCK`). Rejected messages return HTTP `422`.
3. Approved messages insert into `Chat` and trigger `broadcastChat(matchId, message)` to all WebSocket clients watching that match.

### 6. Asking the Match a Question
1. `POST /api/matches/:id/ask` passes `aiRateLimitMiddleware` (`5` requests / `1m` per user/IP) and `validateBody(askSchema)`.
2. `askMatchQuestion` queries `Match`, `Innings`, and all `Ball` rows for the match, aggregates exact batter/bowler/extras stats in memory, answers common cricket/refusal patterns deterministically, or prompts `gemini-3.8-flash` with `databaseFacts` JSON.

---

## Ball Simulator

Implemented across `server/src/server.ts`, `server/src/services/simulator.ts`, and `server/src/services/generate.ts`:

- **Startup & Match Selection**: On HTTP listen (`server.ts`), the server queries `Match` where `slug = "demo"`. If `status === "LIVE"`, it calls `ballSimulator(demoMatch.id)`. `runningMatches` (`Set<string>`) guards against launching duplicate loops for the same `matchId` in one process.
- **Simulation Interval**: `ballSimulator` runs an async `run()` function, checks `match.status === "LIVE"` in PostgreSQL (calling `stopMatchSimulator` if not live), awaits `simulateNextBall(matchId)`, and schedules the next run with `setTimeout(run, 2500)`.
- **Ball Generation Logic**:
  - `generateDelivery()` selects an outcome from `outcomes` (`utils/constant.ts`) using cumulative probability weights summing to `100` (dot `30%`, 1 run `32%`, 2 runs `10%`, 3 runs `2%`, 4 runs `13%`, 6 runs `6%`, wide `3%`, no-ball `2%`, bowled wicket `2%`).
  - Inside `prisma.$transaction`:
    - Locks the active `Innings` row (`SELECT ... FOR UPDATE`).
    - Reads prior balls of the active innings and runs `pickCurrentStrikerAndBowler` to compute strike rotation (odd legal runs, end of over) and next batter/bowler from `TEAM_ROSTERS`.
    - Atomically increments `Match.lastSeq` and creates the `Ball` row with `overNumber = Math.floor(legalBalls / 6) + 1` and `deliveryNumber = (legalBalls % 6) + 1`.
    - Updates `Innings` counters (`runs`, `wickets`, `legalBalls`).
    - Evaluates innings completion (`newLegalBalls >= 120`, `newWickets >= 10`, or 2nd-innings `newRuns >= targetRuns`):
      - End of Innings 1: marks Innings 1 `COMPLETED`, upserts/activates Innings 2 with swapped teams, sets `Match.currentInnings = 2`.
      - End of Innings 2 on `demo`: deletes `Ball` and `Prediction` rows for `demo`, resets Innings 1 (`IN_PROGRESS`, `0/0`) and Innings 2 (`NOT_STARTED`, `0/0`), sets `currentInnings = 1`, and preserves `Match.lastSeq`.
      - End of Innings 2 on non-demo matches: marks Innings 2 and `Match` as `COMPLETED`.
- **Broadcasting & Follow-up Work**: After `$transaction` commits, `simulateNextBall` fetches the updated match snapshot (`fetchMatchWithInnings`), broadcasts `"match_update"` (on `demo` reset) or `"ball"` (otherwise), scores predictions synchronously if the 6th legal ball just completed (`broadcastOverScored`), and triggers `generateBallCommentary` fire-and-forget.
- **Error Handling & Restart Behaviour**:
  - **Current limitation**: In `simulator.ts`, `catch (err) { throw err }` re-throws any failure inside `run()` before reaching `setTimeout(run, INTERVAL)`, which stops the `demo` loop on an unhandled error. Similarly, an error inside `scorePredictions` in `generate.ts` is re-thrown.
  - **Restarts / Sleep**: Because `runningMatches` is purely in-memory, a process restart or Render sleep resets the loop; on next boot, `server.ts` restarts `ballSimulator` for `demo` from its persisted PostgreSQL state (`lastSeq`, `Innings`, `Ball`).

---

## WebSocket Architecture

Implemented in `server/src/services/broadcast.ts` and `client/src/lib/api/socket.ts`:

- **Server Connection Management**:
  - `WebSocketServer` shares the Express HTTP server on path `/ws`.
  - Extracts `matchId` and `since` from query params, resolves `matchId` via `findMatchById` (supporting both UUID and slug), and stores each connection as a `Client` (`socket`, `matchId` canonical UUID, `lastSeq`, `replaying`, `buffer`) in `clients` (`Set<Client>`).
  - Removes clients on `close`, `error`, or non-`OPEN` `readyState` during broadcast.
- **Replay & Ordering Guarantee (Buffer-then-Drain)**:
  1. Client is added to `clients` with `replaying: true` before the replay query starts.
  2. Any ball committed while the DB query is in flight is intercepted in `broadcastBall` and appended to `client.buffer`.
  3. Server fetches `Ball` rows where `matchId = match.id AND seq > since` ordered `seq ASC`, sends each as `{ type: "ball", seq, ball }`, and updates `client.lastSeq`.
  4. Server sorts `client.buffer` by `seq`, sends any balls with `seq > client.lastSeq`, clears `client.buffer`, and sets `client.replaying = false`.
- **Broadcasting Behaviour**:
  - `sendToMatchClients` (used for `chat`, `commentary`, `match_update`, `over_scored`) serializes JSON once and writes to all matching `OPEN` clients.
  - `broadcastBall` checks `replaying` and `ball.seq <= client.lastSeq` per client and serializes `{ type: "ball", seq, ball, match }` per open client.
- **Client Reconnect & Catch-up**:
  - `openMatchSocket` tracks `lastSeq`, triggers REST `GET /api/matches/:id/balls?since=<lastSeq>` before reconnecting when `lastSeq > 0`, listens for browser `online`/`offline` events, and uses exponential backoff (`min(15000, 1000 * 2^(attempt-1)) + jitter`).
  - Both REST replay and WebSocket replay funnel into `mergeBalls`, which deduplicates by `seq` and sorts ascending.

---

## AI Integration

All LLM calls share `callLlmText(systemPrompt, userPrompt, timeoutMs)` in `server/src/services/ai.ts`, which sends a `POST` request to `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.8-flash:generateContent` with `temperature: 0.2`, `maxOutputTokens: 200`, and an `AbortController` timeout, returning `null` on any HTTP/network/timeout failure.

1. **Ball-by-Ball Commentary (`generateBallCommentary`)**
   - **Prompt/Context**: Instructed to write one sentence using *only* the single-ball JSON (`over`, `delivery`, `batsman`, `bowler`, `batsmanRuns`, `extras`, `totalRuns`, `extraType`, `isWicket`, `wicketType`, `teamScore`), explicitly forbidding invented stats/venues.
   - **Post-processing & Persistence**: Collapses whitespace, slices to `220` chars (falling back to `buildDeterministicBallCommentary`), upserts `BallCommentary` (`status: "GENERATED"`), and emits WS `"commentary"`.
2. **Fan Chat Moderation (`moderateChatMessage`)**
   - **Pre-filter**: Rejects URLs/domains (`LINK_PATTERN`) and `BLOCKED_TERMS` immediately with HTTP `422` (`code: "moderation"`).
   - **LLM Classifier**: Prompts Gemini (`2500 ms` timeout) to reply `ALLOW` or `BLOCK` on raw chat `text`. Throws `422` if response starts with `BLOCK`; fails open (`null` → allow) if Gemini is unavailable.
3. **Ask the Match (`askMatchQuestion`)**
   - **Data Aggregation**: Aggregates `batters`, `bowlers`, `extrasByInnings`, `chase` equation, `topBatters`, `topBowlers`, `lastBall`, and `lastWicket` solely from persisted `Match`, `Innings`, and `Ball` rows.
   - **Guardrails**:
     - Immediately refuses venue, stadium, city, weather, pitch, toss, umpire, and crowd queries (not stored in DB).
     - Immediately refuses live match outcome predictions.
     - Answers common statistical queries (`top scorer`, `bowler`, `score`/`equation`, `run rate`, `last wicket`, `this over`, `extras`, `teams`) deterministically in TypeScript without an LLM call.
     - For open-ended queries, sends `groundedContext` (`databaseFacts`) to Gemini (`4500 ms` timeout) instructing it to answer only from the JSON or start with `UNAVAILABLE:`—mapping `UNAVAILABLE:` (and any Gemini failure) to `{ available: false, answer, disclaimer }`.

---

## Engineering Decisions and Trade-offs

| Area | Decision Observed | Reasoning & Trade-offs |
| --- | --- | --- |
| **Database & ORM** | PostgreSQL with Prisma 7 (`@prisma/adapter-pg`, explicit SQL `FOR UPDATE` locks) | Relational schema enforces unique `(matchId, seq)` and `(userId, matchId, inningsNumber, overNumber)` constraints natively. Using raw SQL `FOR UPDATE` locks on `Innings` avoids race conditions between concurrent ball simulation and prediction locking. *(Inferred rationale: chosen for transactional integrity over NoSQL.)* |
| **REST vs WebSockets** | REST for auth, initial hydration, mutations, and catch-up queries; native `ws` for live push | Standard `ws` keeps wire framing minimal and compatible with raw WebSocket clients without Socket.IO overhead, while REST handles request/response validation, HTTP status codes (`401`, `422`, `429`), and stateless reads. |
| **Caching Strategy** | Client-side SWR caches (`['matches']`, `['balls', id]`, `['leaderboard', id]`, `['chat', id]`) updated in place via WS; no server-side application cache yet | Avoids stale server cache invalidation bugs during rapid 2.5s simulator ticks and `demo` resets, at the cost of hitting PostgreSQL on every initial page load, `/ws` reconnect replay, and `/leaderboard` poll. |
| **Ball Simulator Design** | In-process `setTimeout` loop (`2500 ms`) + DB-persisted `Innings` counters + weighted random outcomes | `setTimeout` after `await` prevents overlapping ticks if a DB transaction is slow, and persisting state in PostgreSQL lets the simulator survive restarts—unlike an in-memory match engine. Trade-off: `demo` deletion on loop reset discards previous-match history, and `catch { throw err }` halts the loop on error. |
| **AI Integration** | Direct Gemini REST `fetch` + deterministic fast paths/fallbacks + async commentary | Avoiding an extra SDK keeps server bundle minimal, and running commentary asynchronously guarantees LLM latency (`<3.5s`) never delays `<1s` ball delivery. Calling Gemini on every unflagged chat message trades higher API usage for stronger abuse detection beyond keyword lists. |
| **Deployment Architecture** | Vercel (Next.js) + Render (Node/Express/WS) + PostgreSQL + Upstash Redis | Separates serverless static/edge Next.js hosting from a stateful persistent WebSocket/simulator Node process. *(Inferred rationale: Vercel serverless functions cannot hold long-lived `ws` connections or background simulator timers, motivating Render for the backend.)* |

---

## Reliability and Scalability

### Current Safeguards
- **Row-level locking**: `SELECT ... FOR UPDATE` on `Innings` prevents concurrent `simulateNextBall` or `submitPrediction` transactions from corrupting `legalBalls` or accepting predictions after an over starts.
- **Unique sequence & prediction constraints**: `@@unique([matchId, seq])` and `@@unique([userId, matchId, inningsNumber, overNumber])` protect integrity at the database layer.
- **Replay ordering**: Server-side `replaying` buffer + client-side `mergeBalls` deduplication ensure reconnects receive missed balls in order.
- **Rate limiting with resilience**: `chatRateLimitMiddleware` and `aiRateLimitMiddleware` use Upstash Redis sliding windows and automatically degrade to in-memory windows if Redis is unconfigured or errors.
- **LLM isolation & timeouts**: `AbortController` timeouts (`2.5s`–`4.5s`) and deterministic fallbacks prevent Gemini slowdowns from blocking the live ball feed.