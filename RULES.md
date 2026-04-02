# Repository Rules

## Purpose

This repository contains a browser-based PDF editor implemented as a pure frontend application. The source of truth must remain aligned across code, documentation, and Git history.

## Documentation Rules

- Keep `README.md` accurate for setup, usage, and user-facing capabilities.
- Update `ARCHITECTURE.md` whenever the module structure, data flow, export logic, or parsing behavior changes.
- Add or revise documentation in the same change that introduces the code update.
- Write all Markdown content in English.

## Code Rules

- Use English for identifiers, filenames, comments, and commit messages.
- Keep the app frontend-only unless backend work is explicitly introduced and documented.
- Preserve the current coordinate conversion model unless a deliberate architectural change is made and documented.
- Keep behavior changes small and traceable, especially around PDF parsing and export fidelity.

## Git Workflow

- Pull the latest remote changes before starting work on an existing project.
- Make descriptive commits in English after a completed task.
- Push completed work to the configured GitHub remote whenever credentials and remote permissions allow it.
- Do not leave documentation behind the implemented behavior.

## Verification

- Run `npm run build` after relevant code or dependency changes.
- Treat build failures as blockers for completion.
- If a task cannot be fully verified locally, document that limitation in the final handoff.
