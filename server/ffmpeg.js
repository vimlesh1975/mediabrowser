import { execFile, spawn } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';
import {
  ALWAYS_TRANSCODE_AUDIO_EXTS,
  ALWAYS_TRANSCODE_VIDEO_EXTS,
  BROWSER_NATIVE_AUDIO_CODECS,
  BROWSER_NATIVE_VIDEO_CODECS,
} from './mediaTypes.js';

const execFileAsync = promisify(execFile);

let ffmpegPath = null;
let ffprobePath = null;
let initialized = false;

const THUMB_CACHE_DIR = path.join(os.tmpdir(), 'mediabrowser-thumbs');
const probeCache = new Map();
const PROBE_CACHE_MAX = 500;
const inflightThumbs = new Map();

export async function initFfmpeg() {
  if (initialized) return { ffmpegPath, ffprobePath };
  initialized = true;

  try {
    const mod = await import('ffmpeg-static');
    const candidate = mod.default || mod;
    if (typeof candidate === 'string' && fs.existsSync(candidate)) {
      ffmpegPath = candidate;
    }
  } catch {
    // fallback to system PATH
  }

  try {
    const mod = await import('ffprobe-static');
    const candidate = mod.default?.path || mod.path;
    if (typeof candidate === 'string' && fs.existsSync(candidate)) {
      ffprobePath = candidate;
    }
  } catch {
    // fallback to system PATH
  }

  if (!ffmpegPath) {
    try {
      await execFileAsync('ffmpeg', ['-version'], { timeout: 3000, windowsHide: true });
      ffmpegPath = 'ffmpeg';
    } catch {
      ffmpegPath = null;
    }
  }

  if (!ffprobePath) {
    try {
      await execFileAsync('ffprobe', ['-version'], { timeout: 3000, windowsHide: true });
      ffprobePath = 'ffprobe';
    } catch {
      ffprobePath = null;
    }
  }

  await fsp.mkdir(THUMB_CACHE_DIR, { recursive: true }).catch(() => {});
  return { ffmpegPath, ffprobePath };
}

export function getFfmpegStatus() {
  return {
    ffmpegAvailable: Boolean(ffmpegPath),
    ffprobeAvailable: Boolean(ffprobePath),
  };
}

function parseFrameRate(rateStr) {
  if (!rateStr || rateStr === '0/0') return null;
  const parts = rateStr.split('/');
  if (parts.length === 2) {
    const num = Number(parts[0]);
    const den = Number(parts[1]);
    if (num > 0 && den > 0) {
      return Math.round((num / den) * 1000) / 1000;
    }
  }
  const n = Number(rateStr);
  return Number.isFinite(n) && n > 0 ? n : null;
}

function detectBroadcastFormat(raw, ext) {
  const videoStream = raw.streams?.find((s) => s.codec_type === 'video');
  const formatName = (raw.format?.format_name || '').toLowerCase();
  const codecName = (videoStream?.codec_name || '').toLowerCase();
  const codecTag = (videoStream?.codec_tag_string || '').toLowerCase();
  const profile = (videoStream?.profile || '').toLowerCase();

  if (codecName === 'prores' || codecTag.startsWith('ap')) {
    return `Apple ProRes${videoStream?.profile ? ` (${videoStream.profile})` : ''}`;
  }
  if (formatName.includes('mxf') || ext === '.mxf') {
    if (codecName === 'mpeg2video') return 'XDCAM / MPEG-2 MXF';
    if (codecName === 'h264') return 'P2 / AVC-Intra MXF';
    if (codecName === 'dvvideo') return 'P2 / DVCPRO MXF';
    if (codecName === 'dnxhd') return 'DNxHD / DNxHR MXF';
    return 'MXF Broadcast';
  }
  if (codecName === 'mpeg2video' && (ext === '.mp4' || ext === '.mpg' || ext === '.m2ts' || ext === '.ts')) {
    return 'XDCAM EX / MPEG-2';
  }
  if (codecName === 'dnxhd') {
    return `Avid DNxHD${videoStream?.profile ? ` (${videoStream.profile})` : ''}`;
  }
  if (codecName === 'dvvideo') return 'DV / DVCPRO';
  if (profile.includes('422') && codecName === 'mpeg2video') return 'XDCAM HD422';
  return null;
}

/**
 * Run ffprobe on a file and return structured metadata (cached by path + mtime + size).
 */
export async function probeMedia(filePath, stat) {
  await initFfmpeg();
  if (!ffprobePath) return null;

  const cacheKey = `${filePath}|${stat.mtimeMs}|${stat.size}`;
  if (probeCache.has(cacheKey)) {
    return probeCache.get(cacheKey);
  }

  try {
    const { stdout } = await execFileAsync(
      ffprobePath,
      [
        '-v', 'quiet',
        '-print_format', 'json',
        '-show_format',
        '-show_streams',
        filePath,
      ],
      { timeout: 15000, maxBuffer: 4 * 1024 * 1024, windowsHide: true },
    );

    const raw = JSON.parse(stdout);
    const streams = Array.isArray(raw.streams) ? raw.streams : [];
    const fmt = raw.format || {};
    const ext = path.extname(filePath).toLowerCase();

    const videoStream = streams.find((s) => s.codec_type === 'video' && s.disposition?.attached_pic !== 1);
    const audioStreams = streams.filter((s) => s.codec_type === 'audio');
    const primaryAudio = audioStreams[0];

    const duration = Number(fmt.duration || videoStream?.duration || primaryAudio?.duration) || null;
    const bitRate = Number(fmt.bit_rate) || null;

    const videoCodec = videoStream?.codec_name?.toLowerCase() || null;
    const audioCodec = primaryAudio?.codec_name?.toLowerCase() || null;

    // Determine if browser can play natively or needs FFmpeg transcoding
    let needsTranscode = false;
    if (videoStream) {
      const extForcesTranscode = ALWAYS_TRANSCODE_VIDEO_EXTS.has(ext);
      const videoNative = videoCodec ? BROWSER_NATIVE_VIDEO_CODECS.has(videoCodec) : false;
      const audioNative = !audioCodec || BROWSER_NATIVE_AUDIO_CODECS.has(audioCodec);
      // 10-bit H.264 / 4:2:2 pixel formats (like AVC-Intra / XAVC) often fail in Chrome
      const pixFmt = (videoStream.pix_fmt || '').toLowerCase();
      const nonStandardPixFmt = pixFmt && !['yuv420p', 'yuvj420p'].includes(pixFmt);
      needsTranscode = extForcesTranscode || !videoNative || !audioNative || nonStandardPixFmt;
    } else if (primaryAudio) {
      const extForcesTranscode = ALWAYS_TRANSCODE_AUDIO_EXTS.has(ext);
      const audioNative = audioCodec ? BROWSER_NATIVE_AUDIO_CODECS.has(audioCodec) || audioCodec.startsWith('pcm_s16') : false;
      needsTranscode = extForcesTranscode || !audioNative;
    }

    const info = {
      formatName: fmt.format_long_name || fmt.format_name || null,
      broadcastFormat: detectBroadcastFormat(raw, ext),
      duration,
      bitRate,
      needsTranscode,
      video: videoStream
        ? {
            codec: videoStream.codec_name || null,
            codecLongName: videoStream.codec_long_name || null,
            profile: videoStream.profile || null,
            codecTag: videoStream.codec_tag_string || null,
            width: videoStream.width || null,
            height: videoStream.height || null,
            aspectRatio: videoStream.display_aspect_ratio || null,
            pixFmt: videoStream.pix_fmt || null,
            frameRate: parseFrameRate(videoStream.avg_frame_rate) || parseFrameRate(videoStream.r_frame_rate),
            colorSpace: videoStream.color_space || null,
            bitRate: Number(videoStream.bit_rate) || null,
          }
        : null,
      audio: primaryAudio
        ? {
            codec: primaryAudio.codec_name || null,
            codecLongName: primaryAudio.codec_long_name || null,
            channels: primaryAudio.channels || null,
            channelLayout: primaryAudio.channel_layout || null,
            sampleRate: Number(primaryAudio.sample_rate) || null,
            bitRate: Number(primaryAudio.bit_rate) || null,
            trackCount: audioStreams.length,
          }
        : null,
      tags: fmt.tags || null,
    };

    if (probeCache.size >= PROBE_CACHE_MAX) {
      const firstKey = probeCache.keys().next().value;
      probeCache.delete(firstKey);
    }
    probeCache.set(cacheKey, info);
    return info;
  } catch {
    return null;
  }
}

/**
 * Generate (or return cached) JPEG thumbnail for any video or non-native image (TIFF/TGA/DPX/MXF/ProRes/XDCAM).
 */
export async function getOrCreateThumbnail(filePath, stat, isImage = false) {
  await initFfmpeg();
  if (!ffmpegPath) {
    throw new Error('FFmpeg is not available');
  }

  const hash = crypto
    .createHash('sha1')
    .update(`${filePath}|${stat.mtimeMs}|${stat.size}`)
    .digest('hex');
  const thumbPath = path.join(THUMB_CACHE_DIR, `${hash}.jpg`);

  try {
    await fsp.access(thumbPath, fs.constants.R_OK);
    return thumbPath;
  } catch {
    // not cached yet
  }

  if (inflightThumbs.has(hash)) {
    return inflightThumbs.get(hash);
  }

  const promise = (async () => {
    const tmpOut = `${thumbPath}.tmp.jpg`;
    // For videos, seek to 1.5s first to avoid black frames; for images, extract frame 0 directly
    const runExtract = (seekSec) =>
      execFileAsync(
        ffmpegPath,
        [
          '-y',
          ...(seekSec > 0 ? ['-ss', String(seekSec)] : []),
          '-i', filePath,
          '-vframes', '1',
          '-vf', 'scale=480:-2:force_original_aspect_ratio=decrease',
          '-q:v', '4',
          '-f', 'image2',
          tmpOut,
        ],
        { timeout: 20000, windowsHide: true },
      );

    if (isImage) {
      await runExtract(0);
    } else {
      try {
        await runExtract(1.5);
      } catch {
        await runExtract(0);
      }

      // Verify output exists and is non-empty, else retry at 0
      try {
        const outStat = await fsp.stat(tmpOut);
        if (outStat.size === 0) {
          await runExtract(0);
        }
      } catch {
        await runExtract(0);
      }
    }

    await fsp.rename(tmpOut, thumbPath);
    return thumbPath;
  })().finally(() => {
    inflightThumbs.delete(hash);
  });

  inflightThumbs.set(hash, promise);
  return promise;
}

/**
 * Stream a browser-compatible H.264/AAC fragmented MP4 (or MP3 for audio-only) via FFmpeg.
 */
export async function streamTranscodedMedia(filePath, mediaType, startTimeSec, req, res) {
  await initFfmpeg();
  if (!ffmpegPath) {
    res.status(503).json({ error: 'FFmpeg is not available for transcoding this format' });
    return;
  }

  const seek = Number.isFinite(startTimeSec) && startTimeSec > 0 ? startTimeSec : 0;

  let args;
  if (mediaType === 'audio') {
    res.setHeader('Content-Type', 'audio/mpeg');
    args = [
      '-hide_banner',
      '-loglevel', 'error',
      ...(seek > 0 ? ['-ss', String(seek)] : []),
      '-i', filePath,
      '-vn',
      '-c:a', 'libmp3lame',
      '-b:a', '192k',
      '-f', 'mp3',
      'pipe:1',
    ];
  } else {
    res.setHeader('Content-Type', 'video/mp4');
    args = [
      '-hide_banner',
      '-loglevel', 'error',
      ...(seek > 0 ? ['-ss', String(seek)] : []),
      '-i', filePath,
      '-map', '0:v:0',
      '-map', '0:a:0?',
      '-c:v', 'libx264',
      '-preset', 'veryfast',
      '-crf', '22',
      '-pix_fmt', 'yuv420p',
      '-vf', 'scale=min(1920\\,iw):-2',
      '-c:a', 'aac',
      '-b:a', '160k',
      '-ac', '2',
      '-movflags', 'frag_keyframe+empty_moov+default_base_moof',
      '-f', 'mp4',
      'pipe:1',
    ];
  }

  res.setHeader('Cache-Control', 'no-store');
  const child = spawn(ffmpegPath, args, { stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true });

  let stderrBuf = '';
  child.stderr.on('data', (chunk) => {
    if (stderrBuf.length < 2000) stderrBuf += chunk.toString();
  });

  child.on('error', () => {
    if (!res.headersSent) {
      res.status(500).json({ error: 'Failed to start FFmpeg transcode' });
    } else {
      res.end();
    }
  });

  req.on('close', () => {
    if (!child.killed) {
      child.kill('SIGKILL');
    }
  });

  child.stdout.pipe(res);
}

