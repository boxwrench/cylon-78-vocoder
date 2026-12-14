// The Collective typed speech: nine eSpeak NG voices in a flat, close unison. Seven speak
// (five male, two female an octave up) and two whisper, which gives the breathy top the
// reference recording has. All nine speak in one eSpeak run, one after another, then are
// lined up and mixed to stereo.
import {espeak, readWav} from './dalek.js';

export const borgStyle = {
  pitch: 79,      // Hz for the male voices; female voices sit an octave up
  wpm: 185,       // scaled by the speed slider; the Collective default of 0.89 gives 165
  gapMs: 1500     // silence between the voices in the eSpeak run, used to split them again
};

// eSpeak's American English voice, followed by each member's timbre with formants lowered 8%.
const english = `language en-us 2
phonemes en-us
dictrules 3 6
stressLength 140 120 190 170 0 0 255 300
stressAmp 17 16 19 19 19 19 21 19
replace 03 I i
replace 03 I2 i
`;

// detune in percent; delay in ms; pan from -1 (left) to 1 (right).
export const cast = [
  {name: 'm1', octave: false, detune: 0, level: 0.36, delay: 0, pan: 0,
    voice: "gender male 70\nconsonants 80 100\nformant 0 98 100 100\nformant 1 89 100 100\nformant 2 89 95 100\nformant 3 89 95 100\nformant 4 89 85 100\nformant 5 97 80 100\nformant 6 95 80 100\nformant 7 100 100 100\nformant 8 100 100 100"},
  {name: 'm3', octave: false, detune: 1.5, level: 0.3, delay: 4, pan: -0.5,
    voice: "gender male\nformant 0 100 100 100\nformant 1 88 97 100\nformant 2 88 97 100\nformant 3 88 103 100\nformant 4 87 103 100\nformant 5 87 103 100\nformant 6 100 100 100\nformant 7 100 100 100\nformant 8 100 100 100\nconsonants 100"},
  {name: 'm4', octave: false, detune: -1.5, level: 0.3, delay: 7, pan: 0.5,
    voice: "gender male\nformant 0 103 100 100\nformant 1 95 100 100\nformant 2 95 100 100\nformant 3 95 100 100\nformant 4 98 100 100\nformant 5 98 100 100\nformant 6 106 100 100\nformant 7 103 100 100\nformant 8 103 100 100"},
  {name: 'm7', octave: false, detune: 3, level: 0.28, delay: 10, pan: -0.3,
    voice: "gender male\nformant 0 100 125 100\nformant 1 92 90 80\nformant 2 92 70 90\nformant 3 92 60 90\nformant 4 92 60 90\nformant 5 69 50 90\nformant 6 90 50 100\nformant 7 100 50 100\nformant 8 100 50 100\nvoicing 155"},
  {name: 'm8', octave: false, detune: -3, level: 0.28, delay: 3, pan: 0.3,
    voice: "gender male 50\nformant 0 100 125 100\nformant 1 88 90 80\nformant 2 89 70 90\nformant 3 89 60 90\nformant 4 89 60 90\nformant 5 92 50 90\nformant 6 90 50 100\nformant 7 100 50 100\nformant 8 100 50 100\ntone 100 255 600 70 1200 22 2000 66 3000 12"},
  {name: 'f2', octave: true, detune: 0.7, level: 0.2, delay: 12, pan: -0.7,
    voice: "gender female\nformant 0 105 80 150\nformant 1 101 80 160\nformant 2 101 70 150\nformant 3 101 70 150\nformant 4 106 80 150\nformant 5 106 80 150\nformant 6 110 70 150\nformant 7 110 70 150\nformant 8 110 70 150\nbreath 0 2 3 3 3 3 3 2\nconsonants 125 125"},
  {name: 'f4', octave: true, detune: -0.7, level: 0.2, delay: 6, pan: 0.7,
    voice: "gender female\nformant 0 120 80 150\nformant 1 106 80 160 -20\nformant 2 120 75 150 -200\nformant 3 113 75 150\nformant 4 115 80 150\nformant 5 115 80 150\nformant 6 110 80 150\nformant 7 110 75 150\nformant 8 110 75 150"},
  {name: 'whisper', octave: false, detune: 0, level: 0.6, delay: 2, pan: -0.15,
    voice: "gender male\nformant 0 100 0 100\nformant 1 92 80 100\nvoicing 17\nbreath 75 75 50 40 15 10\nbreathw 150 150 200 200 400 400\nformant 2 92 100 100\nformant 3 92 100 100\nformant 4 92 100 100\nformant 5 92 100 100"},
  {name: 'whisperf', octave: true, detune: 0, level: 0.48, delay: 9, pan: 0.15,
    voice: "gender female\nformant 0 105 0 150\nformant 1 101 40 160\nformant 2 101 70 150\nformant 3 101 70 150\nformant 4 106 80 150\nformant 5 106 80 150\nformant 6 110 70 150\nformant 7 110 70 150\nformant 8 110 70 150\nvoicing 20\nbreath 75 75 50 40 15 10\nbreathw 150 150 200 200 400 400"}
];

function voiceFiles(style) {
  return Object.fromEntries(cast.map((member, i) => {
    const hz = Math.round(style.pitch * (member.octave ? 2 : 1) * (1 + member.detune / 100));
    // eSpeak crashes when the pitch range is narrower than about 5 Hz.
    return [`voices/borg/borg${i}`, `name borg${i}\n${english}${member.voice}\npitch ${hz} ${hz + 5}\nflutter 0\n`];
  }));
}

// Split the run at the long silences between voices.
function splitVoices(pcm, rate, count) {
  const minGap = Math.round(rate * .9);
  const parts = [];
  let start = -1, quiet = 0;
  for (let i = 0; i <= pcm.length; i++) {
    const loud = i < pcm.length && Math.abs(pcm[i]) > 1e-4;
    if (loud) {
      if (start < 0) start = i;
      quiet = 0;
    } else if (start >= 0 && (++quiet >= minGap || i === pcm.length)) {
      parts.push(pcm.subarray(start, i - quiet + 1));
      start = -1;
      quiet = 0;
    }
  }
  if (parts.length !== count) throw Error(`eSpeak chorus returned ${parts.length} voices, expected ${count}`);
  return parts;
}

function stretch(pcm, length) {
  const out = new Float32Array(length);
  const scale = (pcm.length - 1) / Math.max(1, length - 1);
  for (let i = 0; i < length; i++) {
    const pos = i * scale, k = Math.floor(pos), f = pos - k;
    out[i] = pcm[k] * (1 - f) + (pcm[k + 1] ?? pcm[k]) * f;
  }
  return out;
}

// Returns the lead voice and the stereo chorus, all the same length, at eSpeak's sample rate.
export async function borgSpeech(text, speed = 1, style = borgStyle) {
  const clean = text.replace(/[<>&]/g, ' ').trim();
  if (!clean) return null;
  const wpm = Math.round(Math.max(100, Math.min(300, style.wpm * speed)));
  const ssml = '<speak>' + cast.map((_, i) => `<voice name="borg${i}">${clean}</voice>`)
    .join(`<break time="${style.gapMs}ms"/>`) + '</speak>';
  const {instance} = await espeak(['-w', 'o.wav', '-v', 'en-us', '-s', String(wpm), '-m', ssml], voiceFiles(style));
  const {pcm, rate} = readWav(instance.FS.readFile('o.wav'));
  const voices = splitVoices(pcm, rate, cast.length);
  const length = voices[0].length;
  const lead = Float32Array.from(voices[0]);
  const left = new Float32Array(length), right = new Float32Array(length);
  cast.forEach((member, i) => {
    const line = stretch(voices[i], length);
    const delay = Math.round(rate * member.delay / 1000);
    const l = member.level * Math.sqrt((1 - member.pan) / 2), r = member.level * Math.sqrt((1 + member.pan) / 2);
    for (let j = delay; j < length; j++) {
      left[j] += line[j - delay] * l;
      right[j] += line[j - delay] * r;
    }
  });
  return {lead, left, right, rate};
}
