import { useEffect, useState } from 'react';
import {
  Copy,
  Check,
  Film,
  Image as ImageIcon,
  Music,
  Loader2,
  X,
  Play,
  Info,
  Cpu,
  Volume2,
  Tag,
  Download,
} from 'lucide-react';
import {
  fetchFileInfo,
  formatBitrate,
  formatBytes,
  formatDate,
  formatDuration,
  getDownloadUrl,
  getThumbUrl,
} from '../api';
import type { FileInfoResponse, MediaFile } from '../types';

interface FileInfoPanelProps {
  file: MediaFile | null;
  onClose?: () => void;
  onPlay?: (file: MediaFile) => void;
  embedded?: boolean;
}

function InfoRow({ label, value, mono = false }: { label: string; value?: string | number | null; mono?: boolean }) {
  if (value === null || value === undefined || value === '') return null;
  return (
    <div className="flex items-start justify-between gap-3 py-1 text-xs border-b border-zinc-800/50 last:border-b-0">
      <span className="text-zinc-500 shrink-0">{label}</span>
      <span className={`text-zinc-200 text-right break-all ${mono ? 'font-mono text-[11px]' : ''}`}>
        {value}
      </span>
    </div>
  );
}

export function FileInfoPanel({ file, onClose, onPlay, embedded = false }: FileInfoPanelProps) {
  const [info, setInfo] = useState<FileInfoResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!file) {
      setInfo(null);
      setError(null);
      return;
    }

    const controller = new AbortController();
    setLoading(true);
    setError(null);
    fetchFileInfo(file.path, controller.signal)
      .then((data) => {
        setInfo(data);
        setLoading(false);
      })
      .catch((err) => {
        if (controller.signal.aborted) return;
        setError(err instanceof Error ? err.message : 'Failed to load file info');
        setLoading(false);
      });

    return () => controller.abort();
  }, [file]);

  const handleCopyPath = async () => {
    if (!file) return;
    try {
      await navigator.clipboard.writeText(file.path);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // ignore clipboard errors
    }
  };

  const containerClass = embedded
    ? 'w-80 shrink-0 border-l border-zinc-800 bg-zinc-950/95 flex flex-col h-full overflow-hidden'
    : 'w-80 shrink-0 border-l border-zinc-800/80 bg-zinc-900/60 flex flex-col h-full overflow-hidden';

  if (!file) {
    return (
      <aside className={containerClass}>
        <div className="px-4 py-3 border-b border-zinc-800/80 flex items-center justify-between">
          <div className="flex items-center gap-2 text-sm font-semibold text-zinc-200">
            <Info className="w-4 h-4 text-indigo-400" />
            <span>File Info</span>
          </div>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="p-1 rounded text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
        <div className="flex-1 flex flex-col items-center justify-center p-6 text-center text-zinc-500">
          <Info className="w-10 h-10 mb-3 opacity-30" />
          <p className="text-sm text-zinc-400">No file selected</p>
          <p className="text-xs mt-1">Click any image, video, or audio file to inspect its codec, resolution, and metadata.</p>
        </div>
      </aside>
    );
  }

  const probe = info?.probe;
  const video = probe?.video;
  const audio = probe?.audio;
  const tags = probe?.tags ? Object.entries(probe.tags).filter(([, v]) => v && String(v).trim()) : [];

  return (
    <aside className={containerClass}>
      <div className="px-4 py-3 border-b border-zinc-800/80 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-2 text-sm font-semibold text-zinc-200 min-w-0">
          <Info className="w-4 h-4 text-indigo-400 shrink-0" />
          <span className="truncate">File Info</span>
        </div>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800 shrink-0"
            title="Close File Info"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {/* Preview Thumbnail */}
        {!embedded && (
          <div className="relative aspect-video rounded-lg overflow-hidden bg-zinc-950 border border-zinc-800 flex items-center justify-center group">
            {file.mediaType === 'audio' ? (
              <div className="flex flex-col items-center gap-2 text-emerald-400">
                <Music className="w-10 h-10" />
                <span className="text-xs font-mono uppercase">{file.ext.slice(1)}</span>
              </div>
            ) : (
              <img
                src={getThumbUrl(file.path)}
                alt={file.name}
                className="w-full h-full object-contain"
              />
            )}
            {onPlay && (
              <button
                type="button"
                onClick={() => onPlay(file)}
                className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center"
              >
                <span className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-indigo-500 text-white text-xs font-medium shadow-lg">
                  <Play className="w-3.5 h-3.5 fill-current" />
                  Open Player
                </span>
              </button>
            )}
          </div>
        )}

        {/* Filename & Badges */}
        <div>
          <h3 className="text-sm font-semibold text-zinc-100 break-all leading-snug">{file.name}</h3>
          <a
            href={getDownloadUrl(file.path)}
            download={file.name}
            className="mt-2.5 w-full inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-500/20 hover:bg-indigo-500/30 text-indigo-200 border border-indigo-500/40 text-xs font-medium transition-colors"
          >
            <Download className="w-3.5 h-3.5" />
            Download Original
          </a>
          <div className="flex flex-wrap items-center gap-1.5 mt-2">
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-zinc-800 text-zinc-300 text-[11px] font-mono uppercase">
              {file.mediaType === 'video' ? (
                <Film className="w-3 h-3 text-violet-400" />
              ) : file.mediaType === 'audio' ? (
                <Music className="w-3 h-3 text-emerald-400" />
              ) : (
                <ImageIcon className="w-3 h-3 text-sky-400" />
              )}
              {file.ext.slice(1)}
            </span>

            {probe?.broadcastFormat && (
              <span className="px-2 py-0.5 rounded bg-amber-500/20 text-amber-300 border border-amber-500/30 text-[11px] font-medium">
                {probe.broadcastFormat}
              </span>
            )}

            {info && file.mediaType !== 'image' && (
              <span
                className={`px-2 py-0.5 rounded text-[11px] font-medium ${
                  info.needsTranscode
                    ? 'bg-indigo-500/20 text-indigo-300 border border-indigo-500/30'
                    : 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                }`}
              >
                {info.needsTranscode ? 'FFmpeg Transcode' : 'Direct Play'}
              </span>
            )}
          </div>
        </div>

        {loading && (
          <div className="flex items-center gap-2 text-xs text-zinc-400 py-2">
            <Loader2 className="w-3.5 h-3.5 animate-spin text-indigo-400" />
            <span>Inspecting media streams with FFprobe...</span>
          </div>
        )}

        {error && (
          <div className="p-2.5 rounded-md bg-rose-500/10 border border-rose-500/30 text-xs text-rose-300">
            {error}
          </div>
        )}

        {/* General Section */}
        <div className="rounded-lg bg-zinc-950/60 border border-zinc-800/70 p-3">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
              General
            </span>
            <button
              type="button"
              onClick={handleCopyPath}
              className="inline-flex items-center gap-1 text-[11px] text-indigo-400 hover:text-indigo-300"
            >
              {copied ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
              {copied ? 'Copied' : 'Copy path'}
            </button>
          </div>
          <InfoRow label="Size" value={formatBytes(file.size)} />
          <InfoRow label="Format" value={probe?.formatName || file.mimeType} />
          {probe?.duration != null && <InfoRow label="Duration" value={formatDuration(probe.duration)} mono />}
          {probe?.bitRate != null && <InfoRow label="Overall Bitrate" value={formatBitrate(probe.bitRate)} />}
          <InfoRow label="Modified" value={formatDate(file.mtime)} />
          {info?.birthtime && <InfoRow label="Created" value={formatDate(info.birthtime)} />}
          <InfoRow label="Location" value={info?.directory || file.path} mono />
        </div>

        {/* Video Stream */}
        {video && (
          <div className="rounded-lg bg-zinc-950/60 border border-zinc-800/70 p-3">
            <div className="flex items-center gap-1.5 mb-2 text-[11px] font-semibold uppercase tracking-wider text-violet-400">
              <Cpu className="w-3.5 h-3.5" />
              <span>Video Stream</span>
            </div>
            <InfoRow
              label="Codec"
              value={video.codec ? `${video.codec.toUpperCase()}${video.profile ? ` (${video.profile})` : ''}` : null}
            />
            {video.codecTag && <InfoRow label="FourCC / Tag" value={video.codecTag} mono />}
            {video.width && video.height && (
              <InfoRow
                label="Resolution"
                value={`${video.width} × ${video.height}${video.aspectRatio ? ` (${video.aspectRatio})` : ''}`}
                mono
              />
            )}
            {video.frameRate && <InfoRow label="Frame Rate" value={`${video.frameRate} fps`} mono />}
            {video.pixFmt && <InfoRow label="Pixel Format" value={video.pixFmt} mono />}
            {video.colorSpace && <InfoRow label="Color Space" value={video.colorSpace} />}
            {video.bitRate && <InfoRow label="Bitrate" value={formatBitrate(video.bitRate)} />}
          </div>
        )}

        {/* Audio Stream */}
        {audio && (
          <div className="rounded-lg bg-zinc-950/60 border border-zinc-800/70 p-3">
            <div className="flex items-center gap-1.5 mb-2 text-[11px] font-semibold uppercase tracking-wider text-emerald-400">
              <Volume2 className="w-3.5 h-3.5" />
              <span>Audio Stream</span>
            </div>
            <InfoRow label="Codec" value={audio.codec?.toUpperCase()} />
            {audio.channels && (
              <InfoRow
                label="Channels"
                value={`${audio.channels} ch${audio.channelLayout ? ` (${audio.channelLayout})` : ''}`}
              />
            )}
            {audio.sampleRate && (
              <InfoRow label="Sample Rate" value={`${(audio.sampleRate / 1000).toFixed(1)} kHz`} mono />
            )}
            {audio.trackCount > 1 && <InfoRow label="Audio Tracks" value={audio.trackCount} />}
            {audio.bitRate && <InfoRow label="Bitrate" value={formatBitrate(audio.bitRate)} />}
          </div>
        )}

        {/* Container Tags (Timecode, Reel, Creation Time, etc.) */}
        {tags.length > 0 && (
          <div className="rounded-lg bg-zinc-950/60 border border-zinc-800/70 p-3">
            <div className="flex items-center gap-1.5 mb-2 text-[11px] font-semibold uppercase tracking-wider text-amber-400">
              <Tag className="w-3.5 h-3.5" />
              <span>Metadata Tags</span>
            </div>
            {tags.slice(0, 14).map(([k, v]) => (
              <InfoRow key={k} label={k} value={String(v)} mono />
            ))}
          </div>
        )}
      </div>
    </aside>
  );
}

