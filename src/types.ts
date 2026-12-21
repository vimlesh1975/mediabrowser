export type MediaType = 'image' | 'video' | 'audio';
export type MediaFilter = 'all' | MediaType;
export type SortField = 'name' | 'date' | 'size';
export type SortOrder = 'asc' | 'desc';
export type ViewMode = 'grid' | 'list';

export interface QuickAccessItem {
  name: string;
  path: string;
  icon: 'image' | 'video' | 'audio' | 'download' | 'desktop' | 'home';
}

export interface DriveItem {
  name: string;
  path: string;
  kind: 'drive';
}

export interface RootsResponse {
  quickAccess: QuickAccessItem[];
  drives: DriveItem[];
  defaultPath: string;
  capabilities?: {
    ffmpegAvailable: boolean;
    ffprobeAvailable: boolean;
  };
}

export interface TreeChild {
  name: string;
  path: string;
  hasChildren: boolean;
}

export interface TreeResponse {
  path: string;
  children: TreeChild[];
}

export interface BreadcrumbItem {
  name: string;
  path: string;
}

export interface FolderItem {
  name: string;
  path: string;
  mtime: number;
}

export interface MediaFile {
  name: string;
  path: string;
  size: number;
  mtime: number;
  mediaType: MediaType;
  ext: string;
  mimeType: string;
  needsTranscode?: boolean;
  needsThumbTranscode?: boolean;
}

export interface BrowseResponse {
  currentPath: string;
  parentPath: string | null;
  breadcrumbs: BreadcrumbItem[];
  folders: FolderItem[];
  files: MediaFile[];
  counts: {
    all: number;
    image: number;
    video: number;
    audio: number;
  };
}

export interface ProbeVideoInfo {
  codec: string | null;
  codecLongName: string | null;
  profile: string | null;
  codecTag: string | null;
  width: number | null;
  height: number | null;
  aspectRatio: string | null;
  pixFmt: string | null;
  frameRate: number | null;
  colorSpace: string | null;
  bitRate: number | null;
}

export interface ProbeAudioInfo {
  codec: string | null;
  codecLongName: string | null;
  channels: number | null;
  channelLayout: string | null;
  sampleRate: number | null;
  bitRate: number | null;
  trackCount: number;
}

export interface ProbeMetadata {
  formatName: string | null;
  broadcastFormat: string | null;
  duration: number | null;
  bitRate: number | null;
  needsTranscode: boolean;
  video: ProbeVideoInfo | null;
  audio: ProbeAudioInfo | null;
  tags: Record<string, string> | null;
}

export interface FileInfoResponse {
  name: string;
  path: string;
  directory: string;
  size: number;
  mtime: number;
  birthtime: number;
  mediaType: MediaType;
  ext: string;
  mimeType: string;
  needsTranscode: boolean;
  probe: ProbeMetadata | null;
}
