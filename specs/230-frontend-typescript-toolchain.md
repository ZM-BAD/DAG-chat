---
name: frontend-typescript-toolchain
spec-id: "230"
version: 1.2
status: active
last-updated: 2026-12-24
related-specs:
  - "110-frontend-architecture"
  - "210-code-quality"
  - "030-dev-commands"
---

# Frontend TypeScript Toolchain

## Overview

The frontend uses TypeScript 7.1 as its compiler and type-checking baseline, with
Oxc as the lint/parse/build toolchain (Oxlint, `oxlint-tsgolint`, Vite 8/Rolldown,
and `@vitejs/plugin-react`). No legacy TypeScript version is installed or bridged.
This spec documents the compiler configuration, the version policy, and how
type-checking and linting are enforced in CI.

## Details

### Version policy

- `typescript` is pinned to `~7.1.2` in `frontend/package.json` and provides the
  official native `tsc` used by `npm run build`, `npm run typecheck`, and CI.
  TypeScript 6 and the `@typescript/typescript6` bridge are not installed.
- `oxlint` is pinned to `1.99.0` with the `oxlint-tsgolint@7.1.2000` type-aware
  backend. Type-aware linting runs through `oxlint --type-aware` and is configured
  in `frontend/.oxlintrc.json` (`options.typeAware: true`).
- Oxlint's native React plugin replaces `eslint-plugin-react-hooks` and
  `eslint-plugin-react-refresh`. `react-hooks/config` and `react-hooks/gating`
  are not supported because Oxlint fixes React Compiler options.
- `oxc-parser` is used by `frontend/scripts/check-jsx-i18n.mjs` to reject
  hardcoded Chinese strings in JSX attribute values. Oxlint has no native
  `no-restricted-syntax`, so this project-specific rule lives in a script.
- `prettier` remains the formatter while `oxfmt` is still 0.x beta.
- Oxlint covers 60 of 62 typescript-eslint type-aware rules. Accepted gaps are
  `@typescript-eslint/no-unused-destructure-type-properties` (not implemented)
  and the fixed React Compiler options noted above. The nursery rule
  `typescript/no-unnecessary-condition` is enabled explicitly.

### Compiler configuration

- `tsconfig.json` (application, `src/`):
  - `target: ESNext`, `lib: ["dom", "ESNext"]` (ESNext is a superset of ES2024/ES2025).
  - `strict: true`, `moduleResolution: "bundler"`, `module: "esnext"`.
  - `types: []` — no ambient `@types` packages are auto-included in TypeScript 7
    (the option only suppresses automatic inclusion, not explicit imports).
    `@types/react*` still resolve via normal imports; `vite/client` is pulled in by
    the `/// <reference types="vite/client" />` triple-slash directive in
    `src/vite-env.d.ts`, which declares the `*.css` module type used by side-effect
    style imports.
  - `noEmit: true` — Vite 8/Rolldown (Oxc) produce the runtime bundle; the emit
    target is `build.target: 'es2024'` in `vite.config.ts`.
- `tsconfig.node.json` (composite project for `vite.config.ts`):
  - `target: ESNext`, `lib: ["ESNext"]`, `types: ["node"]` (runs in Node).

### Type-checking and linting in CI

`.github/workflows/frontend.yml` runs:

- `npm run lint` — `oxlint --type-aware src` with unused-disable-report support,
  followed by `node scripts/check-jsx-i18n.mjs`.
- `npx prettier --check` over `src/**` **and** the root config files
  (`vite.config.ts`, `tsconfig.json`, `tsconfig.node.json`).
- `npm run typecheck` — `tsc --noEmit` and `tsc -p tsconfig.node.json --noEmit`
  using official TypeScript 7.1.2.

The composite project emits `frontend/dist/tsconfig.node.tsbuildinfo` despite
`--noEmit`; it is gitignored via `*.tsbuildinfo` and `frontend/dist/`.

## Key Files

- `frontend/package.json` — TypeScript 7.1 / Oxc version pins and scripts
- `frontend/.oxlintrc.json` — Oxlint rule configuration and type-aware backend
- `frontend/scripts/check-jsx-i18n.mjs` — Oxc parser based JSX i18n check
- `frontend/tsconfig.json` — application compiler config
- `frontend/tsconfig.node.json` — vite.config.ts type-check project
- `frontend/vite.config.ts` — Vite config (runtime build target)
- `frontend/src/vite-env.d.ts` — vite/client reference that declares CSS module types
- `.github/workflows/frontend.yml` — type-check and build CI

## Constraints

- Toolchain/type-checking configuration only; must not change runtime behavior.
- No legacy TypeScript version or classic TypeScript API bridge is allowed.
- Bumping TypeScript requires verifying `oxlint-tsgolint` support and Oxlint
  rule compatibility, and updating this spec.

## References

- [110-frontend-architecture](./110-frontend-architecture.md) — Frontend stack
- [210-code-quality](./210-code-quality.md) — Lint/format/type-check gates
- [030-dev-commands](./030-dev-commands.md) — Frontend commands
