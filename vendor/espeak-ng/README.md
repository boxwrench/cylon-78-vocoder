# eSpeak NG (WebAssembly)

`dist/` files from the npm package [espeak-ng 1.0.2](https://www.npmjs.com/package/espeak-ng)
([source](https://github.com/ianmarmour/espeak-ng.js)), an Emscripten build of
[eSpeak NG](https://github.com/espeak-ng/espeak-ng) 1.52-dev. Licensed under GPL-3.0-or-later; see `LICENSE`.

`espeak-ng.js` is unmodified. `espeak-ng.wasm` was reduced from 18.5 MB to 1.3 MB by
[trim-languages.py](trim-languages.py), which removes every language dictionary except English
(`en_dict`) and the MBROLA data. The program code, phoneme data, voices and variants are unchanged,
and typed speech from both voices is byte-for-byte identical to the full build. To get other languages
back, run the script on the package's original `espeak-ng.wasm` with more dictionaries kept.

Exterminator (`dalek.js`) and The Collective (`borg.js`) load it on demand for typed speech.
