# Requirements Document

## Introduction

This feature combines three repositories into one monorepo: the Feathers API (`tell-me-everything-api`, this repository), the React web frontend (`tell-secret-for-someone`), and the Flutter mobile app (`tell-secret-for-someone-flutter`). The user wrote `tell-secret-from-someone`; the sibling folders found in `d:\Projects` are `tell-secret-for-someone` and `tell-secret-for-someone-flutter`, and this spec assumes those are the intended repositories.

The monorepo keeps the git history of all three repositories, places each project in its own folder, and keeps each project buildable, testable, and deployable. The existing API deployment (Docker image pushed to Amazon ECR, CDK infrastructure under `infra`) must keep working.

## Glossary

- **Monorepo**: The `tell-me-everything-api` git repository after the other two repositories are merged into it.
- **API_App**: The Feathers/Node.js backend currently at the root of this repository.
- **Web_App**: The React frontend from the `tell-secret-for-someone` repository.
- **Mobile_App**: The Flutter application from the `tell-secret-for-someone-flutter` repository.
- **Infra_App**: The AWS CDK project currently in `infra`.
- **Source_Repository**: One of the `tell-secret-for-someone` or `tell-secret-for-someone-flutter` repositories before merging.
- **Migration_Process**: The set of steps that imports the Source_Repositories and relocates API_App files.
- **Workspace_Manager**: The Yarn workspaces configuration at the Monorepo root that links the Node.js projects.
- **CI_Pipeline**: The GitHub Actions workflows stored under `.github/workflows` in the Monorepo.
- **Path_Filter**: A GitHub Actions `paths` condition that limits a workflow to changes in specific folders.
- **Backup_Branch**: A git branch or tag created before any history-changing step so the original state can be restored.

## Requirements

### Requirement 1: Repository layout

**User Story:** As a maintainer, I want each project in its own folder, so that I can find and change them independently.

#### Acceptance Criteria

1. THE Monorepo SHALL contain API_App in `apps/api`.
2. THE Monorepo SHALL contain Web_App in `apps/web`.
3. THE Monorepo SHALL contain Mobile_App in `apps/mobile`.
4. THE Monorepo SHALL contain Infra_App in `apps/infra`.
5. THE Monorepo SHALL contain a root `README.md` that describes each project folder and how to build and test it.
6. THE Monorepo SHALL contain exactly one `LICENSE` file at the root.

### Requirement 2: Git history preservation

**User Story:** As a maintainer, I want the original commit history kept, so that blame and log remain useful.

#### Acceptance Criteria

1. WHEN the Migration_Process imports a Source_Repository, THE Migration_Process SHALL retain every commit of that Source_Repository's default branch in the Monorepo history.
2. WHEN the Migration_Process relocates files of API_App or Infra_App, THE Migration_Process SHALL use git renames so that `git log --follow` on a moved file reaches pre-move commits.
3. THE Migration_Process SHALL rewrite paths of imported commits so that all files of a Source_Repository appear under its target folder.
4. THE Migration_Process SHALL leave the original Source_Repository folders unmodified.
5. WHEN the Migration_Process starts, THE Migration_Process SHALL create a Backup_Branch of the Monorepo's current `main`.

### Requirement 3: Node.js workspace

**User Story:** As a developer, I want one install command for the Node.js projects, so that dependency management is consistent.

#### Acceptance Criteria

1. THE Workspace_Manager SHALL declare `apps/api` and `apps/web` as workspaces in the root `package.json`.
2. THE Monorepo SHALL contain a single root `yarn.lock` that covers the workspaces.
3. WHEN a developer runs `yarn install` at the Monorepo root, THE Workspace_Manager SHALL install dependencies for `apps/api` and `apps/web`.
4. THE Monorepo SHALL expose root scripts that run build, lint, and test for each workspace.
5. THE Monorepo SHALL use one Yarn version across the root and the workspaces.
6. WHERE the Web_App uses a different Node.js engine range than API_App, THE Monorepo SHALL document the required Node.js version at the root.

### Requirement 4: Project behavior preservation

**User Story:** As a maintainer, I want each project to behave the same after the move, so that the merge introduces no regressions.

#### Acceptance Criteria

1. WHEN the test command of API_App runs from `apps/api`, THE API_App SHALL pass the same tests that passed before the move.
2. WHEN the build command of Web_App runs from `apps/web`, THE Web_App SHALL complete without errors.
3. WHEN `flutter analyze` and `flutter test` run in `apps/mobile`, THE Mobile_App SHALL pass the same checks that passed before the move.
4. THE API_App SHALL resolve its `config` and `public` folders relative to `apps/api`.
5. IF a moved file contains a relative path that no longer resolves, THEN THE Migration_Process SHALL update that path.

### Requirement 5: CI pipeline consolidation

**User Story:** As a maintainer, I want CI to run per project, so that unrelated changes do not trigger unrelated jobs.

#### Acceptance Criteria

1. THE CI_Pipeline SHALL contain workflows for API_App, Web_App, Mobile_App, and Infra_App at `.github/workflows` in the Monorepo root.
2. WHEN a push or pull request changes files under a project folder, THE CI_Pipeline SHALL run the workflow for that project.
3. THE CI_Pipeline SHALL apply a Path_Filter to each project workflow so that it ignores changes outside that project and shared root files.
4. WHEN a change touches the root `package.json`, `yarn.lock`, or workflow files, THE CI_Pipeline SHALL run the workflows of all affected projects.
5. THE CI_Pipeline SHALL contain a single CodeQL workflow that covers the JavaScript/TypeScript code.
6. THE CI_Pipeline SHALL contain a single Dependabot configuration at `.github/dependabot.yml` with one entry for each package ecosystem and folder (npm for `apps/api`, `apps/web`, `apps/infra`; pub for `apps/mobile`; github-actions for `/`).
7. THE Monorepo SHALL NOT retain `.github` folders inside `apps/*` that GitHub does not read.

### Requirement 6: Deployment continuity

**User Story:** As an operator, I want the API deployment to keep working, so that production is not interrupted.

#### Acceptance Criteria

1. WHEN a push to `main` changes files under `apps/api` or its Dockerfile, THE CI_Pipeline SHALL build and push the API_App Docker image to the same Amazon ECR repository as before.
2. THE API_App Dockerfile SHALL build successfully with the Monorepo root or `apps/api` as build context, as documented in the workflow.
3. THE Infra_App SHALL synthesize the same CloudFormation templates for the existing stacks as before the move.
4. IF a CI workflow references a path that moved, THEN THE Migration_Process SHALL update that reference.
5. THE Migration_Process SHALL NOT change AWS secrets, role names, or ECR repository names used by the workflows.

### Requirement 7: Repository hygiene

**User Story:** As a maintainer, I want one consistent set of repository-level settings, so that tooling behaves the same across projects.

#### Acceptance Criteria

1. THE Monorepo SHALL contain one root `.gitignore` that ignores build output and dependencies for Node.js and Flutter projects.
2. THE Monorepo SHALL NOT track `node_modules`, `build`, `.dart_tool`, `.idea`, or `infra/cdk.out` contents.
3. THE Monorepo SHALL contain one root `.editorconfig`.
4. WHERE a project needs different lint or format settings, THE Monorepo SHALL keep those settings in that project's folder.
5. THE Monorepo SHALL NOT contain committed secrets or `.env` files other than `.env.example` and `.env.test` files that were already tracked.

### Requirement 8: Source repository retirement

**User Story:** As a maintainer, I want a clear end state for the old repositories, so that contributors know where to work.

#### Acceptance Criteria

1. WHEN the migration is verified, THE Migration_Process SHALL provide README text for the Source_Repositories that points to the Monorepo.
2. THE Migration_Process SHALL NOT archive, delete, or push to any remote repository without explicit user confirmation.
3. THE Migration_Process SHALL document the rollback steps that restore the Monorepo to the Backup_Branch.
