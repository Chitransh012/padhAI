# Fonts for the PDFs

`embedded-fonts.ts` holds these fonts as base64 text, so they are bundled into
the Lambda together with the code (Amplify's bundler only bundles code files).
All are from the Noto project (https://github.com/notofonts), licence: `OFL.txt`.

| Key | File | Used for |
|---|---|---|
| `latinRegular`, `latinBold` | NotoSans-Regular.ttf, NotoSans-Bold.ttf | English text, Greek letters, ₹, ° and most punctuation |
| `devanagariRegular`, `devanagariBold` | NotoSansDevanagari-Regular.ttf, -Bold.ttf | Hindi (Noto Sans has no Devanagari letters) |
| `symbols` | NotoSansMath-Regular.ttf, subset | Arrows (→ ⇒), maths (≤ ≥ ≠ √ ∞ ∑), ✓, shapes (■ ●). Noto Sans has none of these |

Sources (static, unhinted TTF):
`https://raw.githubusercontent.com/notofonts/notofonts.github.io/main/fonts/<Family>/unhinted/ttf/<File>`

The symbols font is a subset of NotoSansMath-Regular.ttf (657 KB → 259 KB), made with fonttools:

```
pyftsubset NotoSansMath-Regular.ttf --output-file=NotoSansMath-Symbols.ttf \
  --unicodes="U+0020,U+00A0,U+2100-214F,U+2190-21FF,U+2200-22FF,U+2300-23FF,U+25A0-25FF,U+2600-26FF,U+2700-27BF,U+27C0-27FF,U+2900-29FF,U+2A00-2AFF,U+2B00-2BFF" \
  --layout-features='*' --name-IDs='*' --notdef-outline
```

To regenerate `embedded-fonts.ts`, base64-encode each file into the matching key.
