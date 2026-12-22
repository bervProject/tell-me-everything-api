# tell-me-everything

> Just Tell to Me. I will keep your secret.

Monorepo for the Tell Me Everything project. It replaces the former `tell-secret-for-someone` (web) and `tell-secret-for-someone-flutter` (mobile) repositories. See [docs/MIGRATION.md](docs/MIGRATION.md) for migration, rollback and known notes.

## Projects

| Folder        | What it is                                  | Stack                          |
| :------------ | :------------------------------------------ | :----------------------------- |
| `apps/api`    | Backend API (LINE bot, messages, email)     | Feathers, TypeScript, Docker   |
| `apps/web`    | Web client                                  | React (react-scripts)          |
| `apps/mobile` | Mobile client                               | Flutter / Dart                 |
| `apps/infra`  | AWS infrastructure                          | AWS CDK, TypeScript            |

Each project has its own CI workflow in `.github/workflows` (`api.yml`, `web.yml`, `mobile.yml`, `infra.yml`) filtered by path. `deploy.yml` and `codeql-analysis.yml` are shared.

## Prerequisites

- Node.js 24 or 26 (root `package.json` `engines`: `^24.0.0 || ^26.0.0`). `apps/web` declares no range and was tested on Node.js 24.
- Yarn 1.22.22 (pinned in `.yarn/releases`) for the root workspace (`apps/api`, `apps/web`).
- npm for `apps/infra`. It is not a Yarn workspace and keeps its own `package-lock.json`.
- Flutter SDK with Dart `>=3.0.0 <4.0.0` for `apps/mobile`.
- Docker for building the API image.

## Commands

### Root workspace (`apps/api` and `apps/web`)

```sh
yarn install
yarn build
yarn lint
CI=true yarn test   # CI=true stops the web tests (react-scripts) from starting watch mode
yarn check:repo     # monorepo layout checks (scripts/check-monorepo.mjs)
yarn test:scripts   # node --test scripts/ (tests for the check script)
```

### apps/api

```sh
yarn workspace tell-me-everything-api dev      # ts-node-dev
yarn workspace tell-me-everything-api build    # compile to apps/api/lib
yarn workspace tell-me-everything-api lint
yarn workspace tell-me-everything-api test              # unit tests (Jest)
yarn workspace tell-me-everything-api test:integration  # integration tests (needs PostgreSQL)
yarn workspace tell-me-everything-api compile           # type-check build, as in CI
```

#### Testing

Unit tests live in `apps/api/test` (hooks, middleware, services) and need no database.

Integration tests live in `apps/api/test/integration`. They start the real Feathers app and call it through the Feathers services and HTTP, against a real PostgreSQL database. `test:integration` runs Jest with `jest.integration.config.js` and `NODE_ENV=test`, serially (`--runInBand`).

By default the app uses the `postgres` URL in `apps/api/config/test.json` (`postgresql://postgres:devpass4444@localhost:5432/tme_test`). Set `TEST_POSTGRES_URL` to use another instance:

```sh
# PowerShell
$env:TEST_POSTGRES_URL = "postgres://postgres:testpsqlpassword@localhost:5432/tme"
yarn workspace tell-me-everything-api test:integration

# bash
docker run -d -p 5432:5432 -e POSTGRES_PASSWORD=testpsqlpassword -e POSTGRES_DB=tme postgres:17-alpine
TEST_POSTGRES_URL=postgres://postgres:testpsqlpassword@localhost:5432/tme \
  yarn workspace tell-me-everything-api test:integration
```

CI (`api.yml`) runs the same two commands against a `postgres:17-alpine` service container and sets `TEST_POSTGRES_URL` for the integration step.

Docker image (build context is the repository root):

```sh
docker build -f apps/api/Dockerfile -t tell-me-everything-api .
```

#### Environment variables

The API reads settings through `node-config`. With `NODE_ENV=production`, `apps/api/config/production.js` maps the variables below into the configuration. In other environments the values come from `apps/api/config/default.json` (or `test.json`), which hold local development defaults. The "Required" column applies to production. In ECS, the variables marked "Secret" are injected from the Secrets Manager secret in `apps/infra/lib/tme-ecs-stack.ts`.

| Variable                    | Description                                                                 | Required | Source in ECS |
| :-------------------------- | :-------------------------------------------------------------------------- | :------- | :------------ |
| `NODE_ENV`                  | Selects the config file. Use `production` to load `config/production.js`.   | Yes      | Plain (`production`) |
| `PORT`                      | HTTP port the API listens on.                                               | Yes      | Plain (`3030`) |
| `HOSTNAME`                  | Host name the API binds to.                                                 | Yes      | Secret |
| `DATABASE_URL`              | PostgreSQL connection string, `postgresql://user:password@host:port/db`.    | Yes      | Secret |
| `MONGO_URL`                 | MongoDB connection string (email and LINE bot collections).                 | Yes      | Secret |
| `MONGO_DB_NAME`             | MongoDB database name.                                                      | Yes      | Secret |
| `AUTH_SECRET`               | Secret used to sign JWT access tokens.                                      | Yes      | Secret |
| `JWT_AUDIENCE`              | JWT `audience` claim. See the note below about the stack spelling.          | Yes      | Secret (`JWT_AUDIANCE`) |
| `JWT_ISSUERS`               | JWT `issuer` claim.                                                         | Yes      | Secret |
| `ENCRYPT_SALT`              | Salt used when encrypting message text.                                     | Yes      | Secret |
| `FRONTEND_URL`              | Base URL of the web client, used in links sent to recipients.               | Yes      | Secret |
| `LINE_CHANNEL_ACCESS_TOKEN` | LINE Messaging API channel access token.                                    | Yes      | Secret |
| `LINE_CHANNEL_SECRET`       | LINE channel secret, used to verify webhook signatures.                     | Yes      | Secret |
| `OAUTH_CLIENT_ID`           | Auth0 OAuth client ID.                                                      | Yes      | Secret |
| `OAUTH_CLIENT_SECRET`       | Auth0 OAuth client secret.                                                  | Yes      | Secret |
| `OAUTH_REDIRECT_URL`        | URL the browser returns to after OAuth login.                               | Yes      | Secret |
| `OAUTH_SUBDOMAIN`           | Auth0 subdomain.                                                            | Yes      | Secret |
| `SEARCH_KEY`                | Search key read by the LINE bot responder. Falls back to an empty string.   | No       | Not set |
| `CAN_ALL`                   | Read by the user creation limit hook. Optional flag, unset by default.      | No       | Not set |
| `AWS_ACCESS_KEY_ID`         | AWS credentials for sending email through SES (default AWS SDK chain).      | No (use the task role in AWS) | Not set |
| `AWS_SECRET_ACCESS_KEY`     | Paired with `AWS_ACCESS_KEY_ID`.                                            | No (use the task role in AWS) | Not set |
| `NODE_CONFIG_DIR`           | Overrides the config directory. Defaults to `apps/api/config`.              | No       | Not set |

Note: `production.js` reads `JWT_AUDIENCE`, but `tme-ecs-stack.ts` injects the secret key as `JWT_AUDIANCE`. Until one side is renamed, the audience is not set in ECS.

The SES region comes from the `sesregion` config key (default `us-east-1`), not from an environment variable.

### apps/web

```sh
yarn workspace tell-secret-message-for-someone start
yarn workspace tell-secret-message-for-someone lint
CI=true yarn workspace tell-secret-message-for-someone test --coverage
yarn workspace tell-secret-message-for-someone build
```

### apps/mobile

CI (`mobile.yml`) runs these steps. `flutter test` is currently commented out there but works locally.

```sh
cd apps/mobile
flutter pub get
flutter analyze
flutter test
flutter build apk
flutter build web
flutter build ios --release --no-codesign   # macOS only
```

### apps/infra

```sh
cd apps/infra
npm ci
npm run build
npm test
npx cdk synth TmeEcsStack
npx cdk synth TmeRepoStack
```

## Notification bell

The web and mobile clients show a bell with the number of unread messages addressed to the signed-in user.

- `openedAt` is a nullable timestamp on each message. It is `null` when the message is created.
- The API sets `openedAt` to the current time the first time the recipient opens the message with the correct message password. Later opens keep the original value.
- A message is unread when `openedAt` is `null` and `to` matches the user's email.
- To get the count, an authenticated client calls `GET /message?openedAt=null&$limit=0` and reads `total`. The API only returns messages addressed to the caller, so the count never includes other users' messages.
- The API publishes the message `created` and `patched` (opened) events on the socket.io channel `emails/<email>` (lowercased recipient email). A client joins that channel at login and refreshes its count when an event arrives.
- The badge is hidden at zero and shows `99+` above 99. The bell's accessible label includes the count, for example `Notifications, 3 unread`.
- If the count request fails, the client keeps the previous count.

## Deployment

The API runs on AWS ECS Express (Fargate) through the `TmeEcsStack` CDK stack in `apps/infra`. See [apps/infra/DEPLOYMENT_GUIDE.md](apps/infra/DEPLOYMENT_GUIDE.md) for the full guide.

- **Deploy:** a push to `main` runs `.github/workflows/deploy.yml`. It builds the API image, pushes it to ECR, then runs `cdk deploy TmeEcsStack --parameters "imageTag=sha-<commit sha>"`.
- **Verify:** after the deploy, the workflow reads `ServiceUrl` from the stack outputs and calls `<ServiceUrl>/health` with retries. The `deploy-ecs` job fails if `/health` does not return 200 with `{ "status": "ok" }`. The same path is the ECS health check.
- **Roll back:** redeploy a previous image. Run `cdk deploy TmeEcsStack --parameters "imageTag=sha-<previous commit sha>"` from `apps/infra`, or re-run the `deploy.yml` job of an earlier successful commit. Then check `/health` again.

## License

MIT. See [LICENSE](LICENSE).
