import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import React, { useEffect, useRef } from 'react';
import {
  Animated,
  Easing,
  Modal,
  Pressable,
  StyleProp,
  StyleSheet,
  Text,
  TextProps,
  View,
  ViewStyle,
  useWindowDimensions,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, font, radius } from './theme';

export function T({ style, bold, heavy, ...p }: TextProps & { bold?: boolean; heavy?: boolean }) {
  return (
    <Text
      {...p}
      style={[{ fontFamily: heavy ? font.heavy : bold ? font.bold : font.regular, color: colors.ink, fontSize: 15 }, style]}
    />
  );
}

export function Bounce({
  children,
  onPress,
  onLongPress,
  style,
  disabled,
  haptic = true,
}: {
  children: React.ReactNode;
  onPress?: () => void;
  onLongPress?: () => void;
  style?: StyleProp<ViewStyle>;
  disabled?: boolean;
  haptic?: boolean;
}) {
  const s = useRef(new Animated.Value(1)).current;
  const to = (v: number) =>
    Animated.spring(s, { toValue: v, useNativeDriver: true, speed: 40, bounciness: 10 }).start();
  return (
    <Pressable
      disabled={disabled}
      onPressIn={() => to(0.94)}
      onPressOut={() => to(1)}
      onLongPress={onLongPress}
      onPress={() => {
        if (haptic) Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
        onPress?.();
      }}
    >
      <Animated.View style={[style, { transform: [{ scale: s }], opacity: disabled ? 0.5 : 1 }]}>{children}</Animated.View>
    </Pressable>
  );
}

export function Button({
  label,
  icon,
  onPress,
  tone = 'pink',
  disabled,
  style,
  small,
}: {
  label: string;
  icon?: keyof typeof Ionicons.glyphMap;
  onPress: () => void;
  tone?: 'pink' | 'ink' | 'soft' | 'danger';
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  small?: boolean;
}) {
  const grad: [string, string] =
    tone === 'pink' ? ['#FFA3C0', '#FF7FA6'] : tone === 'ink' ? ['#4A3E66', '#2D2440'] : tone === 'danger' ? ['#FF8A96', '#FF6B7A'] : ['#fff', '#fff'];
  const fg = tone === 'soft' ? colors.ink : '#fff';
  return (
    <Bounce onPress={onPress} disabled={disabled} style={style}>
      <LinearGradient
        colors={grad}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={[styles.btn, small && { paddingVertical: 11, paddingHorizontal: 18 }, tone === 'soft' && { borderWidth: 2, borderColor: colors.line }]}
      >
        {icon && <Ionicons name={icon} size={small ? 18 : 22} color={fg} />}
        <T heavy style={{ color: fg, fontSize: small ? 15 : 17 }}>
          {label}
        </T>
      </LinearGradient>
    </Bounce>
  );
}

export function Sheet({
  visible,
  onClose,
  children,
  full,
}: {
  visible: boolean;
  onClose: () => void;
  children: React.ReactNode;
  full?: boolean;
}) {
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <Pressable style={styles.backdrop} onPress={onClose} />
        <View
          style={[
            styles.sheet,
            { paddingBottom: insets.bottom + 20, maxHeight: height * (full ? 0.92 : 0.85) },
          ]}
        >
          <View style={styles.grabber} />
          {children}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

export function ProgressBar({ value, color = colors.pink, track = colors.pinkSoft, height = 10 }: { value: number; color?: string; track?: string; height?: number }) {
  const w = useRef(new Animated.Value(value)).current;
  useEffect(() => {
    Animated.timing(w, { toValue: value, duration: 220, easing: Easing.out(Easing.quad), useNativeDriver: false }).start();
  }, [value, w]);
  return (
    <View style={{ height, borderRadius: height, backgroundColor: track, overflow: 'hidden' }}>
      <Animated.View
        style={{
          height,
          borderRadius: height,
          backgroundColor: color,
          width: w.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }),
        }}
      />
    </View>
  );
}

export function Chip({ label, icon, bg = colors.peachSoft, fg = '#C2703A' }: { label: string; icon?: keyof typeof Ionicons.glyphMap; bg?: string; fg?: string }) {
  return (
    <View style={[styles.chip, { backgroundColor: bg }]}>
      {icon && <Ionicons name={icon} size={12} color={fg} />}
      <T bold style={{ fontSize: 12, color: fg }}>
        {label}
      </T>
    </View>
  );
}

export const styles = StyleSheet.create({
  btn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 16,
    paddingHorizontal: 24,
    borderRadius: radius.pill,
  },
  backdrop: { flex: 1, backgroundColor: 'rgba(45,36,64,0.35)' },
  sheet: {
    backgroundColor: colors.bg,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    paddingHorizontal: 22,
    paddingTop: 10,
  },
  grabber: {
    alignSelf: 'center',
    width: 44,
    height: 5,
    borderRadius: 3,
    backgroundColor: '#E5D6C8',
    marginBottom: 14,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: radius.pill,
  },
});
