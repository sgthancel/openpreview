# Publishing the npm packages

OpenPreview is published as six packages under the `@openverb` npm scope:

| Package | Folder |
|---|---|
| `@openverb/preview-core` | `packages/core` |
| `@openverb/preview-importer` | `packages/importer` |
| `@openverb/preview-detector` | `packages/detector` |
| `@openverb/preview-runtime` | `packages/runtime` |
| `@openverb/preview-react` | `packages/preview-react` |
| `@openverb/preview` | `packages/openverb-preview` |

All five share one version number and are released together.

## One-time setup

You need an npm account with publish rights on the `@openverb` scope.

```bash
npm login        # opens the browser; complete 2FA there
npm whoami       # should print your npm username
```

## Every release

Run these from the repository root, on a clean, pushed `main`:

```bash
# 1. Check everything still works
pnpm install
pnpm test
pnpm typecheck:packages

# 2. See exactly what would be published (uploads nothing)
pnpm release:dry

# 3. Publish all five packages, in dependency order
pnpm release
```

`pnpm release` builds each package automatically before packing it (`prepack` runs
`tsup`), replaces the internal `workspace:^` dependencies with real version ranges, and
publishes `dist/`, `README.md` and `LICENSE` only. If npm asks for a one-time password,
add it: `pnpm release --otp=123456`.

Then tag the release:

```bash
git tag v0.1.0
git push origin v0.1.0
```

## Bumping the version

Change `"version"` in all five `packages/*/package.json` files to the same new number,
commit, then follow **Every release**. Version ranges between the packages are filled in
automatically at publish time.

| Change | Example |
|---|---|
| Bug fix | `0.1.0` → `0.1.1` |
| New feature, still pre-1.0 (may include breaking changes) | `0.1.1` → `0.2.0` |

## Checking a release

```bash
npm view @openverb/preview-runtime version
npm install @openverb/preview-runtime    # in any empty folder
```

## Notes

- Inside this repository the packages point at their TypeScript source (`src/`), so the
  Studio and tests need no build step. The `publishConfig` in each `package.json` points
  the published package at the built `dist/` files instead.
- `@vercel/sandbox` is an optional peer dependency of the runtime package: users install it
  only if they use the Vercel Sandbox adapter.
- `pnpm release` refuses to run with uncommitted changes. That's intentional: commit first.
- The plain name `@openverb/preview` is reserved for the future OpenVerb verb library
  (`preview.*` verbs). Don't use it for the engine.
