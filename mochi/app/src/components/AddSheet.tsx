import { Ionicons } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import * as Haptics from 'expo-haptics';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, ScrollView, TextInput, View } from 'react-native';
import { Analysis, analyze, variantLabel } from '../hls/engine';
import { startDownload, formatDuration } from '../store';
import { colors, radius } from '../theme';
import { Bounce, Button, Chip, Sheet, T } from '../ui';

export function AddSheet({
  visible,
  initialUrl,
  onClose,
}: {
  visible: boolean;
  initialUrl?: string;
  onClose: () => void;
}) {
  const [url, setUrl] = useState('');
  const [title, setTitle] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [info, setInfo] = useState<Analysis | null>(null);
  const [sel, setSel] = useState(0);
  const ctl = useRef<AbortController | null>(null);

  const probe = useCallback(async (value: string) => {
    ctl.current?.abort();
    setInfo(null);
    setErr('');
    if (!value.trim()) return;
    const c = new AbortController();
    ctl.current = c;
    setBusy(true);
    try {
      const a = await analyze(value, c.signal);
      if (c.signal.aborted) return;
      setInfo(a);
      setSel(0);
      setTitle(a.titleGuess);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    } catch (e: any) {
      if (!c.signal.aborted) setErr(e?.message ?? '解析失败');
    } finally {
      if (!c.signal.aborted) setBusy(false);
    }
  }, []);

  useEffect(() => {
    if (!visible) {
      ctl.current?.abort();
      return;
    }
    setUrl(initialUrl ?? '');
    setInfo(null);
    setErr('');
    setBusy(false);
    if (initialUrl) probe(initialUrl);
  }, [visible, initialUrl, probe]);

  const paste = async () => {
    const t = (await Clipboard.getStringAsync()).trim();
    if (!t) {
      setErr('剪贴板是空的，先去复制一个 m3u8 链接吧');
      return;
    }
    setUrl(t);
    probe(t);
  };

  const v = info && info.variants.length ? info.variants[sel] : null;
  const media = info?.media;

  const go = async () => {
    if (!info) return;
    await startDownload({
      sourceUrl: url.trim(),
      title: title || info.titleGuess,
      variant: v ?? undefined,
      quality: v ? variantLabel(v) : undefined,
    });
    onClose();
  };

  return (
    <Sheet visible={visible} onClose={onClose} full>
      <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
        <T heavy style={{ fontSize: 26 }}>
          添加下载 🍡
        </T>
        <T style={{ color: colors.inkSoft, marginTop: 4, marginBottom: 16 }}>
          粘贴 m3u8 公开链接，Mochi 会无损封装成 MP4
        </T>

        <View style={{ backgroundColor: '#fff', borderRadius: radius.lg, padding: 16, borderWidth: 2, borderColor: colors.line }}>
          <TextInput
            value={url}
            onChangeText={setUrl}
            onEndEditing={() => probe(url)}
            onSubmitEditing={() => probe(url)}
            placeholder="https://…/index.m3u8"
            placeholderTextColor="#C9BFD6"
            autoCapitalize="none"
            autoCorrect={false}
            multiline
            style={{ minHeight: 54, maxHeight: 110, fontFamily: 'Nunito_600SemiBold', fontSize: 15, color: colors.ink }}
          />
          <View style={{ flexDirection: 'row', gap: 10, marginTop: 10 }}>
            <Bounce onPress={paste} style={{ flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: colors.pinkSoft, paddingHorizontal: 14, paddingVertical: 9, borderRadius: radius.pill }}>
              <Ionicons name="clipboard" size={16} color={colors.pink} />
              <T heavy style={{ color: colors.pink, fontSize: 14 }}>粘贴</T>
            </Bounce>
            {url.length > 0 && (
              <Bounce onPress={() => probe(url)} style={{ flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: colors.lilacSoft, paddingHorizontal: 14, paddingVertical: 9, borderRadius: radius.pill }}>
                <Ionicons name="search" size={16} color={colors.lilac} />
                <T heavy style={{ color: colors.lilac, fontSize: 14 }}>解析</T>
              </Bounce>
            )}
          </View>
        </View>

        {busy && (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 18 }}>
            <ActivityIndicator color={colors.pink} />
            <T bold style={{ color: colors.inkSoft }}>正在解析播放列表…</T>
          </View>
        )}

        {!!err && (
          <View style={{ marginTop: 16, backgroundColor: colors.dangerSoft, padding: 14, borderRadius: radius.md, flexDirection: 'row', gap: 10 }}>
            <Ionicons name="sad-outline" size={20} color={colors.danger} />
            <T bold style={{ color: colors.danger, flex: 1 }}>{err}</T>
          </View>
        )}

        {info && media && (
          <View style={{ marginTop: 18, gap: 14 }}>
            <View style={{ backgroundColor: '#fff', borderRadius: radius.lg, padding: 16, gap: 12 }}>
              <T bold style={{ color: colors.inkSoft, fontSize: 13 }}>文件名</T>
              <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: colors.bg, borderRadius: radius.md, paddingHorizontal: 14 }}>
                <TextInput
                  value={title}
                  onChangeText={setTitle}
                  style={{ flex: 1, paddingVertical: 12, fontFamily: 'Nunito_700Bold', fontSize: 16, color: colors.ink }}
                />
                <T bold style={{ color: colors.inkSoft }}>.mp4</T>
              </View>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                {media.duration > 0 && <Chip icon="time" label={formatDuration(media.duration)} bg={colors.skySoft} fg="#3C8FD6" />}
                <Chip icon="layers" label={`${media.segments.length} 个分片`} bg={colors.lilacSoft} fg="#7B66E0" />
                <Chip icon="sparkles" label="无损封装" bg={colors.mintSoft} fg="#2BA57F" />
                {media.encrypted && <Chip icon="lock-closed" label="已加密" bg={colors.dangerSoft} fg={colors.danger} />}
                {media.isLive && <Chip icon="radio" label="直播流" bg={colors.dangerSoft} fg={colors.danger} />}
              </View>
            </View>

            {info.variants.length > 1 && (
              <View>
                <T bold style={{ color: colors.inkSoft, fontSize: 13, marginBottom: 8 }}>清晰度</T>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                  {info.variants.map((x, i) => (
                    <Bounce
                      key={x.url}
                      onPress={() => setSel(i)}
                      style={{
                        paddingHorizontal: 16,
                        paddingVertical: 10,
                        borderRadius: radius.pill,
                        backgroundColor: i === sel ? colors.ink : '#fff',
                      }}
                    >
                      <T heavy style={{ color: i === sel ? '#fff' : colors.ink, fontSize: 14 }}>
                        {variantLabel(x)}
                        {i === 0 ? ' · 最高' : ''}
                      </T>
                    </Bounce>
                  ))}
                </View>
              </View>
            )}

            <Button
              label="开始下载"
              icon="arrow-down-circle"
              onPress={go}
              disabled={media.encrypted || media.isLive}
            />
          </View>
        )}
      </ScrollView>
    </Sheet>
  );
}
