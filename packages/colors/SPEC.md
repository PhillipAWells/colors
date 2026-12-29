# @pawells/colors specification

One entry point (the package root), ESM, no side effects on import, no mutable global state.

## Units and values

- Colours are readonly tuples: `Vec3`, or `Vec4` for CMYK.
- Encoded and linear RGB: `[0, 1]`; values outside are out of gamut, not errors.
- XYZ: CIE 1931 2 degree, `Y = 1` for white. The hub white is D65 (`x = 0.3127`, `y = 0.3290`).
- Lab, LCh, Luv, Hunter Lab, DIN99o lightness: `0..100`. Oklab, Oklch, Okhsl, Okhsv, Okhwb, HSLuv, HPLuv, HSL, HSV, HWB and HSI: saturation, lightness and the like are `0..1`.
- Hues: degrees in `[0, 360)`, never `-0` or `360`. Below a chroma of `1e-9` a colour is achromatic: hue and chroma are exactly `0`.
- ICtCp and Jzazbz: input luminance is relative, with `Y = 1` equal to 100 cd/m2.
- Y'CbCr: unrounded code values on the `0..255` scale.

## Numeric contract

Conversions never clamp and never throw for numeric input. `NaN` propagates. Clamping happens only in: `toRgb8` (`NaN` becomes `0`, halves round away from zero), `correctCvd`, `gamutMap`, the severity of `cvdMatrix`, the CSS parser where CSS clamps, and `createGradient().sample` (position).

`SPACES` ranges are nominal and documentation only.

## Errors

Every thrown error is a `ColorError` with a `code`. Messages never contain caller input.

| `code`              | Cause                                                                                                                   |
| ------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| `unknown-space`     | a space name the function does not know                                                                                 |
| `unsupported-space` | a space that cannot be mixed                                                                                            |
| `component-count`   | a tuple of the wrong length                                                                                             |
| `unknown-option`    | an unknown adaptation method, blend mode, WCAG level, CVD kind or model, gamut strategy, hue interpolation and the like |
| `empty-gradient`    | a gradient without stops                                                                                                |
| `invalid-position`  | a non-finite gradient stop position                                                                                     |
| `parse`             | `parseColor` failed; `kind` and `offset` (string index of the first offending character) are set                        |

The remaining `ColorErrorCode` members (`invalid-hex`, `out-of-range`, `invalid-viewing-conditions`, `solve`) are used by `@pawells/colors-material`.

`ParseErrorKind`: `empty`, `unexpected-end`, `unexpected-character`, `invalid-hex`, `unknown-name`, `unknown-function`, `unknown-color-space`, `invalid-number`, `invalid-unit`, `invalid-component`, `expected-separator`, `unsupported`, `unterminated-comment`, `trailing-input`.

## Spaces

`SpaceName`:

- `xyz`, `xyy`, `lab-d50`, `lab-d65`, `lch-d50`, `lch-d65`, `luv-d65`, `lchuv-d65`, `hunterlab-d65`, `din99o-d65`, `ucs-1960`, `ucs-1976`
- `lms-hpe`, `lms-cat02`, `lms-bradford`, `lms-cat16`
- RGB (`RgbSpaceName`): `srgb`, `display-p3`, `a98-rgb`, `prophoto-rgb`, `rec709`, `rec2020`, `rec2020-gamma24`, `acescg`, `aces2065-1`; each also with a `-linear` suffix
- `oklab`, `oklch`, `oklrab`, `okhsl`, `okhsv`, `okhwb`, `hsluv`, `hpluv`, `jzazbz`, `jzczhz`, `ictcp`, `ipt`
- `hsl`, `hsv`, `hwb`, `hsi` (of encoded sRGB)
- `ycbcr-bt601-full`, `ycbcr-bt601-limited`, `ycbcr-bt709-full`, `ycbcr-bt709-limited`, `ypbpr-bt601`, `ypbpr-bt709`, `yiq`, `yuv`, `ydbdr`, `cmy`, `cmyk`

ProPhoto RGB and the ACES spaces are adapted to D65 with Bradford. ProPhoto RGB uses the CSS Color 4 matrix.

## Exports

### Conversion

| Export                                    | Behaviour                                                                                                                                                 |
| ----------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `convert(value, from, to)`                | Through the XYZ hub; among `srgb`, `srgb-linear`, `hsl`, `hsv`, `hwb`, `hsi`, the video spaces, `cmy` and `cmyk` directly. The same space returns a copy. |
| `toXyz(value, from)`, `fromXyz(xyz, to)`  | To and from the hub.                                                                                                                                      |
| `SPACES`                                  | `ReadonlyMap<SpaceName, SpaceInfo>`: component names, nominal ranges, `linear` or `hue`.                                                                  |
| `adapt(xyz, fromWhite, toWhite, method?)` | `bradford` (default), `cat02`, `cat16`, `von-kries` (equal-energy Hunt-Pointer-Estevez), `xyz-scaling`.                                                   |
| `WHITE_POINTS[observer][name]`            | Observers 2 and 10; `D50`, `D55`, `D65`, `D75`, `A`, `B`, `C`, `E`, `F2`, `F7`, `F11`, `ACES`.                                                            |
| `srgbEncode`, `srgbDecode`                | The sRGB transfer functions, extended to negative values as odd functions.                                                                                |
| `toRgb8`, `fromRgb8`                      | Between `[0, 1]` and 8-bit channels.                                                                                                                      |

### Contrast (encoded sRGB)

`relativeLuminance(rgb)`, `contrastRatio(a, b)`, `requiredRatio(level?, size?)` (`aa` normal 4.5, large 3; `aaa` normal 7, large 4.5), `passes(ratio, level?, size?)` (inclusive, no rounding), `meetsWcag(a, b, level?, size?)`.

### Colour vision deficiency (linear sRGB)

`cvdMatrix(kind, severity, model?)`, `simulateCvd(linear, kind, severity, model?)` (not clamped), `correctCvd(...)` (daltonised and clamped to `[0, 1]`). Kinds `protan`, `deutan`, `tritan`; models `machado` (default, interpolated over tabulated severities) and `vienot`. Severity is clamped to `[0, 1]`; `0` is the identity.

### Colour temperature (XYZ)

`mccamy(xyz)` (2000 to 12500 K), `robertson(xyz)`, `duv(xyz)` (within 0.05 of the locus), `xyFromCct(kelvin)` (1667 to 25000 K). Each returns `undefined` out of range.

### Blending and compositing

`blend(backdrop, source, mode)` with the W3C separable modes `multiply`, `screen`, `overlay`, `darken`, `lighten`, `color-dodge`, `color-burn`, `hard-light`, `soft-light`, `difference`, `exclusion`. `composite(backdrop, source, mode)` and `sourceOver(backdrop, source)` take straight-alpha `Alpha` values; a result alpha of zero or less gives transparent black.

### Mixing and gradients

`mix(a, b, t, space, hue?)` interpolates in a mixable space (`MixSpaceName`); `t` is not clamped. `hue` is `shorter` (default), `longer`, `increasing` or `decreasing`; an achromatic colour takes the other hue.

`createGradient(stops, space)` takes `{ position, color }` stops, or colours spread over `[0, 1]`, and returns `{ stops, sample(t, hue?) }`. Stops are sorted and frozen; equal positions make a hard edge; `sample` clamps to the end colours and treats `NaN` as the start.

### Difference

`deltaE76`, `deltaE94(reference, sample, application?)` (`graphic-arts` or `textiles`), `deltaE2000(a, b, { kl, kc, kh }?)`, `deltaECmc(reference, sample, { l, c }?)` (default 2:1) take Lab. `deltaEOk` takes Oklab.

### Gamut (XYZ in)

`inGamut(xyz, rgbSpace, eps?)` tests linear RGB; `NaN` is never inside. `gamutMap(xyz, rgbSpace, strategy?)` returns encoded RGB: `oklch-chroma` (default, CSS Color 4 chroma reduction) or `clip`. Non-finite input is returned unmapped.

### CSS Color 4

`parseColor(text)` accepts hex, named colours, `transparent`, `currentcolor`, `rgb()`, `rgba()`, `hsl()`, `hsla()`, `hwb()`, `lab()`, `lch()`, `oklab()`, `oklch()` and `color()`, with `none` and comments. Relative colour syntax and `calc()` are `unsupported`. It runs in linear time and returns `ParsedColor { space, components, alpha, missing, xyz }`; `components` and `xyz` are `undefined` for `currentcolor`. CSS `lab` and `lch` are relative to D50, and CSS `rec2020` uses a 2.4 gamma.

`serializeColor(color)` writes the modern syntax; missing and non-finite values become `none`.

`NAMED_COLORS` maps lower-case names to 8-bit `[r, g, b, a]`; `namedColor(name)` is ASCII case-insensitive and returns `undefined` for unknown names.

### Types

`Vec3`, `Vec4`, `Mat3`, `Alpha`, `SpaceName`, `RgbSpaceName`, `LinearRgbSpaceName`, `ComponentsOf`, `SpaceInfo`, `ComponentInfo`, `ComponentKind`, `AdaptationMethod`, `Observer`, `IlluminantName`, `WcagLevel`, `TextSize`, `CvdKind`, `CvdModel`, `BlendMode`, `HueInterpolation`, `MixSpaceName`, `ColorStop`, `Gradient`, `Application`, `GamutStrategy`, `CssSpaceName`, `MissingComponents`, `ParsedColor`, `SerializableColor`, `ColorErrorCode`, `ParseErrorKind`.
