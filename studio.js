// Name, inspiration, processing description, tuning.
const bank = [
  ['Centurion','Cylons · Battlestar Galactica (1978)','Classic sawtooth vocoder',80,.25,.86,350],
  ['Imperious Leader','Battlestar Galactica (1978)','Low, deliberate carrier',70,.22,.81,420],
  ['Heavy Buzz','Cylons · Battlestar Galactica (1978)','Bright, dense buzz',88,.16,.88,300],
  ['Exterminator','Daleks · Doctor Who','Ring modulation and overdrive',74,.12,.97,250],
  ['The Collective','The Borg · Star Trek','Staggered, filtered voices',78,.23,.89,350],
  ['Dark Lord','Darth Vader · Star Wars','Bass emphasis and helmet resonance',65,.32,.78,475],
  ['Signal Commander','Soundwave · Transformers','Square wave and a perfect fifth',86,.15,.93,300],
  ['War Computer','WOPR · WarGames (1983)','Narrow band, quantized speech',102,.3,1.04,225]
];
let voiceIndex = 0;
let scope;
let ringOsc;
const el = id => document.getElementById(id);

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
    route(input.connect(ring), 3.2, 0, 4100);
  } else if (voiceIndex === 4) {
    route(robot,.72,0,5500);
    route(input,.64,.025,2100);
    route(input,.44,.062,1150,'highpass');
    route(robot,.52,.097,1700);
  } else if (voiceIndex === 5) {
    route(robot,1.6,0,1400);
    route(input,1.4,.009,310,'bandpass');
    route(robot,.48,.034,760);
  } else if (voiceIndex === 7) {
    const crush = ctx.createWaveShaper();
    crush.curve = Float32Array.from({length:4097},(_,i)=>Math.round((i/2048-1)*24)/24);
    route(input.connect(crush),1.6,0,1600,'bandpass');
    route(robot,.32,0,2900);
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
