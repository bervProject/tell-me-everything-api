# Implementation Plan: Testing, Documentation, Notification Bell and ECS Express

## Overview

Work is ordered so the API changes land first (unread tracking, password fix, recipient events), then the integration suite, coverage gates, the two clients, infrastructure and documentation. The API and web use TypeScript. The mobile client uses Dart. Property tests use `fast-check` with at least 100 runs.

## Tasks

- [x] 1. Add unread tracking and fix password verification in the API
  - [x] 1.1 Add the `openedAt` column
    - Add a nullable `openedAt` DATE field to `apps/api/src/models/message.model.ts`
    - Add a guarded `addColumn` step in `apps/api/src/sequelize.ts` that runs only when the column is missing and keeps existing rows
    - _Requirements: 4.1, 4.2, 4.10_
  - [x] 1.2 Fix the missing `await` in `getting-message.ts`
    - Await `argon2.verify` and throw `Forbidden` when it returns false
    - _Requirements: 1.4_
  - [x] 1.3 Mark messages as opened
    - In `open-message.ts`, after a successful decrypt, patch `openedAt` to the current time only when it is empty
    - Allow the internal patch in `message.hooks.ts` while external patch keeps the admin role and `preventChanges(true, "text")`
    - Log and continue if the patch fails, so the text is still returned
    - _Requirements: 4.3, 4.4_
  - [x] 1.4 Support the unread count query
    - Allow `openedAt` as a query field on `find`, keep the recipient scoping by `params.user.email`, and keep `authenticate("jwt")` on the service
    - _Requirements: 4.5, 4.6, 4.7_

- [x] 2. Prepare the integration harness and health route
  - [x] 2.1 Create the integration test setup
    - Add `fast-check` and `supertest` to `apps/api` dev dependencies
    - Create `apps/api/test/integration/setup.ts` that boots `src/app.ts` against the Postgres test configuration
    - Add a `test:integration` script and keep `test` free of database access
    - _Requirements: 1.1_
  - [x] 2.2 Add the `GET /health` route
    - Register the route in `apps/api/src/app.ts` returning 200 and `{ "status": "ok" }`
    - _Requirements: 7.3_

- [x] 3. Publish message events to the recipient only
  - [x] 3.1 Update `apps/api/src/channels.ts`
    - Export `recipientChannelName(to)`, join `emails/<email>` on login, publish `created` and `patched` of the `message` service to that channel, remove the global publisher and its `console.log`
    - Hide `text` from published event data
    - _Requirements: 4.8, 4.9_
  - [x] 3.2 Write property test for recipient-only publishing
    - **Property 8: Events reach only the recipient channel**
    - **Validates: Requirements 4.8, 4.9**

- [x] 4. Checkpoint - API changes
  - Run `yarn workspace tell-me-everything-api test` and `yarn workspace tell-me-everything-api lint`, and ask the user if questions arise.

- [x] 5. Write the API integration tests
  - [x] 5.1 Write property test for the encryption round trip
    - **Property 1: Encryption round trip**
    - **Validates: Requirements 1.2, 1.3**
  - [x] 5.2 Write property test for wrong passwords
    - **Property 2: Wrong password is rejected**
    - **Validates: Requirements 1.4**
  - [x] 5.3 Write property test for new messages being unread
    - **Property 5: New messages are unread**
    - **Validates: Requirements 4.2**
  - [x] 5.4 Write property test for `openedAt` idempotence
    - **Property 6: First open sets `openedAt` and later opens keep it**
    - **Validates: Requirements 4.3, 4.4**
  - [x] 5.5 Write property test for the unread count
    - **Property 7: Unread count matches the reference model**
    - **Validates: Requirements 4.5, 4.7**
  - [x] 5.6 Write LINE webhook tests
    - Add an example test for a valid signed request
    - Add the property test for invalid signatures
    - **Property 3: Invalid LINE signature is rejected**
    - **Validates: Requirements 1.5, 1.6**
  - [x] 5.7 Write example integration tests
    - Cover the unauthenticated unread count rejection, the migration with seeded rows, and `GET /health`
    - _Requirements: 4.6, 4.10, 7.3_

- [x] 6. Run integration tests in CI
  - [x] 6.1 Update `.github/workflows/api.yml`
    - Pass the test database variables to the existing Postgres service, run `test:integration`, and upload `apps/api/coverage` as an artifact
    - _Requirements: 1.7, 1.8, 2.9_

- [x] 7. Raise and enforce coverage
  - [x] 7.1 Add unit tests for every hook in `apps/api/src/hooks`
    - _Requirements: 2.3_
  - [x] 7.2 Add unit tests for every middleware in `apps/api/src/middleware`
    - _Requirements: 2.4_
  - [x] 7.3 Add web component tests
    - Cover `SubmitMessage` and `Dashboard` with React Testing Library and a mocked Feathers client
    - _Requirements: 2.5_
  - [x] 7.4 Add coverage thresholds
    - Measure coverage in `apps/api` and `apps/web`, then set `coverageThreshold` in both Jest configs at or above the measured values
    - _Requirements: 2.1, 2.2, 2.6, 2.7, 2.8_
  - [x] 7.5 Update `.github/workflows/web.yml`
    - Run the web tests with `--coverage` and upload the report as an artifact
    - _Requirements: 2.2, 2.9_

- [x] 8. Checkpoint - tests and coverage
  - Run all API and web tests with the thresholds enabled, and ask the user if questions arise.

- [x] 9. Build the web notification bell
  - [x] 9.1 Create `apps/web/src/services/notifications.ts`
    - Implement `formatBadge` and `bellLabel`
    - _Requirements: 5.3, 5.4, 5.8_
  - [x] 9.2 Write property test for badge formatting
    - **Property 9: Badge formatting**
    - **Validates: Requirements 5.3, 5.4, 5.8**
  - [x] 9.3 Switch `feathersClient.ts` to socket.io
    - Add `socket.io-client` and `@feathersjs/socketio-client`, keep `REACT_APP_ENDPOINT`, and keep JWT authentication working
    - _Requirements: 5.5_
  - [x] 9.4 Implement `useUnreadCount`
    - Load on mount, refetch on `message` `created` and `patched` events, and keep the previous count on failure
    - _Requirements: 5.2, 5.5, 5.7_
  - [x] 9.5 Implement `NotificationBell` and mount it in the header
    - Use a custom react-admin layout, show the badge, set `aria-label`, and list unread messages on click
    - _Requirements: 5.1, 5.3, 5.4, 5.6, 5.8_
  - [x] 9.6 Write web bell tests
    - Cover placement, initial load, event refresh, list on click, and failure keeps the previous count
    - _Requirements: 5.1, 5.2, 5.5, 5.6, 5.7_

- [x] 10. Build the mobile notification bell
  - [x] 10.1 Create `lib/notifications/badge.dart`
    - Implement `formatBadge` and `bellSemanticLabel`
    - _Requirements: 6.3, 6.4, 6.8_
  - [x] 10.2 Add `socket_io_client` and create `unread_service.dart`
    - Implement `fetchUnreadCount` over `http` and an `events` stream
    - _Requirements: 6.2, 6.5_
  - [x] 10.3 Implement `notification_bell.dart`
    - Show the badge and semantics label, refetch on events, pause the socket when the app is backgrounded, refetch on resume, keep the previous count on failure
    - _Requirements: 6.3, 6.4, 6.5, 6.7, 6.8_
  - [x] 10.4 Update `home_screen.dart`
    - Add an `AppBar` with the bell and a bottom sheet listing unread messages
    - _Requirements: 6.1, 6.2, 6.6_
  - [x] 10.5 Write Flutter tests
    - Add a badge boundary table (0, 1, 99, 100) and widget tests for the bell, load, event refresh, tap, failure and semantics
    - _Requirements: 6.1, 6.2, 6.3, 6.4, 6.5, 6.6, 6.7, 6.8_

- [x] 11. Checkpoint - clients
  - Run `yarn workspace tell-secret-message-for-someone test`, `flutter analyze` and `flutter test`, and ask the user if questions arise.

- [x] 12. Finish the ECS Express migration
  - [x] 12.1 Update `tme-ecs-stack.ts` and its tests
    - Set `healthCheckPath` to `/health`
    - Add CDK assertion tests for the ECR image, the health check path and the secrets list
    - _Requirements: 7.1, 7.3, 7.4_
  - [x] 12.2 Verify health after deploy in `deploy.yml`
    - Read the service URL from the stack output, call `/health` with retries, and fail `deploy-ecs` on failure
    - Keep passing `imageTag=sha-${{ github.sha }}`
    - _Requirements: 7.2, 7.6, 7.7_
  - [x] 12.3 Update `.github/workflows/infra.yml`
    - Run the infrastructure tests and `cdk synth TmeEcsStack` on pull requests that change `apps/infra`
    - _Requirements: 7.5_
  - [x] 12.4 Remove App Runner leftovers
    - Delete the commented App Runner code in `bin/infra.ts` and unused dependencies after the user confirms production runs on ECS
    - _Requirements: 7.8_
  - [x] 12.5 Consolidate migration documents
    - Merge `MIGRATION_PLAN.md`, `MIGRATION_CHECKLIST.md`, `MIGRATION_STATUS.md` and `README_MIGRATION.md` into `DEPLOYMENT_GUIDE.md`, including the rollback steps that redeploy a previous `imageTag`
    - _Requirements: 7.9, 7.10_

- [x] 13. Update documentation and repo checks
  - [x] 13.1 Document environment variables
    - Add a table of every variable the API reads, with a description and whether it is required
    - _Requirements: 3.1_
  - [x] 13.2 Document testing, the bell and client commands
    - Cover unit and integration test commands, the bell behavior and `openedAt`, and the web, mobile and infra commands that match CI
    - _Requirements: 3.2, 3.3, 3.6_
  - [x] 13.3 Document ECS deployment
    - Describe deployment and rollback and remove App Runner as the active target
    - _Requirements: 3.4, 3.5_
  - [x] 13.4 Extend `scripts/check-monorepo.mjs`
    - Fail on broken relative links in `README.md` and `docs/`, and on hooks or middleware without a test file
    - _Requirements: 2.3, 2.4, 3.7_
  - [x] 13.5 Write property test for the link checker
    - **Property 4: Relative link checker**
    - **Validates: Requirements 3.7**

- [x] 14. Final checkpoint
  - Run `yarn lint`, `CI=true yarn test`, `yarn check:repo`, `flutter test` and the infra tests, and ask the user if questions arise.

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1.1", "1.2", "2.1", "2.2", "9.1", "10.1"] },
    { "id": 1, "tasks": ["1.3", "1.4", "3.1", "9.2", "9.3", "10.2"] },
    { "id": 2, "tasks": ["3.2", "4", "9.4", "10.3"] },
    { "id": 3, "tasks": ["5.1", "5.2", "5.3", "5.4", "5.5", "5.6", "5.7", "9.5", "10.4"] },
    { "id": 4, "tasks": ["6.1", "7.1", "7.2", "7.3", "9.6", "10.5", "12.1", "12.3", "13.4"] },
    { "id": 5, "tasks": ["7.4", "7.5", "11", "12.2", "13.1", "13.5"] },
    { "id": 6, "tasks": ["8", "12.4", "12.5", "13.2", "13.3"] },
    { "id": 7, "tasks": ["14"] }
  ]
}
```

## Notes

- Tasks marked with * are optional property tests and can be skipped for a faster first pass.
- Task 12.4 waits for the user to confirm that production runs on ECS Express.
- The unread definition and the REST-plus-socket.io transport are assumptions recorded in the requirements. Adjust them before starting if the issues intend something else.
