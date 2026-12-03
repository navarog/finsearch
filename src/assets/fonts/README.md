# Fonts

Every font file in this folder is openly licensed and may be redistributed. The table is read by
`test/fonts.test.mjs`, so keep one row per file.

| File | Font | Designer | Licence | Licence file | Source | Package | SHA-256 |
|---|---|---|---|---|---|---|---|
| `BarlowCondensed-Regular.woff2` | Barlow Condensed Regular | Jeremy Tribby | OFL-1.1 | `BarlowCondensed-OFL.txt` | https://github.com/google/fonts/tree/main/ofl/barlowcondensed | none, made from the source (below) | `f2f63c2ff68ae025218fb26a835b351c7205bccf8965e7977fb20d273bc3cf97` |
| `Caveat-Regular.woff2` | Caveat Regular | Impallari Type | OFL-1.1 | `Caveat-OFL.txt` | https://github.com/google/fonts/tree/main/ofl/caveat | none, made from the source (below) | `5c02733880901c4e0117e4f3712e8066be0412c058cbe31aff1f8f8c490bda74` |
| `Rosario-Italic.woff2` | Rosario Italic | Omnibus-Type | OFL-1.1 | `Rosario-OFL.txt` | https://github.com/google/fonts/tree/main/ofl/rosario | none, made from the source (below) | `2275622bd40400560c2dddec2e97b78d2cfa074451a4d41f0c300b66002a1fc0` |

What each one is used for, and the font of the printed cards it stands in for:

- **Barlow Condensed**: card names, numbers, ability text and the interface (was Panforte Pro).
- **Caveat**: the Latin names (was Dolce).
- **Rosario Italic**: the flavor text (was Lexus Roman Optical).

The licences of the three earlier fonts do not allow their files to be published in a repository
or served from this site, so they were replaced with the closest open fonts.

All three are served from this site; no page asks Google Fonts or any other host for a font.
`test/fonts.test.mjs` fails if a stylesheet, `@import`, `@font-face` or font preconnect in `src/`
or `public/` points at another host.

## How the files were made

Each file comes from the source above, subset to Latin and converted to WOFF2 with
[fontTools](https://github.com/fonttools/fonttools). Caveat and Rosario are variable fonts there;
they were first fixed at weight 400. The name table, which carries the copyright and licence
notice, is kept whole.

```sh
fonttools varLib.instancer "Caveat[wght].ttf" wght=400 -o Caveat-400.ttf
fonttools varLib.instancer "Rosario-Italic[wght].ttf" wght=400 -o Rosario-Italic-400.ttf
for f in BarlowCondensed-Regular Caveat-400 Rosario-Italic-400; do
  pyftsubset $f.ttf --flavor=woff2 --layout-features='*' --name-IDs='*' --name-languages='*' \
    --notdef-outline --output-file=$f.woff2 \
    --unicodes="U+0020-007E,U+00A0-017F,U+0218-021B,U+02C6,U+02DA,U+02DC,U+1E9E,U+2013-2014,U+2018-201E,U+2020-2022,U+2026,U+2030,U+2039-203A,U+2044,U+20AC,U+2116,U+2122,U+2212"
done
```

(`Caveat-400.woff2` and `Rosario-Italic-400.woff2` were then renamed to the file names above.)
