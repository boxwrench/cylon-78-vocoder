// Name, inspiration, processing description, tuning.
const bank = [
  ['Centurion','Cylons · Battlestar Galactica (1978)','Classic sawtooth vocoder',80,.25,.86,350],
  ['Imperious Leader','Battlestar Galactica (1978)','Low, deliberate carrier',70,.22,.81,420],
  ['Heavy Buzz','Cylons · Battlestar Galactica (1978)','Bright, dense buzz',88,.16,.88,300],
  ['Exterminator','Daleks · Doctor Who','Raised pitch, nasal whine and ring modulation',74,.12,.97,250],
  ['The Collective','The Borg · Star Trek','Four voices · dry, low drone, high synth and metallic',78,.23,.89,350],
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
  return ({4:1.81,6:1.5,8:.5})[voiceIndex] ?? 1.0035;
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
function raisedVoice(ctx,input) {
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
        data[i] = param === delay.delayTime ? .015*(1-phase) : Math.sin(Math.PI*phase)**2;
      }
      control.loop = true;
      control.connect(param);
      control.start();
    }
  }
  const nasal = ctx.createBiquadFilter();
  nasal.type = 'peaking';
  nasal.frequency.value = 1350;
  nasal.Q.value = 3;
  nasal.gain.value = 9;
  return sum.connect(nasal);
}

function colorVoice(ctx, input, robot, output, hz) {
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
    const raised = raisedVoice(ctx,input);
    route(raised.connect(ring), 1.95, 0, 4200);
    route(raised,.38,0,540,'highpass');
    return;
  } else if (voiceIndex === 4) {
    route(input,.43,0,4500);
    route(robot,.65,.029,2200);
  }
  if (voiceIndex === 4 || voiceIndex === 5) {
    const pulse = ctx.createOscillator();
    pulse.type = 'triangle';
    pulse.frequency.value = hz;
    if (ctx === audioCtx) ringOsc = pulse;
    const metallic = ctx.createGain();
    metallic.gain.value = 0;
    pulse.connect(metallic.gain);
    pulse.start();
    input.connect(metallic);
    if (voiceIndex === 4) {
      route(metallic,.68,.078,3100);
    } else {
      route(metallic,2.6,0,1250,'bandpass');
      route(robot,.62,.012,2800);
    }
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

function chooseVoice(index, values=bank[index].slice(3)) {
  stopPlayback();
  if (vocoderBuilt) {
    masterOutGain.disconnect();
    audioCtx.close();
    audioCtx = null;
    carrierOsc1 = carrierOsc2 = scope = ringOsc = null;
    vocoderBuilt = false;
  }
  voiceIndex = index;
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
    if (p) chooseVoice(p.id,p.values);
  };
  el('storeVoice').onclick = ()=>{
    const name = prompt('Save on this browser as',bank[voiceIndex][0])?.trim();
    if (!name) return;
    const {carrier_hz,clarity,speed,pause_ms} = presetState;
    if (persist([...library,{name,id:voiceIndex,values:[carrier_hz,clarity,speed,pause_ms]}])) {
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
