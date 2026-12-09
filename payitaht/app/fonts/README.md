# Bundled application fonts

These 11 unmodified WOFF2 subsets are the Cormorant Garamond and Manrope files from the previous Google Fonts build. The Google Fonts CSS was only used as a source for family, subset ranges and fallback metrics. There is no remote fetch at build or runtime. CSS references are emitted as same-origin, hashed Next assets, using the configured base path.

- [Cormorant Garamond source](https://github.com/google/fonts/tree/main/ofl/cormorantgaramond), SIL OFL 1.1, license in `public/fonts/CormorantGaramond-OFL.txt`.
- [Manrope source](https://github.com/google/fonts/tree/main/ofl/manrope), SIL OFL 1.1, license in `public/fonts/Manrope-OFL.txt`.

Keep the Latin and Latin Extended subsets together: ÇĞİÖŞÜçğıöşü need both. Cormorant keeps the original 400, 500, 600 and 700 declarations and Manrope keeps 200–800.
