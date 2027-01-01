# @pawells/colors

Colour conversion, difference, contrast, gamut mapping and CSS Color 4 parsing for TypeScript and JavaScript.

[![npm version](https://img.shields.io/npm/v/@pawells/colors.svg)](https://www.npmjs.com/package/@pawells/colors)
[![license](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
[![GitHub Sponsors](https://img.shields.io/badge/sponsor-PhillipAWells-ea4aaa.svg)](https://github.com/sponsors/PhillipAWells)

ESM only, Node.js 22 or later, no runtime dependencies and no side effects on import.

## Installation

Only dev builds of 3.0.0 are published so far. Without `@dev` you get an empty placeholder.

```sh
yarn add @pawells/colors@dev
```

## Usage

Colours are plain readonly tuples. Encoded RGB is in `[0, 1]`, XYZ has `Y = 1` for white, Lab lightness is `0..100` and hues are degrees in `[0, 360)`. Conversions never clamp.

```ts
import { contrastRatio, convert, deltaE2000, gamutMap, meetsWcag, mix, parseColor, serializeColor, toRgb8, toXyz } from '@pawells/colors';
import type { Vec3 } from '@pawells/colors';

const blue: Vec3 = [0.1, 0.3, 0.9];

const oklch = convert(blue, 'srgb', 'oklch'); // [lightness, chroma, hue]
const half = mix(oklch, convert([1, 1, 1], 'srgb', 'oklch'), 0.5, 'oklch');
const displayable = gamutMap(toXyz(half, 'oklch'), 'srgb'); // encoded sRGB inside the gamut
console.log(toRgb8(displayable));

console.log(contrastRatio(blue, [1, 1, 1]), meetsWcag(blue, [1, 1, 1], 'aa'));
console.log(deltaE2000(convert(blue, 'srgb', 'lab-d65'), convert(displayable, 'srgb', 'lab-d65')));

const parsed = parseColor('hsl(120 50% 25% / 0.5)');
console.log(serializeColor(parsed)); // hsl(120 50% 25% / 0.5)
```

Gradients, colour vision deficiency, colour temperature and blending:

```ts
import { createGradient, correctCvd, mccamy, simulateCvd, sourceOver, srgbDecode, toXyz } from '@pawells/colors';

const gradient = createGradient(
	[
		[1, 0, 0],
		[0, 0, 1],
	],
	'oklab',
);
console.log(gradient.sample(0.25));

const linearRed = [srgbDecode(1), 0, 0] as const;
console.log(simulateCvd(linearRed, 'protan', 1), correctCvd(linearRed, 'protan', 1));
console.log(mccamy(toXyz([1, 1, 1], 'srgb'))); // about 6505 kelvin
console.log(sourceOver({ color: [0, 0, 0], alpha: 1 }, { color: [1, 1, 1], alpha: 0.25 }));
```

Errors are `ColorError` with a `code`; see [SPEC.md](SPEC.md) for units, ranges, the error contract and every export.

## Moving from 2.x

3.0 is a rewrite. The main replacements:

| 2.x | 3.x |
| --- | --- |
| Colour space classes, `.Convert`, `.LERP`, `X_TO_Y` functions, `ColorManager`, `ColorSpaceManager` | `convert`, `toXyz`, `fromXyz`, `mix` |
| `Assert*`, `Validate*`, Zod schemas | TypeScript types; text is checked by `parseColor` |
| `W3C`, `Colors.W3C` | `namedColor`, `NAMED_COLORS` |
| `Colors.Scale` | `createGradient` |
| Subpaths `./color-spaces`, `./utils` | the package root |
| Keys such as `YCbCr.bt709.limited` | space names such as `ycbcr-bt709-limited` |
| Palette extraction (`medianCut`, `kMeans`, `extractPalette`, `dominantColor`), Brettel simulation, Munsell | removed; colour vision deficiency uses the Machado or Vienot model |

RGB values are now exact numbers in `[0, 1]`; use `toRgb8` for 8-bit channels.

## License

MIT, see [LICENSE](LICENSE). Third-party notices are in [NOTICE](NOTICE).
