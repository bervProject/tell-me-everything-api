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
```

### apps/api

```sh
yarn workspace tell-me-everything-api dev      # ts-node-dev
yarn workspace tell-me-everything-api build    # compile to apps/api/lib
yarn workspace tell-me-everything-api test
yarn workspace tell-me-everything-api lint
```

Docker image (build context is the repository root):

```sh
docker build -f apps/api/Dockerfile -t tell-me-everything-api .
```

Environment variables:

```env
LINE_CHANNEL_ACCESS_TOKEN=
LINE_CHANNEL_SECRET=
SEARCH_KEY=
AWS_ACCESS_KEY_ID=
AWS_SECRET_ACCESS_KEY=
ENCRYPT_SALT=
```

### apps/web

```sh
yarn workspace tell-secret-message-for-someone start
yarn workspace tell-secret-message-for-someone build
CI=true yarn workspace tell-secret-message-for-someone test
```

### apps/mobile

```sh
cd apps/mobile
flutter pub get
flutter analyze
flutter test
```

### apps/infra

```sh
cd apps/infra
npm ci
npm run build
npm test
npx cdk synth
```

## License

MIT. See [LICENSE](LICENSE).
