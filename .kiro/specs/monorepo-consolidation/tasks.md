# Implementation Plan: Monorepo Consolidation

## Overview

Restructure this repository into `apps/*`, import the web and Flutter repositories with history, set up Yarn workspaces, and move CI, Docker, and Dependabot to the new layout. Work happens on a `monorepo` branch. No remote pushes or repository archiving occur without user confirmation.

## Tasks

- [x] 1. Prepare the migration
  - [x] 1.1 Create safety nets and tooling checks
    - Create `backup/pre-monorepo` branch and tag from `main`, then create the `monorepo` branch
    - Verify `git filter-repo --version`; record the `git subtree` fallback if missing
    - Record baselines: API test results, `infra/cdk.out` templates copy outside the repo, commit counts of both source repositories
    - _Requirements: 2.5, 6.3_

- [x] 2. Relocate existing projects
  - [x] 2.1 Move API_App into `apps/api`
    - `git mv` project files (src, config, public, test, Dockerfile, tsconfig files, eslint, jest, babel, prettier configs, package.json, yarn.lock) and leave repository-level files at root
    - Commit with no content edits so renames are detected
    - _Requirements: 1.1, 2.2_
  - [x] 2.2 Move Infra_App into `apps/infra`
    - `git mv infra apps/infra`; untrack `cdk.out` with `git rm -r --cached` if it is tracked
    - Commit with no content edits
    - _Requirements: 1.4, 2.2, 7.2_

- [x] 3. Import source repositories with history
  - [x] 3.1 Import `tell-secret-for-someone` into `apps/web`
    - Clone to a temp folder outside the workspace, run `git filter-repo --to-subdirectory-filter apps/web`, fetch, and `git merge --allow-unrelated-histories`
    - Compare commit count to the baseline
    - _Requirements: 1.2, 2.1, 2.3, 2.4_
  - [x] 3.2 Import `tell-secret-for-someone-flutter` into `apps/mobile`
    - Same procedure with `--to-subdirectory-filter apps/mobile`
    - Compare commit count to the baseline
    - _Requirements: 1.3, 2.1, 2.3, 2.4_
  - [x] 3.3 Remove duplicated repository-level files from imported projects
    - Delete inner `.github`, `LICENSE`, `.mergify.yml`, and `.gitignore` after merging their entries into the root files
    - _Requirements: 1.6, 5.7, 7.1_

- [x] 4. Checkpoint - Verify history and layout
  - Check layout, run `git log --follow` on sample files from each app, confirm source folders are unmodified. Ask the user if questions arise.
  - _Requirements: 1.1, 1.2, 1.3, 1.4, 2.1, 2.2, 2.4_

- [x] 5. Configure workspaces and root files
  - [x] 5.1 Create root `package.json` and consolidated lockfile
    - Add workspaces `apps/api` and `apps/web`, root scripts `build`, `lint`, `test`, and `packageManager` yarn 1.22.22
    - Add `build` aliases in the workspace packages where missing
    - Move `.yarnrc.yml` and `.yarn` to root; delete old per-project lockfiles and regenerate one root `yarn.lock`
    - _Requirements: 3.1, 3.2, 3.3, 3.4, 3.5_
  - [x] 5.2 Merge root repository files
    - Combine `.gitignore` entries for Node.js, Flutter, and CDK; keep one `.editorconfig` and one `LICENSE`
    - Keep project-specific lint and format configs inside each project
    - _Requirements: 1.6, 7.1, 7.2, 7.3, 7.4, 7.5_
  - [x] 5.3 Fix moved paths in API_App
    - Inspect config loading, `public` static serving, favicon, and any root-relative paths; update them
    - Run API tests from `apps/api` and from the root
    - _Requirements: 4.1, 4.4, 4.5_
  - [x] 5.4 Write a smoke script that checks layout and repository hygiene
    - Verify required folders, single `LICENSE`, no inner `.github`, no tracked `node_modules`, `build`, `.dart_tool`, `.idea`, `cdk.out`, or secrets
    - _Requirements: 1.1, 1.2, 1.3, 1.4, 1.6, 5.7, 7.2, 7.5_

- [x] 6. Verify project builds
  - [x] 6.1 Build and test Web_App and Mobile_App
    - Run root `yarn build`, `yarn lint`, `yarn test`; fix web path or script issues
    - Run `flutter pub get`, `flutter analyze`, `flutter test` in `apps/mobile`
    - Document the required Node.js version at the root
    - _Requirements: 3.6, 4.2, 4.3, 4.5_

- [x] 7. Checkpoint - Verify workspace
  - Ensure root install, build, lint, and tests pass for api and web, and Flutter checks pass. Ask the user if questions arise.
  - _Requirements: 3.3, 3.4, 4.1, 4.2, 4.3_

- [x] 8. Update Docker, CI, and Dependabot
  - [x] 8.1 Update the API Dockerfile and `.dockerignore`
    - Use root context with `apps/api/Dockerfile`, copy root and workspace manifests, install with the root lockfile
    - Move `.dockerignore` to root; run `docker build -f apps/api/Dockerfile .` and start the container
    - _Requirements: 6.2_
  - [x] 8.2 Create per-project workflows with path filters
    - Create `api.yml`, `web.yml`, `mobile.yml`, `infra.yml` from the existing workflows with `paths` filters that include root `package.json`, `yarn.lock`, and the workflow file itself
    - Set `working-directory` or workspace commands per project
    - _Requirements: 5.1, 5.2, 5.3, 5.4_
  - [x] 8.3 Update deploy and CodeQL workflows
    - Update `deploy-api.yml` paths, build `context`, and `file`; keep trigger, role, secret names, region, and ECR repository `tme` unchanged
    - Keep one CodeQL workflow for JavaScript/TypeScript
    - _Requirements: 5.5, 6.1, 6.4, 6.5_
  - [x] 8.4 Create the single Dependabot configuration
    - Entries: npm for the root workspaces, npm for `/apps/infra`, pub for `/apps/mobile`, github-actions for `/`; carry over existing schedules
    - _Requirements: 5.6_
  - [x] 8.5 Validate workflows and infrastructure output
    - Run `actionlint` on all workflows; run `cdk synth` in `apps/infra` and compare with baseline templates
    - Diff workflows to confirm no change to secrets, role names, or ECR names
    - _Requirements: 5.1, 6.3, 6.5_

- [x] 9. Documentation and handoff
  - [x] 9.1 Write root README and migration document
    - Root `README.md` with project list, prerequisites, and per-project commands
    - `docs/MIGRATION.md` with steps, backup branch name, rollback steps, and replacement README text for the two old repositories
    - Do not push, archive, or modify the old repositories
    - _Requirements: 1.5, 8.1, 8.2, 8.3_

- [x] 10. Final checkpoint - Review before merge
  - Re-run all verification checks, present the `monorepo` branch for review, and ask the user before merging to `main` or pushing.
  - _Requirements: 2.5, 6.1, 8.2_

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1.1"] },
    { "id": 1, "tasks": ["2.1"] },
    { "id": 2, "tasks": ["2.2"] },
    { "id": 3, "tasks": ["3.1"] },
    { "id": 4, "tasks": ["3.2"] },
    { "id": 5, "tasks": ["3.3"] },
    { "id": 6, "tasks": ["4"] },
    { "id": 7, "tasks": ["5.1", "5.2"] },
    { "id": 8, "tasks": ["5.3", "5.4"] },
    { "id": 9, "tasks": ["6.1"] },
    { "id": 10, "tasks": ["7"] },
    { "id": 11, "tasks": ["8.1", "8.2", "8.4"] },
    { "id": 12, "tasks": ["8.3", "8.5"] },
    { "id": 13, "tasks": ["9.1"] },
    { "id": 14, "tasks": ["10"] }
  ]
}
```
