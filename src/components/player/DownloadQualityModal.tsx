import React from 'react';
import { View, StyleSheet, Pressable } from 'react-native';
import { Host, BottomSheet } from '@expo/ui';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../../context/ThemeContext';
import { triggerHaptic } from '../../utils/haptics';
import { MIN_TOUCH_TARGET } from '../../theme/typography';
import { shape } from '../../theme/shapes';
import { ThemedText } from '../common/ThemedText';

interface DownloadQualityModalProps {
  visible: boolean;
  onClose: () => void;
  currentQuality?: string;
  onSelectStreamQuality?: (quality: string) => void;
  lessonTitle: string;
}

const STREAM_OPTIONS = [
  {
    id: 'Auto',
    label: 'Auto (Adaptive Streaming)',
    sublabel: 'Dynamically matches your connection speed',
  },
  { id: '1080p', label: '1080p Full HD', sublabel: 'Crispest video for fast Wi-Fi' },
  { id: '720p', label: '720p HD', sublabel: 'Recommended balanced streaming quality' },
  { id: '480p', label: '480p SD', sublabel: 'Steady playback on mobile data' },
  { id: '360p', label: '360p Data Saver', sublabel: 'Lowest mobile data usage' },
] as const;

export const DownloadQualityModal: React.FC<DownloadQualityModalProps> = ({
  visible,
  onClose,
  currentQuality = 'Auto',
  onSelectStreamQuality,
  lessonTitle,
}) => {
  const { colors, isDark } = useTheme();
  const insets = useSafeAreaInsets();

  return (
    <Host
      colorScheme={isDark ? 'dark' : 'light'}
      seedColor={isDark ? colors.accent : colors.primary}
    >
      <BottomSheet
        isPresented={visible}
        onDismiss={onClose}
        showDragIndicator
        contentPadding={0}
        containerColor={colors.surfaceCard}
      >
        <View
          style={[
            styles.sheetContent,
            {
              backgroundColor: colors.surfaceCard,
              paddingBottom: Math.max(insets.bottom, 20),
            },
          ]}
        >
          <View style={[styles.headerRow, { borderBottomColor: colors.border }]}>
            <View style={styles.headerLeft}>
              <View style={[styles.headerIconBg, { backgroundColor: colors.primaryLight }]}>
                <Ionicons name="options" size={20} color={colors.primary} />
              </View>
              <View style={styles.headerTitleCol}>
                <ThemedText variant="h4" numberOfLines={1}>
                  Online Streaming Quality
                </ThemedText>
                <ThemedText variant="caption" tone="muted" numberOfLines={1} style={styles.subText}>
                  {lessonTitle}
                </ThemedText>
              </View>
            </View>

            <Pressable
              style={({ pressed }) => [styles.closeBtn, { opacity: pressed ? 0.65 : 1 }]}
              onPress={onClose}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              accessibilityRole="button"
              accessibilityLabel="Close quality picker"
            >
              <Ionicons name="close" size={22} color={colors.textMuted} />
            </Pressable>
          </View>

          <View style={styles.optionsList}>
            {STREAM_OPTIONS.map((opt) => {
              const isSelected = currentQuality === opt.id;
              return (
                <Pressable
                  key={opt.id}
                  style={({ pressed }) => [
                    styles.optionCard,
                    {
                      backgroundColor: isSelected ? colors.accentLight : colors.surfaceSubtle,
                      borderColor: isSelected ? colors.accent : colors.border,
                      opacity: pressed ? 0.72 : 1,
                    },
                  ]}
                  onPress={() => {
                    triggerHaptic('light');
                    if (onSelectStreamQuality) onSelectStreamQuality(opt.id);
                    onClose();
                  }}
                  accessibilityRole="button"
                  accessibilityLabel={`Select ${opt.label}`}
                >
                  <View style={styles.optionLeft}>
                    <Ionicons
                      name={isSelected ? 'radio-button-on' : 'radio-button-off'}
                      size={20}
                      color={isSelected ? colors.accent : colors.textMuted}
                    />
                    <View style={styles.optionTextCol}>
                      <ThemedText variant="body" style={{ fontWeight: isSelected ? '700' : '600' }}>
                        {opt.label}
                      </ThemedText>
                      <ThemedText variant="caption" tone="muted" style={styles.subText}>
                        {opt.sublabel}
                      </ThemedText>
                    </View>
                  </View>

                  {isSelected && <Ionicons name="checkmark" size={20} color={colors.success} />}
                </Pressable>
              );
            })}
          </View>
        </View>
      </BottomSheet>
    </Host>
  );
};

const styles = StyleSheet.create({
  sheetContent: {
    width: '100%',
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingVertical: 14,
    borderBottomWidth: 1,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    gap: 12,
    marginRight: 8,
  },
  headerIconBg: {
    width: 38,
    height: 38,
    borderRadius: shape.medium,
    borderCurve: 'continuous',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitleCol: {
    flex: 1,
    minWidth: 0,
  },
  subText: {
    marginTop: 2,
  },
  closeBtn: {
    width: MIN_TOUCH_TARGET,
    height: MIN_TOUCH_TARGET,
    alignItems: 'center',
    justifyContent: 'center',
  },
  optionsList: {
    paddingHorizontal: 16,
    paddingTop: 14,
    gap: 10,
  },
  optionCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: shape.medium,
    borderCurve: 'continuous',
    borderWidth: 1,
    minHeight: 56,
  },
  optionLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    gap: 12,
  },
  optionTextCol: {
    flex: 1,
    minWidth: 0,
  },
});
