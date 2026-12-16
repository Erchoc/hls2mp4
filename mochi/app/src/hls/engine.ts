import mux from 'mux.js';
import { File } from 'expo-file-system';
import {
  MediaPlaylist,
  Segment,
  Variant,
  parsePlaylist,
  variantLabel,
} from './parser';

export type Analysis = {
  mediaUrl: string;
  variants: Variant[];
  selected: number;
  media: MediaPlaylist;
  titleGuess: string;
};

export type Progress = {
  done: number;
  total: number;
  bytes: number;
};

async function fetchText(url: string, signal?: AbortSignal): Promise<string> {
  const res = await fetch(url, { signal });
  if (!res.ok) throw new Error(`请求失败 (${res.status})`);
  return res.text();
}

async function fetchBytes(url: string, range: Segment['range'], signal?: AbortSignal) {
  let lastErr: unknown;
  for (let attempt = 0; attempt < 4; attempt++) {
    try {
      const headers: Record<string, string> = {};
      if (range) headers.Range = `bytes=${range.offset}-${range.offset + range.length - 1}`;
      const res = await fetch(url, { signal, headers });
      if (!res.ok) throw new Error(`分片请求失败 (${res.status})`);
      return new Uint8Array(await res.arrayBuffer());
    } catch (e) {
      if (signal?.aborted) throw e;
      lastErr = e;
      await new Promise((r) => setTimeout(r, 400 * (attempt + 1)));
    }
  }
  throw lastErr instanceof Error ? lastErr : new Error('分片下载失败');
}

export function guessTitle(url: string): string {
  try {
    const path = url.split(/[?#]/)[0];
    const parts = path.split('/').filter(Boolean);
    let name = parts[parts.length - 1] || '';
    if (/^(index|playlist|master|chunklist|main|video)\.m3u8$/i.test(name) || !name) {
      name = parts[parts.length - 2] || name;
    }
    name = decodeURIComponent(name).replace(/\.m3u8$/i, '');
    return name.slice(0, 60) || 'video';
  } catch {
    return 'video';
  }
}

export function isM3u8Like(text: string): boolean {
  return /^https?:\/\/\S+$/i.test(text.trim()) && /m3u8/i.test(text);
}

export async function analyze(rawUrl: string, signal?: AbortSignal): Promise<Analysis> {
  const url = rawUrl.trim();
  if (!/^https?:\/\//i.test(url)) throw new Error('请粘贴以 http(s):// 开头的 m3u8 链接');
  const text = await fetchText(url, signal);
  const first = parsePlaylist(text, url);
  let variants: Variant[] = [];
  let mediaUrl = url;
  let media: MediaPlaylist;
  if (first.kind === 'master') {
    if (!first.variants.length) throw new Error('播放列表里没有可用的清晰度');
    variants = first.variants;
    mediaUrl = variants[0].url;
    const second = parsePlaylist(await fetchText(mediaUrl, signal), mediaUrl);
    if (second.kind !== 'media') throw new Error('不支持嵌套的主播放列表');
    media = second;
  } else {
    media = first;
  }
  return { mediaUrl, variants, selected: 0, media, titleGuess: guessTitle(url) };
}

export async function loadVariant(v: Variant, signal?: AbortSignal): Promise<MediaPlaylist> {
  const p = parsePlaylist(await fetchText(v.url, signal), v.url);
  if (p.kind !== 'media') throw new Error('不支持嵌套的主播放列表');
  return p;
}

export { variantLabel };

/** Lossless TS -> fragmented MP4 remuxer (no re-encoding). */
function createRemuxer(write: (b: Uint8Array) => void) {
  const t = new (mux as any).mp4.Transmuxer({ keepOriginalTimestamps: false });
  let wroteInit = false;
  t.on('data', (s: { initSegment: Uint8Array; data: Uint8Array }) => {
    if (!wroteInit) {
      write(new Uint8Array(s.initSegment));
      wroteInit = true;
    }
    write(new Uint8Array(s.data));
  });
  return {
    push(bytes: Uint8Array) {
      t.push(bytes);
      t.flush();
    },
  };
}

export async function downloadMedia(opts: {
  media: MediaPlaylist;
  out: File;
  signal?: AbortSignal;
  concurrency?: number;
  onProgress: (p: Progress) => void;
}): Promise<void> {
  const { media, out, signal, onProgress } = opts;
  if (media.encrypted) throw new Error('该视频使用了加密 (DRM / AES)，暂不支持');
  if (media.isLive) throw new Error('这是直播流，暂不支持下载');
  if (!media.segments.length) throw new Error('播放列表里没有分片');

  if (out.exists) out.delete();
  out.create();
  const handle = out.open();
  let bytes = 0;
  const write = (b: Uint8Array) => {
    handle.writeBytesSync(b);
    bytes += b.length;
  };

  try {
    const isFmp4 = !!media.initUrl;
    if (media.initUrl) {
      write(await fetchBytes(media.initUrl, media.initRange, signal));
    }
    const remuxer = isFmp4 ? null : createRemuxer(write);

    const segs = media.segments;
    const window = Math.max(1, opts.concurrency ?? 4);
    const inflight = new Map<number, Promise<Uint8Array>>();
    const start = (i: number) => {
      if (i < segs.length && !inflight.has(i)) {
        const p = fetchBytes(segs[i].url, segs[i].range, signal);
        p.catch(() => {});
        inflight.set(i, p);
      }
    };
    for (let i = 0; i < window; i++) start(i);

    for (let i = 0; i < segs.length; i++) {
      if (signal?.aborted) throw new Error('已取消');
      const data = await inflight.get(i)!;
      inflight.delete(i);
      start(i + window);
      if (remuxer) {
        // Some "TS" lists actually carry fMP4 without EXT-X-MAP; guard for sync byte.
        if (data[0] !== 0x47) throw new Error('无法识别的分片格式');
        remuxer.push(data);
      } else {
        write(data);
      }
      onProgress({ done: i + 1, total: segs.length, bytes });
    }
    if (bytes === 0) throw new Error('没有产生任何数据');
  } catch (e) {
    handle.close();
    try {
      out.delete();
    } catch {}
    throw e;
  }
  handle.close();
}
