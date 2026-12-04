```markdown
# Artemis API Repository Rules

This repository is the TypeScript library for the artemis DFIR collector. Scripts are written in TypeScript, bundled to one CommonJS JavaScript file, and executed by Boa inside the artemis binary. Node, Deno, Bun, and browser APIs are not available.

Keep changes on the existing module layout and the returned-error style. Do not add a second filesystem layer, a second SQLite client, or a test runner.

## Layout

```text
artemis-api/
├── src/            # Library. One directory per platform or subsystem
├── types/          # Interfaces and enums that mirror src/
├── tests/          # Runners, test.ts exports, fixtures in test_data/
├── artemis-docs/   # Published Docusaurus guide
├── tsconfig.json   # Strict checking, including noUncheckedIndexedAccess
└── eslint.config.mts
```

`src/` directories: `applications`, `compression`, `decryption`, `encoding`, `environment`, `esxi`, `filesystem`, `freebsd`, `http`, `images`, `ios`, `linux`, `macos`, `nom`, `system`, `time`, `timesketch`, `unfold`, `unix`, `utils`, `windows`.

## Execution Flow

```text
TypeScript in src/ or a user script
        ↓
esbuild bundle (CommonJS)
        ↓
artemis -j script.js
        ↓
Boa calls js_* functions and Js* classes
        ↓
Accessor / DirectoryTree / parser
        ↓
rows with evidence, message, datetime, artifact, data_type
        ↓
OutputManager in src/system/output.ts
```

Rust bindings are called with `@ts-expect-error`. Those comments stay.

`PlatformType` is Darwin = 0, Windows = 1, Linux = 2, Unknown = 3.

## Module Boundaries

- `src/filesystem/` owns `Accessor`, `DirectoryTree`, reads, and globs.
- `src/applications/` owns application artifacts. Chromium, Firefox, AnyDesk, RustDesk, and OneDrive are the current path-table pattern.
- `src/windows/`, `src/macos/`, `src/linux/`, `src/unix/`, `src/freebsd/`, `src/esxi/`, and `src/ios/` own OS artifacts.
- `src/nom/` owns binary decoding helpers.
- `src/system/` owns platform detection, command output, and `OutputManager`.
- `src/http/` owns outbound HTTP. `fetch` and `XMLHttpRequest` are not substitutes.
- `types/` holds the public row and option types for the matching `src/` module.
- `tests/test.ts` is the single export list for `test*` functions. Runners live in `tests/<area>/<artifact>/main.ts`.

## Application Artifact Pattern

Use this when an artifact accepts `AccessorProtocol` and an optional `alt_path`.

1. Put the path table next to the class. Entries have no drive letter and no leading slash.
2. `AccessorProtocol.Host` prefixes the current OS. Windows is `` `${getSystemDrive()}\\${path.replaceAll("/", "\\")}` ``. macOS and Linux are `` `/${path}` ``. `PlatformType.Unknown` warns and returns an empty list.
3. Any other protocol searches the Windows, macOS, and Linux lists with no prefix.
4. `alt_path` replaces the path table. It is a directory and has no trailing slash.
5. `sourceGlobfs` results that are directories become a `DirectoryTree` through `DirectoryTree.fromEntry`. A `FileError` uses `continue`.
6. Globs passed to that tree are relative to its root (`*.conf`, `log/*.log`). `tree.file` is for one literal name. `*` and `?` go to `tree.glob`.
7. A missing identity or version file uses the existing default, such as `Unknown version`, and parsing continues.
8. `readLines` pages per file. `offset` starts at 0 for each file. Stop when `lines.length < limit`.
9. The class test covers the public API. Byte parsers keep their own test. Plaintext parsers do not build a fake `FileEntry`.
10. The runner calls the exported `test*` function.

OS artifacts that only parse a caller-supplied file do not need a path table.

## TypeScript Standards

- **MUST**: Required by the runtime or by `tsconfig.json`
- **SHOULD**: Strong recommendation
- **CAN**: Allowed when the format requires it

### 1 — Before Coding

- **BP-1 (MUST)** Confirm the artifact runs through Boa. Do not import `fs`, `path`, `node:*`, `bun`, or `deno`, and do not call `document`, `window`, `localStorage`, `fetch`, or `XMLHttpRequest`.
- **BP-2 (MUST)** For a new application artifact, follow the path-table pattern above before adding parsers.
- **BP-3 (SHOULD)** State whether the artifact supports a live system, a disk image, or both.
- **BP-4 (SHOULD)** Name the fixture under `tests/test_data/` and the runner that will call the test.

### 2 — Types and Style

- **CS-1 (MUST)** `strict`, `noUncheckedIndexedAccess`, `noUnusedLocals`, and `noUnusedParameters` stay enabled. An index read is `T | undefined`.
- **CS-2 (MUST)** `as number` and `as bigint` do not change `null` or `undefined` at runtime. Guard with `== null` before `unixEpochToISO`, `webkitToIso`, or `toIso`.
- **CS-3 (MUST)** A template literal in an error path interpolates only a parameter, local, or property. esbuild will still bundle an undeclared name, and Boa throws `ReferenceError` when that line runs.
- **CS-4 (SHOULD)** Keep row fields aligned with the existing record: `evidence`, `message`, `datetime`, `timestamp_desc`, `artifact`, and `data_type`. `evidence` is the file `display_path`.
- **CS-5 (SHOULD)** Match the names already used in `types/` and the docs. A renamed public field is an API break.

### 3 — Filesystem

- **FS-1 (MUST)** Check `sourceGlobfs`, `tree.file`, `tree.directory`, and `DirectoryTree.fromEntry` with `instanceof FileError`. Inside a loop, `continue`. `return` drops every later match.
- **FS-2 (MUST)** `DirectoryTree.glob` returns `DirEntry[]`. A listing failure becomes an empty array. It is not a `FileError`.
- **FS-3 (MUST)** `tree.file` and `tree.find` treat `*` and `?` as literal characters.
- **FS-4 (MUST)** `DirectoryTree.fromEntry` accepts a directory. Check `EntryKind.Directory` before calling it.
- **FS-5 (SHOULD)** Pass `caseInsensitive = true` to `fromEntry` for Windows names such as `NTUSER.DAT`.
- **FS-6 (SHOULD)** A glob on a shared directory such as `/var/log` names the application (`anydesk*.trace`).

### 4 — SQLite

- **SQL-1 (MUST)** Host reads use `querySqlite(file.meta.full_path)`. Every other `AccessorProtocol` uses `Sqlite.fromHandle(file.handle)`.
- **SQL-2 (MUST)** Chromium and Firefox queries pick columns through the `[outputName, table, candidateColumns]` list, `columns()` (`PRAGMA table_info`), and `resolve()`. A missing required column skips that database. A missing optional column stays out of the `SELECT`.
- **SQL-3 (MUST)** `repository_id` and `origin` are optional for Firefox `storage.sqlite`. Firefox 64 and earlier has no `origin` table. An empty `columns()` result skips the file.
- **SQL-4 (CAN)** Firefox downloads keep the `MAX(CASE …)` annotation pivot. Introspection covers the `moz_places` columns around it.
- **SQL-5 (SHOULD)** `ORDER BY` names a column `columns()` confirmed, or an alias selected by that query.
- **SQL-6 (SHOULD)** Safari, TCC, RPM, Quarantine, Gatekeeper, and the other fixed-schema databases keep a hand-written `SELECT`. Apply SQL-2 when a database is known to change columns across versions.

### 5 — Text and Binary Parsing

- **P-1 (MUST)** `readLines` defaults to 100 lines. Reset `offset` for each file. Advance by `lines.length`. Stop when `lines.length < limit`.
- **P-2 (MUST)** A `readLines` `FileError` skips that file and continues.
- **P-3 (MUST)** Binary loops bound on `byteLength`. `byteOffset` is the start of the view.
- **P-4 (MUST)** Check `sourceOpenReader` and `sourceOpenReaderHandle` for `FileError` before `new Reader`.
- **P-5 (SHOULD)** Read fixed-width fields with `DataView` instead of copying the tail of the buffer for each integer.

### 6 — Errors

- **ERR-1 (MUST)** Return `FileError`, `ApplicationError`, `SystemError`, or `UnfoldError`. Check them with `instanceof`.
- **ERR-2 (MUST)** One bad file does not `throw` out of the artifact. A throw aborts the rest of the script.
- **ERR-3 (SHOULD)** The error text names the file and the stage. It does not dump raw artifact contents.

### 7 — Tests

- **T-1 (SHOULD)** A `test*` function is exported from `tests/test.ts` and called from `tests/<area>/<artifact>/main.ts`.
- **T-2 (MUST)** Failures throw through `testExpectEq` in `tests/error.ts`, or through an existing helper that throws `❌`, such as `expectNames` in `src/filesystem/tree.ts`.
- **T-3 (MUST)** Rows that come from `glob`, `sourceGlobfs`, or `tree.glob` are found by filename, URL, message, or `evidence.endsWith(...)`. An index is valid only when the query has a stable `ORDER BY`.
- **T-4 (MUST)** Compare an enum to its value. `!SessionCommand.Unknown` is always `false` because the value is the string `"Unknown"`.
- **T-5 (MUST)** Fixture paths from a runner in `tests/<area>` are `../../test_data/...`.
- **T-6 (SHOULD)** Class tests cover the public API. Cache, sessions, and LevelDB keep a separate byte-level test.

### 8 — Output

- **OUT-1 (MUST)** `write_artifact` returns `boolean | SystemError`. Check `instanceof SystemError`.
- **OUT-2 (MUST)** `OutputManager.finalize` destroys the manager. Do not write after it.
- **OUT-3 (SHOULD)** Timeline-style output stays JSONL when the caller asks for a timeline.

### 9 — Relationship to the Rust Workspace

- **R-1 (MUST)** Parser behavior for a script lives in this repo. The Rust workspace executes the bundle. Do not reimplement the same parser in `cli/` or `daemon/`.
- **R-2 (MUST)** This library may call the existing HTTP clients and may shell out through the Artemis command helpers. That is allowed here.
- **R-3 (SHOULD)** A new public artifact gets a page under `artemis-docs/docs/Artifacts`.

## Do

- Return project error types and continue after one bad file.
- Prefix live paths and search every OS list for a disk image.
- Keep globs relative to the `DirectoryTree` root.
- Introspect Chromium and Firefox columns.
- Throw from tests with `testExpectEq` or an existing `❌` helper.
- Look up fixture rows by a stable field.

## Don't

- Import Node or browser APIs.
- `return` or `throw` out of a multi-file loop because one match failed.
- Give `tree.file` a wildcard.
- Put a trailing slash on `alt_path`.
- Page text with `results.length` or share one `offset` across files.
- Require `repository_id` or `origin` in Firefox `storage.sqlite`.
- Call `unixEpochToISO` on a missing SQLite value.
- Index a glob result in a test.
- Copy the Rust rules that forbid shelling out and third-party HTTP. Those rules apply to the Rust workspace, not to this library.
```