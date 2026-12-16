# Cylon-78 Vocoder

[Open the voice workbench](https://boxwrench.github.io/cylon-78-vocoder/)

Turn typed speech, an audio file, or microphone input into a robotic voice in your browser.

1. Start with a sample phrase and press play.
2. Switch between **Dry Modulator** and **Processed** audio to hear the effect. Try a preset or adjust the controls.
3. Export a WAV, or use the video section to pair the audio with an image and export an MP4.

Microphone input requires browser permission. MP4 export depends on browser codec support. The page loads Tailwind CSS, SAM, Mediabunny, and Google Fonts over the internet. Exterminator and The Collective use the bundled eSpeak NG engine for typed speech, a 1.3 MB download that starts when you select either voice. If it is not ready within 4 seconds of pressing play, that line uses SAM and later lines use eSpeak.

## Install as an app

The workbench installs on phones, tablets and computers as an app with its own icon and works offline afterwards.

- **iPhone and iPad:** open the site in Safari, tap **Share**, then **Add to Home Screen**. The **INSTALL** button in the header shows these steps.
- **Android and desktop Chrome or Edge:** tap **INSTALL** in the header, or **Install app** in the browser menu.

The first visit stores the page, both eSpeak voices, Tailwind and SAM for offline use. Video export libraries and fonts are stored the first time you use them. [sw.js](sw.js) handles the offline copy: change `VERSION` in it whenever a deploy changes a stored file, so installed apps pick up the new version.

## Run locally

From the repository directory, run `python3 -m http.server 8000 --bind 127.0.0.1` and open http://localhost:8000/ in a recent desktop browser. No build step is required.

## Voice bank and inspirations

Cylon-78 is an unofficial fan project. These browser effects are original interpretations of sounds from science fiction. The names below credit creative influences. The project is independent of the creators and rights holders.

| Preset | Inspiration | Processing |
| --- | --- | --- |
| Centurion, Imperious Leader, Heavy Buzz | The Cylons of *Battlestar Galactica* (1978) | Original three sawtooth vocoder settings |
| Exterminator | The Daleks in *Doctor Who* | Staccato British speech, pitch raised by 60%, nasal resonance and ring modulation |
| The Collective | The Borg in *Star Trek* | A deep, flat chorus of seven voices and two whispers in close unison, with stereo spread |
| Cyber Legion | Cybermen in *Doctor Who* | Triangle ring modulation, radio resonance and vocoder |
| Signal Commander | Soundwave in *Transformers* | A second oscillator tuned a fifth above the first |
| War Computer | WOPR in *WarGames* (1983) | Quantized speech and band-pass filtering |
| Deep Machine | Classic sci-fi supercomputers | Speech-driven subharmonic bass and industrial resonance |
| Phantom Signal | Paranormal radio | Noise-based whisper, reversed reverb and echo with 240 ms of monitoring delay |

Select a voice and play a soundboard pad to audition it. Pads replace the text in the editor. Pad edits last for the session. **Save** stores the selected effect and four tuning settings in this browser. The downloadable Python script supports the original vocoder only.

## Video scenes

In **Video studio**, choose **Follow voice** to select a scene automatically, or pick a scene to keep it across voice changes. The eight scenes share four original AI-generated prop images. Canvas draws the moving visor, optics, network, spectrum, radar and dial effects. Upload your own image for a custom scanner. Use **Load scene** to return to the selected demo.

Use GitHub Pages or the local server described above for MP4 export. Opening the HTML as a local file can block the browser from encoding the artwork.

The Collective uses pitch-shifted layers for microphone and file input. Typed speech uses nine eSpeak NG voices in close unison: five male voices at a level 79 Hz, two female voices an octave up and two whispered voices, detuned by up to 3% and spread across the stereo field. The settings are in [borg.js](borg.js). If eSpeak cannot load, typed speech uses seven SAM configurations. Dry Modulator plays the lead voice alone. Processed Collective WAVs are stereo.

## Animated GIF to MP4

1. In **Video studio**, drop an animated GIF onto the image box or preview. The preview shows the frame count and loop length.
2. Type a narration or choose a soundtrack, then use **Preview Sync** to play from the beginning.
3. Select **Export MP4**. The animation repeats through the soundtrack. The last loop ends with the audio. Use **Load scene** to switch back to a built-in demo.

GIFs play without the helmet scanner. Subtitles still work. The browser samples the GIF timeline at the video frame rate, so very short frames may be skipped. Delays below 20 ms use a 100 ms fallback. Transparency appears over a dark background. The browser processes the file locally using [omggif 1.0.10](https://github.com/deanm/omggif), bundled with its license in [vendor/omggif.js](vendor/omggif.js). The separate Python script still uses static images.

## Reference Lab

Exterminator defaults to a 33 Hz ring, 60% clarity, 1.6× pitch and 1150 Hz resonance. Choose **Exterminator Classic** in Reference Lab for the original sound. Select Exterminator again to restore the refined voice.

Typed Exterminator speech uses [eSpeak NG](https://github.com/espeak-ng/espeak-ng) in a British Received Pronunciation voice instead of SAM. Each syllable is spoken separately at a level 141 Hz with equal loudness, a short rise in pitch on each syllable, light distortion and 70 ms gaps. The pitch stays level instead of lifting or falling at the end of a phrase. The speed slider scales the 215 words per minute default. If eSpeak cannot load, for example when the page is opened as a local file, SAM speaks the same staccato delivery. Microphone and file input keep your own delivery. The settings are in `dalekStyle` in [dalek.js](dalek.js).

Select a voice, then type the same words as the reference or load a recording of yourself saying them in the file tab. Open **Reference Lab** under the voice bank and select a short, clean reference clip. WAV and MP3 are good choices. Video works only when the browser can decode its audio. Processing stays local.

**Match reference** compares up to six seconds from the start of each clip. It tests carrier and clarity settings, with pitch and resonance variations for Exterminator and clarity alone for The Collective. Exterminator scans carrier settings from 40 to 110 Hz (20 to 55 Hz ring modulation) and clarity up to 75%. A second pass checks nearby settings around the closest result, including the current voice. The plots show time from left to right and frequency from 100 Hz to 8 kHz from bottom to top. Brighter areas have more energy.

Compare **Current** with the five ranked alternatives using the level-matched A/B buttons. The score measures the average spectral shape across the clip. A lower difference can reflect the speaker, music or recording quality as well as the effect. Listen before choosing **Apply selection**, then **Save** to keep it in this browser. Rerun the comparison after changing the source.

## Matching challenges

[matching-challenges](matching-challenges/README.md) records how voices are tuned towards their inspirations: a step-by-step method, render and analysis tools, and a write-up per challenge, starting with the [Dalek delivery](matching-challenges/dalek/README.md).

## Roadmap

Ideas for future updates, in no fixed order.

- **Media inputs** — animated WebP and MP4/WebM backgrounds with replacement audio.
- **Playback** — speed control, reverse, ping-pong, repeat counts, hold the final frame or fit one cycle to the narration.
- **Visual effects** — optional scanner over GIFs and audio-reactive motion controls.
- **Voice tools** — customizable effects chains, musical MIDI vocoding and a multi-voice dialogue sequencer.
- **Sharing** — shareable preset links and batch exports.

## License

Cylon-78 is released under the [GNU General Public License v3.0](LICENSE) because it bundles eSpeak NG, which uses that license. You can use, change and share it, including your changes, under the same terms. [vendor/espeak-ng](vendor/espeak-ng) holds the eSpeak NG build, trimmed to English, with its license and the script that trimmed it. omggif keeps its own license in [vendor/omggif.js](vendor/omggif.js).
