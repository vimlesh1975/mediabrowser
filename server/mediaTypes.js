import path from 'node:path';

export const IMAGE_MIME = {
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.jfif': 'image/jpeg',
  '.png': 'image/png',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.bmp': 'image/bmp',
  '.svg': 'image/svg+xml',
  '.avif': 'image/avif',
  '.ico': 'image/x-icon',
  '.tif': 'image/tiff',
  '.tiff': 'image/tiff',
  '.tga': 'image/x-tga',
  '.dpx': 'image/x-dpx',
  '.exr': 'image/x-exr',
  '.psd': 'image/vnd.adobe.photoshop',
  '.heic': 'image/heic',
  '.heif': 'image/heif',
  '.jp2': 'image/jp2',
  '.j2k': 'image/jp2',
  '.ppm': 'image/x-portable-pixmap',
  '.pgm': 'image/x-portable-graymap',
  '.pbm': 'image/x-portable-bitmap',
  '.dng': 'image/x-adobe-dng',
  '.cr2': 'image/x-canon-cr2',
  '.nef': 'image/x-nikon-nef',
  '.arw': 'image/x-sony-arw',
};

export const VIDEO_MIME = {
  // Broadcast & Pro formats (P2 / MXF, ProRes, XDCAM, AVCHD, MPEG-2)
  '.mxf': 'application/mxf',
  '.mov': 'video/quicktime',
  '.mts': 'video/mp2t',
  '.m2ts': 'video/mp2t',
  '.ts': 'video/mp2t',
  '.mpg': 'video/mpeg',
  '.mpeg': 'video/mpeg',
  '.m2v': 'video/mpeg',
  '.mpv': 'video/mpeg',
  '.vob': 'video/mpeg',
  '.dv': 'video/x-dv',
  '.dif': 'video/x-dv',
  '.gxf': 'application/gxf',
  '.lxf': 'application/octet-stream',
  // Standard video formats
  '.mp4': 'video/mp4',
  '.m4v': 'video/mp4',
  '.webm': 'video/webm',
  '.mkv': 'video/x-matroska',
  '.avi': 'video/x-msvideo',
  '.ogv': 'video/ogg',
  '.wmv': 'video/x-ms-wmv',
  '.flv': 'video/x-flv',
  '.f4v': 'video/x-f4v',
  '.3gp': 'video/3gpp',
};

export const AUDIO_MIME = {
  '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav',
  '.bwf': 'audio/wav',
  '.flac': 'audio/flac',
  '.ogg': 'audio/ogg',
  '.oga': 'audio/ogg',
  '.m4a': 'audio/mp4',
  '.aac': 'audio/aac',
  '.wma': 'audio/x-ms-wma',
  '.opus': 'audio/opus',
  '.aif': 'audio/aiff',
  '.aiff': 'audio/aiff',
  '.ac3': 'audio/ac3',
  '.dts': 'audio/vnd.dts',
  '.mka': 'audio/x-matroska',
};

// Extensions that always need FFmpeg for thumbnails or browser playback
export const ALWAYS_TRANSCODE_VIDEO_EXTS = new Set([
  '.mxf',
  '.mov',
  '.mts',
  '.m2ts',
  '.ts',
  '.mpg',
  '.mpeg',
  '.m2v',
  '.mpv',
  '.vob',
  '.dv',
  '.dif',
  '.gxf',
  '.lxf',
  '.mkv',
  '.avi',
  '.wmv',
  '.flv',
  '.f4v',
  '.3gp',
]);

export const ALWAYS_TRANSCODE_AUDIO_EXTS = new Set([
  '.wma',
  '.aif',
  '.aiff',
  '.ac3',
  '.dts',
  '.mka',
  '.bwf',
]);

export const BROWSER_NATIVE_IMAGE_EXTS = new Set([
  '.jpg',
  '.jpeg',
  '.jfif',
  '.png',
  '.gif',
  '.webp',
  '.bmp',
  '.svg',
  '.avif',
  '.ico',
]);

export const BROWSER_NATIVE_VIDEO_CODECS = new Set(['h264', 'vp8', 'vp9', 'av1']);
export const BROWSER_NATIVE_AUDIO_CODECS = new Set(['aac', 'mp3', 'opus', 'vorbis', 'flac']);

/**
 * Classify a filename by extension. Returns null for non-media files (including PDFs/documents).
 */
export function getMediaInfo(filename) {
  const ext = path.extname(filename).toLowerCase();
  if (!ext) return null;

  if (IMAGE_MIME[ext]) {
    return {
      mediaType: 'image',
      ext,
      mimeType: IMAGE_MIME[ext],
      needsThumbTranscode: !BROWSER_NATIVE_IMAGE_EXTS.has(ext),
    };
  }
  if (VIDEO_MIME[ext]) {
    return {
      mediaType: 'video',
      ext,
      mimeType: VIDEO_MIME[ext],
      needsTranscode: ALWAYS_TRANSCODE_VIDEO_EXTS.has(ext),
    };
  }
  if (AUDIO_MIME[ext]) {
    return {
      mediaType: 'audio',
      ext,
      mimeType: AUDIO_MIME[ext],
      needsTranscode: ALWAYS_TRANSCODE_AUDIO_EXTS.has(ext),
    };
  }
  return null;
}
