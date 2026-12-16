// Minimal, dependency-free HLS playlist parser.

export type Variant = {
  url: string;
  bandwidth: number;
  width?: number;
  height?: number;
  codecs?: string;
};

export type Segment = {
  url: string;
  duration: number;
  /** Byte range for EXT-X-BYTERANGE playlists */
  range?: { length: number; offset: number };
};

export type MediaPlaylist = {
  kind: 'media';
  segments: Segment[];
  initUrl?: string;
  initRange?: { length: number; offset: number };
  encrypted: boolean;
  isLive: boolean;
  duration: number;
};

export type MasterPlaylist = { kind: 'master'; variants: Variant[] };

export function resolveUrl(ref: string, base: string): string {
  ref = ref.trim();
  if (/^[a-z][a-z0-9+.-]*:/i.test(ref)) return ref;
  const m = base.match(/^([a-z][a-z0-9+.-]*:)\/\/([^/?#]*)([^?#]*)/i);
  if (!m) return ref;
  const [, scheme, host, path] = m;
  if (ref.startsWith('//')) return scheme + ref;
  if (ref.startsWith('/')) return `${scheme}//${host}${normalize(ref)}`;
  if (ref.startsWith('?')) return `${scheme}//${host}${path}${ref}`;
  const dir = path.slice(0, path.lastIndexOf('/') + 1) || '/';
  return `${scheme}//${host}${normalize(dir + ref)}`;
}

function normalize(p: string): string {
  const q = p.search(/[?#]/);
  const pathPart = q >= 0 ? p.slice(0, q) : p;
  const tail = q >= 0 ? p.slice(q) : '';
  const out: string[] = [];
  for (const seg of pathPart.split('/')) {
    if (seg === '..') out.pop();
    else if (seg !== '.') out.push(seg);
  }
  let res = out.join('/');
  if (!res.startsWith('/')) res = '/' + res;
  return res + tail;
}

function attrs(line: string): Record<string, string> {
  const out: Record<string, string> = {};
  const body = line.slice(line.indexOf(':') + 1);
  const re = /([A-Z0-9-]+)=("([^"]*)"|[^,]*)/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(body))) out[m[1]] = m[3] !== undefined ? m[3] : m[2];
  return out;
}

function parseRange(v: string, prevEnd: number): { length: number; offset: number } {
  const [len, off] = v.split('@');
  const length = parseInt(len, 10);
  return { length, offset: off !== undefined ? parseInt(off, 10) : prevEnd };
}

export function parsePlaylist(text: string, baseUrl: string): MasterPlaylist | MediaPlaylist {
  const lines = text
    .replace(/^\uFEFF/, '')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (!lines[0] || !lines[0].startsWith('#EXTM3U')) {
    throw new Error('这不是有效的 m3u8 播放列表');
  }

  if (lines.some((l) => l.startsWith('#EXT-X-STREAM-INF'))) {
    const variants: Variant[] = [];
    for (let i = 0; i < lines.length; i++) {
      if (!lines[i].startsWith('#EXT-X-STREAM-INF')) continue;
      const a = attrs(lines[i]);
      let j = i + 1;
      while (j < lines.length && lines[j].startsWith('#')) j++;
      if (j >= lines.length) break;
      const res = a.RESOLUTION?.match(/(\d+)x(\d+)/);
      variants.push({
        url: resolveUrl(lines[j], baseUrl),
        bandwidth: parseInt(a['AVERAGE-BANDWIDTH'] || a.BANDWIDTH || '0', 10),
        width: res ? +res[1] : undefined,
        height: res ? +res[2] : undefined,
        codecs: a.CODECS,
      });
    }
    variants.sort((x, y) => y.bandwidth - x.bandwidth);
    return { kind: 'master', variants };
  }

  const segments: Segment[] = [];
  let pendingDur = 0;
  let pendingRange: Segment['range'];
  let lastEnd = 0;
  let initUrl: string | undefined;
  let initRange: MediaPlaylist['initRange'];
  let encrypted = false;
  let isLive = true;

  for (const line of lines) {
    if (line.startsWith('#EXTINF:')) {
      pendingDur = parseFloat(line.slice(8)) || 0;
    } else if (line.startsWith('#EXT-X-BYTERANGE:')) {
      pendingRange = parseRange(line.slice(17), lastEnd);
    } else if (line.startsWith('#EXT-X-MAP:')) {
      const a = attrs(line);
      if (a.URI) initUrl = resolveUrl(a.URI, baseUrl);
      if (a.BYTERANGE) initRange = parseRange(a.BYTERANGE, 0);
    } else if (line.startsWith('#EXT-X-KEY:')) {
      const a = attrs(line);
      if (a.METHOD && a.METHOD !== 'NONE') encrypted = true;
    } else if (line.startsWith('#EXT-X-ENDLIST')) {
      isLive = false;
    } else if (!line.startsWith('#')) {
      segments.push({ url: resolveUrl(line, baseUrl), duration: pendingDur, range: pendingRange });
      if (pendingRange) lastEnd = pendingRange.offset + pendingRange.length;
      pendingDur = 0;
      pendingRange = undefined;
    }
  }

  return {
    kind: 'media',
    segments,
    initUrl,
    initRange,
    encrypted,
    isLive,
    duration: segments.reduce((s, x) => s + x.duration, 0),
  };
}

export function variantLabel(v: Variant): string {
  if (v.height) return `${v.height}p`;
  if (v.bandwidth) return `${Math.round(v.bandwidth / 1000)} kbps`;
  return '默认';
}
