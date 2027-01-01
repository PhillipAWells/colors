# colors

Color conversion and manipulation utilities.

[![CI](https://github.com/PhillipAWells/colors/actions/workflows/ci.yml/badge.svg?branch=dev)](https://github.com/PhillipAWells/colors/actions/workflows/ci.yml)
[![Release](https://github.com/PhillipAWells/colors/actions/workflows/release.yml/badge.svg?event=push)](https://github.com/PhillipAWells/colors/actions/workflows/release.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](./LICENSE)
[![Sponsor](https://img.shields.io/github/sponsors/PhillipAWells)](https://github.com/sponsors/PhillipAWells)

| Package | Description |
| --- | --- |
| [`@pawells/colors`](packages/colors/README.md) | Conversion between colour spaces, difference, contrast, colour vision deficiency, gamut mapping, gradients and CSS Color 4. Dev builds of 3.0.0 only, so far. |
| [`@pawells/colors-material`](packages/colors-material/README.md) | CAM16, HCT, tonal palettes and Material 3 colour schemes. Dev builds of 3.0.0 only, so far. |

## Installation

Install the dev build. Without `@dev` you get an empty placeholder until the first release.

```sh
yarn add @pawells/colors@dev
```

To work on the repository:

```sh
yarn install
sh scripts/check.sh
```

## Usage

```ts
import { contrastRatio, convert } from '@pawells/colors';

console.log(convert([0.1, 0.3, 0.9], 'srgb', 'oklch'));
console.log(contrastRatio([0, 0, 0], [1, 1, 1])); // 21
```

Each package README has more examples, and its `SPEC.md` lists every export.

## License

The repository and `@pawells/colors` are licensed [MIT](LICENSE). `@pawells/colors-material` is licensed [Apache-2.0](packages/colors-material/LICENSE). Third-party notices are in each package's `NOTICE` and in [testdata/README.md](testdata/README.md).
