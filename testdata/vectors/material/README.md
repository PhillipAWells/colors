# Material colour vectors

Reference implementation: Google material-color-utilities, version 0.4.0, the `@material/material-color-utilities` package from the public npm registry (lockfile checksum `10c0/cf4e6ea31ce4d357cd305efd2ef4f22f1830a2f3718f8da3f0968b6eb426290c86e148245530056311ff3d24d39aa9e7c931e5c5b345b3ed21294aa938976ea6`).

Upstream: https://github.com/material-foundation/material-color-utilities

Licence: Apache License 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Copyright 2021-2025 Google LLC. The vectors are data produced by running the reference and contain no reference source code.

## Schema

Every file is `{ "schema": "golden-1", "area", "units", "reference", ..., "vectors": [...] }`. Each element of `vectors` is a group `{ "name", "description", "columns": [...], "rows": [...] }`. Row cells follow `columns`; some groups use objects as rows. Numbers are rounded to 12 significant digits: compare them within `1e-6`, and compare 8-bit hex colours exactly. Lists of tones or roles are one string of concatenated `rrggbb` values, in the order of the `tones`, `roles` or `m3_tone_stops` list of the file or group.

## Seeds

`cam16.json` carries the full `seeds` list (`name`, `hex`, `rgb`); the other files carry `seeds_hex` and refer to seeds by index. Seeds 22 to 31 are pseudo-random: mulberry32 with seed `0x20260101`, drawing `r`, `g`, `b` as `floor(next() * 256)`. The extra `cam16.json` inputs use mulberry32 seed `777`.
