import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useLanguage } from '../../context/LanguageContext';
import { triggerHaptic } from '../../utils/haptics';
import { shape } from '../../theme/shapes';

interface PiPFloatingPlayerProps {
  visible: boolean;
  isPlaying: boolean;
  onTogglePlay: () => void;
  onMaximize: () => void;
  onClose: () => void;
  title: string;
  currentTimeFormatted: string;
}

export const PiPFloatingPlayer: React.FC<PiPFloatingPlayerProps> = ({
  visible,
  isPlaying,
  onTogglePlay,
  onMaximize,
  onClose,
  title,
  currentTimeFormatted,
}) => {
  const { isBangla } = useLanguage();
  if (!visible) return null;

  return (
    <View style={styles.floatingContainer} pointerEvents="box-none">
      <View style={styles.card}>
        {/* Top Header Row of Mini Controller */}
        <View style={styles.headerRow}>
          <View style={styles.badgeRow}>
            <View style={styles.pipDot} />
            <Text style={styles.pipBadgeText}>
              {isBangla ? 'মিনি কন্ট্রোলার' : 'Mini Controller'}
            </Text>
          </View>
          <View style={styles.windowControls}>
            <TouchableOpacity
              style={styles.controlIconBtn}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              onPress={() => {
                triggerHaptic('light');
                onMaximize();
              }}
              accessibilityRole="button"
              accessibilityLabel={isBangla ? 'প্লেয়ার বড় করুন' : 'Expand player'}
            >
              <Ionicons name="expand" size={15} color="#FFFFFF" />
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.controlIconBtn}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              onPress={() => {
                triggerHaptic('light');
                onClose();
              }}
              accessibilityRole="button"
              accessibilityLabel={isBangla ? 'মিনি কন্ট্রোলার বন্ধ করুন' : 'Close mini controller'}
            >
              <Ionicons name="close" size={15} color="#FFFFFF" />
            </TouchableOpacity>
          </View>
        </View>

        {/* Compact audio/playback controller body (does not render a live video frame) */}
        <TouchableOpacity
          style={styles.previewBox}
          activeOpacity={0.9}
          onPress={onMaximize}
          accessibilityRole="button"
          accessibilityLabel={
            isBangla ? `${title}-এর প্লেয়ার বড় করুন` : `Return to player for ${title}`
          }
        >
          <Ionicons
            name={isPlaying ? 'volume-high-outline' : 'pause-circle-outline'}
            size={24}
            color="#FFFFFF"
          />
          <Text style={styles.previewTitle} numberOfLines={1}>
            {title}
          </Text>
          <Text style={styles.previewTime}>{currentTimeFormatted}</Text>

          <TouchableOpacity
            style={styles.playPausePill}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            onPress={(e) => {
              e.stopPropagation();
              triggerHaptic('light');
              onTogglePlay();
            }}
            accessibilityRole="button"
            accessibilityLabel={
              isPlaying
                ? isBangla
                  ? 'ভিডিও বিরতি দিন'
                  : 'Pause lesson'
                : isBangla
                  ? 'ভিডিও চালু করুন'
                  : 'Play lesson'
            }
          >
            <Ionicons name={isPlaying ? 'pause' : 'play'} size={14} color="#FFFFFF" />
          </TouchableOpacity>
        </TouchableOpacity>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  floatingContainer: {
    position: 'absolute',
    bottom: 90,
    right: 16,
    zIndex: 9999,
    width: 180,
  },
  card: {
    backgroundColor: '#102F53',
    borderRadius: shape.medium,
    padding: 8,
    borderWidth: 1.5,
    borderColor: '#E34234',
    elevation: 10,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 6,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  badgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  pipDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#10B981',
  },
  pipBadgeText: {
    fontSize: 9,
    fontWeight: '800',
    color: '#FFFFFF',
    textTransform: 'uppercase',
  },
  windowControls: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  controlIconBtn: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  previewBox: {
    height: 90,
    backgroundColor: '#0A1E35',
    borderRadius: shape.small,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 6,
  },
  previewTitle: {
    fontSize: 10,
    fontWeight: '700',
    color: '#FFFFFF',
    marginTop: 4,
    textAlign: 'center',
  },
  previewTime: {
    fontSize: 9,
    color: 'rgba(255, 255, 255, 0.7)',
    marginTop: 2,
  },
  playPausePill: {
    position: 'absolute',
    bottom: 6,
    right: 6,
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#E34234',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
