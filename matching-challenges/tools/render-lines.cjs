// Render lines through the real app in headless Chromium and save one WAV per line.
//
//   node matching-challenges/tools/render-lines.cjs --voice 3 --out takes/today "Exterminate!" "Obey!"
//   node matching-challenges/tools/render-lines.cjs --voice 3 --out takes/mine --file my-take.wav
//
// --voice   index in the voice bank (0 Centurion ... 3 Exterminator ... 9 Phantom Signal)
// --out     path prefix; files are written as <prefix>-1.wav, <prefix>-2.wav ...
// --file    process recordings instead of typed lines (repeatable)
// --dry     skip the effect and save the speech engine output (typed lines only)
// --sam     path to a local samjs.min.js, for machines that cannot reach the CDN
//
// Needs Playwright with Chromium: npm i -D playwright && npx playwright install chromium
const {chromium} = require('playwright');
const fs = require('fs');
const http = require('http');
const path = require('path');

const args = process.argv.slice(2);
const opt = {voice: 3, out: 'take', files: [], lines: [], dry: false, sam: null};
for (let i = 0; i < args.length; i++) {
  const a = args[i];
  if (a === '--voice') opt.voice = Number(args[++i]);
  else if (a === '--out') opt.out = args[++i];
  else if (a === '--file') opt.files.push(args[++i]);
  else if (a === '--dry') opt.dry = true;
  else if (a === '--sam') opt.sam = args[++i];
  else opt.lines.push(a);
}
if (!opt.lines.length && !opt.files.length) opt.lines.push('Exterminate!');

const root = path.resolve(__dirname, '../..');
const types = {'.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.wasm': 'application/wasm',
  '.png': 'image/png', '.webp': 'image/webp', '.md': 'text/plain'};
const server = http.createServer((req, res) => {
  const file = path.join(root, decodeURIComponent(req.url.split('?')[0]).replace(/^\/$/, '/index.html'));
  if (!file.startsWith(root)) { res.writeHead(403); res.end(); return; }
  fs.readFile(file, (err, data) => {
    if (err) { res.writeHead(404); res.end(); return; }
    res.writeHead(200, {'content-type': types[path.extname(file)] || 'application/octet-stream'});
    res.end(data);
  });
});

// Runs in the page: render one job and return a 16-bit mono WAV as base64.
async function renderInPage({voice, line, wav, dry}) {
  chooseVoice(voice);
  if (dry) setMonitorMode('dry');
  let pkg;
  if (wav) {
    const bytes = Uint8Array.from(atob(wav), c => c.charCodeAt(0));
    const rate = 48000;
    const input = await new OfflineAudioContext(1, rate, rate).decodeAudioData(bytes.buffer);
    const ctx = new OfflineAudioContext(1, Math.ceil(input.duration * rate) + Math.floor(rate * .4), rate);
    const graph = buildVocoderGraph(ctx, {carrierHz: presetState.carrier_hz, clarity: presetState.clarity,
      mode: monitorMode, collectAnalysers: false});
    const src = ctx.createBufferSource();
    src.buffer = input;
    connectSpeech(src, graph.modulatorBus);
    src.start(0);
    pkg = await ctx.startRendering();
    normalizeAudio(pkg);
  } else {
    document.getElementById('ttsTextInput').value = line;
    pkg = (await preloadTtsToMp4Wrapper({})).stereoBuffer;
  }
  const channels = Array.from({length: pkg.numberOfChannels}, (_, c) => pkg.getChannelData(c));
  const stereo = channels.length > 1 && channels[0].some((v, i) => v !== channels[1][i]);
  const out = encodeWav16Bit(stereo ? channels : [channels[0]], pkg.sampleRate);
  const bytes = new Uint8Array(out instanceof Blob ? await out.arrayBuffer() : (out.buffer || out));
  let s = '';
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s);
}

server.listen(0, '127.0.0.1', async () => {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage();
    page.on('pageerror', e => console.error('page error:', e.message));
    page.on('console', m => { if (/eSpeak|SamJs/.test(m.text())) console.error(m.text()); });
    if (opt.sam) {
      const sam = fs.readFileSync(opt.sam);
      await page.route(/samjs(\.min)?\.js/, r => r.fulfill({body: sam, contentType: 'text/javascript'}));
    }
    await page.goto(`http://127.0.0.1:${server.address().port}/`);
    await page.waitForFunction(() => typeof window.SamJs === 'function', null, {timeout: 30000});
    const jobs = opt.files.length
      ? opt.files.map(f => ({label: f, wav: fs.readFileSync(f).toString('base64')}))
      : opt.lines.map(line => ({label: line, line}));
    fs.mkdirSync(path.dirname(path.resolve(opt.out)), {recursive: true});
    for (const [i, job] of jobs.entries()) {
      const b64 = await page.evaluate(renderInPage, {voice: opt.voice, line: job.line, wav: job.wav, dry: opt.dry});
      const file = `${opt.out}-${i + 1}.wav`;
      fs.writeFileSync(file, Buffer.from(b64, 'base64'));
      console.log(`${file}\t${job.label}`);
    }
  } finally {
    await browser.close();
    server.close();
  }
});
