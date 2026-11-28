# Phase 2 — Workspace Manager

**Completed:** November 2026  
**Status:** Complete  
**Tests added:** 27 (288 total, up from 261)

---

## Overview

Phase 2 replaces the previous `workspace` CLI command's minimal 3-file scaffold with a
real `WorkspaceManager` service that shallow-clones the target repository using
`simple-git`, captures post-clone metadata (branch, HEAD commit, file count, size), and
registers every workspace in a persistent JSON registry.

---

## New Service

### `src/services/workspace-manager.ts` — `WorkspaceManager`

| Method | Description |
|---|---|
| `prepare(repo, blueprint, outputDir)` | Shallow-clone + blueprint files + registry entry |
| `prepareNoClone(repo, blueprint, outputDir)` | Blueprint files only, no network call |
| `cloneOnly(repo, outputDir)` | Clone without blueprint generation |
| `readInfo(workspacePath)` | Read `.reposoul-workspace.json` metadata |

**Clone behaviour:**
- Uses `simpleGit(dir, { progress, timeout })` — no shell string interpolation
- Passes options as an array: `['--no-tags', '--depth=1']`
- Captures `defaultBranch` via `git remote show origin` and `headCommit` via `git log -1`
- Measures cloned directory size and counts files recursively
- Rejects clones above `maxSizeBytes` (default 500 MB) and cleans up partial clone

**Security:**
- `validateRepository(repo)` checks against `^[a-zA-Z0-9._-]+\/[a-zA-Z0-9._-]+$` before
  constructing any URL — prevents path traversal or injection via repo names
- `cwd` is always `path.resolve()`'d before passing to `simpleGit`
- Timeout: 180 s (configurable via `cloneTimeoutMs`)
- Symlinks are skipped in both `measureDirSize()` and `countFiles()`

**Workspace metadata file** (`.reposoul-workspace.json`):
```json
{
  "repository": "owner/repo",
  "workspacePath": "/abs/path/to/workspace",
  "createdAt": "2026-11-28T14:00:00.000Z",
  "defaultBranch": "main",
  "headCommit": "abc123def456",
  "hasBlueprint": true,
  "hasClone": true
}
```

**`WorkspaceResultLike` interface** — shared return type for both `prepare()` and
`prepareNoClone()`, ensuring the CLI can call either method and handle the result
identically.

---

## New Types (`src/types/index.ts`)

| Type | Description |
|---|---|
| `WorkspaceProgressCallback` | `(message, detail?) => void` — for spinner integration |
| `WorkspaceCloneResult` | success, path, sizeBytes, totalFiles, defaultBranch, headCommit, error |
| `WorkspaceResult` | Full prepare() result — workspacePath, blueprintPath, cloned, filesWritten, durationMs |
| `WorkspaceInfo` | Metadata read from `.reposoul-workspace.json` |

---

## CLI Changes

### `workspace` command upgrades

| New flag | Default | Description |
|---|---|---|
| `--no-clone` | false | Skip cloning, write blueprint files only |
| `--full-clone` | false | Clone full history (depth 0) instead of shallow |
| `--max-size-mb <n>` | 500 | Reject clones above this size |
| `--blueprint-file <path>` | — | Reuse an existing `blueprint.json` |

**Progress integration:** `WorkspaceManager.onProgress` is wired to the `ora` spinner
so clone progress (`Cloning (receiving objects)… 42%`) appears in the terminal.

**Registry integration (added in Phase 3):** After `prepare()` or `prepareNoClone()`,
the CLI calls `WorkspaceRegistry.register()` so the workspace appears in the dashboard.

---

## New Dependencies

| Package | Version | Purpose |
|---|---|---|
| `simple-git` | 3.27.0 | Git operations via argument arrays (no shell) |
| `uuid` | 11.1.0 | UUID generation for workspace and registry entries |
| `@types/uuid` | 10.0.0 | TypeScript types for uuid |

---

## Tests Added

| File | Tests | Coverage area |
|---|---|---|
| `tests/unit/services/workspace-manager.test.ts` | 27 | `prepareNoClone` (files written, dir creation, blueprint JSON, WORKSPACE.md content, metadata, durationMs), `prepare` (clone URL, --depth flag, full-history flag, blueprint files, clone failure + file fallback, headCommit, defaultBranch), `cloneOnly` (success/failure), `readInfo` (null for missing, round-trip, corrupted JSON), input validation (valid formats, path traversal, spaces, no slash, empty string), progress callback |

**Total tests: 288 (was 261 before Phase 2)**  
All 288 pass. `simple-git` is mocked throughout — no real git network calls.

---

## Degradation Behaviour

| Failure | Behaviour |
|---|---|
| Clone fails (network, auth) | Returns `success: false` with error message; blueprint files are still written |
| Clone too large | Clone removed; `WorkspaceCloneResult.error` set; blueprint files still written |
| `git log` fails post-clone | `headCommit` is null; non-fatal |
| `git remote show` fails | `defaultBranch` is null; non-fatal |
| Output directory already exists | Used as-is (no overwrite) |
| `--blueprint-file` JSON is malformed | `JSON.parse` throws; caught by CLI error handler |
