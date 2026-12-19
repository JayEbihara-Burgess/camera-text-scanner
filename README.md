# Camera Text Scanner

A single-page web app that opens your phone's camera, transcribes any words, numbers or symbols it sees, and **solves any equation in view**. Text recognition runs entirely in the browser with [Tesseract.js](https://github.com/naptha/tesseract.js), so images never leave the device.

## Features

- **Gemini auto-answer (hands-free)**: paste a free Gemini API key once ([aistudio.google.com/apikey](https://aistudio.google.com/apikey)) then tap the picture once. Auto-answer and read-aloud are on by default. The app watches the camera every 0.3 s, and whenever a new question appears and the picture settles, it sends a small picture to Gemini Flash-Lite (thinking off) to read the question, works the answer out on the device and reads it aloud, typically within 1–3 seconds. The status shows each request and how long it took. Repeats of the same question are ignored. The key stays in your browser and is only sent to Google.

- **Auto-scan starts as soon as the camera opens**, re-reading every 2 seconds; the answer updates (with a buzz) only when a new equation appears
- **Equation solving** (`solver.js`, using math.js):
  - arithmetic: `12 × 7 =`, `3 + 4 × 2`, `√16 + 2 =`
  - checking: `2 + 3 = 6` → ✗ not quite — 2 + 3 = 5
  - one unknown: `3x + 4 = 19`, `x² − 5x + 6 = 0`, `2^x = 32`, `4y − 7 = 2y + 1`
- **Maths mode** limits recognition to maths characters for better accuracy
- Rear camera by default, with a **Flip camera** button
- **Scan** button for a one-off read; **Auto-scan** can be switched off
- **Full camera view**: the preview takes the camera's own shape (normally 4:3), so you see everything the camera sees, with nothing cropped off
- **Adjustable scan box**: drag it to move it, drag a corner to resize it; it's remembered next time. **Reset box** puts it back, and unticking **Scan inside box only** reads the whole picture
- **iPad support**: camera beside the answers in landscape, a larger camera in portrait, and the layout adjusts when you rotate. Works in Safari (iPadOS 14.3+) and can be added to the Home Screen
- **Numbers only** mode for meter readings, codes, prices and so on
- Copy / Share the result, plus a list of your last 10 scans
- Greyscale + contrast boost before recognition for better accuracy

## Running it

Browsers only allow camera access on **HTTPS** (or `localhost`), so opening `index.html` straight from your files won't work on a phone.

**Option 1 – GitHub Pages (easiest for phone use)**
1. Make the repo public (Settings → General → Danger Zone → Change visibility), or use a paid plan that allows Pages on private repos.
2. Settings → Pages → Source: *Deploy from a branch* → `main` / root → Save.
3. Open `https://<your-username>.github.io/camera-text-scanner/` on your phone.

**Option 2 – Local**
```bash
npx serve .
# or
python3 -m http.server 8000
```
Then open `http://localhost:8000` on the same computer. To test on a phone locally you'll need an HTTPS tunnel (e.g. `npx localtunnel --port 8000`).

## Notes

- The first scan downloads the English language model (~10 MB); after that it's cached.
- Best results: good light, hold steady, and fill the box with the text.
- Handwriting is hit-and-miss; printed text works well.
- Only one unknown per equation (no simultaneous equations). Because OCR often reads a superscript `x²` as `x2` or `x*2`, a letter followed directly by a digit is treated as a power.
