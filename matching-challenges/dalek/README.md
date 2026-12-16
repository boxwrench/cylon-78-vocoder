# Dalek delivery (Exterminator)

**Status:** done for typed speech, live since commit `f31ef5c`. Microphone and file input keep the
speaker's own delivery.

Listen: [before (SAM)](audio/before-sam.wav) and [after (eSpeak NG, RP)](audio/after-espeak-rp.wav).
Both files hold the four test lines in order, through the same Exterminator effect.

## Target

In the listener's words: an angry staccato that keeps its intensity through a phrase. The pitch
should not lift at the end of a phrase, which is what weak imitations do. The accent is British.

Research notes:

- The voice is British. Peter Hawkins and David Graham voiced the Daleks in the 1960s and Nicholas
  Briggs has voiced them since 2005. The accent underneath is southern English, close to Received
  Pronunciation, so "exterminate" has no "r" sound.
- The effect is a ring modulator; Briggs uses a Moog Moogerfooger MF-102. Tutorials use a sine
  carrier in roughly the 20-80 Hz range. Sources agree that the effect alone is not enough and the
  performance carries much of the sound.
- Sources: [Secrets of the voice of the Daleks](https://www.synthtopia.com/content/2020/12/22/secrets-of-the-voice-of-the-daleks/),
  [Dalek voice with a ring modulator](https://www.synthtopia.com/content/2024/02/15/how-make-your-voice-sound-like-a-dalek-using-a-ring-modulator/),
  [Den of Geek interview with Nick Briggs](https://www.denofgeek.com/tv/doctor-who/19325/the-den-of-geek-interview-nick-briggs-voice-of-the-daleks).

## Test lines

```
Exterminate!
You will be exterminated!
Daleks are supreme! | Obey! Obey!
The Doctor is the enemy of the Daleks!
```

## What was wrong

The effect chain was not the problem. The speech going into it was:

- **SAM's intonation is sing-song.** It raises pitch on stressed vowels and moves the pitch with each
  vowel's formant. A `.` or `!` adds a falling slide over the last 30 frames; `?` adds a rise.
  "Exterminate!" measured about 100 Hz with a fall to 81 Hz at the end.
- **SAM joins every syllable.** The baseline lines were only about 2% gaps.
- **SAM is American.** Its "exTERminate" is rhotic.

## Takes

Every take used the four test lines and the unchanged Exterminator effect.

| Take | Change | Measured | Verdict |
| --- | --- | --- | --- |
| A | Baseline, SAM | gap% 2-4 (one line 23% from its phrase pause) | Intonation all off |
| B | SAM one syllable at a time, `singmode` (no formant pitch), no punctuation, equal loudness, 65/110 ms gaps | gap% 16-31 | Better rhythm; still SAM |
| C | eSpeak NG `en-gb`, pitch range 0, hand-split syllables, 175 wpm | dry pitch level at about 115 Hz | "Interesting", should be faster |
| C2 | C at 205 wpm | | |
| D | Custom eSpeak voice (brighter, rougher, harder consonants), 215 wpm, 139 Hz, tanh strain x3 with a gate | | Preferred |
| E | D at 225 wpm, 158 Hz, strain x6 | | Good, slightly too much |
| F | D in the RP voice (`en-gb-x-rp`), automatic syllables, 12% pitch bark per syllable, 70 ms gaps | dry: level 137-141 Hz with each syllable barking from about 148 Hz; dry gap% 15-26 on the lines measured | "Much better than where we started". Shipped |

## What shipped

Typed Exterminator speech goes through [dalek.js](../../dalek.js):

1. eSpeak NG converts the text to phonemes (`-x --sep=_`, voice `en-gb-x-rp`).
2. The phonemes are split into syllables: each vowel starts a new syllable and takes one consonant
   before it, or two for a stop or fricative followed by l, r, w or j. Linking `r-` is dropped.
3. Every syllable gets primary stress and becomes its own eSpeak word, so the word gap option `-g`
   sets the gap between syllables. `_` separates words and `_:_:` separates phrases.
4. A custom voice variant holds the pitch between 141 and 146 Hz and adds the brighter, rougher tone.
5. The output is gated, each syllable is normalised to the same level, strained with `tanh`, and
   read slightly faster at its start, so its pitch starts about 12% higher and settles over about 50 ms.
6. The Exterminator effect (1.6x pitch, 1150 Hz nasal peak, 33 Hz ring) runs unchanged.

All settings live in `dalekStyle`:

| Setting | Value | Notes |
| --- | --- | --- |
| `voice` | `en-gb-x-rp` | `en-gb` also works |
| `pitch` | 141 | Hz before the 1.6x pitch raise; E used about 158 |
| `wpm` | 215 | Scaled by the speed slider; E used 225 |
| `syllableGap` | 7 | `-g` units of 10 ms; 4 was too joined |
| `drive` | 3 | Strain; E used 6 |
| `bark` / `barkTime` | .12 / .05 | Size and settle time of the per-syllable pitch rise |

If eSpeak cannot load, SAM speaks the same staccato delivery (`dalekDelivery` in `studio.js`).

## Pitfalls

- **eSpeak phoneme input and SSML do not mix.** After a `[[phonemes]]` block in SSML mode, eSpeak
  reads the remaining tags aloud ("break time forty ms"). Pauses use `-g` and `_` phonemes instead.
- **eSpeak crashes on narrow pitch ranges.** In the voice file, `pitch 139 1`, `139 10` and `139 20`
  produce no audio; `pitch 141 146` works. Without SSML, `<prosody range="0">` is not available, so
  the narrow voice range keeps the pitch level.
- **The browser build is large.** The npm wasm is 18 MB (9 MB compressed) because it holds every
  language. It is now trimmed to English (1.3 MB) with `vendor/espeak-ng/trim-languages.py`, loads only
  when an eSpeak voice is selected, and the compiled module is reused.
- **Speech engines are asynchronous, the app was not.** Every caller awaits `speechReady()` before
  synthesizing, and the rendered syllables are cached by text and speed.
- **Do not wait for a download before starting audio.** Mobile browsers only start sound inside the
  tap that asked for it. Playback creates the audio context first, waits at most 4 seconds for
  eSpeak, then falls back to SAM for that line while eSpeak finishes in the background. Selecting
  the voice starts the download early, and each line is rendered once even when several callers
  ask for it.
- **The effect blurs short gaps.** The pitch shifter uses a 60 ms window, so 70 ms gaps arrive as
  dips 10-15 dB down rather than silence.
- **Bump the script version in `index.html`** (`studio.js?v=`) when changing scripts, or browsers can
  pair a new page with an old cached script.
- **Licence:** eSpeak NG is GPL-3.0, so the project is now GPL-3.0.

## Next ideas

- Harder cuts between syllables: a shorter pitch-shift window for the Exterminator only.
- A staccato chopper for microphone and file input that finds syllables by energy and gates between
  them.
- Push towards take E (higher, faster, more strain) for shouted lines, maybe triggered by `!`.
- Stretch and raise the last syllable of a shouted command ("exterminAAATE"), without letting the
  phrase lift.
