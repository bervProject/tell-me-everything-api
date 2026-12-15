# Design Document

## Overview

The Monorepo is this repository (`tell-me-everything-api`) restructured into `apps/*` folders. Two sibling repositories are imported with their history. The work is a one-time migration plus configuration changes, so it is done with git commands, Yarn workspaces, and GitHub Actions edits. No application logic changes.

Key decisions:

- **Import with `git filter-repo` plus `git merge --allow-unrelated-histories`.** Each Source_Repository is cloned to a temporary folder, its paths are rewritten into `apps/web` or `apps/mobile` with `git filter-repo --to-subdirectory-filter`, and the result is merged. This keeps every commit and avoids touching the original folders (Requirements 2.1, 2.3, 2.4). `git subtree add` is the fallback if `git filter-repo` is unavailable; it keeps history but produces a squashed-path view less cleanly.
- **Relocate API_App and Infra_App with `git mv` in a single commit.** Git detects renames by content similarity, so `git log --follow` works (Requirement 2.2). The move is a separate commit with no content edits, so similarity stays high.
- **Yarn Classic workspaces (1.22.22, already pinned by `packageManager`).** The API uses Yarn 1.22.22 and the web repo uses a `.yarnrc` (Yarn 1). One Yarn version is kept (Requirement 3.5). Infra_App uses npm (`package-lock.json`) and stays outside the workspace to avoid changing its CDK dependency resolution (Requirement 6.3). It is therefore built and tested with `npm ci` in its own folder.
- **Mobile_App is not a Node.js workspace.** It is managed by `flutter pub`.
- **Per-project workflows with path filters** at the root `.github/workflows` (Requirement 5).
- **Dockerfile build context is `apps/api`**, with the workflow passing `context: apps/api`. Because Yarn workspaces keep a root lockfile, the Dockerfile copies the root `package.json` and `yarn.lock` as needed (see Components).

## Architecture

```mermaid
flowchart TD
  subgraph Monorepo
    R[root: package.json, yarn.lock, README, .gitignore, .editorconfig]
    A[apps/api - Feathers API]
    W[apps/web - React]
    M[apps/mobile - Flutter]
    I[apps/infra - CDK, npm]
    GH[.github/workflows + dependabot.yml]
  end
  S1[(tell-secret-for-someone)] -- filter-repo + merge --> W
  S2[(tell-secret-for-someone-flutter)] -- filter-repo + merge --> M
  R -- yarn workspaces --> A
  R -- yarn workspaces --> W
  GH -- paths filter --> A
  GH -- paths filter --> W
  GH -- paths filter --> M
  GH -- paths filter --> I
  A -- Docker image --> ECR[(Amazon ECR repo tme)]
  I -- CDK stacks --> ECR
```

Target layout:

```text
/
  .github/
    dependabot.yml
    workflows/
      api.yml  web.yml  mobile.yml  infra.yml  codeql-analysis.yml  deploy-api.yml
  apps/
    api/      (src, lib?, config, public, test, Dockerfile, tsconfig*, eslint, jest, babel configs, package.json)
    web/      (src, public, package.json, tsconfig.json, ...)
    mobile/   (lib, android, ios, web, test, pubspec.yaml, ...)
    infra/    (bin, lib, test, cdk.json, package.json, docs *.md)
  package.json   (private, workspaces: apps/api, apps/web)
  yarn.lock
  README.md  LICENSE  .gitignore  .editorconfig  .yarnrc.yml  .yarn/
```

## Components and Interfaces

### 1. Migration procedure (manual, scripted in PowerShell and documented)

Ordered steps, each safe to rerun until the final merge:

1. `git branch backup/pre-monorepo main` and a tag (Requirement 2.5).
2. Work on branch `monorepo`.
3. Relocate API_App: `git mv` all root project files into `apps/api` except repository-level items (`.git`, `.github`, `LICENSE`, `.editorconfig`, `.gitignore`, `.yarn`, `.yarnrc.yml`, `.kiro`, and the new root files). Relocate `infra` to `apps/infra`. Commit.
4. For each Source_Repository: clone to a temp folder outside the workspace, run `git filter-repo --to-subdirectory-filter apps/<name>`, add it as a remote, `git fetch`, `git merge --allow-unrelated-histories -m "..."`, then remove the remote.
5. Remove inner `.github`, duplicate `LICENSE`, and `.gitignore` files after merging their useful entries into the root (Requirements 1.6, 5.7, 7.1). History remains.
6. Create the root `package.json`, merge lockfiles, and update scripts and configs.
7. Rewrite workflows and Dependabot configuration.
8. Verify, then stop. No remote push or archive without confirmation (Requirement 8.2).

### 2. Root workspace

Root `package.json`:

```json
{
  "name": "tell-me-everything",
  "private": true,
  "workspaces": ["apps/api", "apps/web"],
  "packageManager": "yarn@1.22.22",
  "scripts": {
    "build": "yarn workspaces run build",
    "lint": "yarn workspaces run lint",
    "test": "yarn workspaces run test"
  }
}
```

Each workspace package must define `build`, `lint`, and `test` scripts. API_App has `compile`, `lint`, `test`; a `build` alias for `compile` is added. Web_App scripts are inspected during implementation and aliased the same way. Yarn 1 workspaces hoist dependencies into the root `node_modules`; the combined lockfile is generated with `yarn install` and replaces both existing lockfiles (Requirement 3.2). Engine ranges are compared; the root README documents the required Node.js version (Requirement 3.6).

### 3. API_App path handling

`config` and `public` are resolved with `process.cwd()` or `path.join(__dirname, ...)` in the source. Implementation checks `src/app.ts`, config loading (`NODE_CONFIG_DIR`), `serve-favicon`, and static serving, and fixes any path that assumed the repository root (Requirements 4.4, 4.5). Jest, Babel, ESLint, and tsconfig files stay in `apps/api`; ESLint flat config is not shared with `apps/web` to avoid cross-project rule changes (Requirement 7.4).

### 4. Dockerfile and deploy workflow

The API image is built with `context: .` and `file: apps/api/Dockerfile`, because the root `yarn.lock` is needed for `--frozen-lockfile`. The Dockerfile is edited to copy the root `package.json`, `yarn.lock`, and `apps/api/package.json` (plus `apps/web/package.json` so the lockfile matches the workspace list), then run `yarn --frozen-lockfile`. The runner stage installs production dependencies the same way and copies the compiled output, `public`, and `config` from `apps/api`. This is verified by a local `docker build`. If the resulting image is too large, the fallback is to keep a per-project `yarn.lock` in `apps/api` and drop `apps/api` from the root workspaces (Requirement 6.2). `.dockerignore` moves to the repository root to apply to the new context.

`deploy-api.yml` keeps the same trigger (`push` to `main`), AWS role/secret names, region, and ECR repository `tme`; only the `paths` filter and build `context`/`file` change (Requirements 6.1, 6.4, 6.5).

### 5. CI workflows

| Workflow | Path filter | Steps |
| --- | --- | --- |
| `api.yml` (from `node&docker.yml`) | `apps/api/**`, `package.json`, `yarn.lock`, own workflow file | install, lint, test, docker build |
| `web.yml` (from `nodejs.yml`) | `apps/web/**`, `package.json`, `yarn.lock`, own workflow file | install, lint/build/test |
| `mobile.yml` (from `flutter.yml`) | `apps/mobile/**`, own workflow file | `working-directory: apps/mobile`, `flutter pub get`, analyze, test |
| `infra.yml` | `apps/infra/**`, own workflow file | `npm ci`, `npm test`, `cdk synth` |
| `codeql-analysis.yml` | none (all) | one CodeQL job for JavaScript/TypeScript (Requirement 5.5) |
| `deploy-api.yml` | `apps/api/**`, `package.json`, `yarn.lock` | image build and push |

Each workflow includes its own file in the filter so a workflow edit triggers it (Requirement 5.4). Every workflow sets `working-directory` or uses `yarn workspace <name>` so commands run in the right project.

### 6. Dependabot

Single `.github/dependabot.yml` with entries: `npm` for `/` (covers workspaces' root lockfile; with Yarn 1 workspaces, `/` is used and `directories` lists `apps/api` and `apps/web` if required), `npm` for `/apps/infra`, `pub` for `/apps/mobile`, and `github-actions` for `/` (Requirement 5.6). Existing schedule and grouping options from the old files are carried over.

### 7. Repository-level files

- Root `.gitignore` merges the three existing files: `node_modules`, `lib/` output of API compile, `build`, `.dart_tool`, `.idea`, `.flutter-plugins*`, `cdk.out`, `.env` (Requirement 7.1, 7.2).
- `infra/cdk.out` is currently present; if tracked, it is removed from the index with `git rm -r --cached` (Requirement 7.2).
- `.editorconfig` stays at root (Requirement 7.3).
- Per-project `.prettierrc.js` and ESLint configs stay in their project folders.
- `.mergify.yml` from the web repo is dropped unless the user wants it kept; this is called out in the migration notes.

### 8. Documentation

Root `README.md` lists projects, prerequisites, install, and per-project commands (Requirement 1.5). `docs/MIGRATION.md` records the migration steps, the backup branch name, and rollback instructions: `git switch main` plus `git reset --hard backup/pre-monorepo` on a local branch only after user confirmation (Requirement 8.3). Replacement README text for the two old repositories is provided in the same document (Requirement 8.1).

## Data Models

No runtime data models change. The configuration artifacts are:

- Root `package.json` workspace declaration (above).
- Workflow `paths` filters (above).
- Dependabot update entries: `{ package-ecosystem, directory, schedule }`.

## Error Handling

- **Missing `git filter-repo`:** the procedure checks `git filter-repo --version` first and falls back to `git subtree add --prefix=apps/<name>` without squash.
- **Merge conflicts on root files** (`.gitignore`, `README.md`, `LICENSE`, `.editorconfig`): resolved by keeping the root version, since the imported files live under `apps/<name>/` and normally do not collide.
- **Lockfile conflicts:** the old `yarn.lock` files are deleted and regenerated by one `yarn install`; versions are compared with `yarn list` on key packages to catch unexpected upgrades.
- **Moved relative paths:** detected by running each project's build and tests; failures are fixed in place (Requirement 4.5).
- **Failure at any step:** reset the `monorepo` branch to the last good commit, or discard it. `main` and the backup branch are untouched until the user merges.
- **Destructive operations:** pushes, force pushes, and archiving remote repositories are never run automatically (Requirement 8.2).

## Testing Strategy

Property-based testing does not fit this feature. It is a one-time repository restructuring and CI configuration with no algorithmic logic, so correctness properties are omitted. Verification uses example-based, smoke, and integration checks:

| Check | Type | Requirements |
| --- | --- | --- |
| Folder layout exists, one `LICENSE`, no stray inner `.github` | Smoke (script) | 1.1–1.6, 5.7 |
| `git log --follow` on sample files of each app reaches pre-move commits; commit counts of imported repos match originals (`git rev-list --count`) | Integration (script) | 2.1–2.3 |
| Original sibling folders show unchanged `git status` and `HEAD` | Smoke | 2.4 |
| Backup branch exists and equals the old `main` | Smoke | 2.5 |
| `yarn install` at root, root scripts `build`, `lint`, `test` pass | Integration | 3.1–3.4, 4.1, 4.2 |
| Single Yarn version and one `yarn.lock` | Smoke | 3.2, 3.5 |
| `flutter analyze` and `flutter test` in `apps/mobile` | Integration | 4.3 |
| API starts locally and serves `public` and `config`-driven settings | Integration (manual) | 4.4, 4.5 |
| Workflow lint with `actionlint`; review of `paths` filters; test PR touching only one app triggers only its workflow | Integration | 5.1–5.5, 6.4 |
| Dependabot file validated by schema and entry list review | Smoke | 5.6 |
| `docker build -f apps/api/Dockerfile .` succeeds and container starts | Integration | 6.1, 6.2 |
| `cdk synth` output compared to the saved pre-move `cdk.out` templates | Integration | 6.3 |
| Diff of workflow files shows no change to secrets, role names, ECR repository | Review | 6.5 |
| `git ls-files` shows no ignored artifacts or secrets | Smoke | 7.1–7.5 |
| `docs/MIGRATION.md` contains rollback steps and old-repo README text; no remote commands executed | Review | 8.1–8.3 |

## Requirements Coverage

Requirements 1 to 8 are covered by Components 1 to 8 and the Testing Strategy table above.
