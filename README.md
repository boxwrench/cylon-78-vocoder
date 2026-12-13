# Cylon-78 Vocoder

[Open the voice workbench](https://boxwrench.github.io/cylon-78-vocoder/)

Turn typed speech, an audio file, or microphone input into a robotic voice in your browser.

1. Start with a sample phrase and press play.
2. Switch between dry and vocoded audio to hear the effect. Try a preset or adjust the controls.
3. Export a WAV, or use the video section to pair the audio with an image and export an MP4.

Microphone input requires browser permission. MP4 export depends on browser codec support. The page loads Tailwind CSS, SAM, Mediabunny, and Google Fonts over the internet.

## Run locally

From the repository directory, run `python3 -m http.server 8000 --bind 127.0.0.1` and open http://localhost:8000/ in a recent desktop browser. No build step is required.

## Voice bank and inspirations

Cylon-78 is an unofficial fan project. These browser effects are original interpretations of sounds from science fiction. The names below credit creative influences. The project is independent of the creators and rights holders.

| Preset | Inspiration | Processing |
| --- | --- | --- |
| Centurion, Imperious Leader, Heavy Buzz | The Cylons of *Battlestar Galactica* (1978) | Original three sawtooth vocoder settings |
| Exterminator | The Daleks in *Doctor Who* | Ring modulation and saturation |
| The Collective | The Borg in *Star Trek* | Delayed layers of speech and vocoder output |
| Dark Lord | Darth Vader in *Star Wars* | Low carrier and resonant filtering |
| Signal Commander | Soundwave in *Transformers* | A second oscillator tuned a fifth above the first |
| War Computer | WOPR in *WarGames* (1983) | Quantized speech and band-pass filtering |

Select a voice and play a soundboard pad to audition it. Pads replace the text in the editor. Pad edits last for the session. **Save** stores the selected effect and four tuning settings in this browser. The downloadable Python script supports the original vocoder only.
