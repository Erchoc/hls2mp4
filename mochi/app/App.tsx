import {
  Nunito_600SemiBold,
  Nunito_700Bold,
  Nunito_900Black,
  useFonts,
} from '@expo-google-fonts/nunito';
import { Ionicons } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import { LinearGradient } from 'expo-linear-gradient';
import { StatusBar } from 'expo-status-bar';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, FlatList, View } from 'react-native';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { AddSheet } from './src/components/AddSheet';
import { ItemSheet, NasSheet, PlayerModal } from './src/components/Sheets';
import { isM3u8Like } from './src/hls/engine';
import {
  Item,
  cancel,
  formatBytes,
  formatDuration,
  init,
  retry,
  useStore,
} from './src/store';
import { colors, coverFor, radius, shadow } from './src/theme';
import { Bounce, Chip, ProgressBar, T } from './src/ui';

function Blob() {
  return (
    <View style={{ alignItems: 'center', marginTop: 40 }}>
      <View style={{ width: 150, height: 120, borderRadius: 60, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center', ...shadow }}>
        <View style={{ flexDirection: 'row', gap: 34 }}>
          <View style={{ width: 12, height: 16, borderRadius: 8, backgroundColor: colors.ink }} />
          <View style={{ width: 12, height: 16, borderRadius: 8, backgroundColor: colors.ink }} />
        </View>
        <View style={{ flexDirection: 'row', gap: 70, position: 'absolute', top: 66 }}>
          <View style={{ width: 20, height: 12, borderRadius: 10, backgroundColor: colors.pinkSoft }} />
          <View style={{ width: 20, height: 12, borderRadius: 10, backgroundColor: colors.pinkSoft }} />
        </View>
        <View style={{ width: 22, height: 11, borderBottomLeftRadius: 11, borderBottomRightRadius: 11, backgroundColor: colors.pink, marginTop: 10 }} />
      </View>
      <T heavy style={{ fontSize: 20, marginTop: 24 }}>还没有视频</T>
      <T style={{ color: colors.inkSoft, marginTop: 6, textAlign: 'center', lineHeight: 22 }}>
        在网页里复制 m3u8 链接{'\n'}回到这里点「粘贴链接」就行
      </T>
    </View>
  );
}

function Row({ item, onPress }: { item: Item; onPress: () => void }) {
  const [c1, c2] = coverFor(item.title);
  const dl = item.status === 'downloading';
  const err = item.status === 'error';
  return (
    <Bounce onPress={onPress} style={{ backgroundColor: '#fff', borderRadius: radius.lg, padding: 12, flexDirection: 'row', gap: 14, alignItems: 'center', ...shadow, shadowOpacity: 0.1 }}>
      <LinearGradient colors={[c1, c2]} style={{ width: 70, height: 70, borderRadius: 24, alignItems: 'center', justifyContent: 'center' }}>
        <Ionicons name={err ? 'alert' : dl ? 'cloud-download' : 'play'} size={28} color="#fff" />
      </LinearGradient>
      <View style={{ flex: 1, gap: 7 }}>
        <T heavy numberOfLines={1} style={{ fontSize: 16 }}>{item.title}</T>
        {dl ? (
          <>
            <ProgressBar value={item.progress} />
            <T bold style={{ fontSize: 12, color: colors.inkSoft }}>
              {Math.round(item.progress * 100)}% · {item.doneSegments}/{item.totalSegments || '…'} · {formatBytes(item.bytes)}
            </T>
          </>
        ) : err ? (
          <T bold numberOfLines={2} style={{ fontSize: 12, color: colors.danger }}>{item.error}</T>
        ) : (
          <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap' }}>
            <Chip label={formatBytes(item.bytes)} />
            {item.duration > 0 && <Chip label={formatDuration(item.duration)} bg={colors.skySoft} fg="#3C8FD6" />}
            {item.quality && <Chip label={item.quality} bg={colors.lilacSoft} fg="#7B66E0" />}
          </View>
        )}
      </View>
      {dl && (
        <Bounce onPress={() => cancel(item.id)} style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: colors.dangerSoft, alignItems: 'center', justifyContent: 'center' }}>
          <Ionicons name="close" size={20} color={colors.danger} />
        </Bounce>
      )}
      {err && (
        <Bounce onPress={() => retry(item.id)} style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: colors.mintSoft, alignItems: 'center', justifyContent: 'center' }}>
          <Ionicons name="refresh" size={20} color="#2BA57F" />
        </Bounce>
      )}
    </Bounce>
  );
}

function Home() {
  const insets = useSafeAreaInsets();
  const { items, nas, ready } = useStore();
  const [addOpen, setAddOpen] = useState(false);
  const [addUrl, setAddUrl] = useState<string | undefined>();
  const [selId, setSelId] = useState<string | null>(null);
  const [playing, setPlaying] = useState<Item | null>(null);
  const [nasOpen, setNasOpen] = useState(false);
  const [clip, setClip] = useState('');
  const dismissed = useRef('');

  const checkClip = useCallback(async () => {
    try {
      const t = (await Clipboard.getStringAsync()).trim();
      setClip(isM3u8Like(t) && t !== dismissed.current ? t : '');
    } catch {}
  }, []);

  useEffect(() => {
    checkClip();
    const sub = AppState.addEventListener('change', (s) => s === 'active' && checkClip());
    return () => sub.remove();
  }, [checkClip]);

  const selected = items.find((i) => i.id === selId) ?? null;
  const open = (url?: string) => {
    setAddUrl(url);
    setAddOpen(true);
  };
  const later = (fn: () => void) => setTimeout(fn, 350); // iOS can't stack two modals

  const total = items.filter((i) => i.status === 'done').reduce((s, i) => s + i.bytes, 0);

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <StatusBar style="dark" />
      <FlatList
        data={items}
        keyExtractor={(i) => i.id}
        contentContainerStyle={{ paddingTop: insets.top + 12, paddingHorizontal: 20, paddingBottom: insets.bottom + 120, gap: 14 }}
        showsVerticalScrollIndicator={false}
        ListHeaderComponent={
          <View style={{ marginBottom: 6 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
              <View>
                <T heavy style={{ fontSize: 34, letterSpacing: -0.5 }}>Mochi 🍡</T>
                <T bold style={{ color: colors.inkSoft, marginTop: 2 }}>
                  {ready && items.length ? `${items.length} 个视频 · ${formatBytes(total)}` : 'm3u8 → 无损 MP4'}
                </T>
              </View>
              <Bounce onPress={() => setNasOpen(true)} style={{ width: 48, height: 48, borderRadius: 24, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center', ...shadow, shadowOpacity: 0.1 }}>
                <Ionicons name="server" size={22} color={colors.ink} />
              </Bounce>
            </View>

            {!!clip && (
              <Bounce onPress={() => { dismissed.current = clip; setClip(''); open(clip); }} style={{ marginTop: 20 }}>
                <LinearGradient colors={['#FFA3C0', '#FF8DB0', '#FFB27A']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ borderRadius: radius.lg, padding: 18, flexDirection: 'row', alignItems: 'center', gap: 14 }}>
                  <View style={{ width: 46, height: 46, borderRadius: 23, backgroundColor: 'rgba(255,255,255,0.3)', alignItems: 'center', justifyContent: 'center' }}>
                    <Ionicons name="sparkles" size={24} color="#fff" />
                  </View>
                  <View style={{ flex: 1 }}>
                    <T heavy style={{ color: '#fff', fontSize: 16 }}>剪贴板里有 m3u8 链接</T>
                    <T bold numberOfLines={1} style={{ color: 'rgba(255,255,255,0.85)', fontSize: 12, marginTop: 2 }}>{clip}</T>
                  </View>
                  <Ionicons name="arrow-forward-circle" size={30} color="#fff" />
                </LinearGradient>
              </Bounce>
            )}
          </View>
        }
        ListEmptyComponent={ready ? <Blob /> : undefined}
        renderItem={({ item }) => (
          <Row
            item={item}
            onPress={() => {
              if (item.status === 'done') setSelId(item.id);
            }}
          />
        )}
      />

      <View pointerEvents="box-none" style={{ position: 'absolute', left: 0, right: 0, bottom: insets.bottom + 18, alignItems: 'center' }}>
        <Bounce onPress={() => open()} style={shadow}>
          <LinearGradient colors={['#4A3E66', '#2D2440']} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 18, paddingHorizontal: 32, borderRadius: radius.pill }}>
            <Ionicons name="clipboard" size={22} color="#fff" />
            <T heavy style={{ color: '#fff', fontSize: 18 }}>粘贴链接</T>
          </LinearGradient>
        </Bounce>
      </View>

      <AddSheet visible={addOpen} initialUrl={addUrl} onClose={() => setAddOpen(false)} />
      <ItemSheet
        item={selected}
        nas={nas}
        onClose={() => setSelId(null)}
        onPlay={(i) => {
          setSelId(null);
          later(() => setPlaying(i));
        }}
        onNas={() => {
          setSelId(null);
          later(() => setNasOpen(true));
        }}
      />
      <PlayerModal item={playing} onClose={() => setPlaying(null)} />
      <NasSheet visible={nasOpen} nas={nas} onClose={() => setNasOpen(false)} />
    </View>
  );
}

export default function App() {
  const [loaded] = useFonts({ Nunito_600SemiBold, Nunito_700Bold, Nunito_900Black });
  useEffect(() => {
    init();
  }, []);
  if (!loaded) return <View style={{ flex: 1, backgroundColor: colors.bg }} />;
  return (
    <SafeAreaProvider>
      <Home />
    </SafeAreaProvider>
  );
}
