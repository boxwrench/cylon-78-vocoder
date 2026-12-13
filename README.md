# Cylon-78 Vocoder

[Open the voice workbench](https://boxwrench.github.io/cylon-78-vocoder/)

Turn typed speech, an audio file, or microphone input into a robotic voice in your browser.

1. Start with a sample phrase and press play.
2. Switch between dry and vocoded audio to hear the effect. Try a preset or adjust the controls.
3. Export a WAV, or use the video section to pair the audio with an image and export an MP4.

Microphone input requires browser permission. MP4 export depends on browser codec support. The page loads Tailwind CSS, SAM, Mediabunny, and Google Fonts over the internet.

## Run locally

From the repository directory, run `python3 -m http.server 8000 --bind 127.0.0.1` and open http://localhost:8000/ in a recent desktop browser. No build step is required.
