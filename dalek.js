// Exterminator typed speech: eSpeak NG in a British RP voice, spoken one syllable at a time
// on one level pitch, with strain, a pitch bark on each syllable and equal loudness to the end.
import ESpeakNG from './vendor/espeak-ng/espeak-ng.js';

export const dalekStyle = {
  voice: 'en-gb-x-rp',
  pitch: 141,       // Hz before the Exterminator pitch raise; the voice holds within 5 Hz
  wpm: 215,
  syllableGap: 7,   // eSpeak word gap between syllables, in 10 ms units
  wordPause: '_',   // eSpeak pause phonemes between words and between phrases
  phrasePause: '_:_:',
  drive: 3,         // tanh strain
  bark: .12,        // pitch jab at each syllable onset, as a fraction
  barkTime: .05     // seconds for the jab to settle
};

// Brighter, rougher and with harder consonants than the stock voice. eSpeak crashes when
// the pitch range is narrower than about 5 Hz.
const variant = pitch => `language variant
name dalek
gender male
pitch ${pitch} ${pitch + 5}
formant 0 100 100 100
formant 1 96 115 100
formant 2 100 120 100
formant 3 105 120 100
tone 600 150 1400 150 2600 110 4000 70
roughness 4
voicing 140
consonants 150 130
flutter 0
`;

let compiled;
async function engine() {
  compiled ??= (async () => {
    const url = new URL('./vendor/espeak-ng/espeak-ng.wasm', import.meta.url);
    const response = await fetch(url);
    if (!response.ok) throw Error('eSpeak download failed');
    return WebAssembly.compileStreaming
      ? WebAssembly.compileStreaming(response).catch(async () => WebAssembly.compile(await (await fetch(url)).arrayBuffer()))
      : WebAssembly.compile(await response.arrayBuffer());
  })().catch(err => { compiled = null; throw err; });
  return compiled;
}

// eSpeak runs its command line once per instance; the compiled module is reused.
// `files` maps paths under espeak-ng-data to text written before eSpeak starts, such as voices.
export async function espeak(args, files = {}) {
  const module = await engine();
  const lines = [];
  const instance = await ESpeakNG({
    arguments: args,
    print: line => lines.push(line),
    printErr: () => {},
    instantiateWasm(imports, done) {
      WebAssembly.instantiate(module, imports).then(result => done(result, module));
      return {};
    },
    preRun: [m => {
      for (const [name, text] of Object.entries(files)) {
        const file = '/usr/local/share/espeak-ng-data/' + name;
        try { m.FS.mkdirTree(file.slice(0, file.lastIndexOf('/'))); } catch {}
        m.FS.writeFile(file, text);
      }
    }]
  });
  return {lines, instance};
}

const dalekVoice = pitch => ({'voices/!v/dalek': variant(pitch)});

const vowelStart = /^[aeiouAEIOUV@03]/;
const isVowel = token => vowelStart.test(token.replace(/['",]/g, ''));

// One consonant starts each following syllable, or two for stop or fricative + l, r, w or j.
export function syllables(tokens) {
  const nuclei = tokens.flatMap((t, i) => isVowel(t) ? [i] : []);
  if (!nuclei.length) return tokens.length ? [tokens] : [];
  const cuts = nuclei.slice(1).map((v, k) => {
    const gap = v - nuclei[k] - 1;
    if (gap > 1 && /^[lrwj]$/.test(tokens[v-1]) && /^[pbtdkgfvTDS]$/.test(tokens[v-2])) return v - 2;
    return gap > 0 ? v - 1 : v;
  });
  const out = [];
  let start = 0;
  for (const cut of [...cuts, tokens.length]) {
    out.push(tokens.slice(start, cut));
    start = cut;
  }
  return out;
}

// Every syllable gets primary stress so none of them falls away.
function stressed(tokens) {
  return tokens.map(t => {
    const bare = t.replace(/['",]/g, '');
    return isVowel(bare) ? "'" + bare : bare;
  }).join('');
}

export async function phonemeWords(text) {
  const {lines} = await espeak(['-q', '-x', '--sep=_', '-v', dalekStyle.voice, text], dalekVoice(dalekStyle.pitch));
  return lines.map(line => line.trim()).filter(Boolean).map(line =>
    line.split(/\s+/).map(word => word.replace(/;/g, '').split('_').filter(t => t && t !== 'r-')).filter(w => w.length)
  ).filter(phrase => phrase.length);
}

// Each syllable is its own eSpeak word, so -g sets the gap between syllables.
function phonemeInput(phrases, style) {
  return '[[' + phrases.map(words => words.map(word =>
    syllables(word).map(stressed).join(' ')
  ).join(` ${style.wordPause} `)).join(` ${style.phrasePause} `) + ']]';
}

export function readWav(bytes) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let offset = 12, rate = 22050;
  while (offset + 8 <= view.byteLength) {
    const id = String.fromCharCode(...bytes.subarray(offset, offset + 4));
    let size = view.getUint32(offset + 4, true);
    if (id === 'fmt ') rate = view.getUint32(offset + 12, true);
    if (id === 'data') {
      size = Math.min(size, view.byteLength - offset - 8);
      const pcm = new Float32Array(size >> 1);
      for (let i = 0; i < pcm.length; i++) pcm[i] = view.getInt16(offset + 8 + i*2, true) / 32768;
      return {pcm, rate};
    }
    offset += 8 + size + (size & 1);
  }
  throw Error('eSpeak returned no audio');
}

// Gate the gaps, strain the voice, then give each syllable the same level and a pitch bark.
function perform(pcm, rate, style) {
  let peak = 0;
  for (const v of pcm) peak = Math.max(peak, Math.abs(v));
  if (!peak) return pcm;
  const win = Math.round(rate * .01), floor = 10 ** (-32 / 20);
  const open = new Uint8Array(pcm.length);
  let sum = 0;
  for (let i = 0; i < pcm.length + win; i++) {
    if (i < pcm.length) sum += (pcm[i] / peak) ** 2;
    if (i >= win) sum -= (pcm[i - win] / peak) ** 2;
    const centre = i - (win >> 1);
    if (centre >= 0 && centre < pcm.length) open[centre] = Math.sqrt(Math.max(0, sum) / win) > floor;
  }
  const norm = Math.tanh(style.drive);
  const out = [];
  const minGap = Math.round(rate * .015);
  for (let i = 0; i < pcm.length;) {
    if (!open[i]) { out.push(0); i++; continue; }
    let end = i, quiet = 0;
    while (end < pcm.length && quiet < minGap) { quiet = open[end] ? 0 : quiet + 1; end++; }
    end -= quiet;
    const chunk = pcm.subarray(i, end);
    let level = 0;
    for (const v of chunk) level = Math.max(level, Math.abs(v));
    // Variable-rate read: starts fast (higher pitch) and settles to normal speed.
    let pos = 0;
    const start = out.length;
    while (pos < chunk.length - 1) {
      const t = (out.length - start) / rate;
      const k = Math.floor(pos), f = pos - k;
      const v = (chunk[k] * (1 - f) + chunk[k + 1] * f) / (level || 1);
      out.push(Math.tanh(style.drive * v) / norm);
      pos += 1 + style.bark * Math.exp(-t / style.barkTime);
    }
    const fade = Math.min(Math.round(rate * .004), out.length - start);
    for (let j = 0; j < fade; j++) {
      out[start + j] *= j / fade;
      out[out.length - 1 - j] *= j / fade;
    }
    i = end;
  }
  return Float32Array.from(out, v => v * .9);
}

export async function dalekSpeech(text, speed = 1, style = dalekStyle) {
  const phrases = await phonemeWords(text);
  if (!phrases.length) return null;
  const wpm = Math.round(Math.max(120, Math.min(320, style.wpm * speed)));
  const {instance} = await espeak(['-w', 'o.wav', '-v', style.voice + '+dalek', '-s', String(wpm), '-a', '200',
    '-g', String(style.syllableGap), phonemeInput(phrases, style)], dalekVoice(style.pitch));
  const {pcm, rate} = readWav(instance.FS.readFile('o.wav'));
  return {pcm: perform(pcm, rate, style), rate};
}
