# Matching challenges

A matching challenge takes one voice from the bank and brings it closer to the sound that inspired it.
Each challenge has a folder with its findings, so the next one starts from what worked last time.

| Challenge | Voice | Status | Folder |
| --- | --- | --- | --- |
| Dalek delivery | Exterminator | Done: staccato British speech through eSpeak NG, live on the site | [dalek](dalek/README.md) |
| Borg chorus | The Collective | Done: deep, flat, breathy eSpeak chorus, live on the site | [borg](borg/README.md) |

The other eight voices have not been challenged yet.

## How to run a challenge

1. **Describe the target in plain words.** Note what a listener hears before thinking about settings.
   Include rhythm, pitch movement, accent, intensity and what bad imitations get wrong. The Dalek
   description was "an angry staccato that holds through phrases; bad ones lift at the end".
2. **Research the original.** Find out how the sound was made: the hardware, the actor's delivery
   and the accent. For the Daleks the effect was only part of the sound; the delivery mattered as
   much as the ring modulator.
3. **Measure the current voice.** Render a fixed set of test lines and run them through the
   analyzer (below). Write the numbers down. They show which part is wrong: rhythm, pitch, loudness
   or tone.
4. **Separate the speech from the effect.** Render with `--dry` to hear and measure what the speech
   engine produces before the effect. The Dalek problem was in the speech (SAM's sing-song
   intonation and joined syllables), not in the ring modulator.
5. **Make several labelled takes.** Change one thing per take and keep the same test lines and
   effect. Send the listener a small set (three is enough) with a one-line description of each.
6. **Let a person choose by ear.** Numbers say whether a change happened, not whether it sounds
   right. Ask which take is closest and what to push further.
7. **Build the winner into the app.** Keep a fallback so the voice still works when a new engine
   cannot load. Check that the other voices render the same as before.
8. **Write the findings up here.** Record the target description, measurements, takes, the choice
   and anything that went wrong.

Use the same test lines in every round so takes stay comparable. Do not commit copyrighted reference
clips; describe them, or link to where they can be heard. A reference clip is still the most useful
input: the Borg recording showed a breathy, whispered layer that no description had mentioned.

## Tools

Both tools run from the repository root. Their output is for comparing takes, not for judging them.

### Render lines through the app

[tools/render-lines.cjs](tools/render-lines.cjs) loads the real page in headless Chromium and renders
through the same code the site uses. It needs Node.js and Playwright
(`npm i -D playwright && npx playwright install chromium`).

```
node matching-challenges/tools/render-lines.cjs --voice 3 --out takes/today "Exterminate!" "Daleks are supreme!"
node matching-challenges/tools/render-lines.cjs --voice 3 --dry --out takes/dry "Exterminate!"
node matching-challenges/tools/render-lines.cjs --voice 3 --out takes/mine --file my-take.wav
```

`--voice` is the position in the voice bank, counting from 0: 0 Centurion, 1 Imperious Leader,
2 Heavy Buzz, 3 Exterminator, 4 The Collective, 5 Cyber Legion, 6 Signal Commander, 7 War Computer,
8 Deep Machine, 9 Phantom Signal. `--dry` saves the speech before the effect. `--file` processes a
recording instead of typed text. `--sam path/to/samjs.min.js` serves SAM locally when the CDN cannot
be reached. Write takes to `takes/`, which git ignores, or outside the repository.

The same voice and text can differ by one bit between renders. Compare takes by ear and by the
analyzer, not by file comparison.

### Analyze takes

[tools/analyze.py](tools/analyze.py) needs Python 3 and numpy.

```
python matching-challenges/tools/analyze.py takes/today-*.wav
python matching-challenges/tools/analyze.py --pitch takes/dry-1.wav
```

```
takes/today-1.wav  dur=1.00s  gap%=5  first25%=-5.8dB  last25%=-3.8dB
  |%@@##%@@@#  +#%@@@@@**%%@@@=+#%@@@@@%#@%|
```

- The bar shows loudness every 25 ms, from a space (silent) to `@` (loudest). Gaps show the rhythm.
- `gap%` is the share of the line more than 24 dB below its peak. Joined speech gives 2-5%; clear
  staccato gives 15-35% before the effect. Effects with delays, such as pitch shifting, fill some gaps.
- `first25%` and `last25%` compare the loudness of the start and end. A large drop means the line
  trails off.
- `--pitch` prints the pitch every 30 ms in Hz (`.` silent, `?` unvoiced). Use it on `--dry` takes:
  ring modulation and vocoding remove the fundamental, so processed takes give unreliable pitch.
  Occasional values near half or double the rest are tracking errors, not real jumps.
