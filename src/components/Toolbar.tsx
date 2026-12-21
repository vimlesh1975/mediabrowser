import { useState, useEffect } from 'react';
import {
  ArrowUp,
  RefreshCw,
  Search,
  LayoutGrid,
  List,
  ArrowUpDown,
  ChevronRight,
  Info,
  X,
  PanelLeft,
} from 'lucide-react';
import type {
  BreadcrumbItem,
  MediaFilter,
  SortField,
  SortOrder,
  ViewMode,
} from '../types';

interface ToolbarProps {
  currentPath: string;
  parentPath: string | null;
  breadcrumbs: BreadcrumbItem[];
  counts: { all: number; image: number; video: number; audio: number };
  typeFilter: MediaFilter;
  sortBy: SortField;
  sortOrder: SortOrder;
  viewMode: ViewMode;
  gridSize: number;
  searchQuery: string;
  loading: boolean;
  showSidebar: boolean;
  showInfoPanel: boolean;
  onNavigate: (path: string) => void;
  onRefresh: () => void;
  onTypeFilterChange: (filter: MediaFilter) => void;
  onSortByChange: (field: SortField) => void;
  onToggleSortOrder: () => void;
  onViewModeChange: (mode: ViewMode) => void;
  onGridSizeChange: (size: number) => void;
  onSearchChange: (q: string) => void;
  onToggleSidebar: () => void;
  onToggleInfoPanel: () => void;
}

export function Toolbar({
  currentPath,
  parentPath,
  breadcrumbs,
  counts,
  typeFilter,
  sortBy,
  sortOrder,
  viewMode,
  gridSize,
  searchQuery,
  loading,
  showSidebar,
  showInfoPanel,
  onNavigate,
  onRefresh,
  onTypeFilterChange,
  onSortByChange,
  onToggleSortOrder,
  onViewModeChange,
  onGridSizeChange,
  onSearchChange,
  onToggleSidebar,
  onToggleInfoPanel,
}: ToolbarProps) {
  const [editingPath, setEditingPath] = useState(false);
  const [pathDraft, setPathDraft] = useState(currentPath);

  useEffect(() => {
    setPathDraft(currentPath);
  }, [currentPath]);

  const handlePathSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = pathDraft.trim();
    if (trimmed) {
      onNavigate(trimmed);
    }
    setEditingPath(false);
  };

  const filterTabs: { id: MediaFilter; label: string; count: number }[] = [
    { id: 'all', label: 'All', count: counts.all },
    { id: 'image', label: 'Images', count: counts.image },
    { id: 'video', label: 'Videos', count: counts.video },
    { id: 'audio', label: 'Audio', count: counts.audio },
  ];

  return (
    <header className="border-b border-zinc-800/80 bg-zinc-900/70 backdrop-blur-sm shrink-0">
      {/* Row 1: Navigation & Breadcrumbs / Path Bar */}
      <div className="flex items-center gap-2 px-3 py-2 border-b border-zinc-800/60">
        <button
          type="button"
          onClick={onToggleSidebar}
          className={`p-1.5 rounded-md transition-colors ${
            showSidebar
              ? 'bg-zinc-800 text-zinc-100'
              : 'text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100'
          }`}
          title="Toggle folder tree"
        >
          <PanelLeft className="w-4 h-4" />
        </button>

        <button
          type="button"
          onClick={() => parentPath && onNavigate(parentPath)}
          disabled={!parentPath}
          className="p-1.5 rounded-md text-zinc-300 hover:bg-zinc-800 disabled:opacity-35 disabled:pointer-events-none transition-colors"
          title="Go to parent folder"
        >
          <ArrowUp className="w-4 h-4" />
        </button>

        <button
          type="button"
          onClick={onRefresh}
          className="p-1.5 rounded-md text-zinc-300 hover:bg-zinc-800 transition-colors"
          title="Refresh folder"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin text-indigo-400' : ''}`} />
        </button>

        {/* Breadcrumbs or editable path input */}
        <div className="flex-1 min-w-0">
          {editingPath ? (
            <form onSubmit={handlePathSubmit} className="flex items-center">
              <input
                type="text"
                autoFocus
                value={pathDraft}
                onChange={(e) => setPathDraft(e.target.value)}
                onBlur={() => setEditingPath(false)}
                onKeyDown={(e) => {
                  if (e.key === 'Escape') {
                    setPathDraft(currentPath);
                    setEditingPath(false);
                  }
                }}
                className="w-full px-2.5 py-1 text-sm bg-zinc-950 border border-indigo-500 rounded-md text-zinc-100 focus:outline-none font-mono"
                placeholder="Enter folder path..."
              />
            </form>
          ) : (
            <div
              onClick={() => setEditingPath(true)}
              className="flex items-center gap-0.5 px-2.5 py-1 bg-zinc-950/80 border border-zinc-800 hover:border-zinc-700 rounded-md overflow-x-auto cursor-text min-h-[30px]"
              title="Click to type a folder path"
            >
              {breadcrumbs.map((crumb, idx) => (
                <div key={crumb.path} className="flex items-center shrink-0">
                  {idx > 0 && <ChevronRight className="w-3.5 h-3.5 text-zinc-600 mx-0.5" />}
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onNavigate(crumb.path);
                    }}
                    className={`px-1.5 py-0.5 rounded text-xs transition-colors ${
                      idx === breadcrumbs.length - 1
                        ? 'text-zinc-100 font-medium'
                        : 'text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800'
                    }`}
                  >
                    {crumb.name}
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Search */}
        <div className="relative w-56 shrink-0">
          <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Filter this folder..."
            className="w-full pl-8 pr-7 py-1 text-sm bg-zinc-950/80 border border-zinc-800 rounded-md text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:border-indigo-500"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => onSearchChange('')}
              className="absolute right-2 top-1/2 -translate-y-1/2 text-zinc-500 hover:text-zinc-200"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        <button
          type="button"
          onClick={onToggleInfoPanel}
          className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium transition-colors ${
            showInfoPanel
              ? 'bg-indigo-500/20 text-indigo-300 border border-indigo-500/40'
              : 'text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100 border border-transparent'
          }`}
          title="Toggle File Info inspector"
        >
          <Info className="w-4 h-4" />
          <span className="hidden sm:inline">File Info</span>
        </button>
      </div>

      {/* Row 2: Media Type Filters, Sort, View Mode & Thumbnail Size */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-1.5">
        {/* Type filters */}
        <div className="flex items-center gap-1">
          {filterTabs.map((tab) => {
            const active = typeFilter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => onTypeFilterChange(tab.id)}
                className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium transition-colors ${
                  active
                    ? 'bg-indigo-500 text-white shadow-sm'
                    : 'text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800'
                }`}
              >
                <span>{tab.label}</span>
                <span
                  className={`px-1.5 py-0.2 rounded-full text-[10px] ${
                    active ? 'bg-white/20 text-white' : 'bg-zinc-800 text-zinc-400'
                  }`}
                >
                  {tab.count}
                </span>
              </button>
            );
          })}
        </div>

        {/* Sort + View controls */}
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1">
            <select
              value={sortBy}
              onChange={(e) => onSortByChange(e.target.value as SortField)}
              className="bg-zinc-950 border border-zinc-800 rounded-md px-2 py-1 text-xs text-zinc-200 focus:outline-none focus:border-indigo-500"
              aria-label="Sort by"
            >
              <option value="name">Sort: Name</option>
              <option value="date">Sort: Date</option>
              <option value="size">Sort: Size</option>
            </select>
            <button
              type="button"
              onClick={onToggleSortOrder}
              className="p-1.5 rounded-md bg-zinc-950 border border-zinc-800 text-zinc-300 hover:text-zinc-100 hover:border-zinc-700"
              title={`Order: ${sortOrder === 'asc' ? 'Ascending' : 'Descending'}`}
            >
              <ArrowUpDown className="w-3.5 h-3.5" />
            </button>
          </div>

          {viewMode === 'grid' && (
            <div className="hidden md:flex items-center gap-2 pl-2 border-l border-zinc-800">
              <span className="text-[11px] text-zinc-500">Size</span>
              <input
                type="range"
                min={140}
                max={320}
                step={20}
                value={gridSize}
                onChange={(e) => onGridSizeChange(Number(e.target.value))}
                className="w-20 accent-indigo-500 cursor-pointer"
                aria-label="Thumbnail size"
              />
            </div>
          )}

          <div className="flex items-center bg-zinc-950 border border-zinc-800 rounded-md p-0.5">
            <button
              type="button"
              onClick={() => onViewModeChange('grid')}
              className={`p-1 rounded transition-colors ${
                viewMode === 'grid' ? 'bg-zinc-800 text-zinc-100' : 'text-zinc-500 hover:text-zinc-200'
              }`}
              title="Grid view"
            >
              <LayoutGrid className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => onViewModeChange('list')}
              className={`p-1 rounded transition-colors ${
                viewMode === 'list' ? 'bg-zinc-800 text-zinc-100' : 'text-zinc-500 hover:text-zinc-200'
              }`}
              title="List view"
            >
              <List className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>
    </header>
  );
}

