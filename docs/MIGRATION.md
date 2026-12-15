# Monorepo migration

This repository consolidates four projects under `apps/`:

| Folder        | Origin                                          |
| :------------ | :---------------------------------------------- |
| `apps/api`    | Former root of `tell-me-everything-api`         |
| `apps/infra`  | Former `infra/` of `tell-me-everything-api`     |
| `apps/web`    | `tell-secret-for-someone`                       |
| `apps/mobile` | `tell-secret-for-someone-flutter`               |

## Migration steps

1. Create the backup ref `backup/pre-monorepo` at the pre-migration commit.
2. Create the `monorepo` working branch from it.
3. Move the API and infra into `apps/api` and `apps/infra`.
4. Import `tell-secret-for-someone` into `apps/web` and `tell-secret-for-someone-flutter` into `apps/mobile`.
5. Add the root Yarn workspace (`apps/api`, `apps/web`), root `README.md`, a single `LICENSE`, and `scripts/check-monorepo.mjs`.
6. Build the API image from the repository root (`docker build -f apps/api/Dockerfile .`).
7. Add per-project CI workflows with path filters and update `deploy.yml` and `codeql-analysis.yml`.
8. Verify with `yarn check:repo`, `yarn build`, `yarn lint`, `CI=true yarn test`, and the Flutter and CDK commands from the root README.
9. After the user confirms, publish the `monorepo` branch and update the old repositories (see below). Nothing is pushed, archived or deleted automatically.

## Backup ref

The name `backup/pre-monorepo` currently exists as **both** a branch (`refs/heads/backup/pre-monorepo`) and a tag (`refs/tags/backup/pre-monorepo`), and both point at the same commit (`39384f9be857bbd0ea289455ecf2fc50b8a5f415`). A bare `backup/pre-monorepo` is therefore ambiguous, and git warns about it. Always use the full ref name:

- `refs/heads/backup/pre-monorepo` (branch, can move if someone commits to it)
- `refs/tags/backup/pre-monorepo` (tag, fixed)

Prefer the tag for rollback, since it cannot move by accident. Verify both still match before relying on either:

```sh
git rev-parse refs/heads/backup/pre-monorepo refs/tags/backup/pre-monorepo
```

## Rollback (local only)

Rollback rewrites the local `monorepo` branch. Do not run it without explicit user confirmation, and never push the result without a separate confirmation.

1. Check for uncommitted work and save it: `git status`, then commit or `git stash`.
2. Keep a copy of the current state: `git branch monorepo-before-rollback monorepo`.
3. Switch to the branch: `git switch monorepo`.
4. Reset it to the backup: `git reset --hard refs/tags/backup/pre-monorepo`.
5. Confirm: `git log --oneline -1` shows `39384f9b`, and `apps/` no longer exists.

To abandon the rollback, run `git reset --hard monorepo-before-rollback` on `monorepo`.

Alternatively, leave `monorepo` untouched and check the backup out in a separate worktree: `git worktree add ../tme-backup refs/tags/backup/pre-monorepo`.

## Replacement README text for the old repositories

Apply these only after the user confirms. This task does not modify, push to, or archive either repository.

### tell-secret-for-someone

```markdown
# tell-secret-for-someone

> **This repository has moved.** Development continues in the
> [tell-me-everything-api monorepo](https://github.com/bervProject/tell-me-everything-api),
> under `apps/web`.

Please open issues and pull requests there. This repository is kept for history only.
```

### tell-secret-for-someone-flutter

```markdown
# tell-secret-for-someone-flutter

> **This repository has moved.** Development continues in the
> [tell-me-everything-api monorepo](https://github.com/bervProject/tell-me-everything-api),
> under `apps/mobile`.

Please open issues and pull requests there. This repository is kept for history only.
```

## Known notes

- **Docker build unverified locally.** `apps/api/Dockerfile` was not built on the development machine. Run `docker build -f apps/api/Dockerfile .` from the repository root before deploying. The `api.yml` and `deploy.yml` workflows build it in CI.
- **Flutter pre-existing failures.** `flutter analyze` and `flutter test` in `apps/mobile` report failures that already existed in `tell-secret-for-someone-flutter` before the import. They were not fixed as part of the migration.
- **Dropped Docker Dependabot entry.** The old `docker` ecosystem entry in `.github/dependabot.yml` was removed. The Dockerfile now lives in `apps/api` and is built from the repository root. Re-add an entry with `directory: "/apps/api"` if Docker base image updates are wanted.
- **Dropped `.mergify.yml`.** The Mergify configuration from the old repository was not carried over. Recreate it at the repository root if automatic merging is still wanted.
- **`cdk.out` baseline differs from current synth.** The committed `apps/infra/cdk.out` was generated before the migration and does not match what `npx cdk synth` produces now. Treat the committed output as stale, and review a fresh `cdk synth` and `cdk diff` before deploying infrastructure.
