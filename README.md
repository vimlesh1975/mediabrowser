# Media Browser

A fast local web-based Media Browser with folder tree navigation, grid & list gallery views, broadcast format support (**P2 / MXF**, **Apple ProRes**, **Sony XDCAM**, **MTS/M2TS**, plus all standard images, video, and audio), FFmpeg thumbnails, seekable playback, and a **File Info** inspector.

## Features

- **Folder Tree & Quick Access**: Browse system drives and user media folders with lazy-loaded subfolders and editable breadcrumbs.
- **Grid & List Gallery Views**: Adjustable thumbnail sizes, search, type filter (`All`, `Images`, `Videos`, `Audio` — no PDFs/documents), and sorting by name, date, or size.
- **Broadcast & Pro Format Compatibility**:
  - Supports **P2 (MXF)**, **Apple ProRes (MOV/MXF)**, **XDCAM / XDCAM EX (MXF/MP4/MPEG-2)**, **AVCHD (MTS/M2TS)**, **MKV**, **AVI**, **DV**, **TIFF/TGA/DPX**, and all standard image/video/audio formats.
  - Automatic cached **FFmpeg** thumbnail generation for all video and broadcast formats.
  - Automatic codec detection via **FFprobe**: plays browser-native formats directly with HTTP Range seeking (`206 Partial Content`), and transparently live-transcodes broadcast/non-native formats with **instant FFmpeg seeking**.
- **File Info Inspector**: Displays container format, broadcast format detection, duration, overall bitrate, video codec/profile/resolution/fps/pixel format/color space, audio channels/sample rate/tracks, and container metadata tags (e.g. timecode, reel).

## Running Locally (Port 27000)

```bash
npm install
npm run dev
```

Open [http://localhost:27000](http://localhost:27000).

### Production Build

```bash
npm run build
npm start
```

Serves both the API and built frontend on [http://localhost:27000](http://localhost:27000).

### Running with PM2 (Dev Auto-Update Mode)

PM2 runs both the Vite dev server (port **27000**, with instant HMR for `src/` changes) and the API server (`mediabrowser-api` on port `27001`, watching `server/` for automatic restarts):

```bash
npm run pm2:start
```

Other PM2 helper scripts:
- `npm run pm2:restart` — Restart both PM2 processes
- `npm run pm2:stop` — Stop both PM2 processes
- `npm run pm2:logs` — Tail logs for both processes

