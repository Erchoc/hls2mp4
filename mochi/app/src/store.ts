import AsyncStorage from '@react-native-async-storage/async-storage';
import { Directory, File, Paths } from 'expo-file-system';
import { useSyncExternalStore } from 'react';
import { analyze, downloadMedia, loadVariant } from './hls/engine';
import type { Variant } from './hls/parser';

export type Status = 'downloading' | 'done' | 'error';

export type Item = {
  id: string;
  title: string;
  sourceUrl: string;
  fileName: string;
  status: Status;
  progress: number;
  doneSegments: number;
  totalSegments: number;
  bytes: number;
  duration: number;
  quality?: string;
  createdAt: number;
  error?: string;
};

export type NasConfig = { url: string; user: string; pass: string };

type State = { items: Item[]; nas: NasConfig; ready: boolean };

let state: State = { items: [], nas: { url: '', user: '', pass: '' }, ready: false };
const listeners = new Set<() => void>();
const controllers = new Map<string, AbortController>();

function set(next: Partial<State>) {
  state = { ...state, ...next };
  listeners.forEach((l) => l());
}

export function useStore(): State {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => state,
  );
}

const ITEMS_KEY = 'mochi.items.v1';
const NAS_KEY = 'mochi.nas.v1';

let saveTimer: ReturnType<typeof setTimeout> | null = null;
function persist() {
  if (saveTimer) return;
  saveTimer = setTimeout(() => {
    saveTimer = null;
    AsyncStorage.setItem(ITEMS_KEY, JSON.stringify(state.items)).catch(() => {});
  }, 400);
}

export function libraryDir(): Directory {
  const d = new Directory(Paths.document, 'Mochi');
  if (!d.exists) d.create({ intermediates: true });
  return d;
}

export function fileOf(item: Item): File {
  return new File(libraryDir(), item.fileName);
}

export async function init() {
  const [raw, nas] = await Promise.all([
    AsyncStorage.getItem(ITEMS_KEY),
    AsyncStorage.getItem(NAS_KEY),
  ]);
  let items: Item[] = raw ? JSON.parse(raw) : [];
  // Anything that was mid-download when the app died is now broken.
  items = items.map((i) =>
    i.status === 'downloading' ? { ...i, status: 'error', error: '下载被中断，点重试' } : i,
  );
  set({ items, nas: nas ? JSON.parse(nas) : state.nas, ready: true });
}

function update(id: string, patch: Partial<Item>) {
  set({ items: state.items.map((i) => (i.id === id ? { ...i, ...patch } : i)) });
  persist();
}

export function sanitize(name: string): string {
  return (
    name
      .replace(/[\\/:*?"<>|\u0000-\u001f]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .replace(/^\.+/, '')
      .slice(0, 80) || 'video'
  );
}

function uniqueFileName(base: string, ignoreId?: string): string {
  const taken = new Set(state.items.filter((i) => i.id !== ignoreId).map((i) => i.fileName.toLowerCase()));
  let name = `${base}.mp4`;
  let n = 2;
  while (taken.has(name.toLowerCase())) name = `${base} ${n++}.mp4`;
  return name;
}

export async function startDownload(args: {
  sourceUrl: string;
  title: string;
  variant?: Variant;
  quality?: string;
  existingId?: string;
}): Promise<string> {
  const id = args.existingId ?? `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
  const base = sanitize(args.title);
  const existing = state.items.find((i) => i.id === id);
  const fileName = existing?.fileName ?? uniqueFileName(base);
  const item: Item = {
    id,
    title: existing?.title ?? base,
    sourceUrl: args.sourceUrl,
    fileName,
    status: 'downloading',
    progress: 0,
    doneSegments: 0,
    totalSegments: 0,
    bytes: 0,
    duration: 0,
    quality: args.quality,
    createdAt: existing?.createdAt ?? Date.now(),
  };
  set({ items: [item, ...state.items.filter((i) => i.id !== id)] });
  persist();

  const ctl = new AbortController();
  controllers.set(id, ctl);
  (async () => {
    try {
      const a = await analyze(args.sourceUrl, ctl.signal);
      const media = args.variant ? await loadVariant(args.variant, ctl.signal) : a.media;
      update(id, { totalSegments: media.segments.length, duration: media.duration });
      let last = 0;
      await downloadMedia({
        media,
        out: fileOf(item),
        signal: ctl.signal,
        onProgress: (p) => {
          const now = Date.now();
          if (now - last < 150 && p.done < p.total) return;
          last = now;
          update(id, {
            doneSegments: p.done,
            totalSegments: p.total,
            bytes: p.bytes,
            progress: p.done / p.total,
          });
        },
      });
      update(id, { status: 'done', progress: 1, error: undefined });
    } catch (e: any) {
      if (ctl.signal.aborted) return;
      update(id, { status: 'error', error: e?.message ?? '下载失败' });
    } finally {
      controllers.delete(id);
    }
  })();
  return id;
}

export function retry(id: string) {
  const it = state.items.find((i) => i.id === id);
  if (it) startDownload({ sourceUrl: it.sourceUrl, title: it.title, quality: it.quality, existingId: id });
}

export function cancel(id: string) {
  controllers.get(id)?.abort();
  remove(id);
}

export function remove(id: string) {
  const it = state.items.find((i) => i.id === id);
  controllers.get(id)?.abort();
  if (it) {
    try {
      const f = fileOf(it);
      if (f.exists) f.delete();
    } catch {}
  }
  set({ items: state.items.filter((i) => i.id !== id) });
  persist();
}

export function rename(id: string, title: string) {
  const it = state.items.find((i) => i.id === id);
  if (!it) return;
  const base = sanitize(title);
  const fileName = uniqueFileName(base, id);
  try {
    const f = fileOf(it);
    if (f.exists && fileName !== it.fileName) f.rename(fileName);
  } catch {
    return;
  }
  update(id, { title: base, fileName });
}

export function saveNas(nas: NasConfig) {
  set({ nas });
  AsyncStorage.setItem(NAS_KEY, JSON.stringify(nas)).catch(() => {});
}

export function formatBytes(n: number): string {
  if (n < 1024) return `${n} B`;
  if (n < 1024 ** 2) return `${(n / 1024).toFixed(0)} KB`;
  if (n < 1024 ** 3) return `${(n / 1024 ** 2).toFixed(1)} MB`;
  return `${(n / 1024 ** 3).toFixed(2)} GB`;
}

export function formatDuration(s: number): string {
  s = Math.round(s);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  const p = (x: number) => String(x).padStart(2, '0');
  return h ? `${h}:${p(m)}:${p(sec)}` : `${m}:${p(sec)}`;
}
