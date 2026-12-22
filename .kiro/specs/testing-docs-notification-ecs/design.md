# Design Document

## Overview

This design covers five issues in one spec: API integration tests (#655), more coverage (#656), documentation (#908), a notification bell in web and mobile (#909), and finishing the ECS Express migration (#2215).

Findings from the current code that shape the design:

- `apps/api/src/hooks/getting-message.ts` calls `argon2.verify(...)` without `await`. The returned Promise is always truthy, so a wrong message password is never rejected by that hook. Requirement 1.4 needs this fixed, and the integration test will fail until it is.
- `apps/api/src/channels.ts` publishes every service event to the `authenticated` channel and logs on each publish. The bell needs events delivered to the recipient only (Requirements 4.8, 4.9), so the publisher must change.
- The message model has no read state. `openedAt` is new.
- `apps/web` uses the Feathers REST client, which receives no events. `apps/mobile` uses `http` and its home screen is a placeholder.
- `TmeEcsStack` already uses `CfnExpressGatewayService` with `healthCheckPath: "/"`. `deploy.yml` already deploys it. App Runner leftovers and five migration markdown files remain.

Key decisions:

| Decision | Choice | Reason |
| :-- | :-- | :-- |
| Unread definition | `openedAt IS NULL` and `to = user.email` | Matches the existing `find` hook, which already scopes messages by `to`. |
| Where `openedAt` is set | In the `get` after hook, only when the password header decrypted successfully | A `get` without the password header returns encrypted text and must not mark a message as read. |
| Unread count API | `find` with `query: { openedAt: null, $limit: 0 }` and read `total` | Reuses the existing recipient scoping and the pattern in `Dashboard.tsx`. No new endpoint. |
| Realtime | Feathers socket.io. `socket.io-client` for web, `socket_io_client` for Flutter | The API already depends on `@feathersjs/socketio`. |
| Event routing | Channel `emails/<email>` joined at login, `app.service("message").publish(...)` returns that channel | Stops leaking events to every authenticated user. |
| Integration DB | Postgres service container, the same one `api.yml` already starts | Sequelize runs against Postgres in production. |
| Property testing | `fast-check` in Jest for API and web | Same runner as the existing tests. |
| Health endpoint | New `GET /health` returning 200 JSON, `healthCheckPath` changed to `/health` | `/` serves the static page and does not prove the app is healthy. |

## Architecture

```mermaid
flowchart LR
  subgraph Clients
    W[Web_Client\nReact + react-admin]
    M[Mobile_Client\nFlutter]
  end
  subgraph API[API - Feathers]
    MS[Message_Service]
    CH[channels.ts\nemails/email]
    HC[/health]
  end
  DB[(Postgres)]
  W -- REST find openedAt=null --> MS
  M -- REST find openedAt=null --> MS
  MS --> DB
  MS -- created / patched --> CH
  CH -- socket.io event --> W
  CH -- socket.io event --> M
  subgraph AWS
    ECR[(ECR tme)]
    ECS[TmeEcsStack\nExpress Gateway Service]
  end
  ECR --> ECS
  ECS --- HC
```

Unread flow:

```mermaid
sequenceDiagram
  participant S as Sender
  participant API as Message_Service
  participant R as Recipient client
  S->>API: create(text, messagePassword, to)
  API->>API: encrypt, hash, openedAt = null
  API-->>R: event "created" on emails/to
  R->>API: find(openedAt null, $limit 0)
  API-->>R: total = n
  R->>API: get(id) with header key
  API->>API: verify password, decrypt, set openedAt if null
  API-->>R: event "patched" on emails/to
  R->>API: find(...) total = n-1
```

## Components and Interfaces

### API (`apps/api`)

| Change | File | Interface |
| :-- | :-- | :-- |
| Add `openedAt` column | `src/models/message.model.ts` | `openedAt: DataTypes.DATE, allowNull: true` |
| Migration | `src/sequelize.ts` | Keep `sync()` behavior used today and add a column only when missing, using `queryInterface.addColumn` guarded by `describeTable`. Existing rows keep `openedAt = NULL`. |
| Fix password check | `src/hooks/getting-message.ts` | `const same = await argon2.verify(...)`. Throw `Forbidden` when false. |
| Mark opened | `src/hooks/open-message.ts` | After decrypt, if `result.openedAt` is empty and the request came from the recipient, call `app.service("message").patch(id, { openedAt: new Date() })` with an internal `provider`-less call. Keep the original value otherwise. |
| Allow patch of `openedAt` | `message.hooks.ts` | Internal calls skip `checkPermissions`. External patch keeps the admin role requirement and `preventChanges(true, "text")`. |
| Recipient channels | `src/channels.ts` | On `login`, `app.channel("emails/" + user.email).join(connection)`. Replace the global publisher with `app.service("message").publish("created", ...)` and `publish("patched", ...)` returning `app.channel("emails/" + data.to)` when `data.to` is set, else an empty list. Remove the per-event `console.log`. |
| Health route | `src/app.ts` | `app.get("/health", (_req, res) => res.json({ status: "ok" }))` registered before the Feathers error handler. |

Pure helper for the publisher, kept separate so it can be tested directly:

```ts
// src/channels.ts
export function recipientChannelName(to: string | null | undefined): string | null {
  return to ? `emails/${to.toLowerCase()}` : null;
}
```

### Web_Client (`apps/web`)

| Component | Interface |
| :-- | :-- |
| `feathersClient.ts` | Switch transport to `socketio-client` with a REST fallback for tests. Reads `REACT_APP_ENDPOINT`. |
| `src/services/notifications.ts` | `formatBadge(count: number): string` returns `""` for 0, the number as text for 1 to 99, `"99+"` above 99. `bellLabel(count: number): string` returns `"Notifications, N unread"`. |
| `src/components/NotificationBell.tsx` | Props: none. Uses `useUnreadCount()`. Renders MUI `Badge` inside `IconButton` with `aria-label={bellLabel(count)}`. On click opens a `Menu` listing unread messages from `find({ query: { openedAt: null, $limit: 10 } })`. |
| `src/hooks/useUnreadCount.ts` | Loads count on mount, subscribes to `created` and `patched` events of `message`, refetches on each event, keeps the previous count when a request fails. |
| `Dashboard.tsx` / app layout | Mount `NotificationBell` in the react-admin `AppBar` through a custom layout. |

### Mobile_Client (`apps/mobile`)

| Component | Interface |
| :-- | :-- |
| `lib/notifications/badge.dart` | `String formatBadge(int count)` and `String bellSemanticLabel(int count)`, same rules as web. |
| `lib/notifications/unread_service.dart` | `Future<int> fetchUnreadCount()` using `http` against `find` with `openedAt=null&$limit=0`. `Stream<void> events()` backed by `socket_io_client`. |
| `lib/notifications/notification_bell.dart` | `StatefulWidget`. Wraps `IconButton` and `Badge` in `Semantics(label: ...)`. Pauses the socket in `AppLifecycleState.paused`, refetches on resume. |
| `home_screen.dart` | Replace the placeholder with a `Scaffold` whose `AppBar` has the bell action. Tapping opens a bottom sheet with the unread list. |

Dependency changes: `socket_io_client` in `pubspec.yaml`, `socket.io-client` and `fast-check` in `apps/web`, `fast-check` and `supertest` in `apps/api`.

### Tests and CI

- `apps/api/test/integration/` holds the integration suite. `test/integration/setup.ts` boots `app` from `src/app.ts` with `config/test.json` pointing at the Postgres service. A `yarn workspace tell-me-everything-api test:integration` script runs it. Unit tests keep running without a database.
- `api.yml` gets `DATABASE_URL`-style test env variables for the existing Postgres service, runs both scripts, and uploads `apps/api/coverage` with `actions/upload-artifact`.
- `web.yml` runs `CI=true yarn workspace tell-secret-message-for-someone test --coverage` and uploads coverage.
- `jest.config.js` files gain `coverageThreshold`. Initial numbers are copied from the first measured run on the commit that adds them.
- `scripts/check-monorepo.mjs` gains two checks: every file in `apps/api/src/hooks` and `src/middleware` has a matching test, and every relative link in `README.md` and `docs/*.md` resolves.

### Infrastructure (`apps/infra`)

- `tme-ecs-stack.ts`: `healthCheckPath: "/health"`. Keep the secrets list and add a test that compares it with the environment variable table in the docs.
- `bin/infra.ts` and `package.json`: delete the commented App Runner code once production is confirmed on ECS.
- `deploy.yml` `deploy-ecs` job: after `cdk deploy`, read the `ServiceUrl` stack output, then `curl --fail --retry 10 --retry-delay 15 --retry-all-errors "$URL/health"`. A non-zero exit fails the job.
- Rollback: ECS keeps previous task definition revisions. The runbook tells the operator to redeploy with `imageTag=sha-<previous commit>`.
- Docs: merge `MIGRATION_PLAN.md`, `MIGRATION_CHECKLIST.md`, `MIGRATION_STATUS.md` and `README_MIGRATION.md` into `DEPLOYMENT_GUIDE.md`, then delete the four files.

## Data Models

`message` table after the change:

| Column | Type | Notes |
| :-- | :-- | :-- |
| id | UUID | primary key |
| text | STRING(4096) | AES encrypted |
| messagePassword | STRING | argon2 hash |
| to | STRING | optional email |
| createdBy | STRING | |
| updatedBy | STRING | nullable |
| openedAt | DATE | new, nullable, `NULL` means unread |

Realtime event payload is the standard Feathers `message` record with `text` and `messagePassword` removed by the existing `protect("messagePassword")` hook and a new `protect("text")` on event publishing, so the encrypted text is not pushed to the client.

## Error Handling

| Situation | Behavior |
| :-- | :-- |
| Wrong message password on `get` | `Forbidden` (403). |
| Missing or invalid JWT on `find` | `NotAuthenticated` (401). |
| Invalid LINE signature | Existing middleware rejects with 4xx and does not call the handler. |
| `openedAt` patch fails after a successful decrypt | Log the error and still return the decrypted text. The message stays unread and the next open retries. |
| Unread count request fails in a client | Keep the last known count, log to console (web) or `debugPrint` (mobile), and show no error dialog. |
| Socket disconnects | Clients reconnect through the library default. On reconnect they refetch the count. |
| Health check fails after deploy | The `deploy-ecs` job fails and the operator follows the rollback steps. |

## Testing Strategy

- Property tests use `fast-check` with at least 100 runs each. Each test carries the tag comment `Feature: testing-docs-notification-ecs, Property N: <title>`.
- Example, integration and smoke tests cover everything that is not a property:
  - Integration (Jest, Postgres): startup, LINE webhook with a valid signature, unauthenticated unread count, migration with seeded rows, `/health`.
  - Web (React Testing Library): bell placement, initial load, event refresh, list on click, failure keeps previous count, `SubmitMessage` and `Dashboard` component tests.
  - Mobile (`flutter_test`): bell in app bar, load, event refresh with a fake event stream, tap shows list, semantics label, badge boundary table for 0, 1, 99 and 100.
  - Infra (CDK `assertions`): ECR image, health check path, secrets list.
  - Smoke (repo check script): coverage config, thresholds, test file presence, no active App Runner references in docs, migration files consolidated.
- Workflow-only criteria (1.7, 1.8, 2.8, 2.9, 7.2, 7.5, 7.6, 7.7) are verified by running the workflows on a pull request. Criteria 3.2, 3.3, 3.4, 3.6 and 7.9 are reviewed manually.

## Correctness Properties

*A property is a statement that must hold for all valid inputs. Each one below maps to one `fast-check` test.*

### Property 1: Encryption round trip

*For any* non-empty message text and message password, creating a message and opening it with the same password returns the original text, and the stored `text` value differs from the original text.

**Validates: Requirements 1.2, 1.3**

### Property 2: Wrong password is rejected

*For any* two different non-empty passwords `p` and `q`, a message created with `p` and opened with `q` is rejected with `Forbidden`.

**Validates: Requirements 1.4**

### Property 3: Invalid LINE signature is rejected

*For any* request body and any signature that is not the valid HMAC of that body under the channel secret, the LINE webhook rejects the request and does not invoke the handler.

**Validates: Requirements 1.6**

### Property 4: Relative link checker

*For any* generated set of markdown files and relative links, the link checker reports a failure exactly when at least one link points to a path that does not exist.

**Validates: Requirements 3.7**

### Property 5: New messages are unread

*For any* valid message creation payload, the created message has `openedAt` empty.

**Validates: Requirements 4.2**

### Property 6: First open sets `openedAt` and later opens keep it

*For any* message and any number `n >= 1` of successful opens, `openedAt` is set after the first open and equals the first value after all `n` opens.

**Validates: Requirements 4.3, 4.4**

### Property 7: Unread count matches the reference model

*For any* set of messages with arbitrary recipients and `openedAt` values and any authenticated user, the unread count equals the number of messages whose `to` equals that user's email and whose `openedAt` is empty.

**Validates: Requirements 4.5, 4.7**

### Property 8: Events reach only the recipient channel

*For any* message with a `to` address, the publisher for `created` and `patched` returns exactly the channel `emails/<to>`, and for any message without `to` it returns no channel.

**Validates: Requirements 4.8, 4.9**

### Property 9: Badge formatting

*For any* non-negative integer `n`, `formatBadge(n)` is empty when `n` is 0, equals the decimal text of `n` when `1 <= n <= 99`, and equals `"99+"` when `n > 99`. In addition, `bellLabel(n)` contains the decimal text of `n`.

**Validates: Requirements 5.3, 5.4, 5.8**

The Dart `formatBadge` follows the same rules and is covered by a boundary table test, because the Flutter project has no property-testing library in its dependencies (Requirements 6.3, 6.4).
