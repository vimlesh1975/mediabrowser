import { useState, useCallback } from 'react';
import {
  ChevronRight,
  ChevronDown,
  Folder,
  FolderOpen,
  HardDrive,
  Image,
  Film,
  Music,
  Download,
  Monitor,
  Home,
  Loader2,
} from 'lucide-react';
import { fetchTree } from '../api';
import type { DriveItem, QuickAccessItem, TreeChild } from '../types';

interface FolderTreeProps {
  quickAccess: QuickAccessItem[];
  drives: DriveItem[];
  currentPath: string;
  onSelectPath: (path: string) => void;
}

function normalizeForCompare(p: string): string {
  return p.replace(/[\\/]+$/, '').toLowerCase();
}

function QuickIcon({ icon }: { icon: QuickAccessItem['icon'] }) {
  const cls = 'w-4 h-4 shrink-0';
  switch (icon) {
    case 'image':
      return <Image className={`${cls} text-sky-400`} />;
    case 'video':
      return <Film className={`${cls} text-violet-400`} />;
    case 'audio':
      return <Music className={`${cls} text-emerald-400`} />;
    case 'download':
      return <Download className={`${cls} text-amber-400`} />;
    case 'desktop':
      return <Monitor className={`${cls} text-zinc-400`} />;
    default:
      return <Home className={`${cls} text-indigo-400`} />;
  }
}

interface TreeNodeProps {
  name: string;
  path: string;
  hasChildren: boolean;
  isDrive?: boolean;
  depth: number;
  currentPath: string;
  onSelectPath: (path: string) => void;
}

function TreeNode({
  name,
  path,
  hasChildren,
  isDrive = false,
  depth,
  currentPath,
  onSelectPath,
}: TreeNodeProps) {
  const [expanded, setExpanded] = useState(false);
  const [loading, setLoading] = useState(false);
  const [children, setChildren] = useState<TreeChild[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const isSelected = normalizeForCompare(currentPath) === normalizeForCompare(path);

  const toggleExpand = useCallback(
    async (e: React.MouseEvent) => {
      e.stopPropagation();
      if (!hasChildren && !isDrive) return;

      if (expanded) {
        setExpanded(false);
        return;
      }

      setExpanded(true);
      if (children === null) {
        setLoading(true);
        setError(null);
        try {
          const data = await fetchTree(path);
          setChildren(data.children);
        } catch (err) {
          setError(err instanceof Error ? err.message : 'Cannot open');
          setChildren([]);
        } finally {
          setLoading(false);
        }
      }
    },
    [children, expanded, hasChildren, isDrive, path],
  );

  const canExpand = isDrive || hasChildren;

  return (
    <div>
      <div
        onClick={() => onSelectPath(path)}
        style={{ paddingLeft: `${depth * 14 + 8}px` }}
        className={`group flex items-center gap-1.5 py-1.5 pr-2 rounded-md cursor-pointer text-sm select-none transition-colors ${
          isSelected
            ? 'bg-indigo-500/20 text-indigo-200 font-medium'
            : 'text-zinc-300 hover:bg-zinc-800/80 hover:text-zinc-100'
        }`}
        title={path}
      >
        <button
          type="button"
          onClick={toggleExpand}
          disabled={!canExpand}
          className={`w-4 h-4 flex items-center justify-center rounded hover:bg-zinc-700/70 shrink-0 ${
            canExpand ? 'text-zinc-400' : 'opacity-0 pointer-events-none'
          }`}
          aria-label={expanded ? 'Collapse folder' : 'Expand folder'}
        >
          {loading ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin text-indigo-400" />
          ) : expanded ? (
            <ChevronDown className="w-3.5 h-3.5" />
          ) : (
            <ChevronRight className="w-3.5 h-3.5" />
          )}
        </button>

        {isDrive ? (
          <HardDrive className={`w-4 h-4 shrink-0 ${isSelected ? 'text-indigo-400' : 'text-zinc-400'}`} />
        ) : expanded || isSelected ? (
          <FolderOpen className="w-4 h-4 shrink-0 text-amber-400" />
        ) : (
          <Folder className="w-4 h-4 shrink-0 text-amber-400/80" />
        )}

        <span className="truncate">{name}</span>
      </div>

      {expanded && (
        <div>
          {error && (
            <div
              style={{ paddingLeft: `${(depth + 1) * 14 + 24}px` }}
              className="py-1 text-xs text-rose-400/80 truncate"
            >
              {error}
            </div>
          )}
          {children && children.length === 0 && !loading && !error && (
            <div
              style={{ paddingLeft: `${(depth + 1) * 14 + 24}px` }}
              className="py-1 text-xs text-zinc-500 italic"
            >
              No subfolders
            </div>
          )}
          {children?.map((child) => (
            <TreeNode
              key={child.path}
              name={child.name}
              path={child.path}
              hasChildren={child.hasChildren}
              depth={depth + 1}
              currentPath={currentPath}
              onSelectPath={onSelectPath}
            />
          ))}
        </div>
      )}
    </div>
  );
}

export function FolderTree({
  quickAccess,
  drives,
  currentPath,
  onSelectPath,
}: FolderTreeProps) {
  return (
    <aside className="w-64 shrink-0 border-r border-zinc-800/80 bg-zinc-900/50 flex flex-col h-full overflow-hidden">
      <div className="px-4 py-3.5 border-b border-zinc-800/80 flex items-center gap-2.5">
        <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-indigo-500 to-violet-600 flex items-center justify-center shadow-sm">
          <Film className="w-4 h-4 text-white" />
        </div>
        <div>
          <h1 className="text-sm font-semibold tracking-tight text-zinc-100">Media Browser</h1>
          <p className="text-[11px] text-zinc-500">P2 · ProRes · XDCAM · All Media</p>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-2 space-y-4">
        {quickAccess.length > 0 && (
          <div>
            <div className="px-2 pb-1.5 text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
              Quick Access
            </div>
            <div className="space-y-0.5">
              {quickAccess.map((item) => {
                const active = normalizeForCompare(currentPath) === normalizeForCompare(item.path);
                return (
                  <button
                    key={item.path}
                    type="button"
                    onClick={() => onSelectPath(item.path)}
                    className={`w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-md text-sm transition-colors text-left ${
                      active
                        ? 'bg-indigo-500/20 text-indigo-200 font-medium'
                        : 'text-zinc-300 hover:bg-zinc-800/80 hover:text-zinc-100'
                    }`}
                    title={item.path}
                  >
                    <QuickIcon icon={item.icon} />
                    <span className="truncate">{item.name}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        <div>
          <div className="px-2 pb-1.5 text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
            Folders & Drives
          </div>
          <div className="space-y-0.5">
            {drives.map((drive) => (
              <TreeNode
                key={drive.path}
                name={drive.name}
                path={drive.path}
                hasChildren={true}
                isDrive={true}
                depth={0}
                currentPath={currentPath}
                onSelectPath={onSelectPath}
              />
            ))}
          </div>
        </div>
      </div>
    </aside>
  );
}

