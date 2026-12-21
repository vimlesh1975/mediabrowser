import express from 'express';
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  getFfmpegStatus,
  getOrCreateThumbnail,
  initFfmpeg,
  probeMedia,
  streamTranscodedMedia,
} from './ffmpeg.js';
import { getMediaInfo } from './mediaTypes.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const DIST_DIR = path.join(ROOT_DIR, 'dist');

function resolvePort() {
  const portArgIndex = process.argv.indexOf('--port');
  if (portArgIndex !== -1 && process.argv[portArgIndex + 1]) {
    const parsed = Number(process.argv[portArgIndex + 1]);
    if (Number.isFinite(parsed) && parsed > 0) return parsed;
  }
  return Number(process.env.PORT) || 27000;
}

const PORT = resolvePort();
const app = express();

app.use(express.json());

const IGNORED_DIRS = new Set([
  '$recycle.bin',
  'system volume information',
  'config.msi',
  'recovery',
  'msocache',
]);

function isIgnoredDir(name) {
  if (!name) return true;
  if (name.startsWith('.')) return true;
  return IGNORED_DIRS.has(name.toLowerCase());
}

function normalizePathInput(input) {
  if (typeof input !== 'string' || !input.trim() || input.includes('\0')) {
    return null;
  }
  let p = input.trim();
  if (process.platform === 'win32' && /^[a-zA-Z]:$/.test(p)) {
    p += '\\';
  }
  return path.resolve(p);
}

function buildBreadcrumbs(targetPath) {
  const parsed = path.parse(targetPath);
  const crumbs = [];
  const root = parsed.root;
  if (root) {
    crumbs.push({
      name: root.replace(/[\\/]+$/, '') || root,
      path: root,
    });
  }
  const rest = targetPath.slice(root.length);
  if (rest) {
    const parts = rest.split(path.sep).filter(Boolean);
    let acc = root;
    for (const part of parts) {
      acc = path.join(acc, part);
      crumbs.push({ name: part, path: acc });
    }
  }
  return crumbs;
}

async function hasSubdirectories(dirPath) {
  try {
    const dir = await fsp.opendir(dirPath);
    for await (const entry of dir) {
      if (entry.isDirectory() && !isIgnoredDir(entry.name)) {
        await dir.close();
        return true;
      }
    }
    return false;
  } catch {
    return false;
  }
}

async function getWindowsDrives() {
  const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');
  const checks = await Promise.all(
    letters.map(async (letter) => {
      const drivePath = `${letter}:\\`;
      try {
        await fsp.access(drivePath, fs.constants.R_OK);
        return { name: `Local Disk (${letter}:)`, path: drivePath, kind: 'drive' };
      } catch {
        return null;
      }
    }),
  );
  return checks.filter(Boolean);
}

async function getQuickAccessFolders() {
  const home = os.homedir();
  const candidates = [
    { name: 'Pictures', path: path.join(home, 'Pictures'), icon: 'image' },
    { name: 'Videos', path: path.join(home, 'Videos'), icon: 'video' },
    { name: 'Music', path: path.join(home, 'Music'), icon: 'audio' },
    { name: 'Downloads', path: path.join(home, 'Downloads'), icon: 'download' },
    { name: 'Desktop', path: path.join(home, 'Desktop'), icon: 'desktop' },
    { name: 'Home', path: home, icon: 'home' },
  ];

  const results = await Promise.all(
    candidates.map(async (item) => {
      try {
        const st = await fsp.stat(item.path);
        return st.isDirectory() ? item : null;
      } catch {
        return null;
      }
    }),
  );
  return results.filter(Boolean);
}

// GET /api/roots - Quick access folders + system drives + ffmpeg capabilities
app.get('/api/roots', async (_req, res) => {
  try {
    const [quickAccess, drives] = await Promise.all([
      getQuickAccessFolders(),
      process.platform === 'win32'
        ? getWindowsDrives()
        : Promise.resolve([{ name: 'Root (/)', path: '/', kind: 'drive' }]),
    ]);

    const defaultPath =
      quickAccess.find((f) => f.name === 'Videos')?.path ||
      quickAccess.find((f) => f.name === 'Pictures')?.path ||
      quickAccess[0]?.path ||
      drives[0]?.path ||
      os.homedir();

    res.json({
      quickAccess,
      drives,
      defaultPath,
      capabilities: getFfmpegStatus(),
    });
  } catch (err) {
    res.status(500).json({ error: err.message || 'Failed to read system roots' });
  }
});

// GET /api/tree?path=... - Lazy-loaded child directories for folder tree
app.get('/api/tree', async (req, res) => {
  const targetPath = normalizePathInput(req.query.path);
  if (!targetPath) {
    return res.status(400).json({ error: 'Invalid path' });
  }

  try {
    const entries = await fsp.readdir(targetPath, { withFileTypes: true });
    const dirEntries = entries
      .filter((e) => e.isDirectory() && !isIgnoredDir(e.name))
      .sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' }));

    const children = await Promise.all(
      dirEntries.map(async (entry) => {
        const fullPath = path.join(targetPath, entry.name);
        const hasChildren = await hasSubdirectories(fullPath);
        return {
          name: entry.name,
          path: fullPath,
          hasChildren,
        };
      }),
    );

    res.json({ path: targetPath, children });
  } catch (err) {
    const code = err.code === 'ENOENT' ? 404 : err.code === 'EACCES' || err.code === 'EPERM' ? 403 : 500;
    res.status(code).json({ error: err.message || 'Failed to read directory tree' });
  }
});

// GET /api/browse?path=...&type=all|image|video|audio&sort=name|date|size&order=asc|desc&q=...
app.get('/api/browse', async (req, res) => {
  const targetPath = normalizePathInput(req.query.path);
  if (!targetPath) {
    return res.status(400).json({ error: 'Invalid path' });
  }

  const typeFilter = ['all', 'image', 'video', 'audio'].includes(req.query.type)
    ? req.query.type
    : 'all';
  const sortBy = ['name', 'date', 'size'].includes(req.query.sort) ? req.query.sort : 'name';
  const sortOrder = req.query.order === 'desc' ? 'desc' : 'asc';
  const searchQuery = typeof req.query.q === 'string' ? req.query.q.trim().toLowerCase() : '';

  try {
    const stat = await fsp.stat(targetPath);
    if (!stat.isDirectory()) {
      return res.status(400).json({ error: 'Path is not a directory' });
    }

    const entries = await fsp.readdir(targetPath, { withFileTypes: true });
    const folders = [];
    const allMediaFiles = [];

    await Promise.all(
      entries.map(async (entry) => {
        if (entry.name.startsWith('.')) return;
        const fullPath = path.join(targetPath, entry.name);

        if (entry.isDirectory()) {
          if (isIgnoredDir(entry.name)) return;
          try {
            const st = await fsp.stat(fullPath);
            folders.push({
              name: entry.name,
              path: fullPath,
              mtime: st.mtimeMs,
            });
          } catch {
            // Skip inaccessible directories
          }
          return;
        }

        if (entry.isFile()) {
          const media = getMediaInfo(entry.name);
          if (!media) return;
          try {
            const st = await fsp.stat(fullPath);
            allMediaFiles.push({
              name: entry.name,
              path: fullPath,
              size: st.size,
              mtime: st.mtimeMs,
              mediaType: media.mediaType,
              ext: media.ext,
              mimeType: media.mimeType,
              needsTranscode: Boolean(media.needsTranscode),
              needsThumbTranscode: Boolean(media.needsThumbTranscode),
            });
          } catch {
            // Skip unreadable files
          }
        }
      }),
    );

    const counts = {
      all: allMediaFiles.length,
      image: 0,
      video: 0,
      audio: 0,
    };
    for (const file of allMediaFiles) {
      counts[file.mediaType] += 1;
    }

    let filteredFolders = folders;
    let filteredFiles = allMediaFiles;

    if (searchQuery) {
      filteredFolders = filteredFolders.filter((f) => f.name.toLowerCase().includes(searchQuery));
      filteredFiles = filteredFiles.filter((f) => f.name.toLowerCase().includes(searchQuery));
    }

    if (typeFilter !== 'all') {
      filteredFiles = filteredFiles.filter((f) => f.mediaType === typeFilter);
    }

    const dirMultiplier = sortOrder === 'desc' ? -1 : 1;

    filteredFolders.sort((a, b) => {
      if (sortBy === 'date') return (a.mtime - b.mtime) * dirMultiplier;
      return a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' }) * dirMultiplier;
    });

    filteredFiles.sort((a, b) => {
      if (sortBy === 'size') return (a.size - b.size) * dirMultiplier;
      if (sortBy === 'date') return (a.mtime - b.mtime) * dirMultiplier;
      return a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' }) * dirMultiplier;
    });

    const parsed = path.parse(targetPath);
    const parentPath = targetPath === parsed.root ? null : path.dirname(targetPath);

    res.json({
      currentPath: targetPath,
      parentPath,
      breadcrumbs: buildBreadcrumbs(targetPath),
      folders: filteredFolders,
      files: filteredFiles,
      counts,
    });
  } catch (err) {
    const code = err.code === 'ENOENT' ? 404 : err.code === 'EACCES' || err.code === 'EPERM' ? 403 : 500;
    res.status(code).json({ error: err.message || 'Failed to browse directory' });
  }
});

// GET /api/info?path=... - Detailed file info + FFprobe metadata (codecs, resolution, fps, duration, timecode)
app.get('/api/info', async (req, res) => {
  const targetPath = normalizePathInput(req.query.path);
  if (!targetPath) {
    return res.status(400).json({ error: 'Invalid path' });
  }

  const media = getMediaInfo(targetPath);
  if (!media) {
    return res.status(403).json({ error: 'Unsupported media type' });
  }

  try {
    const stat = await fsp.stat(targetPath);
    if (!stat.isFile()) {
      return res.status(404).json({ error: 'File not found' });
    }

    const probe = await probeMedia(targetPath, stat);

    res.json({
      name: path.basename(targetPath),
      path: targetPath,
      directory: path.dirname(targetPath),
      size: stat.size,
      mtime: stat.mtimeMs,
      birthtime: stat.birthtimeMs,
      mediaType: media.mediaType,
      ext: media.ext,
      mimeType: media.mimeType,
      needsTranscode: probe ? probe.needsTranscode : Boolean(media.needsTranscode),
      probe,
    });
  } catch (err) {
    const code = err.code === 'ENOENT' ? 404 : err.code === 'EACCES' || err.code === 'EPERM' ? 403 : 500;
    res.status(code).json({ error: err.message || 'Failed to inspect file' });
  }
});

// GET /api/thumb?path=... - Cached JPEG thumbnail via FFmpeg for videos & non-native images (MXF/P2/ProRes/XDCAM/TIFF)
app.get('/api/thumb', async (req, res) => {
  const targetPath = normalizePathInput(req.query.path);
  if (!targetPath) {
    return res.status(400).json({ error: 'Invalid path' });
  }

  const media = getMediaInfo(targetPath);
  if (!media || media.mediaType === 'audio') {
    return res.status(404).json({ error: 'No thumbnail available' });
  }

  try {
    const stat = await fsp.stat(targetPath);
    if (!stat.isFile()) {
      return res.status(404).json({ error: 'File not found' });
    }

    // Native browser images can be streamed directly
    if (media.mediaType === 'image' && !media.needsThumbTranscode) {
      res.setHeader('Content-Type', media.mimeType);
      res.setHeader('Cache-Control', 'public, max-age=3600');
      fs.createReadStream(targetPath).pipe(res);
      return;
    }

    const thumbPath = await getOrCreateThumbnail(targetPath, stat, media.mediaType === 'image');
    res.setHeader('Content-Type', 'image/jpeg');
    res.setHeader('Cache-Control', 'public, max-age=86400');
    fs.createReadStream(thumbPath).pipe(res);
  } catch (err) {
    res.status(500).json({ error: err.message || 'Failed to generate thumbnail' });
  }
});

// GET /api/transcode?path=...&t=0 - On-the-fly FFmpeg transcode for P2/MXF, ProRes, XDCAM with instant seeking
app.get('/api/transcode', async (req, res) => {
  const targetPath = normalizePathInput(req.query.path);
  if (!targetPath) {
    return res.status(400).json({ error: 'Invalid path' });
  }

  const media = getMediaInfo(targetPath);
  if (!media || (media.mediaType !== 'video' && media.mediaType !== 'audio')) {
    return res.status(403).json({ error: 'Unsupported media type for transcode' });
  }

  try {
    const stat = await fsp.stat(targetPath);
    if (!stat.isFile()) {
      return res.status(404).json({ error: 'File not found' });
    }

    const startTime = Number(req.query.t) || 0;
    await streamTranscodedMedia(targetPath, media.mediaType, startTime, req, res);
  } catch (err) {
    const code = err.code === 'ENOENT' ? 404 : err.code === 'EACCES' || err.code === 'EPERM' ? 403 : 500;
    res.status(code).json({ error: err.message || 'Failed to transcode media' });
  }
});

// GET /api/media?path=... - Stream native media file with HTTP Range support (native seeking)
app.get('/api/media', async (req, res) => {
  const targetPath = normalizePathInput(req.query.path);
  if (!targetPath) {
    return res.status(400).json({ error: 'Invalid path' });
  }

  const media = getMediaInfo(targetPath);
  if (!media) {
    return res.status(403).json({ error: 'Unsupported media type' });
  }

  try {
    const stat = await fsp.stat(targetPath);
    if (!stat.isFile()) {
      return res.status(404).json({ error: 'File not found' });
    }

    const fileSize = stat.size;
    const range = req.headers.range;

    res.setHeader('Content-Type', media.mimeType);
    res.setHeader('Accept-Ranges', 'bytes');
    res.setHeader('Cache-Control', 'public, max-age=3600');

    if (req.query.download === '1' || req.query.download === 'true') {
      const filename = path.basename(targetPath);
      const safeAscii = filename.replace(/["\\]/g, '_');
      res.setHeader(
        'Content-Disposition',
        `attachment; filename="${safeAscii}"; filename*=UTF-8''${encodeURIComponent(filename)}`,
      );
    }

    if (range) {
      const match = /^bytes=(\d*)-(\d*)$/.exec(range);
      if (!match) {
        return res.status(416).set('Content-Range', `bytes */${fileSize}`).end();
      }
      const start = match[1] ? parseInt(match[1], 10) : 0;
      const end = match[2] ? Math.min(parseInt(match[2], 10), fileSize - 1) : fileSize - 1;

      if (Number.isNaN(start) || Number.isNaN(end) || start > end || start >= fileSize) {
        return res.status(416).set('Content-Range', `bytes */${fileSize}`).end();
      }

      const chunkSize = end - start + 1;
      res.status(206);
      res.setHeader('Content-Range', `bytes ${start}-${end}/${fileSize}`);
      res.setHeader('Content-Length', chunkSize);

      const stream = fs.createReadStream(targetPath, { start, end });
      stream.on('error', () => {
        if (!res.headersSent) res.status(500).end();
      });
      stream.pipe(res);
    } else {
      res.setHeader('Content-Length', fileSize);
      const stream = fs.createReadStream(targetPath);
      stream.on('error', () => {
        if (!res.headersSent) res.status(500).end();
      });
      stream.pipe(res);
    }
  } catch (err) {
    const code = err.code === 'ENOENT' ? 404 : err.code === 'EACCES' || err.code === 'EPERM' ? 403 : 500;
    res.status(code).json({ error: err.message || 'Failed to stream media file' });
  }
});

const httpServer = http.createServer(app);

// In production, serve built dist/; in development, mount Vite middleware (HMR) on the same port
if (process.env.NODE_ENV === 'production' && fs.existsSync(DIST_DIR)) {
  app.use(express.static(DIST_DIR));
  app.get('/{*splat}', (_req, res) => {
    res.sendFile(path.join(DIST_DIR, 'index.html'));
  });
} else {
  const { createServer: createViteServer } = await import('vite');
  const vite = await createViteServer({
    root: ROOT_DIR,
    server: {
      middlewareMode: true,
      hmr: { server: httpServer },
    },
    appType: 'spa',
  });
  app.use(vite.middlewares);
}

await initFfmpeg();
const status = getFfmpegStatus();

httpServer.listen(PORT, '0.0.0.0', () => {
  console.log(`Media Browser listening on http://0.0.0.0:${PORT} (${process.env.NODE_ENV === 'production' ? 'production' : 'dev + HMR'})`);
  console.log(
    `FFmpeg: ${status.ffmpegAvailable ? 'ready' : 'unavailable'} | FFprobe: ${status.ffprobeAvailable ? 'ready' : 'unavailable'}`,
  );
});
