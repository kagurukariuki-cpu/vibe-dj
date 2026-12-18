const envUrl = (import.meta as any).env?.VITE_SERVER_URL as string | undefined;
const SERVER = (envUrl && envUrl.replace(/\/+$/, '')) || 'http://localhost:3001';

export interface YouTubeSearchResult {
  title: string;
  url: string;
  duration: number;
  thumbnail?: string;
  channel?: string;
  videoId?: string;
}

export interface ResolvedYouTube {
  title: string;
  duration: number;
  streamUrl: string;
  videoId?: string;
}

export function extractYouTubeId(raw: string): string | null {
  const input = raw.trim();
  if (!input) return null;
  if (/^[a-zA-Z0-9_-]{11}$/.test(input)) return input;
  try {
    const url = new URL(input);
    const host = url.hostname.replace(/^www\./, '');
    if (host === 'youtu.be') {
      const id = url.pathname.split('/').filter(Boolean)[0];
      return id && /^[a-zA-Z0-9_-]{11}$/.test(id) ? id : null;
    }
    if (host.endsWith('youtube.com')) {
      const v = url.searchParams.get('v');
      if (v && /^[a-zA-Z0-9_-]{11}$/.test(v)) return v;
      const parts = url.pathname.split('/').filter(Boolean);
      const idx = parts.findIndex((p) => p === 'embed' || p === 'shorts' || p === 'live');
      if (idx >= 0 && parts[idx + 1] && /^[a-zA-Z0-9_-]{11}$/.test(parts[idx + 1])) {
        return parts[idx + 1];
      }
    }
  } catch {
    return null;
  }
  return null;
}

export async function searchYouTube(query: string): Promise<YouTubeSearchResult[]> {
  const res = await fetch(`${SERVER}/api/youtube/search`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ query }),
  });
  if (!res.ok) {
    let msg = `Search failed (${res.status})`;
    try { const b = await res.json(); if (b.error) msg = b.error; } catch { /* */ }
    throw new Error(msg);
  }
  const data = await res.json();
  const results: YouTubeSearchResult[] = data.results ?? [];
  return results.map((r) => ({
    ...r,
    videoId: r.videoId || extractYouTubeId(r.url) || undefined,
  }));
}

export async function resolveYouTube(url: string): Promise<ResolvedYouTube> {
  const res = await fetch(`${SERVER}/api/youtube/resolve`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ url }),
  });
  if (!res.ok) {
    let msg = `Resolve failed (${res.status})`;
    try { const b = await res.json(); if (b.error) msg = b.error; } catch { /* */ }
    throw new Error(msg);
  }
  const data = await res.json();
  return { ...data, videoId: data.videoId || extractYouTubeId(url) || undefined };
}

export async function fetchYouTubeAudioBuffer(
  ctx: AudioContext,
  streamUrl: string
): Promise<AudioBuffer> {
  const fullUrl = streamUrl.startsWith('http') ? streamUrl : `${SERVER}${streamUrl}`;
  const res = await fetch(fullUrl);
  if (!res.ok) throw new Error(`Audio fetch failed (${res.status})`);
  const arrayBuffer = await res.arrayBuffer();
  return ctx.decodeAudioData(arrayBuffer);
}

export async function pingServer(): Promise<boolean> {
  try {
    const res = await fetch(`${SERVER}/health`);
    return res.ok;
  } catch {
    return false;
  }
}
