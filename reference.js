// Compare time-averaged spectra so different speaking rates need no alignment.
let labRun = 0, labPlayer, labContext;
function stopLabAudio() {
  labPlayer?.stop();
  labPlayer = null;
}
function resetLab() {
  ++labRun;
  stopLabAudio();
  el('labResults').replaceChildren();
  el('matchRef').disabled = false;
  el('labStatus').textContent = 'Audio stays in this browser.';
}
const labRate = 24000;
function measureClip(buffer) {
  const samples = new Float32Array(buffer.length);
  for (let c=0;c<buffer.numberOfChannels;c++) {
    const channel = buffer.getChannelData(c);
    for (let i=0;i<samples.length;i++) samples[i]+=channel[i]/buffer.numberOfChannels;
  }
  let power=0, peak=0;
  for (const x of samples) { power+=x*x; peak=Math.max(peak,Math.abs(x)); }
  const rms=Math.sqrt(power/samples.length);
  if (!(rms>1e-6)) throw Error('No audible signal. Try a different clip or line.');
  // Windowed Goertzel measurements, low to high frequencies.
  const bands=64, size=768, frames=Math.min(160,Math.ceil(samples.length/size));
  const coeff=Array.from({length:bands},(_,i)=>2*Math.cos(2*Math.PI*100*80**(i/(bands-1))/labRate));
  const windowed=new Float32Array(size);
  const taper=windowed.map((_,i)=>.5-.5*Math.cos(2*Math.PI*i/size));
  const profile=new Float64Array(bands);
  const canvas=document.createElement('canvas');
  canvas.width=frames; canvas.height=bands;
  const g=canvas.getContext('2d');
  for(let t=0;t<frames;t++) {
    const start=Math.floor(t*Math.max(0,samples.length-size)/Math.max(1,frames-1));
    for(let i=0;i<size;i++) windowed[i]=(samples[start+i]||0)*taper[i]/rms;
    for(let b=0;b<bands;b++) {
      let a=0,z=0;
      const k=coeff[b];
      for(let i=0;i<size;i++) {
        const next=windowed[i]+k*a-z;
        z=a; a=next;
      }
      const energy=Math.max(0,a*a+z*z-k*a*z)/(size*size);
      profile[b]+=energy/frames;
      const v=Math.min(1,Math.max(0,1+Math.log10(energy+1e-10)/7));
      g.fillStyle='rgb('+Math.round(255*v)+','+Math.round(188*v*v)+','+Math.round(22+60*v)+')';
      g.fillRect(t,bands-1-b,1,1);
    }
  }
  canvas.style.height='78px';
  return {buffer,rms,peak,canvas,profile:profile.map(x=>10*Math.log10(x+1e-7))};
}
async function labRender(input,settings) {
  const ctx=new OfflineAudioContext(settings && voiceIndex===4 ? 2 : 1,
    Math.ceil(Math.min(6,input.duration)*labRate),labRate);
  const src=ctx.createBufferSource();
  src.buffer=input;
  if(settings) connectSpeech(src,buildVocoderGraph(ctx,{...settings,mode:'vocoded'}).modulatorBus);
  else src.connect(ctx.destination);
  src.start();
  return measureClip(await ctx.startRendering());
}
function showMatches(ref,base,top,speed,pause) {
  const panel=el('labResults');
  const target=Math.min(.12,...[ref,base,...top].map(x=>.95*x.rms/x.peak));
  function button(label,fn) {
    const btn=document.createElement('button');
    btn.textContent=label;
    btn.onclick=fn;
    panel.append(btn,' ');
    return btn;
  }
  function play(item) {
    stopPlayback();
    labContext ||= new AudioContext();
    labContext.resume();
    labPlayer=labContext.createBufferSource();
    labPlayer.buffer=item.buffer;
    const gain=labContext.createGain();
    gain.gain.value=target/item.rms;
    labPlayer.connect(gain).connect(labContext.destination);
    labPlayer.start();
  }
  button('A · Reference',()=>play(ref));
  panel.append(ref.canvas);
  let selected=base;
  button('B · Play selection',()=>play(selected));
  const plot=document.createElement('div');
  panel.append(plot);
  const info=document.createElement('p');
  panel.append(info);
  const buttons=[];
  function select(item) {
    selected=item;
    plot.replaceChildren(item.canvas);
    const {carrierHz,clarity,effect}=item.settings;
    info.textContent=(voiceIndex===4?'':carrierHz+' Hz carrier · ')+Math.round(clarity*100)+'% clarity'+
      (voiceIndex===3?' · '+carrierHz/2+' Hz ring · '+effect[0]+'× pitch · '+effect[1]+' Hz resonance':'')+
      ' · '+item.distance.toFixed(2)+' dB spectral difference';
    buttons.forEach(([btn,x])=>btn.setAttribute('aria-pressed',x===item));
  }
  [base,...top].forEach((item,i)=>buttons.push([button(i?'#'+i:'Current',()=>{select(item);play(item)}),item]));
  panel.append(document.createElement('br'));
  button('Apply selection',()=>{
    const s=selected.settings;
    chooseVoice(voiceIndex,[s.carrierHz,s.clarity,speed,pause],s.effect);
    el('labStatus').textContent='Applied. Use Save above to keep this preset.';
  });
  select(top[0]);
}
el('dalekFit').onclick=()=>{
  chooseVoice(3,[74,.12,.97,250],[1.25,1350]);
  el('labStatus').textContent='Classic · 37 Hz ring · 12% clarity · 1.25× pitch · 1350 Hz resonance. Select Exterminator again for the refined voice.';
};
el('refClip').onchange=resetLab;
el('stopRef').onclick=()=>el('matchRef').disabled?resetLab():stopLabAudio();
el('matchRef').onclick=async()=>{
  resetLab();
  stopPlayback();
  const run=labRun;
  const status=el('labStatus');
  el('matchRef').disabled=true;
  try {
    const file=el('refClip').files[0];
    if(!file) throw Error('Choose a reference clip first.');
    if(currentSourceTab==='mic') throw Error('Use typed speech or an audio file for a repeatable comparison.');
    status.textContent='Decoding reference…';
    const ctx=new OfflineAudioContext(1,labRate,labRate);
    const ref=await labRender(await ctx.decodeAudioData(await file.arrayBuffer()));
    if(run!==labRun) return;
    const {speed,pause_ms,carrier_hz,clarity}=presetState;
    let input=uploadedAudioBuffer;
    if(currentSourceTab==='synth') {
      await window._samEngineReady;
      if(run!==labRun) return;
      input=renderTextToSpeechBuffer(el('ttsTextInput').value.trim()||PRESET_CUES[selectedPhraseIndex],speed,pause_ms,ctx);
    }
    if(!input) throw Error('Load your own take in the audio file tab.');
    const current={carrierHz:carrier_hz,clarity,effect:effectSettings};
    const grid=[current];
    const seen=new Set([JSON.stringify(current)]);
    function addTrials(carriers,blends,effects) {
      for(const carrierHz of carriers) for(const clarity of blends) for(const effect of effects) {
        const trial={carrierHz,clarity,effect};
        const key=JSON.stringify(trial);
        if(!seen.has(key)) grid.push(trial);
        seen.add(key);
      }
    }
    if(voiceIndex===3) {
      addTrials([65,66],[.5,.6,.65],[[1.4,1150],[1.6,1150]]);
      addTrials([40,45,50.7,55,59.2,65,74,84,96,110],[0,.12,.25,.4,.55,.7],
        [[1,1350],[1.12,1050],[1.25,1350],[1.25,1750],[1.4,1550],[1.55,1950]]);
    } else if(voiceIndex===4) {
      addTrials([carrier_hz],[0,.05,.1,.15,.2,.25,.3,.35,.4,.45],[effectSettings]);
    } else addTrials([65,74,84,96,110],[0,.12,.25,.4],[effectSettings]);
    const coarseCount=grid.length;
    let base;
    const top=[];
    for(const [i,settings] of grid.entries()) {
      if(run!==labRun) return;
      status.textContent='Comparing '+(i+1)+' / '+grid.length+' · '+bank[voiceIndex][0];
      const item=await labRender(input,settings);
      if(run!==labRun) return;
      item.settings=settings;
      item.distance=Math.sqrt(item.profile.reduce((sum,x,b)=>sum+(x-ref.profile[b])**2,0)/item.profile.length);
      if(!i) base=item;
      else {
        top.push(item);
        top.sort((a,b)=>a.distance-b.distance);
        if(top.length>5) top.pop();
      }
      if(voiceIndex===3 && i+1===coarseCount) {
        // Array.entries also visits the finer trials appended here.
        const best=base.distance<top[0].distance?base:top[0];
        const {carrierHz,clarity,effect:[ratio,freq]}=best.settings;
        const nearby=(value,step,min,max)=>[-1,0,1].map(n=>Number((value+n*step).toFixed(2)))
          .filter(v=>v>=min && v<=max);
        const effects=nearby(ratio,.05,1,1.65).flatMap(r=>[freq-200,freq,freq+200].map(f=>[r,f]));
        addTrials(nearby(carrierHz,2,40,110),nearby(clarity,.05,0,.75),effects);
      }
    }
    status.textContent='Five alternatives ranked by spectral difference. Lower is closer. Compare with Current before applying.';
    showMatches(ref,base,top,speed,pause_ms);
  } catch(error) {
    if(run===labRun) status.textContent=error.name==='EncodingError'?'Cannot decode this clip. Try WAV or MP3.':error.message;
  } finally {
    if(run===labRun) el('matchRef').disabled=false;
  }
};
