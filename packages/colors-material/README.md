# @pawells/colors-material

CAM16, HCT, tonal palettes and Material 3 colour schemes for TypeScript and JavaScript.

[![license](https://img.shields.io/badge/license-Apache--2.0-blue.svg)](LICENSE)
[![GitHub Sponsors](https://img.shields.io/badge/sponsor-PhillipAWells-ea4aaa.svg)](https://github.com/sponsors/PhillipAWells)

ESM only, Node.js 22 or later, no side effects on import. It follows Google's material-color-utilities; see [NOTICE](NOTICE).

## Installation

Only dev builds of 3.0.0 are published so far. Without `@dev` you get an empty placeholder. `@pawells/colors` is a peer dependency:

```sh
yarn add @pawells/colors-material@dev @pawells/colors@dev
```

## Usage

`Rgb8` is a tuple of 8-bit sRGB channels. HCT is hue (degrees), chroma and tone (CIE L*).

```ts
import { createDynamicScheme, createScheme, hctFromRgb8, parseHex, solveRgb8, TonalPalette, toHex } from '@pawells/colors-material';

const source = parseHex('#4285f4');

const { hue, chroma } = hctFromRgb8(source);
console.log(toHex(solveRgb8(hue, chroma, 80))); // the same hue and chroma at tone 80

const palette = TonalPalette.fromRgb8(source);
console.log(palette.m3Rgb8().map(toHex));

const scheme = createDynamicScheme(source, { variant: 'TONAL_SPOT', dark: true, contrastLevel: 0 });
console.log(toHex(scheme.colors.primary), toHex(scheme.colors.surface));

console.log(toHex(createScheme(source, { dark: false }).primary)); // classic 29-role scheme
```

To work from other colour spaces, go through the XYZ hub of `@pawells/colors`:

```ts
import { toXyz } from '@pawells/colors';
import { cam16FromXyz, hctFromXyz, hctToXyz, viewingXyzFromHub } from '@pawells/colors-material';

const hub = toXyz([0.7, 0.15, 30], 'oklch');
const color = hctFromXyz(hub);
console.log(color, hctToXyz(color), cam16FromXyz(viewingXyzFromHub(hub)).jstar);
```

See [SPEC.md](SPEC.md) for every export.

## License

Apache-2.0, see [LICENSE](LICENSE) and [NOTICE](NOTICE).
