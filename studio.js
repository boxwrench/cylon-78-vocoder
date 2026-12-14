// Name, inspiration, processing description, tuning.
const bank = [
  ['Centurion','Cylons · Battlestar Galactica (1978)','Classic sawtooth vocoder',80,.25,.86,350],
  ['Imperious Leader','Battlestar Galactica (1978)','Low, deliberate carrier',70,.22,.81,420],
  ['Heavy Buzz','Cylons · Battlestar Galactica (1978)','Bright, dense buzz',88,.16,.88,300],
  ['Exterminator','Daleks · Doctor Who','Raised pitch, nasal whine and ring modulation',66,.60,.97,250],
  ['The Collective','The Borg · Star Trek','Seven voices · flat delivery, close unison, subtle stereo',78,.10,.89,350],
  ['Cyber Legion','Cybermen · Doctor Who','Metallic pulse and narrow radio resonance',94,.18,.94,325],
  ['Signal Commander','Soundwave · Transformers','Square wave and a perfect fifth',86,.15,.93,300],
  ['War Computer','WOPR · WarGames (1983)','Narrow band, quantized speech',102,.3,1.04,225],
  ['Deep Machine','Classic sci-fi supercomputers','Subharmonic bass and industrial resonance',98,.16,.8,425],
  ['Phantom Signal','Paranormal radio','Whisper and reverse reverb · 240 ms delay',76,0,.84,500]
];
let voiceIndex = 0;
let scope;
let ringOsc;
const el = id => document.getElementById(id);

function carrierRatio() {
  return ({6:1.5,8:.5})[voiceIndex] ?? 1.0035;
}

// Seeded noise keeps the whisper and reversed reverb consistent across renders.
function noiseBuffer(ctx, seconds, reverse=false) {
  const buffer = ctx.createBuffer(1, Math.ceil(ctx.sampleRate*seconds), ctx.sampleRate);
  const data = buffer.getChannelData(0);
  let seed = 78;
  for (let i=0; i<data.length; i++) {
    seed = Math.imul(1664525,seed) + 1013904223 | 0;
    data[i] = seed / 2147483648 * (reverse ? (i/data.length)**2 : 1);
  }
  return buffer;
}

// Two crossfaded delay ramps raise pitch without speeding up words.
// A 0.25 second/second decrease in delay gives 1.25x playback pitch.
function shiftVoice(ctx,input,ratio) {
  const length = Math.round(.06 * ctx.sampleRate);
  const sum = ctx.createGain();
  for (const offset of [0,.5]) {
    const delay = ctx.createDelay(.1);
    delay.delayTime.value = 0;
    const fade = ctx.createGain();
    fade.gain.value = 0;
    input.connect(delay).connect(fade).connect(sum);
    for (const param of [delay.delayTime,fade.gain]) {
      const control = ctx.createBufferSource();
      control.buffer = ctx.createBuffer(1,length,ctx.sampleRate);
      const data = control.buffer.getChannelData(0);
      for (let i=0;i<length;i++) {
        const phase = (i/length + offset)%1;
        data[i] = param === delay.delayTime ?  .06*Math.abs(1-ratio)*(ratio>1 ? 1-phase : phase) : Math.sin(Math.PI*phase)**2;
      }
      control.loop = true;
      control.connect(param);
      control.start();
    }
  }
  return sum;
}

let effectSettings = [1.25,1350];
function raisedVoice(ctx,input,[ratio,frequency]) {
  const sum = shiftVoice(ctx,input,ratio);
  const nasal = ctx.createBiquadFilter();
  nasal.type = 'peaking';
  nasal.frequency.value = frequency;
  nasal.Q.value = 3;
  nasal.gain.value = 9;
  return sum.connect(nasal);
}

function colorVoice(ctx, input, robot, output, hz, effect=effectSettings) {
  function route(source, volume, delay, frequency, type='lowpass') {
    const filter = ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = frequency;
    const lag = ctx.createDelay(.15);
    lag.delayTime.value = delay;
    const gain = ctx.createGain();
    gain.gain.value = volume;
    source.connect(filter).connect(lag).connect(gain).connect(output);
  }
  if (voiceIndex === 3) {
    const oscillator = ctx.createOscillator();
    if (ctx === audioCtx) ringOsc = oscillator;
    oscillator.frequency.value = hz/2;
    const ring = ctx.createGain();
    ring.gain.value = 0;
    oscillator.connect(ring.gain);
    oscillator.start();
    const raised = raisedVoice(ctx,input,effect);
    route(raised.connect(ring), 1.95, 0, 4200);
    route(raised,.38,0,540,'highpass');
    return;
  } else if (voiceIndex === 4) {
    for (const [pitch,throat,,ms,pan,level] of speakers) {
      const src = pitch===74 ? input : shiftVoice(ctx,input,74/pitch);
      const filter = ctx.createBiquadFilter();
      filter.type = 'peaking';
      filter.frequency.value = 1150*throat/120;
      filter.gain.value = 2.5;
      const stereo = ctx.createStereoPanner();
      stereo.pan.value = pan;
      route(src.connect(filter).connect(stereo),level,ms/1000,5600);
    }
    return;
  }
  if (voiceIndex === 5) {
    const pulse = ctx.createOscillator();
    pulse.type = 'triangle';
    pulse.frequency.value = hz;
    if (ctx === audioCtx) ringOsc = pulse;
    const metallic = ctx.createGain();
    metallic.gain.value = 0;
    pulse.connect(metallic.gain);
    pulse.start();
    input.connect(metallic);
    route(metallic,2.6,0,1250,'bandpass');
    route(robot,.62,.012,2800);
  } else if (voiceIndex === 7) {
    const crush = ctx.createWaveShaper();
    crush.curve = Float32Array.from({length:4097},(_,i)=>Math.round((i/2048-1)*24)/24);
    route(input.connect(crush),1.6,0,1600,'bandpass');
    route(robot,.32,0,2900);
  } else if (voiceIndex === 8) {
    route(robot,1.1,0,2400);
    route(robot,.82,.018,195,'bandpass');
    route(robot,.42,.055,570,'bandpass');
    const bass = ctx.createOscillator();
    bass.frequency.value = hz/2;
    if (ctx === audioCtx) ringOsc = bass;
    const envelope = ctx.createWaveShaper();
    envelope.curve = new Float32Array([1,0,1]);
    const smooth = ctx.createBiquadFilter();
    smooth.frequency.value = 16;
    const sub = ctx.createGain();
    sub.gain.value = 0;
    input.connect(envelope).connect(smooth).connect(sub.gain);
    bass.connect(sub);
    bass.start();
    route(sub,1.9,0,115);
  } else if (voiceIndex === 9) {
    const swell = ctx.createConvolver();
    swell.buffer = noiseBuffer(ctx,.24,true);
    route(robot.connect(swell),1.6,0,1700,'bandpass');
    const delayed = ctx.createDelay(.3);
    delayed.delayTime.value = .24;
    route(robot.connect(delayed),1,0,4100);
    route(input,.09,.11,1800,'bandpass');
    route(delayed,.47,.103,1250,'bandpass');
  } else robot.connect(output);
}

function chooseVoice(index, values=bank[index].slice(3), effect=index===3 ? [1.6,1150] : [1.25,1350]) {
  resetLab();
  effectSettings = effect;
  stopPlayback();
  if (vocoderBuilt) {
    masterOutGain.disconnect();
    audioCtx.close();
    audioCtx = null;
    carrierOsc1 = carrierOsc2 = scope = ringOsc = null;
    vocoderBuilt = false;
  }
  voiceIndex = index;
  el('dalekFit').hidden = index!==3;
  if (espeakVoices[index]) speechReady(undefined, 0);
  el('carrierSlider').min = index===3 ? 40 : 65;
  el('carrierSlider').step = index===3 ? .1 : .5;
  el('claritySlider').max = index===3 ? .75 : .45;
  el('carrierSlider').parentElement.hidden = index===4;
  if (activeProp >= 0 && el('demoPick').value === 'auto') loadProp();
  [...el('voices').children].forEach((button,i)=>button.setAttribute('aria-pressed',i===index));
  el('credit').textContent = 'Inspired by ' + bank[index][1];
  el('sound').textContent = bank[index][2];
  setMonitorMode('vocoded');
  applyQuickPreset(...values);
}

function setupStudio() {
  bank.forEach(([name],i)=>{
    const button = document.createElement('button');
    button.textContent = String(i+1).padStart(2,'0') + '  ' + name;
    button.setAttribute('aria-pressed',i===0);
    button.onclick = ()=>chooseVoice(i);
    el('voices').append(button);
  });
  const saved = el('saved');
  let library = [];
  try {
    library = JSON.parse(localStorage.getItem('cylon78.voices') || '[]');
    if (!Array.isArray(library)) library = [];
    library = library.filter(p=>p && bank[p.id] && Array.isArray(p.values) && p.values.length===4 && p.values.every(Number.isFinite));
  } catch { library = []; }
  function refresh() {
    saved.replaceChildren(new Option('My presets',''));
    library.forEach((p,i)=>saved.add(new Option(p.name,i)));
  }
  refresh();
  function persist(next) {
    try { localStorage.setItem('cylon78.voices',JSON.stringify(next)); }
    catch { showToast('Browser storage unavailable'); return false; }
    library = next;
    refresh();
    return true;
  }
  saved.onchange = ()=>{
    const p = library[saved.value];
    if (p) chooseVoice(p.id,p.values,p.effect ?? [1.25,1350]);
  };
  el('storeVoice').onclick = ()=>{
    const name = prompt('Save on this browser as',bank[voiceIndex][0])?.trim();
    if (!name) return;
    const {carrier_hz,clarity,speed,pause_ms} = presetState;
    if (persist([...library,{name,id:voiceIndex,effect:effectSettings,values:[carrier_hz,clarity,speed,pause_ms]}])) {
      saved.value = library.length-1;
      showToast('Saved on this browser');
    }
  };
  el('deleteVoice').onclick = ()=>{
    if (!saved.value) return showToast('Select a saved preset first');
    if (confirm('Delete this saved preset?')) persist(library.filter((_,i)=>i!==Number(saved.value)));
  };
  const pads = el('pads');
  ['Systems online.','Transmission received.','Welcome aboard.','Stand by.'].forEach((line,i)=>{
    const pad = document.createElement('button');
    pad.textContent = line;
    pad.onclick = ()=>{
      selectSourceTab('synth');
      el('ttsTextInput').value = pad.textContent;
      startTestRun();
    };
    pads.append(pad);
  });
  el('editPads').onclick = ()=>{
    const n = Number(prompt('Which pad? Enter 1 to 4'))-1;
    const pad = pads.children[n];
    if (pad) pad.textContent = prompt('Phrase for this session',pad.textContent)?.trim() || pad.textContent;
  };
  const developer = document.createElement('details');
  developer.innerHTML = '<summary>Developer tools · Python & JSON</summary><p>Python uses the classic vocoder only. The extra voice effects run in the browser.</p>';
  const right = document.querySelectorAll('main section')[1];
  developer.append(...right.children);
  right.append(el('bank'),el('tuning'),developer);
}

// Pitch period, throat, mouth, onset (ms), pan, level.
const speakers = [
  [74,120,125, 0,   0,.36],
  [98,102,109,13,-.36,.21],
  [57,146,142,19, .33,.18],
  [85,114,112,27, .24,.22],
  [64,132,138, 8,-.21,.19],
  [108,104,98,34, .08,.17],
  [52,151,146,38,-.12,.14]
];

function makeEnsemble(speed,fs) {
  const parts = speakers.map(([pitch,throat,mouth,ms,pan,level])=>({
    sam:new window.SamJs({pitch,throat,mouth,speed,singmode:true}),
    offset:Math.round(fs*ms/1000),
    left:level*Math.sqrt(1-pan),right:level*Math.sqrt(1+pan)
  }));
  return (text,base)=>{
    const channels = [new Float32Array(base.length),new Float32Array(base.length)];
    for (const part of parts) {
      let pcm;
      try { pcm = part.sam.buf32(text); } catch { pcm = null; }
      if (!pcm?.length) pcm = base;
      // Keep each line aligned to the original cues, taper the delayed tails.
      for (let i=part.offset;i<base.length;i++) {
        const j = Math.floor((i-part.offset)*pcm.length/base.length);
        const sample = (pcm[j]||0)*Math.min(1,(base.length-i)/120);
        channels[0][i] += sample*part.left;
        channels[1][i] += sample*part.right;
      }
    }
    return channels;
  };
}

// Channel 0 is the original SAM signal. Channels 1 and 2 hold the cast.
function connectSpeech(source,bus) {
  if (!bus.cast || source.buffer.numberOfChannels!==3 || !castBuffers.has(source.buffer)) {
    source.connect(bus);
    return;
  }
  const ctx = source.context;
  const split = ctx.createChannelSplitter(3);
  const stereo = ctx.createChannelMerger(2);
  source.connect(split);
  split.connect(bus.cast.analysis,0);
  split.connect(bus.cast.dry,0);
  split.connect(bus.cast.detail,0);
  split.connect(stereo,1,0);
  split.connect(stereo,2,1);
  stereo.connect(bus.cast.wet);
}
const castBuffers = new WeakSet();

function normalizeAudio(buffer) {
  const channels = Array.from({length:buffer.numberOfChannels},(_,i)=>buffer.getChannelData(i));
  let peak = 0;
  for (const ch of channels) for (let i=0;i<ch.length;i++) {
    if (!Number.isFinite(ch[i])) ch[i]=0;
    peak=Math.max(peak,Math.abs(ch[i]));
  }
  const scale=peak > 1e-6 ? .89/peak : 0;
  for (const ch of channels) for (let i=0;i<ch.length;i++) ch[i]*=scale;
  return channels;
}

// Damped pointer calibrated to relative output, independent of system volume.
function createMeter() {
  const canvas = el('meter');
  const ctx = canvas.getContext('2d');
  ctx.scale(2,2);
  const face = document.createElement('canvas');
  face.width=252; face.height=104;
  const dial=face.getContext('2d');
  dial.scale(2,2);
  dial.translate(63,64);
  dial.font='bold 8px monospace';
  dial.textAlign='center';
  dial.fillText('OUTPUT',0,-23);
  for(let i=0;i<=20;i++){
    const a=(i-10)*.089;
    dial.strokeStyle=i>=16?'#ac2e14':'#27241b';
    dial.lineWidth=i%4===0?1.6:.8;
    dial.beginPath();
    dial.moveTo(58*Math.sin(a),-58*Math.cos(a));
    const r=i%4===0?48:53;
    dial.lineTo(r*Math.sin(a),-r*Math.cos(a));
    dial.stroke();
    if(i%4===0)dial.fillText(i/2,42*Math.sin(a),-42*Math.cos(a)+3);
  }
  let level=0;
  return samples=>{
    let sum=0;
    if (samples) for (const v of samples) sum+=v*v;
    const target=samples?Math.min(1,Math.sqrt(sum/samples.length)*4):0;
    if(!target && level===0 && canvas.dataset.ready)return;
    level+=(target-level)*(target > level ? .42 : .09);
    if(level<.001)level=0;
    canvas.dataset.ready='1';
    ctx.clearRect(0,0,126,52);
    ctx.drawImage(face,0,0,126,52);
    ctx.save();
    ctx.translate(63,64);
    ctx.rotate((level-.5)*1.78);
    ctx.fillStyle='#92210b';
    ctx.fillRect(-.85,-57,1.7,58);
    ctx.restore();
  };
}

// Exterminator delivery: every syllable is spoken on its own at one level pitch,
// with a hard attack, a short cut-off and equal loudness, so the line hammers
// through to the end instead of falling away or lifting.
const samVowels = new Set(['IY','IH','EH','AE','AA','AH','AO','UH','AX','IX','ER','UX','OH','EY','AY','OY','AW','OW','UW','UL','UM','UN']);
const samPairs = new Set([...samVowels,'RX','LX','WX','YX','WH','NX','DX','SH','TH','/H','/X','ZH','DH','CH','GX','KX']);

function samSyllables(word) {
  const tokens = [];
  for (let i=0; i<word.length;) {
    const pair = word.slice(i,i+2);
    const size = samPairs.has(pair) ? 2 : 1;
    tokens.push(word.slice(i,i+size).replace(/[0-9]/g,''));
    i += size;
    while (/[0-9]/.test(word[i] || '')) i++;
  }
  const nuclei = tokens.flatMap((t,i)=>samVowels.has(t) ? [i] : []);
  if (!nuclei.length) return tokens.length ? [tokens.join('')] : [];
  const cuts = nuclei.slice(1).map((v,k)=>{
    const gap = v - nuclei[k] - 1;
    if (gap > 1 && 'RLWY'.includes(tokens[v-1]) && 'PBTDKGFV'.includes(tokens[v-2])) return v - 2;
    return gap > 0 ? v - 1 : v;
  });
  const out = [];
  let start = 0;
  for (const cut of [...cuts, tokens.length]) {
    out.push(tokens.slice(start,cut).map(t=>samVowels.has(t) ? t+'5' : t).join(''));
    start = cut;
  }
  return out;
}

function trimSilence(pcm, threshold=.02) {
  let a = 0, b = pcm.length;
  while (a < b && Math.abs(pcm[a]) < threshold) a++;
  while (b > a && Math.abs(pcm[b-1]) < threshold) b--;
  return pcm.subarray(a,b);
}

function dalekDelivery(text, speed, fs) {
  const phonemes = window.SamJs.convert ? window.SamJs.convert(text) : null;
  if (!phonemes) return null;
  const words = phonemes.replace(/[.,?!-]/g,' ').trim().split(/\s+/).filter(Boolean);
  const syllables = words.map(samSyllables);
  const count = syllables.flat().length;
  if (!count) return null;
  const quick = Math.max(50, Math.round(speed * .88));
  const voice = new window.SamJs({pitch:74, speed:quick, throat:120, mouth:125, singmode:true, phonetic:true});
  const held = new window.SamJs({pitch:74, speed:Math.round(quick*1.45), throat:120, mouth:125, singmode:true, phonetic:true});
  const parts = [];
  let index = 0;
  for (const [w,word] of syllables.entries()) {
    for (const [s,syllable] of word.entries()) {
      const last = ++index === count;
      let pcm;
      try { pcm = trimSilence((last ? held : voice).buf32(syllable, true)); } catch { pcm = null; }
      if (!pcm?.length) continue;
      let peak = 0;
      for (const v of pcm) peak = Math.max(peak, Math.abs(v));
      const shaped = new Float32Array(pcm.length);
      const attack = Math.round(fs*.004), release = Math.round(fs*.018);
      for (let i=0; i<pcm.length; i++) {
        const accent = 1 + .25*Math.exp(-i/(fs*.03));
        const edge = Math.min(1, i/attack, (pcm.length-i)/release);
        shaped[i] = pcm[i]/(peak||1)*.9*accent*edge;
      }
      parts.push(shaped);
      if (!last) parts.push(new Float32Array(Math.round(fs*(s === word.length-1 ? .11 : .065))));
    }
  }
  const out = new Float32Array(parts.reduce((n,p)=>n+p.length,0));
  let offset = 0;
  for (const p of parts) { out.set(p,offset); offset += p.length; }
  return out;
}

// eSpeak renders are asynchronous, so callers await speechReady() before synthesizing.
// Exterminator and The Collective use eSpeak for typed speech; the other voices use SAM.
const espeakVoices = {
  3: {name: 'Exterminator', load: () => import('./dalek.js').then(m => m.dalekSpeech)},
  4: {name: 'The Collective', load: () => import('./borg.js').then(m => m.borgSpeech)}
};
const speechCache = new Map();
const speechPending = new Map();
const speechModules = {};
let espeakLoaded = false;

function speechKey(voice, speed, segment) {
  return voice + '|' + speed + '|' + segment;
}

// Cached eSpeak render for a segment of the current voice, or undefined to use SAM.
function cachedSpeech(speed, segment) {
  return speechCache.get(speechKey(voiceIndex, speed, segment));
}

function speechSegments(text) {
  return text.split(/\r?\n/).map(line=>line.trim()).filter(line=>line && !line.startsWith('#'))
    .flatMap(line=>line.split('|').map(s=>sanitizeSpeechSegment(s.trim())).filter(Boolean));
}

// Render one segment once, however many callers ask for it at the same time.
function renderSpeech(voice, segment, speed) {
  const key = speechKey(voice, speed, segment);
  if (speechCache.has(key)) return Promise.resolve();
  if (!speechPending.has(key)) {
    speechModules[voice] ??= espeakVoices[voice].load();
    speechPending.set(key, speechModules[voice]
      .then(speak => speak(segment, speed))
      .then(speech => {
        espeakLoaded = true;
        if (speech?.rate !== 22050) return;
        if (speechCache.size > 60) speechCache.clear();
        speechCache.set(key, speech);
      })
      .catch(err => {
        speechModules[voice] = null;
        console.warn(`eSpeak unavailable, ${espeakVoices[voice].name} uses SAM:`, err);
      })
      .finally(() => speechPending.delete(key)));
  }
  return speechPending.get(key);
}

// Waits up to `wait` ms for eSpeak. Past that, this take uses SAM and eSpeak keeps rendering
// in the background for the next one, so a slow first download never leaves the page silent.
async function speechReady(text, wait = 4000) {
  if (window._samEngineReady) await window._samEngineReady;
  if (!espeakVoices[voiceIndex]) return;
  text ??= (el('ttsTextInput')?.value || '').trim() || PRESET_CUES[selectedPhraseIndex];
  const voice = voiceIndex;
  const jobs = speechSegments(text).map(segment => renderSpeech(voice, segment, presetState.speed));
  const done = Promise.all(jobs);
  if (!espeakLoaded && typeof showToast === 'function' && speechPending.size) showToast(`Loading the ${espeakVoices[voice].name} voice (first time only)...`);
  await Promise.race([done, new Promise(resolve => setTimeout(resolve, wait))]);
}
