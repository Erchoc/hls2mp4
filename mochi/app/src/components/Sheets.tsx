import { Ionicons } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import { UploadType } from 'expo-file-system';
import * as Haptics from 'expo-haptics';
import * as Sharing from 'expo-sharing';
import { LinearGradient } from 'expo-linear-gradient';
import { useVideoPlayer, VideoView } from 'expo-video';
import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Modal, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  Item,
  NasConfig,
  fileOf,
  formatBytes,
  formatDuration,
  remove,
  rename,
  saveNas,
} from '../store';
import { colors, coverFor, radius } from '../theme';
import { Bounce, Chip, Sheet, T } from '../ui';

function Action({
  icon,
  label,
  tint,
  bg,
  onPress,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  tint: string;
  bg: string;
  onPress: () => void;
}) {
  return (
    <Bounce onPress={onPress} style={{ width: '31%', alignItems: 'center', gap: 8, backgroundColor: '#fff', paddingVertical: 16, borderRadius: radius.lg }}>
      <View style={{ width: 48, height: 48, borderRadius: 24, backgroundColor: bg, alignItems: 'center', justifyContent: 'center' }}>
        <Ionicons name={icon} size={24} color={tint} />
      </View>
      <T heavy style={{ fontSize: 13 }}>{label}</T>
    </Bounce>
  );
}

export function ItemSheet({
  item,
  nas,
  onClose,
  onPlay,
  onNas,
}: {
  item: Item | null;
  nas: NasConfig;
  onClose: () => void;
  onPlay: (i: Item) => void;
  onNas: () => void;
}) {
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState('');
  const [uploading, setUploading] = useState(false);
  const [note, setNote] = useState('');

  useEffect(() => {
    setEditing(false);
    setNote('');
    if (item) setName(item.title);
  }, [item?.id]);

  if (!item) return <Sheet visible={false} onClose={onClose}>{null}</Sheet>;
  const [c1, c2] = coverFor(item.title);

  const share = async () => {
    try {
      if (!(await Sharing.isAvailableAsync())) return Alert.alert('当前设备不支持分享');
      await Sharing.shareAsync(fileOf(item).uri, { mimeType: 'video/mp4', UTI: 'public.mpeg-4', dialogTitle: item.title });
    } catch (e: any) {
      Alert.alert('分享失败', e?.message);
    }
  };

  const toNas = async () => {
    if (!nas.url) return onNas();
    setUploading(true);
    setNote('');
    try {
      const base = nas.url.replace(/\/+$/, '');
      const headers: Record<string, string> = {};
      if (nas.user) headers.Authorization = 'Basic ' + btoa(unescape(encodeURIComponent(`${nas.user}:${nas.pass}`)));
      const res = await fileOf(item).upload(`${base}/${encodeURIComponent(item.fileName)}`, {
        httpMethod: 'PUT',
        uploadType: UploadType.BINARY_CONTENT,
        headers,
      });
      if (res.status >= 200 && res.status < 300) {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
        setNote('✅ 已发送到 NAS');
      } else setNote(`❌ NAS 返回 ${res.status}，检查地址和账号`);
    } catch (e: any) {
      setNote(`❌ ${e?.message ?? '上传失败'}`);
    } finally {
      setUploading(false);
    }
  };

  const del = () =>
    Alert.alert('删除这个视频？', `「${item.title}」会从手机中移除`, [
      { text: '再想想', style: 'cancel' },
      {
        text: '删除',
        style: 'destructive',
        onPress: () => {
          remove(item.id);
          onClose();
        },
      },
    ]);

  return (
    <Sheet visible onClose={onClose}>
      <View style={{ flexDirection: 'row', gap: 14, alignItems: 'center', marginBottom: 18 }}>
        <Bounce onPress={() => onPlay(item)}>
          <LinearGradient colors={[c1, c2]} style={{ width: 84, height: 84, borderRadius: 28, alignItems: 'center', justifyContent: 'center' }}>
            <Ionicons name="play" size={34} color="#fff" />
          </LinearGradient>
        </Bounce>
        <View style={{ flex: 1, gap: 8 }}>
          {editing ? (
            <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: '#fff', borderRadius: radius.md, paddingLeft: 12, paddingRight: 4 }}>
              <TextInput
                autoFocus
                value={name}
                onChangeText={setName}
                onSubmitEditing={() => {
                  rename(item.id, name);
                  setEditing(false);
                }}
                returnKeyType="done"
                style={{ flex: 1, paddingVertical: 10, fontFamily: 'Nunito_700Bold', fontSize: 16, color: colors.ink }}
              />
              <Bounce
                onPress={() => {
                  rename(item.id, name);
                  setEditing(false);
                }}
                style={{ backgroundColor: colors.mint, width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' }}
              >
                <Ionicons name="checkmark" size={20} color="#fff" />
              </Bounce>
            </View>
          ) : (
            <T heavy numberOfLines={2} style={{ fontSize: 19 }}>{item.title}</T>
          )}
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
            <Chip label={formatBytes(item.bytes)} icon="folder" />
            {item.duration > 0 && <Chip label={formatDuration(item.duration)} icon="time" bg={colors.skySoft} fg="#3C8FD6" />}
            {item.quality && <Chip label={item.quality} bg={colors.lilacSoft} fg="#7B66E0" />}
          </View>
        </View>
      </View>

      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10, justifyContent: 'space-between' }}>
        <Action icon="play-circle" label="播放" tint={colors.pink} bg={colors.pinkSoft} onPress={() => onPlay(item)} />
        <Action icon="share" label="用其他 App" tint="#3C8FD6" bg={colors.skySoft} onPress={share} />
        <Action icon="server" label="发到 NAS" tint="#2BA57F" bg={colors.mintSoft} onPress={toNas} />
        <Action icon="pencil" label="重命名" tint="#C2703A" bg={colors.peachSoft} onPress={() => setEditing(true)} />
        <Action
          icon="link"
          label="复制源链接"
          tint="#7B66E0"
          bg={colors.lilacSoft}
          onPress={async () => {
            await Clipboard.setStringAsync(item.sourceUrl);
            setNote('✅ 已复制 m3u8 链接');
          }}
        />
        <Action icon="trash" label="删除" tint={colors.danger} bg={colors.dangerSoft} onPress={del} />
      </View>

      {(uploading || note) && (
        <View style={{ marginTop: 16, flexDirection: 'row', alignItems: 'center', gap: 10, justifyContent: 'center' }}>
          {uploading && <ActivityIndicator color={colors.mint} />}
          <T bold style={{ color: colors.inkSoft }}>{uploading ? `正在发送到 ${nas.url}…` : note}</T>
        </View>
      )}
      {!!nas.url && (
        <Bounce onPress={onNas} style={{ alignSelf: 'center', marginTop: 12 }} haptic={false}>
          <T bold style={{ color: colors.inkSoft, fontSize: 13 }}>NAS 设置 ›</T>
        </Bounce>
      )}
    </Sheet>
  );
}

export function PlayerModal({ item, onClose }: { item: Item | null; onClose: () => void }) {
  const insets = useSafeAreaInsets();
  const player = useVideoPlayer(item ? fileOf(item).uri : null, (p) => {
    p.play();
  });
  return (
    <Modal visible={!!item} animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <View style={{ flex: 1, backgroundColor: '#14101e' }}>
        <VideoView player={player} style={{ flex: 1 }} nativeControls contentFit="contain" />
        <Bounce
          onPress={() => {
            player.pause();
            onClose();
          }}
          style={{ position: 'absolute', top: insets.top + 10, left: 16, width: 44, height: 44, borderRadius: 22, backgroundColor: 'rgba(255,255,255,0.22)', alignItems: 'center', justifyContent: 'center' }}
        >
          <Ionicons name="chevron-down" size={26} color="#fff" />
        </Bounce>
        {item && (
          <T heavy numberOfLines={1} style={{ position: 'absolute', top: insets.top + 20, left: 76, right: 20, color: '#fff', fontSize: 16 }}>
            {item.title}
          </T>
        )}
      </View>
    </Modal>
  );
}

export function NasSheet({ visible, nas, onClose }: { visible: boolean; nas: NasConfig; onClose: () => void }) {
  const [v, setV] = useState(nas);
  useEffect(() => {
    if (visible) setV(nas);
  }, [visible, nas]);
  const field = (label: string, key: keyof NasConfig, ph: string, secure?: boolean) => (
    <View style={{ gap: 6 }}>
      <T bold style={{ color: colors.inkSoft, fontSize: 13 }}>{label}</T>
      <TextInput
        value={v[key]}
        onChangeText={(t) => setV({ ...v, [key]: t })}
        placeholder={ph}
        placeholderTextColor="#C9BFD6"
        secureTextEntry={secure}
        autoCapitalize="none"
        autoCorrect={false}
        style={{ backgroundColor: '#fff', borderRadius: radius.md, paddingHorizontal: 16, paddingVertical: 13, fontFamily: 'Nunito_700Bold', fontSize: 15, color: colors.ink }}
      />
    </View>
  );
  return (
    <Sheet visible={visible} onClose={onClose}>
      <T heavy style={{ fontSize: 24 }}>NAS 设置 🗄️</T>
      <T style={{ color: colors.inkSoft, marginTop: 4, marginBottom: 16 }}>
        通过 WebDAV 直接发送（群晖 / 威联通 / Alist / 绿联 等都支持）
      </T>
      <View style={{ gap: 12 }}>
        {field('WebDAV 目录地址', 'url', 'http://192.168.1.10:5005/video')}
        {field('用户名', 'user', '可选')}
        {field('密码', 'pass', '可选', true)}
      </View>
      <View style={{ marginTop: 18 }}>
        <Bounce
          onPress={() => {
            saveNas({ ...v, url: v.url.trim() });
            onClose();
          }}
          style={{ backgroundColor: colors.mint, paddingVertical: 16, borderRadius: radius.pill, alignItems: 'center' }}
        >
          <T heavy style={{ color: '#fff', fontSize: 17 }}>保存</T>
        </Bounce>
      </View>
    </Sheet>
  );
}
