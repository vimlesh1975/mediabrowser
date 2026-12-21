import type {
  BrowseResponse,
  FileInfoResponse,
  MediaFilter,
  RootsResponse,
  SortField,
  SortOrder,
  TreeResponse,
} from './types';

async function fetchJson<T>(url: string, signal?: AbortSignal): Promise<T> {
  const res = await fetch(url, { signal });
  if (!res.ok) {
    let message = `Request failed (${res.status})`;
    try {
      const data = await res.json();
      if (data?.error) message = data.error;
    } catch {
      // ignore json parse error
    }
    throw new Error(message);
  }
  return res.json() as Promise<T>;
}

export function fetchRoots(): Promise<RootsResponse> {
  return fetchJson<RootsResponse>('/api/roots');
}

export function fetchTree(dirPath: string): Promise<TreeResponse> {
  const params = new URLSearchParams({ path: dirPath });
  return fetchJson<TreeResponse>(`/api/tree?${params.toString()}`);
}

export function browseDirectory(
  dirPath: string,
  options: {
    type: MediaFilter;
    sort: SortField;
    order: SortOrder;
    q: string;
  },
  signal?: AbortSignal,
): Promise<BrowseResponse> {
  const params = new URLSearchParams({
    path: dirPath,
    type: options.type,
    sort: options.sort,
    order: options.order,
  });
  if (options.q.trim()) {
    params.set('q', options.q.trim());
  }
  return fetchJson<BrowseResponse>(`/api/browse?${params.toString()}`, signal);
}

export function fetchFileInfo(filePath: string, signal?: AbortSignal): Promise<FileInfoResponse> {
  const params = new URLSearchParams({ path: filePath });
  return fetchJson<FileInfoResponse>(`/api/info?${params.toString()}`, signal);
}

export function getMediaUrl(filePath: string): string {
  return `/api/media?path=${encodeURIComponent(filePath)}`;
}

export function getDownloadUrl(filePath: string): string {
  return `/api/media?path=${encodeURIComponent(filePath)}&download=1`;
}

export function getThumbUrl(filePath: string): string {
  return `/api/thumb?path=${encodeURIComponent(filePath)}`;
}

export function getTranscodeUrl(filePath: string, startTimeSec = 0): string {
  const params = new URLSearchParams({ path: filePath });
  if (startTimeSec > 0) {
    params.set('t', startTimeSec.toFixed(2));
  }
  return `/api/transcode?${params.toString()}`;
}

export function formatBytes(bytes: number): string {
  if (bytes === 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  const i = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  const value = bytes / Math.pow(1024, i);
  return `${value.toFixed(i === 0 ? 0 : value >= 100 ? 0 : 1)} ${units[i]}`;
}

export function formatDate(ms: number): string {
  return new Intl.DateTimeFormat(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(ms));
}

export function formatDuration(seconds: number | null | undefined): string {
  if (seconds == null || !Number.isFinite(seconds) || seconds < 0) return '--:--';
  const total = Math.floor(seconds);
  const hrs = Math.floor(total / 3600);
  const mins = Math.floor((total % 3600) / 60);
  const secs = total % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  if (hrs > 0) return `${hrs}:${pad(mins)}:${pad(secs)}`;
  return `${pad(mins)}:${pad(secs)}`;
}

export function formatBitrate(bps: number | null | undefined): string {
  if (!bps || !Number.isFinite(bps)) return '—';
  if (bps >= 1_000_000) return `${(bps / 1_000_000).toFixed(1)} Mbps`;
  return `${Math.round(bps / 1000)} kbps`;
}
