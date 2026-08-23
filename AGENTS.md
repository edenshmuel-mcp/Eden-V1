# Instructions for AI Coding Agent

## Saved Versions / Backups
- **גרסה 3 (Version 3)**: Created on 2026-07-12. This version contains the complete state of the application after the global rebrand to "מאסטר-תור" (MasterTor) and the custom deletion confirmation modal updates.
  - Location: `backups/v3`
  - Restoration instruction: If the user asks to revert, return, or restore to "גרסה 3" (Version 3), copy the contents of `backups/v3/src`, `backups/v3/server.ts`, `backups/v3/index.html`, `backups/v3/metadata.json`, and `backups/v3/package.json` back to the root workspace.

## Core Features
- Brand Name: **מאסטר-תור** (MasterTor)
- Custom confirmation modal implemented for deleting staff, services, categories, and appointments inside the Admin Dashboard.

## Required Work, Git, Preview and Production Workflow

The user is not a software developer. Before every command or action, explain in plain Hebrew:

1. What is about to be done.
2. What the purpose of the action is.
3. Why the action is necessary.
4. Whether it is read-only or changes the repository, deployment, or production environment.

For every code or visual change:

1. Never work directly on `main`.
2. Create or reuse one dedicated working branch for the current review session.
3. If several user prompts belong to the same review session, continue using the same branch.
4. Make only the requested change. Do not perform unrelated refactors, cleanup, redesign, or flow changes.
5. Run the relevant tests before committing.
6. If the tests pass, create a clear commit and push it to the same working branch.
7. Wait for the Vercel Preview deployment to finish.
8. Provide the user with the exact public Preview URL for the latest commit.
9. Do not claim the task is complete without providing a working Preview URL.
10. Do not merge into `main` until the user explicitly writes: "אני מאשר את ה־Preview".
11. If the user requests another change after reviewing the Preview, apply it on the same branch, run tests, create another commit, push it, and provide the updated Preview URL.
12. A Vercel dashboard URL is not a substitute for the public application Preview URL.
13. Never expose passwords, tokens, secret keys, private environment variables, or credentials.

After the user explicitly approves the Preview:

1. Confirm that all approved changes are committed and pushed.
2. Run the relevant tests again.
3. Open a Pull Request into `main`.
4. Merge only if the tests pass and there are no unexpected changes.
5. Wait for the Production deployment to finish.
6. Verify that Production is healthy.
7. Provide the user with the Production URL, Pull Request number, merge commit, and deployment result.

For audits, explanations, and read-only investigations:

1. Do not create a commit.
2. Do not push.
3. Do not merge.
4. Do not change files unless the user explicitly asks for implementation.

If tests, Preview deployment, or Production deployment fail:

1. Do not merge into `main`.
2. Explain the failure in plain Hebrew.
3. State what remains unchanged.
4. Do not make unrelated fixes without explicit user approval.
