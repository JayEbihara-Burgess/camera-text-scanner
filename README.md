# Camera Text Scanner

A single-page web app that opens your phone's camera and transcribes any words, numbers or symbols it sees. Text recognition runs entirely in the browser with [Tesseract.js](https://github.com/naptha/tesseract.js), so images never leave the device.

## Features

- Rear camera by default, with a **Flip camera** button
- **Scan** button for a one-off read, or **Live** mode that re-reads every 1.5 seconds
- **Scan inside box only** to focus on one line or label (turn off to read the whole view)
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
