# Kafka Notifications Monorepo

> A hexagonal **NestJS + Next.js** stack that consumes a Kafka event stream,
> evaluates pluggable limit rules, persists notifications in MongoDB, fans them
> out via a second Kafka topic, and renders them in real time on a dashboard.

![Node.js](https://img.shields.io/badge/Node.js-22.13.1-339933?logo=node.js&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-5.8-3178C6?logo=typescript&logoColor=white)
![NestJS](https://img.shields.io/badge/NestJS-10-E0234E?logo=nestjs&logoColor=white)
![Next.js](https://img.shields.io/badge/Next.js-15-000000?logo=next.js&logoColor=white)
![pnpm](https://img.shields.io/badge/pnpm-9-F69220?logo=pnpm&logoColor=white)
![Turborepo](https://img.shields.io/badge/Turborepo-2-EF4444?logo=turborepo&logoColor=white)

<details>
<summary><strong>Table of contents</strong></summary>

1. [Original brief](#original-brief)
2. [At a glance](#at-a-glance)
3. [Tech stack](#tech-stack)
4. [Repository layout](#repository-layout)
5. [Prerequisites](#prerequisites)
6. [Quick start (Docker-only)](#quick-start-docker-only)
7. [Developer workflow (hybrid)](#developer-workflow-hybrid)
8. [Configuration](#configuration)
9. [API](#api)
10. [Limits](#limits)
11. [Testing](#testing)
12. [Architecture & design](#architecture--design)
13. [Troubleshooting](#troubleshooting)

</details>

---

## Original brief

> _Reproduced verbatim from [`test_task/README.md`](test_task/README.md) — the
> immutable source of truth for acceptance. Nothing below this line has been
> edited; everything after this section is our implementation on top of it._

### Technical Test

#### Tech Stack

- [Node.js](https://nodejs.org/en/) - >=22.13.1
- [Typescript](https://www.typescriptlang.org/)
- [NestJS](https://nestjs.com/)
- [Docker](https://www.docker.com/)
- [Kafka](https://kafka.apache.org/)
- [MongoDB](https://www.mongodb.com/)

#### Description

We have a Kafka stream that logs all actions performed in the system. Messages are categorized by area and action. The known areas are: `user`, `payment`, and `top-secret`, while the possible actions are: `create`, `read`, `update`, and `delete` (`CRUD`). Each message is associated with a user via its `userId`.

##### Example message

```json
{
  "userId": 83,
  "scope": "user.delete",
  "date": "2025-04-01T05:19:30.478Z"
}
```

You can generate test messages using the `./test-producer.ts` script:

```sh
KAFKA_BROKERS={{ BROKER_URL }} npm run test-producer
```

Make sure to replace `{{ BROKER_URL }}` with the actual Kafka broker URL.

##### Task

Your task is to create a microservice that tracks system events and generates a notification in a MongoDB database when a limit is exceeded. These notifications should include the `user`, `date`, and type of `limit` that was surpassed.

Add a web page that displays the stored notifications. At minimum, it should:

- Fetch notifications from an API endpoint
- Display them in a readable format (table, list, or cards)

**Bonus:** Feel free to enhance it — filtering, real-time updates, charts, better UX — whatever you'd enjoy building. This is your space to showcase frontend skills if you want to.

##### Limits

| Name                        | Description                                     |
| --------------------------- | ----------------------------------------------- |
| `3_USER_DELETIONS`          | An user deleted 3 resources in a row            |
| `TOP_SECRET_READ`           | An user made a read to `top-secret` resource    |
| `2_USER_UPDATED_IN_1MINUTE` | An user updated 2 users in a 1 minute timeframe |

##### Extensibility

Since requirements may evolve over time, the system should be flexible enough to allow new limits to be defined or for other applications to consume this information for different purposes.

#### Requirements / Goals

##### 1. Monorepo

Set up a monorepo-based project using the technology of your choice (`pnpm`, `nx`, `turborepo`, etc.).

- Create applications and libraries needed for the test.

##### 2. Microservice

Add a NestJS application in Monorepo.

- Implement Consumer logic to process events and check limits.
- When a limit is exceeded, store a `notification` in the MongoDB `notifications` collection.

**NOTES:**

- Ensure the required infrastructure is available by providing a `docker-compose.yml`.
- Make any necessary changes to the repository to develop the test.

##### 3. Architecture

Design a **scalable and maintainable architecture** that meets both current and future requirements. Consider **Domain-Driven Design (DDD)** to structure the system effectively. Apply industry **best practices, design patterns, and methodologies** to ensure flexibility and long-term maintainability.

##### 4. Performance

The system must efficiently handle a **high volume of events**, process them in real-time, and generate notifications with minimal latency. Optimize for throughput and responsiveness.

##### 5. Testing

Ensure the system behaves as expected by writing comprehensive tests. You are free to use any testing framework of your choice. Cover critical functionality, including edge cases and performance constraints.

##### 6. Documentation

Provide **clear and concise documentation** covering:

- System architecture and design choices
- How to set up and run the application
- Testing procedures
- Infrastructure and deployment details

---

## At a glance

```mermaid
flowchart LR
  Producer["test-producer.ts"] -->|"test.events.system"| Kafka[(Kafka)]
  Kafka -->|"batch consume"| Consumer["apps/consumer (NestJS)"]
  Consumer -->|"state R/W"| Redis[(Redis)]
  Consumer -->|"insert notification"| Mongo[(MongoDB)]
  Consumer -->|"publish notification.created"| Kafka
  Kafka -->|"subscribe"| Api["apps/api (NestJS)"]
  Api -->|"WS push"| Web["apps/web (Next.js)"]
  Web -->|"GET /notifications"| Api
  Api -->|"find/query"| Mongo
  Consumer -. "poison-pill" .-> DLQ[(test.events.system.dlq)]
```

**In one paragraph.** `apps/consumer` reads `test.events.system` in batches, validates each message with Zod, runs it through a pluggable `RuleEngine` backed by Redis (counters + sliding windows), and writes notifications to MongoDB with a hash-based unique key so replays are safe. Every new row is fanned out on a second topic `notification.created`; `apps/api` subscribes to that topic and broadcasts via socket.io to `apps/web`, which renders a live dashboard with filtering and cursor pagination.

## Tech stack

- **Runtime** — Node.js 22.13.1 (`.nvmrc`), TypeScript 5.8
- **Backend** — NestJS 10, kafkajs 2.2, Mongoose 8, ioredis 5, socket.io 4
- **Frontend** — Next.js 15 (App Router, React 19), React-Query, Zod, Recharts
- **Infra** — Kafka 3.8 (KRaft single broker), MongoDB 7, Redis 7
- **Tooling** — pnpm 9 workspaces, Turborepo 2, ESLint 9, Prettier 3, Husky +
  lint-staged, dependency-cruiser (module boundary enforcement)
- **Tests** — Jest (unit + testcontainers integration), Vitest + Testing
  Library (UI)

## Repository layout

```
apps/
  consumer/                Kafka consumer + rule engine composition root
  api/                     REST + WebSocket for the dashboard
  web/                     Next.js 15 dashboard UI
libs/
  contracts/               Zod schemas + shared TS types (single source of truth)
  domain/                  SystemEventEntity, NewNotification, triggerEventHash
  application/             Ports + use-cases + RuleEngine
  limits/                  Plug-in limit rules (Strategy pattern)
  infrastructure/
    kafka/                 KafkaModule (consumer, producer, DLQ, publisher)
    mongo/                 MongooseModule + repositories
    redis/                 Redis-backed ActivityStateStore
  testing/                 Testcontainers harness + integration specs
docker/                    Dockerfiles (consumer, api, web)
test_task/                 Original brief + reference producer (immutable)
docker-compose.yml         Kafka, Mongo, Redis, consumer, api, web
test-producer.ts           Host-side synthetic event generator
```

## Prerequisites

- **Node.js 22.13.1** — `nvm use` auto-picks from `.nvmrc`
- **pnpm 9.15+** — `corepack enable` will pin the right version
- **Docker 24+** and **Docker Compose v2**
- ~6 GB of free RAM recommended (Kafka + Mongo + Redis + 3 apps)

## Quick start (Docker-only)

```sh
cp .env.example .env
docker compose up --build
```

This brings up:

| URL                   | What                            |
| --------------------- | ------------------------------- |
| http://localhost:3000 | Next.js dashboard               |
| http://localhost:3001 | NestJS API (Swagger at `/docs`) |
| http://localhost:8080 | Kafka UI (Provectus)            |
| http://localhost:8081 | Mongo Express                   |
| `localhost:9094`      | Kafka external listener         |
| `localhost:27017`     | MongoDB                         |
| `localhost:6379`      | Redis                           |

In a second shell, feed the stream with synthetic events:

```sh
KAFKA_BROKERS=localhost:9094 pnpm test-producer
```

## Developer workflow (hybrid)

Run infra in Docker, apps on host with hot reload:

```sh
pnpm install
docker compose up -d kafka kafka-ui mongo mongo-express redis
cp .env.example .env

# Terminal 1 — consumer with hot reload
pnpm --filter @nt/consumer dev

# Terminal 2 — API with hot reload
pnpm --filter @nt/api dev

# Terminal 3 — dashboard
pnpm --filter @nt/web dev

# Terminal 4 — feed the stream
KAFKA_BROKERS=localhost:9094 pnpm test-producer
```

## Configuration

All runtime options are sourced from environment variables. `.env.example`
ships sensible defaults for host-side runs. Docker Compose overrides the
broker host, the Mongo URI, and the Redis URL for the in-network names.

### Kafka

| Variable                    | Default                  | Purpose                                           |
| --------------------------- | ------------------------ | ------------------------------------------------- |
| `KAFKA_BROKERS`             | `localhost:9094`         | Comma-separated bootstrap servers                 |
| `KAFKA_CLIENT_ID`           | `nt-consumer`            | Client ID sent to brokers                         |
| `KAFKA_CONSUMER_GROUP`      | `nt-consumer-group`      | Consumer group for the ingest topic               |
| `KAFKA_EVENTS_TOPIC`        | `test.events.system`     | Inbound event stream                              |
| `KAFKA_DLQ_TOPIC`           | `test.events.system.dlq` | Dead-letter topic for poison pills                |
| `KAFKA_NOTIFICATIONS_TOPIC` | `notification.created`   | Fan-out topic the API subscribes to               |
| `KAFKA_NOTIFICATIONS_GROUP` | `nt-api-notifications`   | Consumer group the API uses for real-time fan-out |

### Storage

| Variable           | Default                                   | Purpose                                                            |
| ------------------ | ----------------------------------------- | ------------------------------------------------------------------ |
| `MONGO_URI`        | `mongodb://localhost:27017/notifications` | Mongoose connection string                                         |
| `REDIS_URL`        | `redis://localhost:6379`                  | ioredis connection URL                                             |
| `REDIS_KEY_PREFIX` | `nt:`                                     | Namespace for all Redis keys (collision safety across deployments) |

### HTTP / WS

| Variable              | Default                 | Purpose                                   |
| --------------------- | ----------------------- | ----------------------------------------- |
| `API_PORT`            | `3001`                  | NestJS API port                           |
| `API_CORS_ORIGIN`     | `http://localhost:3000` | Allow-list for REST and WebSocket origins |
| `WEB_PORT`            | `3000`                  | Next.js port                              |
| `NEXT_PUBLIC_API_URL` | `http://localhost:3001` | REST base URL used by the dashboard       |
| `NEXT_PUBLIC_WS_URL`  | `ws://localhost:3001`   | WebSocket base URL used by the dashboard  |

### Limits (tunable without redeploy)

| Variable                           | Default | Effect                                                            |
| ---------------------------------- | ------- | ----------------------------------------------------------------- |
| `LIMIT_USER_DELETIONS_THRESHOLD`   | `3`     | Streak length that trips `THREE_USER_DELETIONS`                   |
| `LIMIT_USER_UPDATE_WINDOW_SECONDS` | `60`    | Sliding window for `TWO_USER_UPDATED_IN_1_MINUTE`                 |
| `LIMIT_USER_UPDATE_THRESHOLD`      | `2`     | Count inside the window that trips `TWO_USER_UPDATED_IN_1_MINUTE` |

### Logging

| Variable    | Default | Values                                    |
| ----------- | ------- | ----------------------------------------- |
| `LOG_LEVEL` | `info`  | `trace`, `debug`, `info`, `warn`, `error` |

## API

Interactive reference: **Swagger UI at `http://localhost:3001/docs`** (once the
API is running). All endpoints validate inputs with Zod; schemas are shared
with the frontend via `@nt/contracts`.

### REST

| Method & path                | Description                                                                                                |
| ---------------------------- | ---------------------------------------------------------------------------------------------------------- |
| `GET /healthz`               | Process-level liveness probe (excluded from Swagger). Returns `{ ok: true }`.                              |
| `GET /limits`                | Known limit codes with human-readable descriptions — drives the UI filter dropdown.                        |
| `GET /notifications`         | Cursor-paginated list. Filters: `userId`, `limit`, `from`, `to`, `cursor`, `pageSize` (1–200, default 50). |
| `GET /notifications/:id`     | Single notification by Mongo `_id`.                                                                        |
| `GET /notifications/summary` | Counts per limit code. Drives the Breakdown-by-limit chart.                                                |

### WebSocket

- **Namespace** — `/notifications`
- **Transport** — `websocket` (no polling fallback)
- **Event** — `notification.created` with the full `PersistedNotification` payload
- **CORS** — controlled by `API_CORS_ORIGIN`

### Example

```sh
curl http://localhost:3001/notifications?limit=TOP_SECRET_READ&pageSize=10
```

## Limits

Three rules ship with the system. Thresholds are tunable via env variables
(see [Configuration](#configuration)). Rule class names keep the original
brief's spirit while using idiomatic, enum-compatible identifiers.

| Code                           | Condition                                                      | Storage                                    |
| ------------------------------ | -------------------------------------------------------------- | ------------------------------------------ |
| `THREE_USER_DELETIONS`         | User performs 3 `*.delete` events in a row                     | Redis counter + streak reset on non-delete |
| `TOP_SECRET_READ`              | Any `top-secret.read`                                          | Stateless                                  |
| `TWO_USER_UPDATED_IN_1_MINUTE` | User performs 2 `user.update` events inside a 60-second window | Redis sorted-set sliding window            |

Adding a fourth rule is three small edits: add the enum value in
`libs/contracts/src/limit-code.ts`, implement a `LimitRule` class in
`libs/limits/src/`, and register it in `libs/limits/src/limits.module.ts`
under the `LIMIT_RULES` multi-provider. The consumer, API, `/limits`
endpoint, and UI filter dropdown pick it up automatically.

## Testing

```sh
pnpm test                                   # all unit tests across workspaces
pnpm --filter @nt/testing test:integration  # docker-based integration suite
pnpm --filter @nt/api test                  # API controllers (supertest)
pnpm --filter @nt/web test                  # RTL + Vitest (UI)
pnpm lint                                   # ESLint across the whole repo
pnpm typecheck                              # tsc --noEmit across workspaces
pnpm format:check                           # Prettier dry-run
pnpm depcheck:boundaries                    # dependency-cruiser — enforces module boundaries
```

- **Unit tests** live next to the code they cover (`*.spec.ts`) and do not
  need any external services.
- **Integration tests** spin up real Kafka, Mongo, and Redis containers via
  [Testcontainers](https://node.testcontainers.org/) and drive the full
  use-case end-to-end. Requires a running Docker daemon.
- **API controllers** are exercised with Supertest against an in-process Nest
  testing module.
- **UI** — React Testing Library + Vitest.

## Architecture & design

- **Hexagonal / DDD-lite.** Domain and application layers depend on no
  framework. Ports live in `@nt/application` (e.g. `NotificationRepository`,
  `RulesState`, `EventProducer`); adapters live under `libs/infrastructure/*`
  (Mongo, Redis, Kafka) and are wired through NestJS DI tokens.
- **Strategy-based rule engine.** `LIMIT_RULES` is a DI multi-provider of
  `LimitRule` objects, iterated by `RuleEngine`. Adding a rule touches three
  files and zero existing code paths.
- **At-least-once + hash idempotency.** Kafka offsets are committed manually
  only after the use case succeeds. A SHA-1 of `(userId, scope, date, limit)`
  is the unique index in MongoDB, so duplicate inserts on replay are silently
  skipped.
- **Dead-letter queue.** JSON-parse and Zod-validation failures are diverted
  to `test.events.system.dlq` with a machine-readable `reason`, original
  payload, partition/offset, and timestamp. The main consumer keeps advancing
  — a poison pill never stalls the pipeline.
- **Event-time correctness.** Every rule uses `event.occurredAt` (the
  producer-supplied `date`), not wall-clock `Date.now()`. Replays and
  late-arriving events produce deterministic results.
- **Fan-out via a second Kafka topic.** After each notification is persisted,
  the consumer publishes to `notification.created`. `apps/api` subscribes and
  forwards to socket.io clients; any other service can subscribe
  independently, satisfying the "other applications may consume this
  information" requirement from the brief.
- **Zod as the wire contract.** Every boundary (Kafka JSON, HTTP query/body,
  WebSocket payload) is parsed with the matching schema from `@nt/contracts`.
  The same schemas produce the TypeScript types used by the web app.
- **Cursor pagination.** Compound sort `(triggeredAt desc, _id desc)` plus a
  base64-encoded cursor — deterministic total order, stable under concurrent
  inserts, no `skip()` cost at high offsets.

## Troubleshooting

**Kafka inside compose vs on host.** Two listeners are advertised:
`kafka:9092` (internal, for services inside the compose network) and
`localhost:9094` (external, for host-side scripts and local `pnpm dev`).
`.env.example` ships `KAFKA_BROKERS=localhost:9094` so `cp .env.example .env`
works out of the box.

**Message ordering.** The root `test-producer.ts` sets
`key = String(userId)` on every message, so events for the same user land on
the same partition and are processed in order. The original
`test_task/test-producer.ts` omits the key and is kept only as an immutable
reference. The consumer also sets `key = String(userId)` when it publishes to
`notification.created`, preserving per-user ordering all the way to the UI.

**Rebuilding after schema edits.** `pnpm install` followed by `pnpm build`
re-runs all `tsc`-based packages in the right order via Turborepo's task
graph; hot-reload `pnpm dev` also picks up `@nt/contracts` changes through
tsup's incremental watch.

**DI failures after `lint --fix`.** This repo intentionally **disables**
`@typescript-eslint/consistent-type-imports` (see the comment in
`eslint.config.mjs`). Do **not** convert class imports into `import type {}`:
NestJS relies on their runtime values for dependency injection, and the fix
produces a confusing `Nest can't resolve dependencies of …` error at startup.
Interface and pure-type imports can (and should) still use `import type`.

**Docker resource budget.** The full stack — Kafka + Mongo + Redis + 3 apps +
Kafka UI + Mongo Express — runs comfortably in ~3 GB of container RAM.
Docker Desktop's default 2 GB is tight; 6 GB is the recommended budget.

**Stopping the stack cleanly.** `docker compose down` removes containers and
the internal network but keeps the named volumes (`kafka_data`, `mongo_data`,
`redis_data`). Use `docker compose down -v` to wipe persistent state.
