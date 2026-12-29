# @pawells/colors-material specification

One entry point, ESM, no side effects on import, no registry and no mutable global state. Results that are objects are frozen.

## Units

- `Rgb8`: integers in `0..=255`.
- HCT: hue in degrees, chroma (no fixed maximum), tone as CIE L* in `0..100`.
- CAM16 XYZ: `Y = 100` for white, D65 `[95.047, 100, 108.883]` (`WHITE_POINT_D65`). `viewingXyzFromHub` and `viewingXyzToHub` convert from and to the hub of `@pawells/colors` (D65, `Y = 1`).
- Hues returned by the library are in `[0, 360)`.

## Errors

`ColorError` from `@pawells/colors`, with these codes:

| `code`                       | Cause                                                                                     |
| ---------------------------- | ----------------------------------------------------------------------------------------- |
| `solve`                      | a non-finite hue, chroma or tone                                                          |
| `invalid-viewing-conditions` | a white point, luminance, background or surround out of range                             |
| `invalid-hex`                | `parseHex` input that is not six hex digits with an optional `#`; the input is not echoed |
| `out-of-range`               | `analogous` count or divisions that are not integers from 0 to 360                        |
| `unknown-option`             | an unknown scheme variant                                                                 |

## CAM16

- `cam16FromXyz`, `cam16FromRgb8`, `cam16FromSrgb`, `cam16FromJch(j, chroma, hue)`, `cam16FromUcs(j, a, b)`: each takes optional viewing conditions and returns `Cam16 { hue, chroma, j, q, m, s, jstar, astar, bstar }`.
- `cam16ToXyz`, `cam16ToRgb8`: from `hue`, `chroma` and `j`.
- `cam16ToUcs`, `ucsToCam16`, `cam16UcsDistance` (`1.41 * d'^0.63`).
- `DEFAULT_VIEWING_CONDITIONS`, `createViewingConditions({ whitePoint, adaptingLuminance, backgroundLstar, surround, discountingIlluminant })`.

## HCT

- `hct(hue, chroma, tone)` makes a value without solving.
- `solveRgb8`, `solveHct`, `solveWithStats`: the nearest 8-bit sRGB colour; chroma is reduced to fit the gamut. Below a chroma of `0.0001` or outside tones `0.0001..99.9999` the result is grey. At most `MAX_SOLVER_ITERATIONS` iterations.
- `hctToRgb8(color)` solves; `hctFromRgb8`, `hctFromSrgb`, `hctFromXyz` measure.
- `hctToXyz(color)` is the exact inverse of `hctFromXyz`, without a gamut limit; non-finite input or negative chroma gives `NaN`.
- `hctInViewingConditions(color, conditions)`, `isBlueHue`, `isYellowHue`, `isCyanHue`.
- Tone helpers: `yFromLstar`, `lstarFromY`, `lstarFromRgb8`, `rgb8FromLstar`, `xyzFromRgb8`.

## Palettes and schemes

- `TonalPalette.of(hue, chroma)`, `.fromHct`, `.fromRgb8`, `.fromHex`; `rgb8(tone)` (tone clamped, `NaN` is 0; tone 99 of a yellow hue averages tones 98 and 100), `tone(tone)`, `keyColor()`, `m3Rgb8()` over `M3_TONE_STOPS`.
- `corePalette(source | CoreColors, 'standard' | 'content')`: palettes `a1`, `a2`, `a3`, `n1`, `n2`, `error`.
- `createDynamicScheme(source, { variant, dark, contrastLevel })`: `SCHEME_VARIANTS` (9, default `TONAL_SPOT`), `colors` keyed by the 59 `SCHEME_ROLES`, `palettes`. Specification 2021, phone.
- `createScheme(source | corePalette, { dark, content })`: the 29 `CLASSIC_ROLES`. `content` applies to a source colour only.

## Harmonize, temperature, dislike, hex

- `harmonize(design, source)`, `harmonizeRgb8`, `cam16UcsBlend(from, to, amount)`, `hctHueBlend(from, to, amount)`.
- `new TemperatureCache(hct)`: `hctsByHue`, `warmest()`, `coldest()`, `complement()`, `analogous(count = 5, divisions = 12)` (both capped by validation at `MAX_ANALOGOUS`), `relativeTemperature(hct)`, `inputRelativeTemperature()`, and static `rawTemperature`, `isBetween`.
- `isDisliked`, `fixIfDisliked`.
- `parseHex`, `toHex`.
