import React from 'react';
import { View, Text, Pressable } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { triggerHaptic } from '../../utils/haptics';
import { lessonPlayerStyles as styles } from './lessonPlayerStyles';

interface LessonAccessBannersProps {
  isPrivileged: boolean;
  isAdmin: boolean;
  isEnrolled: boolean;
  isFreePreview: boolean;
  isFullscreen: boolean;
  isDark: boolean;
  isBangla: boolean;
  onUnlockTestCert: () => void;
  onOpenTestReview: () => void;
}

export const LessonAccessBanners: React.FC<LessonAccessBannersProps> = ({
  isPrivileged,
  isAdmin,
  isEnrolled,
  isFreePreview,
  isFullscreen,
  isDark,
  isBangla,
  onUnlockTestCert,
  onOpenTestReview,
}) => (
  <>
    {isPrivileged && !isFullscreen && (
      <View
        style={[
          styles.adminBanner,
          {
            backgroundColor: '#102F53',
            borderColor: 'rgba(227, 66, 52, 0.4)',
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            paddingVertical: 7,
            paddingHorizontal: 12,
          },
        ]}
      >
        <View style={[styles.adminBannerLeft, { flex: 1, minWidth: 0 }]}>
          <Ionicons name="shield-checkmark" size={14} color="#E34234" />
          <Text style={styles.adminBannerTitle} numberOfLines={1}>
            {isAdmin ? 'Admin Access' : 'Dev Access'}
          </Text>
        </View>
        <View style={{ flexDirection: 'row', gap: 6, flexShrink: 0 }}>
          {typeof __DEV__ !== 'undefined' && __DEV__ && (
            <Pressable
              style={({ pressed }) => ({
                flexDirection: 'row',
                alignItems: 'center',
                gap: 4,
                backgroundColor: '#E34234',
                paddingHorizontal: 8,
                paddingVertical: 4,
                borderRadius: 6,
                borderCurve: 'continuous',
                opacity: pressed ? 0.78 : 1,
              })}
              onPress={() => {
                triggerHaptic('success');
                onUnlockTestCert();
              }}
              accessibilityRole="button"
              accessibilityLabel="Test Certificate Generation"
            >
              <Ionicons name="ribbon" size={11} color="#FFFFFF" />
              <Text style={{ color: '#FFFFFF', fontSize: 10.5, fontWeight: '800' }}>
                {isBangla ? 'সার্টিফিকেট' : 'Test Cert'}
              </Text>
            </Pressable>
          )}

          <Pressable
            style={({ pressed }) => ({
              flexDirection: 'row',
              alignItems: 'center',
              gap: 4,
              backgroundColor: 'rgba(255, 255, 255, 0.15)',
              paddingHorizontal: 8,
              paddingVertical: 4,
              borderRadius: 6,
              borderCurve: 'continuous',
              opacity: pressed ? 0.78 : 1,
            })}
            onPress={() => {
              triggerHaptic('light');
              onOpenTestReview();
            }}
            accessibilityRole="button"
            accessibilityLabel="Test Mandatory Review Modal"
          >
            <Ionicons name="star" size={11} color="#FFFFFF" />
            <Text style={{ color: '#FFFFFF', fontSize: 10.5, fontWeight: '700' }}>
              {isBangla ? 'রিভিউ' : 'Test Review'}
            </Text>
          </Pressable>
        </View>
      </View>
    )}

    {!isPrivileged && !isEnrolled && isFreePreview && !isFullscreen && (
      <View
        style={[
          styles.previewBanner,
          {
            backgroundColor: isDark ? 'rgba(59, 130, 246, 0.16)' : '#EFF6FF',
            borderColor: '#3B82F6',
          },
        ]}
      >
        <Ionicons name="play-circle-outline" size={14} color={isDark ? '#93C5FD' : '#2563EB'} />
        <Text style={[styles.previewBannerText, { color: isDark ? '#93C5FD' : '#1D4ED8' }]}>
          {isBangla ? 'ফ্রি প্রিভিউ লেকচার চলছে' : 'Free Preview Lesson • Enroll for Full Access'}
        </Text>
      </View>
    )}
  </>
);
