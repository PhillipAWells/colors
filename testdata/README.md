# Shared test vectors

Golden vectors and reference data for the colour libraries in this repository. Every implementation reads these files. Do not copy a vector into a package.

## Format

Each file is `{ "schema": "golden-1", "area", "units", ... }`. Most files keep their entries in `vectors`, each with `name`, `from`, `to`, `input`, `expected`, `tol`, `source` and sometimes `params`. A number may be written as `"NaN"`, `"Infinity"` or `"-Infinity"`.

Units: RGB in `[0, 1]`, XYZ with `Y = 1` for white, Lab `L` 0..100, Oklab `L` 0..1, hue in degrees `[0, 360)`. Compare hues on the shortest arc. Compare numbers within the `tol` of the vector, never bit for bit.

D65 and D50 are defined by the chromaticities (0.3127, 0.3290) and (0.3457, 0.3585). A vector that depends on a white states it in `params.white_xyz`; the `*-table-white` space names use the tabulated white (0.95047, 1, 1.08883). The 10-degree whites of F2 and F11 use the tabulated CIE values, about `4e-4` from the chromaticity-derived ones.

## Files and provenance

| File | Contents |
|---|---|
| `spaces_{cie,lms,rgb_standards,oklab,perceptual,cylindrical,video_print}.json` | Colour spaces from an sRGB input grid. The `source` field names the formula and any independent library (culori 4.0.2, colorjs.io 0.7.1) that agreed on every input. |
| `independent_matrices.json`, `independent_conversions.json` | Values from published standards and papers, third-party libraries, or 60-digit evaluation of published constants. |
| `deltae_sharma.json` | CIEDE2000 pairs of Sharma, Wu and Dalal, with further Delta E values agreed by independent libraries. |
| `css_color4_examples.json` | Worked examples of CSS Color Module Level 4. |
| `wpt_css_color_parsing.json` | Cases from web-platform-tests `css/css-color/parsing` at commit `d6615bd69ebc2e1edaf6389728040ae7a4ae9573`. Cases with `calc()` or relative colour syntax are left out. |
| `named_colors.json` | The 148 CSS named colours and `transparent`. |
| `wcag_examples.json` | WCAG 2.2 luminance and contrast examples. |
| `material/*.json` | Material colour vectors, see `material/README.md`. |

## Known disagreements

- Okhwb is derived from Okhsv, whose single-step gamut fit leaves about `5e-9` of noise. Okhwb vectors are compared with a tolerance floor of `1e-7`.
- The `din99o` vectors of `independent_conversions.json` come from a library that writes the chroma scale as `23.0` instead of `1 / 0.0435`. Tests rescale their `a` and `b`.
- YUV, YIQ and YDbDr use the commonly tabulated rounded forward matrices, which `spaces_video_print.json` pins. The exact-derived values in `independent_conversions.json` differ by up to `5e-4`, and tests give those vectors a larger tolerance.
- Three Oklab matrix variants appear in `independent_conversions.json`, marked by `srgb_variant`. This repository follows CSS Color 4.

## Third-party notices

### web-platform-tests (BSD-3-Clause)

`wpt_css_color_parsing.json` contains test cases from web-platform-tests.

```text
# The 3-Clause BSD License

Copyright (c) web-platform-tests contributors

Redistribution and use in source and binary forms, with or without modification, are permitted provided that the following conditions are met:

1. Redistributions of source code must retain the above copyright notice, this list of conditions and the following disclaimer.

2. Redistributions in binary form must reproduce the above copyright notice, this list of conditions and the following disclaimer in the documentation and/or other materials provided with the distribution.

3. Neither the name of the copyright holder nor the names of its contributors may be used to endorse or promote products derived from this software without specific prior written permission.

THIS SOFTWARE IS PROVIDED BY THE COPYRIGHT HOLDERS AND CONTRIBUTORS "AS IS" AND ANY EXPRESS OR IMPLIED WARRANTIES, INCLUDING, BUT NOT LIMITED TO, THE IMPLIED WARRANTIES OF MERCHANTABILITY AND FITNESS FOR A PARTICULAR PURPOSE ARE DISCLAIMED. IN NO EVENT SHALL THE COPYRIGHT HOLDER OR CONTRIBUTORS BE LIABLE FOR ANY DIRECT, INDIRECT, INCIDENTAL, SPECIAL, EXEMPLARY, OR CONSEQUENTIAL DAMAGES (INCLUDING, BUT NOT LIMITED TO, PROCUREMENT OF SUBSTITUTE GOODS OR SERVICES; LOSS OF USE, DATA, OR PROFITS; OR BUSINESS INTERRUPTION) HOWEVER CAUSED AND ON ANY THEORY OF LIABILITY, WHETHER IN CONTRACT, STRICT LIABILITY, OR TORT (INCLUDING NEGLIGENCE OR OTHERWISE) ARISING IN ANY WAY OUT OF THE USE OF THIS SOFTWARE, EVEN IF ADVISED OF THE POSSIBILITY OF SUCH DAMAGE.
```

### HSLuv (MIT)

Some `luv-d65`, `hsluv` and `hpluv` values come from the HSLuv reference snapshot (https://github.com/hsluv/hsluv), Copyright (c) 2012-2022 Alexei Boronine.

```text
Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the "Software"), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.
```

### W3C

The examples in `css_color4_examples.json`, `named_colors.json` and `wcag_examples.json` come from W3C specifications (CSS Color Module Level 4, WCAG 2.2). Copyright (c) World Wide Web Consortium.

### CIEDE2000 data

G. Sharma, W. Wu and E. N. Dalal, "The CIEDE2000 color-difference formula: implementation notes, supplementary test data, and mathematical observations", Color Research and Application 30(1), 2005.

### Material vectors

Produced by running `@material/material-color-utilities` 0.4.0 (Apache-2.0).
