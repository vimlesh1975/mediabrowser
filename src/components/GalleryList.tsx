import { Folder, Film, Music, Image as ImageIcon, Play, Eye, Info, Download } from 'lucide-react';
import { formatBytes, formatDate, getDownloadUrl, getThumbUrl } from '../api';
import type { FolderItem, MediaFile } from '../types';

interface GalleryListProps {
  folders: FolderItem[];
  files: MediaFile[];
  selectedFile: MediaFile | null;
  onOpenFolder: (path: string) => void;
  onSelectFile: (file: MediaFile) => void;
  onOpenFile: (file: MediaFile) => void;
  onInspectFile: (file: MediaFile) => void;
}

export function GalleryList({
  folders,
  files,
  selectedFile,
  onOpenFolder,
  onSelectFile,
  onOpenFile,
  onInspectFile,
}: GalleryListProps) {
  return (
    <div className="p-3">
      <div className="rounded-xl border border-zinc-800/80 overflow-hidden bg-zinc-900/40">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-zinc-800 bg-zinc-900/90 text-[11px] uppercase tracking-wider text-zinc-400">
              <th className="py-2.5 pl-4 pr-2 font-semibold">Name</th>
              <th className="py-2.5 px-3 font-semibold w-28">Type</th>
              <th className="py-2.5 px-3 font-semibold w-28 text-right">Size</th>
              <th className="py-2.5 px-3 font-semibold w-44 hidden md:table-cell">Modified</th>
              <th className="py-2.5 pl-2 pr-4 font-semibold w-32 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-800/50 text-sm">
            {folders.map((folder) => (
              <tr
                key={folder.path}
                onClick={() => onOpenFolder(folder.path)}
                className="hover:bg-zinc-800/50 cursor-pointer transition-colors"
              >
                <td className="py-2 pl-4 pr-2">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-9 h-9 rounded-md bg-amber-500/10 border border-amber-500/20 flex items-center justify-center shrink-0">
                      <Folder className="w-5 h-5 text-amber-400" />
                    </div>
                    <span className="text-zinc-100 font-medium truncate">{folder.name}</span>
                  </div>
                </td>
                <td className="py-2 px-3 text-xs text-zinc-500">Folder</td>
                <td className="py-2 px-3 text-xs text-zinc-500 text-right">—</td>
                <td className="py-2 px-3 text-xs text-zinc-500 hidden md:table-cell">
                  {formatDate(folder.mtime)}
                </td>
                <td className="py-2 pl-2 pr-4 text-right" />
              </tr>
            ))}

            {files.map((file) => {
              const isSelected = selectedFile?.path === file.path;
              return (
                <tr
                  key={file.path}
                  onClick={() => onSelectFile(file)}
                  onDoubleClick={() => onOpenFile(file)}
                  className={`cursor-pointer transition-colors ${
                    isSelected ? 'bg-indigo-500/15' : 'hover:bg-zinc-800/50'
                  }`}
                >
                  <td className="py-2 pl-4 pr-2">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-9 h-9 rounded-md bg-zinc-950 border border-zinc-800 overflow-hidden flex items-center justify-center shrink-0">
                        {file.mediaType === 'audio' ? (
                          <Music className="w-4 h-4 text-emerald-400" />
                        ) : (
                          <img
                            src={getThumbUrl(file.path)}
                            alt=""
                            loading="lazy"
                            className="w-full h-full object-cover"
                            onError={(e) => {
                              (e.currentTarget as HTMLImageElement).style.display = 'none';
                            }}
                          />
                        )}
                      </div>
                      <span className="text-zinc-100 truncate">{file.name}</span>
                    </div>
                  </td>
                  <td className="py-2 px-3">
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
                  </td>
                  <td className="py-2 px-3 text-xs text-zinc-400 text-right font-mono">
                    {formatBytes(file.size)}
                  </td>
                  <td className="py-2 px-3 text-xs text-zinc-400 hidden md:table-cell">
                    {formatDate(file.mtime)}
                  </td>
                  <td className="py-2 pl-2 pr-4 text-right">
                    <div className="inline-flex items-center gap-1">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onOpenFile(file);
                        }}
                        className="p-1.5 rounded-md text-zinc-300 hover:bg-indigo-500 hover:text-white transition-colors"
                        title={file.mediaType === 'image' ? 'View image' : 'Open player'}
                      >
                        {file.mediaType === 'image' ? (
                          <Eye className="w-3.5 h-3.5" />
                        ) : (
                          <Play className="w-3.5 h-3.5 fill-current" />
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onInspectFile(file);
                        }}
                        className="p-1.5 rounded-md text-zinc-400 hover:bg-zinc-700 hover:text-zinc-100 transition-colors"
                        title="File Info"
                      >
                        <Info className="w-3.5 h-3.5" />
                      </button>
                      <a
                        href={getDownloadUrl(file.path)}
                        download={file.name}
                        onClick={(e) => e.stopPropagation()}
                        className="p-1.5 rounded-md text-zinc-400 hover:bg-zinc-700 hover:text-zinc-100 transition-colors"
                        title="Download file"
                      >
                        <Download className="w-3.5 h-3.5" />
                      </a>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

