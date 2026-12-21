import { useEffect, useState, useCallback } from 'react';
import { FolderOpen, AlertCircle, Loader2 } from 'lucide-react';
import { browseDirectory, fetchRoots } from './api';
import { FolderTree } from './components/FolderTree';
import { Toolbar } from './components/Toolbar';
import { GalleryGrid } from './components/GalleryGrid';
import { GalleryList } from './components/GalleryList';
import { FileInfoPanel } from './components/FileInfoPanel';
import { MediaLightbox } from './components/MediaLightbox';
import type {
  BrowseResponse,
  DriveItem,
  MediaFile,
  MediaFilter,
  QuickAccessItem,
  SortField,
  SortOrder,
  ViewMode,
} from './types';

export default function App() {
  const [quickAccess, setQuickAccess] = useState<QuickAccessItem[]>([]);
  const [drives, setDrives] = useState<DriveItem[]>([]);
  const [currentPath, setCurrentPath] = useState<string>('');
  const [browseData, setBrowseData] = useState<BrowseResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [typeFilter, setTypeFilter] = useState<MediaFilter>('all');
  const [sortBy, setSortBy] = useState<SortField>('name');
  const [sortOrder, setSortOrder] = useState<SortOrder>('asc');
  const [viewMode, setViewMode] = useState<ViewMode>('grid');
  const [gridSize, setGridSize] = useState<number>(200);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [refreshTick, setRefreshTick] = useState(0);

  const [showSidebar, setShowSidebar] = useState(true);
  const [showInfoPanel, setShowInfoPanel] = useState(true);
  const [selectedFile, setSelectedFile] = useState<MediaFile | null>(null);
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);

  // Load Quick Access & System Drives on startup
  useEffect(() => {
    fetchRoots()
      .then((data) => {
        setQuickAccess(data.quickAccess);
        setDrives(data.drives);
        setCurrentPath((prev) => prev || data.defaultPath);
      })
      .catch((err) => {
        setError(err instanceof Error ? err.message : 'Failed to connect to media server');
      });
  }, []);

  // Browse current folder whenever path / filter / sort / search changes
  useEffect(() => {
    if (!currentPath) return;

    const controller = new AbortController();
    setLoading(true);
    setError(null);

    browseDirectory(
      currentPath,
      {
        type: typeFilter,
        sort: sortBy,
        order: sortOrder,
        q: searchQuery,
      },
      controller.signal,
    )
      .then((data) => {
        setBrowseData(data);
        setLoading(false);
      })
      .catch((err) => {
        if (controller.signal.aborted) return;
        setError(err instanceof Error ? err.message : 'Failed to load folder');
        setLoading(false);
      });

    return () => controller.abort();
  }, [currentPath, typeFilter, sortBy, sortOrder, searchQuery, refreshTick]);

  const handleNavigate = useCallback((nextPath: string) => {
    setCurrentPath(nextPath);
    setSearchQuery('');
    setSelectedFile(null);
    setLightboxIndex(null);
  }, []);

  const handleOpenFile = useCallback(
    (file: MediaFile) => {
      setSelectedFile(file);
      const idx = browseData?.files.findIndex((f) => f.path === file.path) ?? -1;
      if (idx >= 0) {
        setLightboxIndex(idx);
      }
    },
    [browseData],
  );

  const handleInspectFile = useCallback((file: MediaFile) => {
    setSelectedFile(file);
    setShowInfoPanel(true);
  }, []);

  const folders = browseData?.folders ?? [];
  const files = browseData?.files ?? [];
  const counts = browseData?.counts ?? { all: 0, image: 0, video: 0, audio: 0 };

  return (
    <div className="h-screen w-screen flex bg-zinc-950 text-zinc-100 overflow-hidden">
      {/* Left Sidebar: Folder Tree */}
      {showSidebar && (
        <FolderTree
          quickAccess={quickAccess}
          drives={drives}
          currentPath={currentPath}
          onSelectPath={handleNavigate}
        />
      )}

      {/* Main Column */}
      <div className="flex-1 flex flex-col min-w-0 h-full overflow-hidden">
        <Toolbar
          currentPath={currentPath}
          parentPath={browseData?.parentPath ?? null}
          breadcrumbs={browseData?.breadcrumbs ?? []}
          counts={counts}
          typeFilter={typeFilter}
          sortBy={sortBy}
          sortOrder={sortOrder}
          viewMode={viewMode}
          gridSize={gridSize}
          searchQuery={searchQuery}
          loading={loading}
          showSidebar={showSidebar}
          showInfoPanel={showInfoPanel}
          onNavigate={handleNavigate}
          onRefresh={() => setRefreshTick((t) => t + 1)}
          onTypeFilterChange={setTypeFilter}
          onSortByChange={setSortBy}
          onToggleSortOrder={() => setSortOrder((o) => (o === 'asc' ? 'desc' : 'asc'))}
          onViewModeChange={setViewMode}
          onGridSizeChange={setGridSize}
          onSearchChange={setSearchQuery}
          onToggleSidebar={() => setShowSidebar((s) => !s)}
          onToggleInfoPanel={() => setShowInfoPanel((s) => !s)}
        />

        {/* Workspace Area: Gallery + Right File Info Inspector */}
        <div className="flex-1 flex min-h-0 overflow-hidden">
          <main className="flex-1 overflow-y-auto relative">
            {error && (
              <div className="m-4 p-4 rounded-xl bg-rose-500/10 border border-rose-500/30 flex items-center gap-3 text-rose-200 text-sm">
                <AlertCircle className="w-5 h-5 shrink-0 text-rose-400" />
                <span>{error}</span>
              </div>
            )}

            {loading && !browseData && (
              <div className="h-full flex flex-col items-center justify-center gap-3 text-zinc-400">
                <Loader2 className="w-7 h-7 animate-spin text-indigo-400" />
                <span className="text-sm">Loading media...</span>
              </div>
            )}

            {!loading && !error && folders.length === 0 && files.length === 0 && (
              <div className="h-full flex flex-col items-center justify-center text-zinc-500 p-8 text-center">
                <FolderOpen className="w-12 h-12 mb-3 opacity-30" />
                <p className="text-sm font-medium text-zinc-300">No media files in this folder</p>
                <p className="text-xs mt-1 max-w-sm">
                  {searchQuery || typeFilter !== 'all'
                    ? 'Try clearing your search or switching the media type filter to All.'
                    : 'Choose another folder from the sidebar or type a path in the address bar.'}
                </p>
              </div>
            )}

            {(folders.length > 0 || files.length > 0) &&
              (viewMode === 'grid' ? (
                <GalleryGrid
                  folders={folders}
                  files={files}
                  gridSize={gridSize}
                  selectedFile={selectedFile}
                  onOpenFolder={handleNavigate}
                  onSelectFile={setSelectedFile}
                  onOpenFile={handleOpenFile}
                  onInspectFile={handleInspectFile}
                />
              ) : (
                <GalleryList
                  folders={folders}
                  files={files}
                  selectedFile={selectedFile}
                  onOpenFolder={handleNavigate}
                  onSelectFile={setSelectedFile}
                  onOpenFile={handleOpenFile}
                  onInspectFile={handleInspectFile}
                />
              ))}
          </main>

          {showInfoPanel && (
            <FileInfoPanel
              file={selectedFile}
              onClose={() => setShowInfoPanel(false)}
              onPlay={handleOpenFile}
            />
          )}
        </div>

        {/* Status Bar */}
        <footer className="px-4 py-1.5 border-t border-zinc-800/80 bg-zinc-900/60 text-[11px] text-zinc-500 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            <span>{folders.length} folders</span>
            <span>·</span>
            <span>{files.length} media files</span>
            {selectedFile && (
              <>
                <span>·</span>
                <span className="text-zinc-300 truncate max-w-md">{selectedFile.name}</span>
              </>
            )}
          </div>
          <div className="hidden sm:block">
            Double-click any file to play · Supports P2/MXF, ProRes, XDCAM, Images, Video & Audio
          </div>
        </footer>
      </div>

      {/* Fullscreen Media Player / Lightbox */}
      {lightboxIndex !== null && files[lightboxIndex] && (
        <MediaLightbox
          files={files}
          currentIndex={lightboxIndex}
          onClose={() => setLightboxIndex(null)}
          onNavigate={(idx) => {
            setLightboxIndex(idx);
            if (files[idx]) setSelectedFile(files[idx]);
          }}
        />
      )}
    </div>
  );
}

