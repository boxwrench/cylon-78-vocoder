# Borg chorus (The Collective)

**Status:** done for typed speech. Microphone and file input keep the pitch-shifted ensemble.

Listen: [before (seven SAM voices)](audio/before-sam.wav) and [after (eSpeak chorus)](audio/after-espeak-chorus.wav).
Both are stereo and hold the four test lines in order, rendered through the app.

## Target

In the listener's words: "the current attempt leans more on distortion but the Borg were more like
a flat chorus", and then "with a deeper voice".

Research found little about how the voice was made. Jeff Coopwood is credited as the Borg voice in
*Star Trek: First Contact* ([Wikipedia](https://webarchive.library.unt.edu/web/20161119135108/https://en.wikipedia.org/wiki/Borg_(Star_Trek))),
and later productions reused vintage Borg sound effects
([Slashfilm](https://slashfilm.com/1332984/star-trek-picard-borg-collective-behind-the-scenes)).
The listener then supplied a 13-second reference recording (not committed). Analysed with the tools
in this folder, it showed:

- **Breathy rather than distorted.** Speech rises most above the background at 5-8 kHz
  (28 dB, against 2-9 dB in the low voice range) and most frames have no clear pitch. This suggests
  a whispered layer inside a voiced chorus. Nothing clips.
- **A scooped midrange:** loud frames sit 13-16 dB lower from 600 Hz to 2.5 kHz than at 150-600 Hz.
- **Slow and deliberate:** 16 pauses of 0.2-1.6 s in 13 seconds.
- **A constant drone** at about 98, 121 and 527 Hz, probably ship ambience rather than the voice.
  It was left out.

## Test lines

```
We are the Borg.
Resistance is futile.
You will be assimilated.
Lower your shields and surrender your ships.
```

## What was wrong

- **SAM's timbre is gritty**, and seven SAM voices summed made it grittier.
- **The voices were a chord, not a unison.** Their pitches spread over about an octave and they
  started up to 38 ms apart, which gave beating and a smeared flanging sound.
- **The lead voice kept SAM's intonation**, falling from about 99 to 73 Hz on "We are the Borg."

## Takes

Takes B-G were mixed in Python with a copy of the app's Collective output path (stereo cast,
consonant detail, gentle saturation) and resampled to compare with the 16 kHz reference.

| Take | Change | 1.2-2.5 kHz | 2.5-5 kHz | 5-8 kHz | Flatness | Verdict |
| --- | --- | --- | --- | --- | --- | --- |
| Reference | | -16 | -14 | -4 | 0.075 | |
| A | Seven SAM voices (site before) | -8 | -17 | -22 | 0.031 | Too distorted |
| B | Seven eSpeak male voices, flat at 99 Hz, detune within 3%, offsets within 12 ms | | | | | |
| C | B with two female voices an octave up | -15 | -19 | -33 | 0.003 | |
| D | C slower with a short room | | | | | |
| E | C plus two whispered voices | -8 | -11 | -29 | 0.024 | Closest by ear, wanted deeper |
| F | E with EQ matched to the reference | -14 | -8 | -11 | 0.09 | |
| G | F slower, word gaps, room and hum | -15 | -9 | -12 | 0.082 | |
| E-deep | E at 85 Hz | -8 | -12 | -29 | 0.023 | |
| E-deeper | E at 74 Hz with formants lowered 8% | -9 | -13 | -28 | 0.016 | Chosen. Shipped |

Band levels are in dB relative to 150-600 Hz for the loudest quarter of frames. Flatness is the
median spectral flatness of those frames (0 tonal, 1 noise). F and G measured closest to the
reference, but E-deeper sounded right. The app's render matches the E-deeper take within 0.3 dB.

## What shipped

Typed Collective speech goes through [borg.js](../../borg.js):

1. Nine voice definitions: eSpeak's American English voice plus the timbre of variants m1, m3, m4,
   m7, m8, f2, f4, whisper and whisperf. Pitch range, intonation, stress timing, echo, flutter and
   roughness are removed so the voices stay flat and in step. Formants 1-5 are lowered 8%.
2. Male voices sit at 79 Hz (measured 71-76 Hz), detuned by 0, ±1.5% and ±3%. Female voices sit an
   octave up, ±0.7%. Each pitch range is 5 Hz wide.
3. One eSpeak run speaks the line nine times, switching voices with SSML `<voice>` and separating
   them with 1.5 s breaks. The output is split at those breaks.
4. Every voice is stretched to the lead voice's length, delayed by 0-12 ms, panned and mixed to
   stereo. The lead voice is channel 0 of the cast buffer, so Dry Modulator and the consonant detail
   use it.
5. The Collective chain runs unchanged: gentle saturation, 10% clarity.

| Setting | Value | Notes |
| --- | --- | --- |
| `pitch` | 79 | Hz for the male voices; E used 105, E-deep 90 |
| `wpm` | 185 | Scaled by the speed slider; the default 0.89 gives 165 |
| `cast[].level` | 0.36-0.2 voiced, 0.6 and 0.48 whispered | Raise the whispers for more breath |
| formant scale | 0.92 | Baked into each `voice` string |

If eSpeak cannot load or is slow, typed speech uses the seven SAM voices as before.

## Pitfalls

- **SSML cannot select an eSpeak variant.** `<voice name="en-us+borg0">` ignores the variant and
  `<voice name="borg0">` fails with "Unknown phoneme table". Each member has to be a full voice
  file (with `language`, `phonemes` and `dictrules` lines) under `voices/`.
- **Variant files cannot be read before eSpeak starts.** Its data is mounted after `preRun`, so the
  voice definitions are written into `borg.js` instead of copied at run time.
- **Variants change timing.** Their `stressAdd` lines shift syllables by up to 50 ms between voices. Dropping them and stretching each voice to the lead keeps the unison tight.
- **Nine eSpeak starts per line is too heavy for phones.** Each start instantiated the 18 MB module of the time (1.3 MB since the English-only trim).
  Switching voices inside one SSML run needs one start per line.

## Next ideas

- A slower, deliberate delivery with pauses between phrases, as in the reference (take G).
- An optional ambience bed with the 98/121/527 Hz drone, off by default.
- A matching chorus for microphone and file input, with tighter pitch-shift detune.
