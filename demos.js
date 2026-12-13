// Each quadrant of the atlas is 627px square. Draw in that coordinate space.
const props = [
  ['Orbital helmet',0],['Amber optic',1],['Network relay',2],
  ['Patrol sensor',1],['Frequency monitor',2],['Radar terminal',2],
  ['Reactor gauge',3],['Ghost radio',3]
];
const voiceProp = [0,0,0,1,2,3,4,5,6,7];
let activeProp = -1;
const atlas = new Image();
function initProps() {
  props.forEach(([name],id)=>el('demoPick').add(new Option(name,id)));
  atlas.onload = ()=>{ if (!rawHelmetSource && !imageRequest) loadProp(); };
  atlas.onerror = ()=>showToast('Demo art unavailable. You can still upload an image.');
  atlas.src = 'props.png';
}
function loadProp() {
  if (!atlas.naturalWidth) return;
  imageRequest++;
  gifScene = null;
  const choice = el('demoPick').value;
  activeProp = choice === 'auto' ? voiceProp[voiceIndex] : Number(choice);
  const [name,tile] = props[activeProp];
  const c = document.createElement('canvas');
  c.width = c.height = 627;
  c.getContext('2d').drawImage(atlas,tile%2*627,Math.floor(tile/2)*627,627,627,0,0,627,627);
  rawHelmetSource = c;
  defaultVisorRect = {x:.217,y:.416,w:.566,h:.086};
  visorRect = {...defaultVisorRect};
  el('videoImageLabel').textContent = '1. Demo · '+name;
  el('showVisorGuideToggle').checked = false;
  el('visorCanvasHint').textContent = activeProp ? name+' · Motion follows the soundtrack' : 'Orbital helmet · Enable the guide to reposition the visor';
  el('videoPreviewCanvas').style.cursor = activeProp ? 'default' : 'crosshair';
  el('videoImageInput').value = '';
  setPropControls();
  rebuildCleanedHelmetCanvas();
}
function setPropControls(){
  for (const id of ['eraseStaticEyeToggle','showVisorGuideToggle']) el(id).parentElement.style.display = activeProp>0?'none':'';
  el('eraseStaticEyeToggle').parentElement.style.display = activeProp >= 0 ? 'none' : '';
  el('resetVisor').hidden = !!gifScene || activeProp>0;
  el('scanningRedEyeToggle').parentElement.parentElement.style.display = gifScene ? 'none' : '';
  el('scanSlidersRow').style.display = gifScene ? 'none' : '';
}
function drawInstrument(g,w,h,t,rms) {
  g.save();
  g.scale(w/627,h/627);
  const phase = t*videoSettings.scanHz*Math.PI*2;
  const power = Math.min(1,Math.abs(rms)*4);
  const glow = videoSettings.eyeScale;
  g.globalCompositeOperation = 'lighter';
  function lamp(x,y,r,color,level) {
    const grad = g.createRadialGradient(x,y,0,x,y,r);
    grad.addColorStop(0,color);
    grad.addColorStop(1,'transparent');
    g.globalAlpha = Math.min(1,level*glow);
    g.fillStyle = grad;
    g.fillRect(x-r,y-r,r*2,r*2);
    g.globalAlpha = 1;
  }
  function line(x,y,a,b) {
    g.beginPath();g.moveTo(x,y);g.lineTo(a,b);g.stroke();
  }
  if (activeProp===1 || activeProp===3) {
    const color = activeProp===1?'#ff7610':'#38aaff';
    const x = 313+Math.sin(phase)*43;
    const y = 284+Math.cos(phase*.5)*12;
    lamp(x,y,148,color,.45+power*.55);
    lamp(x,y,28+power*35,'#fff7c3',.9);
    g.strokeStyle = color;
    g.lineWidth = 3;
    for (let i=0;i<8;i++){
      const a = i*Math.PI/4+phase*.24;
      g.beginPath();g.arc(x,y,48+power*19,a,a+.56);g.stroke();
    }
  } else if (activeProp>=6) {
    for (const x of [89,449,537]) lamp(x,123,64,'#ff6a08',.22+power*.7);
    g.save();
    g.translate(313,315);
    g.rotate(Math.sin(phase*.45)*.86+power*.26);
    g.strokeStyle = activeProp===7?'#80ffde':'#ff4212';
    g.shadowColor = g.strokeStyle;g.shadowBlur = 9;
    g.lineWidth = 4;line(0,-39,0,-132);
    g.restore();
    lamp(313,315,53,'#ff9f24',.2+power*.75);
  } else {
    g.translate(314,253);
    g.strokeStyle='#74ff93';g.fillStyle='#89ffa9';
    g.shadowBlur=6;g.shadowColor='#61ff7b';
    if(activeProp===5){
      for(let r=28;r<=112;r+=28){g.beginPath();g.arc(0,0,r,0,Math.PI*2);g.stroke()}
      line(-136,0,136,0);line(0,-115,0,115);
      for(let i=0;i<30;i++){
        g.globalAlpha=(30-i)/38;
        line(0,0,112*Math.cos(phase-i*.02),112*Math.sin(phase-i*.02));
      }
      g.globalAlpha=1;
      lamp(46,-63,11+power*14,'#8fff93',1);
      lamp(-75,25,9,'#8fff93',.6);
    } else if(activeProp===2){
      for(let i=0;i<24;i++){
        const x=(i%6-2.5)*48,y=(Math.floor(i/6)-1.5)*51;
        if(i%6<5)line(x,y,x+48,y);
        if(i<18)line(x,y,x,y+51);
        lamp(x,y,8+power*8,'#83ff93',.58+.42*Math.cos(phase+i));
      }
    } else {
      for(let i=-140;i<=140;i+=14){
        const height=8+(18+power*65)*(.55+.45*Math.sin(phase+i*.12));
        g.fillRect(i,-height,8,height*2);
      }
    }
  }
  g.restore();
}
