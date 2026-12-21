import { useEffect, useRef, useState, useCallback } from 'react';
import {
  X,
  ChevronLeft,
  ChevronRight,
  Play,
  Pause,
  Volume2,
  VolumeX,
  Maximize,
  RotateCcw,
  RotateCw,
  ZoomIn,
  ZoomOut,
  Info,
  Loader2,
  Music,
  Download,
} from 'lucide-react';
import {
  fetchFileInfo,
  formatBytes,
  formatDuration,
  getDownloadUrl,
  getMediaUrl,
  getThumbUrl,
  getTranscodeUrl,
} from '../api';
import type { FileInfoResponse, MediaFile } from '../types';
import { FileInfoPanel } from './FileInfoPanel';

interface MediaLightboxProps {
  files: MediaFile[];
  currentIndex: number;
  onClose: () => void;
  onNavigate: (newIndex: number) => void;
}

export function MediaLightbox({
  files,
  currentIndex,
  onClose,
  onNavigate,
}: MediaLightboxProps) {
  const file = files[currentIndex];
  const [info, setInfo] = useState<FileInfoResponse | null>(null);
  const [infoLoading, setInfoLoading] = useState(true);
  const [showInfo, setShowInfo] = useState(false);
  const [zoomed, setZoomed] = useState(false);

  // Playback state (supports both native Range seek & FFmpeg transcoded seek!)
  const mediaRef = useRef<HTMLVideoElement | HTMLAudioElement | null>(null);
  const playerContainerRef = useRef<HTMLDivElement | null>(null);
  const [seekOffset, setSeekOffset] = useState(0);
  const [mediaTime, setMediaTime] = useState(0);
  const [nativeDuration, setNativeDuration] = useState<number | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isBuffering, setIsBuffering] = useState(false);
  const [muted, setMuted] = useState(false);
  const [volume, setVolume] = useState(1);
  const [scrubValue, setScrubValue] = useState<number | null>(null);
  const [playError, setPlayError] = useState<string | null>(null);
  const [hasRenderedFrame, setHasRenderedFrame] = useState(false);
  const [frozenFrameUrl, setFrozenFrameUrl] = useState<string | null>(null);

  const hasPrev = currentIndex > 0;
  const hasNext = currentIndex < files.length - 1;

  // Reset state & probe file whenever the active file changes
  useEffect(() => {
    if (!file) return;
    setZoomed(false);
    setSeekOffset(0);
    setMediaTime(0);
    setNativeDuration(null);
    setIsPlaying(false);
    setIsBuffering(file.mediaType !== 'image');
    setHasRenderedFrame(false);
    setFrozenFrameUrl(null);
    setScrubValue(null);
    setPlayError(null);
    setInfo(null);
    setInfoLoading(true);

    const controller = new AbortController();
    fetchFileInfo(file.path, controller.signal)
      .then((data) => {
        setInfo(data);
        setInfoLoading(false);
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setInfoLoading(false);
        }
      });

    return () => controller.abort();
  }, [file]);

  const needsTranscode = info ? info.needsTranscode : Boolean(file?.needsTranscode);
  const totalDuration = info?.probe?.duration ?? nativeDuration ?? 0;
  const displayTime = scrubValue !== null ? scrubValue : needsTranscode ? seekOffset + mediaTime : mediaTime;

  const mediaSrc =
    !file || file.mediaType === 'image'
      ? ''
      : needsTranscode
        ? getTranscodeUrl(file.path, seekOffset)
        : getMediaUrl(file.path);

  const seekTo = useCallback(
    (targetSeconds: number) => {
      const clamped = Math.max(0, totalDuration > 0 ? Math.min(targetSeconds, totalDuration) : targetSeconds);
      const el = mediaRef.current;
      if (!needsTranscode && el) {
        el.currentTime = clamped;
        setMediaTime(clamped);
      } else {
        // Capture current video frame so seeking doesn't flash a black screen
        if (el instanceof HTMLVideoElement && el.videoWidth > 0 && el.videoHeight > 0) {
          try {
            const canvas = document.createElement('canvas');
            canvas.width = el.videoWidth;
            canvas.height = el.videoHeight;
            const ctx = canvas.getContext('2d');
            if (ctx) {
              ctx.drawImage(el, 0, 0, canvas.width, canvas.height);
              setFrozenFrameUrl(canvas.toDataURL('image/jpeg', 0.82));
            }
          } catch {
            // fallback to thumbnail
          }
        }
        // FFmpeg fast input seeking via ?t=<seconds>
        setHasRenderedFrame(false);
        setIsBuffering(true);
        setSeekOffset(clamped);
        setMediaTime(0);
      }
    },
    [needsTranscode, totalDuration],
  );

  const togglePlay = useCallback(() => {
    const el = mediaRef.current;
    if (!el) return;
    if (el.paused) {
      el.play().catch(() => {});
    } else {
      el.pause();
    }
  }, []);

  const toggleFullscreen = useCallback(() => {
    const container = playerContainerRef.current;
    if (!container) return;
    if (document.fullscreenElement) {
      document.exitFullscreen().catch(() => {});
    } else {
      container.requestFullscreen().catch(() => {});
    }
  }, []);

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key === 'Escape') {
        onClose();
      } else if (e.key === 'ArrowLeft' && !e.shiftKey && hasPrev) {
        onNavigate(currentIndex - 1);
      } else if (e.key === 'ArrowRight' && !e.shiftKey && hasNext) {
        onNavigate(currentIndex + 1);
      } else if (e.key === ' ' && file?.mediaType !== 'image') {
        e.preventDefault();
        togglePlay();
      } else if ((e.key === 'j' || e.key === 'J' || (e.key === 'ArrowLeft' && e.shiftKey)) && file?.mediaType !== 'image') {
        e.preventDefault();
        seekTo(displayTime - 10);
      } else if ((e.key === 'l' || e.key === 'L' || (e.key === 'ArrowRight' && e.shiftKey)) && file?.mediaType !== 'image') {
        e.preventDefault();
        seekTo(displayTime + 10);
      } else if (e.key === 'i' || e.key === 'I') {
        setShowInfo((s) => !s);
      } else if ((e.key === 'm' || e.key === 'M') && file?.mediaType !== 'image') {
        setMuted((m) => !m);
      } else if ((e.key === 'f' || e.key === 'F') && file?.mediaType === 'video') {
        toggleFullscreen();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [currentIndex, displayTime, file?.mediaType, hasNext, hasPrev, onClose, onNavigate, seekTo, toggleFullscreen, togglePlay]);

  useEffect(() => {
    const el = mediaRef.current;
    if (!el) return;
    el.muted = muted;
    el.volume = volume;
  }, [muted, volume, mediaSrc]);

  if (!file) return null;

  const isPlayable = file.mediaType === 'video' || file.mediaType === 'audio';

  return (
    <div className="fixed inset-0 z-50 bg-black/95 backdrop-blur-md flex flex-col">
      {/* Top Bar */}
      <div className="flex items-center justify-between px-4 py-2.5 border-b border-zinc-800/80 bg-zinc-950/80 shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <span className="text-xs font-mono text-zinc-500">
            {currentIndex + 1} / {files.length}
          </span>
          <h2 className="text-sm font-medium text-zinc-100 truncate">{file.name}</h2>
          {info?.probe?.broadcastFormat && (
            <span className="hidden sm:inline-block px-2 py-0.5 rounded bg-amber-500/20 text-amber-300 border border-amber-500/30 text-[11px] font-medium shrink-0">
              {info.probe.broadcastFormat}
            </span>
          )}
          {isPlayable && !infoLoading && (
            <span
              className={`hidden md:inline-block px-2 py-0.5 rounded text-[11px] font-medium shrink-0 ${
                needsTranscode
                  ? 'bg-indigo-500/20 text-indigo-300 border border-indigo-500/30'
                  : 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
              }`}
            >
              {needsTranscode ? 'FFmpeg Live Transcode' : 'Direct Play'}
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {file.mediaType === 'image' && (
            <button
              type="button"
              onClick={() => setZoomed((z) => !z)}
              className="p-2 rounded-lg text-zinc-300 hover:bg-zinc-800 hover:text-white"
              title={zoomed ? 'Zoom out' : 'Zoom in'}
            >
              {zoomed ? <ZoomOut className="w-4 h-4" /> : <ZoomIn className="w-4 h-4" />}
            </button>
          )}
          <a
            href={getDownloadUrl(file.path)}
            download={file.name}
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium text-zinc-300 hover:bg-zinc-800 hover:text-white transition-colors"
            title="Download original file"
          >
            <Download className="w-4 h-4" />
            <span className="hidden sm:inline">Download</span>
          </a>
          <button
            type="button"
            onClick={() => setShowInfo((s) => !s)}
            className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors ${
              showInfo
                ? 'bg-indigo-500/20 text-indigo-300 border border-indigo-500/40'
                : 'text-zinc-300 hover:bg-zinc-800 hover:text-white'
            }`}
            title="Toggle File Info (I)"
          >
            <Info className="w-4 h-4" />
            <span className="hidden sm:inline">Info</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg text-zinc-300 hover:bg-zinc-800 hover:text-white"
            title="Close (Esc)"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* Main Content + Optional File Info Drawer */}
      <div className="flex-1 flex min-h-0 overflow-hidden">
        <div
          ref={playerContainerRef}
          className="flex-1 relative flex flex-col items-center justify-center bg-black min-w-0 overflow-hidden"
        >
          {/* Prev / Next Buttons */}
          {hasPrev && (
            <button
              type="button"
              onClick={() => onNavigate(currentIndex - 1)}
              className="absolute left-3 top-1/2 -translate-y-1/2 z-20 p-2.5 rounded-full bg-zinc-900/80 hover:bg-zinc-800 text-zinc-200 border border-zinc-700/60 shadow-lg"
              title="Previous (Left Arrow)"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
          )}
          {hasNext && (
            <button
              type="button"
              onClick={() => onNavigate(currentIndex + 1)}
              className="absolute right-3 top-1/2 -translate-y-1/2 z-20 p-2.5 rounded-full bg-zinc-900/80 hover:bg-zinc-800 text-zinc-200 border border-zinc-700/60 shadow-lg"
              title="Next (Right Arrow)"
            >
              <ChevronRight className="w-5 h-5" />
            </button>
          )}

          {/* Media Stage */}
          <div className="flex-1 w-full flex items-center justify-center overflow-auto p-4">
            {file.mediaType === 'image' && (
              <img
                src={file.needsThumbTranscode ? getThumbUrl(file.path) : getMediaUrl(file.path)}
                alt={file.name}
                onClick={() => setZoomed((z) => !z)}
                className={`transition-all duration-200 select-none ${
                  zoomed
                    ? 'max-w-none max-h-none cursor-zoom-out'
                    : 'max-w-full max-h-full object-contain cursor-zoom-in'
                }`}
              />
            )}

            {file.mediaType === 'video' && (
              <div className="relative w-full h-full flex items-center justify-center">
                {/* Instant preview frame (cached thumbnail or last frame on seek) prevents any black flash */}
                {!hasRenderedFrame && (
                  <img
                    src={frozenFrameUrl || getThumbUrl(file.path)}
                    alt={file.name}
                    className="max-w-full max-h-full object-contain select-none"
                  />
                )}

                {!infoLoading && (
                  <video
                    key={mediaSrc}
                    ref={(el) => {
                      mediaRef.current = el;
                    }}
                    src={mediaSrc}
                    poster={frozenFrameUrl || getThumbUrl(file.path)}
                    autoPlay
                    playsInline
                    onClick={togglePlay}
                    onPlay={() => setIsPlaying(true)}
                    onPause={() => setIsPlaying(false)}
                    onWaiting={() => setIsBuffering(true)}
                    onLoadedData={() => {
                      setHasRenderedFrame(true);
                      setIsBuffering(false);
                    }}
                    onCanPlay={() => setIsBuffering(false)}
                    onPlaying={() => {
                      setHasRenderedFrame(true);
                      setIsBuffering(false);
                    }}
                    onTimeUpdate={(e) => setMediaTime(e.currentTarget.currentTime)}
                    onLoadedMetadata={(e) => {
                      const d = e.currentTarget.duration;
                      if (Number.isFinite(d) && d > 0) setNativeDuration(d);
                    }}
                    onError={() => {
                      setIsBuffering(false);
                      setPlayError('Unable to decode this video stream.');
                    }}
                    className={`max-w-full max-h-full object-contain cursor-pointer transition-opacity duration-150 ${
                      hasRenderedFrame ? 'opacity-100' : 'opacity-0 absolute inset-0 m-auto pointer-events-none'
                    }`}
                  />
                )}

                {(infoLoading || isBuffering) && !playError && (
                  <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                    <div className="p-3 rounded-full bg-black/60 border border-zinc-700/60 backdrop-blur-sm">
                      <Loader2 className="w-7 h-7 animate-spin text-indigo-400" />
                    </div>
                  </div>
                )}
                {playError && (
                  <div className="absolute px-4 py-2 rounded-lg bg-rose-950/90 border border-rose-500/40 text-rose-200 text-sm">
                    {playError}
                  </div>
                )}
              </div>
            )}

            {file.mediaType === 'audio' && (
              <div className="flex flex-col items-center gap-6 p-8 rounded-2xl bg-zinc-900/80 border border-zinc-800 max-w-md w-full">
                <div className="w-24 h-24 rounded-full bg-gradient-to-br from-emerald-500/20 to-indigo-500/20 border border-emerald-500/30 flex items-center justify-center">
                  <Music className="w-12 h-12 text-emerald-400" />
                </div>
                <div className="text-center w-full">
                  <p className="text-base font-semibold text-zinc-100 truncate">{file.name}</p>
                  <p className="text-xs text-zinc-400 mt-1">
                    {formatBytes(file.size)} · {file.ext.slice(1).toUpperCase()}
                    {info?.probe?.audio?.sampleRate
                      ? ` · ${(info.probe.audio.sampleRate / 1000).toFixed(1)} kHz`
                      : ''}
                  </p>
                </div>
                {!infoLoading && (
                  <audio
                    key={mediaSrc}
                    ref={(el) => {
                      mediaRef.current = el;
                    }}
                    src={mediaSrc}
                    autoPlay
                    onPlay={() => setIsPlaying(true)}
                    onPause={() => setIsPlaying(false)}
                    onWaiting={() => setIsBuffering(true)}
                    onCanPlay={() => setIsBuffering(false)}
                    onPlaying={() => setIsBuffering(false)}
                    onTimeUpdate={(e) => setMediaTime(e.currentTarget.currentTime)}
                    onLoadedMetadata={(e) => {
                      const d = e.currentTarget.duration;
                      if (Number.isFinite(d) && d > 0) setNativeDuration(d);
                    }}
                    onError={() => {
                      setIsBuffering(false);
                      setPlayError('Unable to decode this audio stream.');
                    }}
                  />
                )}
              </div>
            )}
          </div>

          {/* Studio Playback & Seek Bar for Video / Audio */}
          {isPlayable && (
            <div className="w-full px-4 py-3 bg-zinc-950/95 border-t border-zinc-800/80 shrink-0 space-y-2">
              {/* Seek Timeline Scrubber */}
              <div className="flex items-center gap-3">
                <span className="text-xs font-mono text-zinc-300 w-14 text-right shrink-0">
                  {formatDuration(displayTime)}
                </span>
                <input
                  type="range"
                  min={0}
                  max={totalDuration > 0 ? totalDuration : 100}
                  step={0.1}
                  value={Math.min(displayTime, totalDuration > 0 ? totalDuration : 100)}
                  disabled={totalDuration <= 0}
                  onChange={(e) => setScrubValue(Number(e.target.value))}
                  onMouseUp={(e) => {
                    const target = Number((e.target as HTMLInputElement).value);
                    setScrubValue(null);
                    seekTo(target);
                  }}
                  onTouchEnd={(e) => {
                    const target = Number((e.target as HTMLInputElement).value);
                    setScrubValue(null);
                    seekTo(target);
                  }}
                  onKeyUp={(e) => {
                    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
                      const target = Number((e.target as HTMLInputElement).value);
                      setScrubValue(null);
                      seekTo(target);
                    }
                  }}
                  className="flex-1 h-1.5 accent-indigo-500 cursor-pointer disabled:opacity-40"
                  aria-label="Seek timeline"
                />
                <span className="text-xs font-mono text-zinc-500 w-14 shrink-0">
                  {formatDuration(totalDuration || null)}
                </span>
              </div>

              {/* Transport Controls */}
              <div className="flex items-center justify-between gap-4">
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => seekTo(displayTime - 10)}
                    className="p-1.5 rounded-md text-zinc-300 hover:bg-zinc-800 hover:text-white"
                    title="Seek back 10s (J)"
                  >
                    <RotateCcw className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={togglePlay}
                    className="p-2 rounded-full bg-indigo-500 hover:bg-indigo-400 text-white shadow"
                    title={isPlaying ? 'Pause (Space)' : 'Play (Space)'}
                  >
                    {isPlaying ? (
                      <Pause className="w-4 h-4 fill-current" />
                    ) : (
                      <Play className="w-4 h-4 fill-current" />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => seekTo(displayTime + 10)}
                    className="p-1.5 rounded-md text-zinc-300 hover:bg-zinc-800 hover:text-white"
                    title="Seek forward 10s (L)"
                  >
                    <RotateCw className="w-4 h-4" />
                  </button>
                </div>

                <div className="hidden sm:flex items-center gap-3 text-[11px] text-zinc-500 font-mono">
                  {info?.probe?.video?.width && info?.probe?.video?.height && (
                    <span>
                      {info.probe.video.width}×{info.probe.video.height}
                    </span>
                  )}
                  {info?.probe?.video?.frameRate && <span>{info.probe.video.frameRate} fps</span>}
                  {info?.probe?.video?.codec && (
                    <span className="uppercase">{info.probe.video.codec}</span>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setMuted((m) => !m)}
                    className="p-1.5 rounded-md text-zinc-300 hover:bg-zinc-800 hover:text-white"
                    title={muted ? 'Unmute (M)' : 'Mute (M)'}
                  >
                    {muted || volume === 0 ? (
                      <VolumeX className="w-4 h-4" />
                    ) : (
                      <Volume2 className="w-4 h-4" />
                    )}
                  </button>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.05}
                    value={muted ? 0 : volume}
                    onChange={(e) => {
                      const v = Number(e.target.value);
                      setVolume(v);
                      if (v > 0 && muted) setMuted(false);
                    }}
                    className="w-20 accent-indigo-500 cursor-pointer"
                    aria-label="Volume"
                  />
                  {file.mediaType === 'video' && (
                    <button
                      type="button"
                      onClick={toggleFullscreen}
                      className="p-1.5 rounded-md text-zinc-300 hover:bg-zinc-800 hover:text-white"
                      title="Fullscreen (F)"
                    >
                      <Maximize className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>

        {showInfo && (
          <FileInfoPanel file={file} embedded onClose={() => setShowInfo(false)} />
        )}
      </div>
    </div>
  );
}

