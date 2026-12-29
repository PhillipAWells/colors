# colors

<!-- >>> baseline -->
## Shared rules

- Do not commit on `main` or `dev`, except the first commit of a new repository. Work in a worktree on a `feature/` or `fix/` branch off `dev`, or a `hotfix/` branch off `main`.
- Use merge commits only. Merge hotfixes into both `main` and `dev`. Remove merged branches and worktrees.
- Merge into `main` only a commit that passed CI. Contributors who are not code owners use pull requests.
- Use Conventional Commits. Add no AI attribution or contributor credits.
- Run `sh scripts/check.sh` and pass it before pushing.
- Never use `--no-verify`, force-push or `git add -A`.
- Create release or dev release tags only when asked.
- Do not hand-edit `CHANGELOG.md`, files listed in `baseline.lock` or text between baseline markers.
- Update `README.md`, `SPEC.md` and `AGENTS.md` in the same change as the code they describe.
- Keep `AGENTS.md` to direct instructions. Point to documents by path.
- Never commit secrets.
- Read `CHANGELOG.md` and `git log` when you need history.
- Read `SPEC.md`, if present, before changing public behaviour.
- Read `docs/CONVENTIONS.md` before releasing, publishing, adding a dependency, or changing licensing, badges or repository settings.

### Node

- Use TypeScript in strict mode, with ESM.
- Use Yarn Berry only.
- Support all Node LTS versions that are not end-of-life.
- Publish only through CI.
<!-- <<< baseline -->

## Project

Color conversion and manipulation utilities.

- Check: `sh scripts/check.sh`
- Format: `yarn format`

### Layout

- `packages/colors`: `@pawells/colors` (MIT, no runtime dependencies).
- `packages/colors-material`: `@pawells/colors-material` (Apache-2.0); peer dependency on `@pawells/colors`.
- `testdata/vectors`: reference vectors; see `testdata/README.md`.
- `reference/`: ignored local material. Never commit it.

### Rules

- The vectors are shared by every implementation. Change them only with their source and licence recorded in `testdata/README.md`, and never widen a tolerance to hide a difference without recording it there.
- Conversions never clamp or throw on numeric input. Keep edge behaviour as `packages/colors/SPEC.md` states it.
- Behaviour comes from the specification text: rounding is half away from zero, hue wrapping returns neither `-0` nor `360`, `NaN` handling is explicit.
- Keep `SPEC.md`, `README.md` and `test/api-surface.test.ts` in step with the exports of each package.
- This repository is public. Tracked files name no private projects, hosts, local paths or email addresses.
- `@pawells/colors-material` stays `private` until the manifest check accepts its Apache-2.0 licence.

## Read on demand

- `README.md`: before changing installation or usage.
- `packages/colors/SPEC.md`, `packages/colors-material/SPEC.md`: before changing public behaviour.
- `testdata/README.md`: before changing vectors.
