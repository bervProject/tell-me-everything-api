# Requirements Document

## Introduction

This spec covers five open GitHub issues for the tell-me-everything monorepo:

- #655 Add integration testing
- #656 Increase test coverage
- #908 Update documentation
- #909 Notification bell (web and mobile)
- #2215 Migrate to ECS Express

The issues contain titles only, so the scope below rests on these assumptions:

- The notification bell shows how many messages addressed to the signed-in user have not been opened yet. The Message_Service records an opened timestamp, and clients get live updates through the existing Feathers socket.io channel.
- The ECS Express migration finishes the work recorded in `apps/infra/MIGRATION_STATUS.md`, where `TmeEcsStack` already exists and deploys through `deploy.yml`. The remaining work is to verify, document and retire the App Runner leftovers.
- Integration tests run the Feathers application against a real database provided by the test environment, not mocks.

## Glossary

- **API**: The Feathers backend in `apps/api`.
- **Message_Service**: The API service that stores and returns messages (`message` service).
- **Web_Client**: The React application in `apps/web`.
- **Mobile_Client**: The Flutter application in `apps/mobile`.
- **Notification_Bell**: A bell icon in a client that displays the unread message count.
- **Unread_Message**: A message whose `to` address matches the signed-in user's email and whose `openedAt` value is empty.
- **Integration_Test_Suite**: Jest tests in `apps/api/test` that start the API application and call services through the Feathers interface against a real database.
- **Coverage_Report**: The Jest coverage output produced by `apps/api` and `apps/web` test runs.
- **Coverage_Threshold**: The minimum coverage percentages enforced by the Jest configuration.
- **ECS_Stack**: The `TmeEcsStack` AWS CDK stack in `apps/infra` that runs the API on Amazon ECS Express Mode with Fargate.
- **App_Runner_Stack**: The legacy AWS App Runner CDK stack that the ECS_Stack replaces.
- **CI_Pipeline**: The GitHub Actions workflows in `.github/workflows`.
- **Docs**: The `README.md` files and the files under `docs/` and `apps/*/`.

## Requirements

### Requirement 1: API integration testing

**User Story:** As a maintainer, I want integration tests that exercise the API end to end, so that regressions in service and hook wiring are caught before release.

#### Acceptance Criteria

1. THE Integration_Test_Suite SHALL start the API application against a database configured through test environment variables.
2. WHEN the Integration_Test_Suite creates a user and a message through the Feathers services, THE Integration_Test_Suite SHALL verify that the stored message text is encrypted.
3. WHEN the Integration_Test_Suite opens a message with the correct message password, THE Integration_Test_Suite SHALL verify that the decrypted text equals the original text.
4. WHEN the Integration_Test_Suite opens a message with an incorrect message password, THE Integration_Test_Suite SHALL verify that the Message_Service rejects the request.
5. WHEN the Integration_Test_Suite sends a signed LINE webhook request, THE Integration_Test_Suite SHALL verify that the API returns a successful response.
6. IF a LINE webhook request has an invalid signature, THEN THE Integration_Test_Suite SHALL verify that the API rejects the request.
7. WHEN a pull request changes `apps/api`, THE CI_Pipeline SHALL run the Integration_Test_Suite with a database service container.
8. IF an integration test fails, THEN THE CI_Pipeline SHALL fail the `api.yml` workflow run.

### Requirement 2: Test coverage

**User Story:** As a maintainer, I want higher and enforced test coverage, so that untested code does not grow unnoticed.

#### Acceptance Criteria

1. WHEN the API tests run, THE API SHALL produce a Coverage_Report covering `apps/api/src`.
2. WHEN the Web_Client tests run, THE Web_Client SHALL produce a Coverage_Report covering `apps/web/src`.
3. THE API SHALL include unit tests for every hook in `apps/api/src/hooks`.
4. THE API SHALL include unit tests for every middleware in `apps/api/src/middleware`.
5. THE Web_Client SHALL include component tests for `SubmitMessage` and `Dashboard`.
6. THE API jest configuration SHALL define a Coverage_Threshold set at or above the coverage measured on the commit that introduces it.
7. THE Web_Client jest configuration SHALL define a Coverage_Threshold set at or above the coverage measured on the commit that introduces it.
8. IF the measured coverage falls below a Coverage_Threshold, THEN THE CI_Pipeline SHALL fail the test job.
9. WHEN the CI_Pipeline completes a test job, THE CI_Pipeline SHALL upload the Coverage_Report as a workflow artifact.

### Requirement 3: Documentation update

**User Story:** As a new contributor, I want accurate documentation, so that I can set up, test and deploy the project without reading the source.

#### Acceptance Criteria

1. THE Docs SHALL list every environment variable that the API reads, with a short description and whether it is required.
2. THE Docs SHALL describe how to run unit tests and the Integration_Test_Suite locally.
3. THE Docs SHALL describe the Notification_Bell behavior and the `openedAt` field.
4. THE Docs SHALL describe the ECS_Stack deployment and rollback steps.
5. THE Docs SHALL NOT reference the App_Runner_Stack as the active deployment target after the ECS migration completes.
6. THE Docs SHALL describe how to run the Web_Client, Mobile_Client and infrastructure checks, matching the commands in the CI_Pipeline.
7. WHEN `yarn check:repo` runs, THE check script SHALL fail if a relative link in `README.md` or `docs/` points to a missing file.

### Requirement 4: Unread tracking in the API

**User Story:** As a message recipient, I want the API to know which messages I have not opened, so that clients can show an accurate unread count.

#### Acceptance Criteria

1. THE Message_Service SHALL store an optional `openedAt` timestamp on each message.
2. WHEN a message is created, THE Message_Service SHALL leave `openedAt` empty.
3. WHEN a message is opened with the correct message password, THE Message_Service SHALL set `openedAt` to the current time if `openedAt` is empty.
4. WHEN a message that already has `openedAt` set is opened again, THE Message_Service SHALL keep the original `openedAt` value.
5. WHEN an authenticated user requests the unread count, THE Message_Service SHALL return the number of Unread_Messages addressed to that user's email.
6. IF the request is not authenticated, THEN THE Message_Service SHALL reject the unread count request with an authentication error.
7. THE Message_Service SHALL NOT include another user's messages in the unread count.
8. WHEN a message is created with a `to` address, THE API SHALL publish a realtime event on the channel of the user whose email matches that address.
9. WHEN a message is opened, THE API SHALL publish a realtime event on the channel of the recipient.
10. THE API SHALL apply the schema change for `openedAt` without deleting existing messages.

### Requirement 5: Notification bell in the Web_Client

**User Story:** As a web user, I want a bell icon with my unread message count, so that I know when someone has sent me a message.

#### Acceptance Criteria

1. WHILE a user is signed in, THE Web_Client SHALL display the Notification_Bell in the application header.
2. WHEN the Web_Client loads for a signed-in user, THE Web_Client SHALL request the unread count and display it on the Notification_Bell.
3. WHILE the unread count is zero, THE Web_Client SHALL display the Notification_Bell without a count badge.
4. WHILE the unread count is greater than 99, THE Web_Client SHALL display the badge text "99+".
5. WHEN the API publishes a message created or message opened event for the signed-in user, THE Web_Client SHALL refresh the displayed unread count without a page reload.
6. WHEN the user activates the Notification_Bell, THE Web_Client SHALL show the list of Unread_Messages.
7. IF the unread count request fails, THEN THE Web_Client SHALL keep the previous count and show the Notification_Bell without raising an unhandled error.
8. THE Notification_Bell SHALL expose an accessible label that includes the unread count.

### Requirement 6: Notification bell in the Mobile_Client

**User Story:** As a mobile user, I want the same bell with an unread count, so that I get the same information as on the web.

#### Acceptance Criteria

1. WHILE a user is signed in, THE Mobile_Client SHALL display the Notification_Bell in the app bar.
2. WHEN the Mobile_Client opens the home screen for a signed-in user, THE Mobile_Client SHALL request the unread count and display it on the Notification_Bell.
3. WHILE the unread count is zero, THE Mobile_Client SHALL display the Notification_Bell without a count badge.
4. WHILE the unread count is greater than 99, THE Mobile_Client SHALL display the badge text "99+".
5. WHEN the API publishes a message created or message opened event for the signed-in user, THE Mobile_Client SHALL refresh the displayed unread count while the app is in the foreground.
6. WHEN the user taps the Notification_Bell, THE Mobile_Client SHALL show the list of Unread_Messages.
7. IF the unread count request fails, THEN THE Mobile_Client SHALL keep the previous count and show the Notification_Bell without crashing.
8. THE Notification_Bell SHALL provide a semantic label that includes the unread count.

### Requirement 7: Complete the ECS Express migration

**User Story:** As an operator, I want the API to run on ECS Express with Fargate, so that I can retire App Runner and keep cost and operations simple.

#### Acceptance Criteria

1. THE ECS_Stack SHALL run the API container image from the `tme` Amazon ECR repository.
2. WHEN the CI_Pipeline deploys the ECS_Stack, THE CI_Pipeline SHALL pass the image tag `sha-<commit sha>` as the `imageTag` parameter.
3. THE ECS_Stack SHALL define a health check that calls an API endpoint returning a successful status while the API is healthy.
4. THE ECS_Stack SHALL map every secret and environment variable listed in the API Docs to the container definition.
5. WHEN a pull request changes `apps/infra`, THE CI_Pipeline SHALL run the infrastructure unit tests and synthesize the ECS_Stack.
6. WHEN the ECS_Stack deployment finishes, THE CI_Pipeline SHALL verify that the service health check returns a successful status.
7. IF the post-deployment health check fails, THEN THE CI_Pipeline SHALL fail the `deploy-ecs` job.
8. WHEN the migration is confirmed in production, THE infrastructure code SHALL remove the commented-out App_Runner_Stack code and its leftover dependencies.
9. THE ECS_Stack SHALL keep the previous task definition revision available so that an operator can roll back by redeploying it.
10. THE infrastructure Docs SHALL consolidate the migration files (`MIGRATION_PLAN.md`, `MIGRATION_CHECKLIST.md`, `MIGRATION_STATUS.md`, `README_MIGRATION.md`) into the deployment guide.
