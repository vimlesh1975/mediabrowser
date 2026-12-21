import { useState } from 'react';
import { Folder, Film, Music, Image as ImageIcon, Play, Eye, Info, Download } from 'lucide-react';
import { formatBytes, getDownloadUrl, getThumbUrl } from '../api';
import type { FolderItem, MediaFile } from '../types';

interface GalleryGridProps {
  folders: FolderItem[];
  files: MediaFile[];
  gridSize: number;
  selectedFile: MediaFile | null;
  onOpenFolder: (path: string) => void;
  onSelectFile: (file: MediaFile) => void;
  onOpenFile: (file: MediaFile) => void;
  onInspectFile: (file: MediaFile) => void;
}

function MediaThumbnail({ file }: { file: MediaFile }) {
  const [failed, setFailed] = useState(false);

  if (file.mediaType === 'audio') {
    return (
      <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-emerald-950/60 via-zinc-900 to-zinc-950 gap-2">
        <div className="w-12 h-12 rounded-full bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center">
          <Music className="w-6 h-6 text-emerald-400" />
        </div>
        <span className="text-[11px] font-mono uppercase tracking-wider text-emerald-300/80">
          {file.ext.slice(1)} Audio
        </span>
      </div>
    );
  }

  if (failed) {
    return (
      <div className="w-full h-full flex flex-col items-center justify-center bg-zinc-900 gap-2 text-zinc-500">
        {file.mediaType === 'video' ? (
          <Film className="w-8 h-8 text-violet-400/70" />
        ) : (
          <ImageIcon className="w-8 h-8 text-sky-400/70" />
        )}
        <span className="text-[11px] font-mono uppercase">{file.ext.slice(1)}</span>
      </div>
    );
  }

  return (
    <img
      src={getThumbUrl(file.path)}
      alt={file.name}
      loading="lazy"
      decoding="async"
      onError={() => setFailed(true)}
      className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
    />
  );
}

export function GalleryGrid({
  folders,
  files,
  gridSize,
  selectedFile,
  onOpenFolder,
  onSelectFile,
  onOpenFile,
  onInspectFile,
}: GalleryGridProps) {
  return (
    <div
      className="grid gap-3 p-4"
      style={{
        gridTemplateColumns: `repeat(auto-fill, minmax(${gridSize}px, 1fr))`,
      }}
    >
      {/* Folders */}
      {folders.map((folder) => (
        <button
          key={folder.path}
          type="button"
          onClick={() => onOpenFolder(folder.path)}
          className="group flex flex-col rounded-xl bg-zinc-900/70 border border-zinc-800/80 hover:border-amber-500/40 hover:bg-zinc-800/70 overflow-hidden transition-all text-left focus:outline-none focus:ring-2 focus:ring-indigo-500"
          title={folder.path}
        >
          <div className="aspect-[4/3] w-full flex items-center justify-center bg-zinc-950/60">
            <Folder className="w-12 h-12 text-amber-400/85 group-hover:scale-110 transition-transform" />
          </div>
          <div className="px-3 py-2 border-t border-zinc-800/60">
            <p className="text-xs font-medium text-zinc-200 truncate">{folder.name}</p>
            <p className="text-[11px] text-zinc-500 mt-0.5">Folder</p>
          </div>
        </button>
      ))}

      {/* Media Files */}
      {files.map((file) => {
        const isSelected = selectedFile?.path === file.path;
        return (
          <div
            key={file.path}
            onClick={() => onSelectFile(file)}
            onDoubleClick={() => onOpenFile(file)}
            className={`group relative flex flex-col rounded-xl overflow-hidden border transition-all cursor-pointer select-none ${
              isSelected
                ? 'bg-indigo-500/15 border-indigo-500 ring-1 ring-indigo-500/60'
                : 'bg-zinc-900/70 border-zinc-800/80 hover:border-zinc-700 hover:bg-zinc-900'
            }`}
            title={`${file.name}\nDouble-click to open player`}
          >
            <div className="relative aspect-[4/3] w-full bg-zinc-950 overflow-hidden">
              <MediaThumbnail file={file} />

              {/* Format Badge */}
              <span
                className={`absolute top-2 left-2 px-1.5 py-0.5 rounded text-[10px] font-mono font-semibold uppercase backdrop-blur-md ${
                  file.mediaType === 'video'
                    ? 'bg-violet-950/80 text-violet-200 border border-violet-500/30'
                    : file.mediaType === 'audio'
                      ? 'bg-emerald-950/80 text-emerald-200 border border-emerald-500/30'
                      : 'bg-sky-950/80 text-sky-200 border border-sky-500/30'
                }`}
              >
                {file.ext.slice(1)}
              </span>

              {/* Hover Action Overlay */}
              <div className="absolute inset-0 bg-black/35 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onOpenFile(file);
                  }}
                  className="p-2.5 rounded-full bg-indigo-500 hover:bg-indigo-400 text-white shadow-lg transition-transform hover:scale-105"
                  title={file.mediaType === 'image' ? 'View image' : 'Play media'}
                >
                  {file.mediaType === 'image' ? (
                    <Eye className="w-4 h-4" />
                  ) : (
                    <Play className="w-4 h-4 fill-current" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onInspectFile(file);
                  }}
                  className="p-2 rounded-full bg-zinc-900/90 hover:bg-zinc-800 text-zinc-200 border border-zinc-700 shadow-lg"
                  title="File Info"
                >
                  <Info className="w-4 h-4" />
                </button>
                <a
                  href={getDownloadUrl(file.path)}
                  download={file.name}
                  onClick={(e) => e.stopPropagation()}
                  className="p-2 rounded-full bg-zinc-900/90 hover:bg-zinc-800 text-zinc-200 border border-zinc-700 shadow-lg"
                  title="Download file"
                >
                  <Download className="w-4 h-4" />
                </a>
              </div>
            </div>

            <div className="px-3 py-2 border-t border-zinc-800/60">
              <p className="text-xs font-medium text-zinc-100 truncate">{file.name}</p>
              <div className="flex items-center justify-between text-[11px] text-zinc-500 mt-0.5">
                <span className="capitalize">{file.mediaType}</span>
                <span>{formatBytes(file.size)}</span>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}

