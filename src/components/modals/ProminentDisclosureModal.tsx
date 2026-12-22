import React from 'react';
import { View, Text, StyleSheet, Modal, TouchableOpacity, ScrollView } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../../context/ThemeContext';
import { useLanguage } from '../../context/LanguageContext';
import { triggerHaptic } from '../../utils/haptics';
import { MIN_TOUCH_TARGET } from '../../theme/typography';
import { shape } from '../../theme/shapes';

interface ProminentDisclosureModalProps {
  visible: boolean;
  onAcceptAll: () => void;
  onDeclineOptional: () => void;
}

/**
 * Prominent in-app disclosure & affirmative consent dialog required by Google Play
 * before initializing crash/performance telemetry (Sentry) or registering device push tokens.
 */
export const ProminentDisclosureModal: React.FC<ProminentDisclosureModalProps> = ({
  visible,
  onAcceptAll,
  onDeclineOptional,
}) => {
  const { colors, isDark } = useTheme();
  const { isBangla } = useLanguage();
  const insets = useSafeAreaInsets();

  if (!visible) return null;

  return (
    <Modal visible={visible} transparent animationType="fade" statusBarTranslucent>
      <View
        style={[
          styles.backdrop,
          {
            paddingTop: Math.max(insets.top, 20),
            paddingBottom: Math.max(insets.bottom, 20),
          },
        ]}
        accessibilityViewIsModal={true}
      >
        <View
          style={[
            styles.card,
            {
              backgroundColor: colors.surfaceCard,
              borderColor: colors.border,
            },
          ]}
        >
          <View style={styles.headerRow}>
            <View
              style={[
                styles.iconBadge,
                { backgroundColor: isDark ? 'rgba(227, 66, 52, 0.16)' : '#FEE2E2' },
              ]}
            >
              <Ionicons name="shield-checkmark" size={24} color="#E34234" />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.title, { color: colors.text }]}>
                {isBangla ? 'ডেটা ও প্রাইভেসি সম্মতি' : 'Privacy & Data Disclosure'}
              </Text>
              <Text style={[styles.subtitle, { color: colors.textMuted }]}>
                {isBangla
                  ? 'অ্যাপের মানোন্নয়ন ও নোটিফিকেশনের জন্য আপনার অনুমতি প্রয়োজন'
                  : 'Your consent for diagnostics & notifications'}
              </Text>
            </View>
          </View>

          <ScrollView
            style={styles.bodyScroll}
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.bodyContent}
          >
            <View
              style={[
                styles.disclosureItem,
                { backgroundColor: colors.surfaceSubtle, borderColor: colors.border },
              ]}
            >
              <Ionicons
                name="bug-outline"
                size={20}
                color={isDark ? '#FFFFFF' : '#102F53'}
                style={styles.itemIcon}
              />
              <View style={{ flex: 1 }}>
                <Text style={[styles.itemTitle, { color: colors.text }]}>
                  {isBangla
                    ? 'ক্র্যাশ রিপোর্ট ও পারফরম্যান্স (Sentry)'
                    : 'Crash Logs & App Performance (Sentry)'}
                </Text>
                <Text style={[styles.itemDesc, { color: colors.textMuted }]}>
                  {isBangla
                    ? 'অ্যাপের বাগ সমাধান ও গতি বাড়াতে ক্র্যাশ লগ, ডায়াগনস্টিকস এবং নন-ফোন ইউজার আইডি নিরাপদভাবে পাঠানো হতে পারে।'
                    : 'Collects crash stack traces, app performance metrics, and your non-phone user ID solely to diagnose errors and improve stability.'}
                </Text>
              </View>
            </View>

            <View
              style={[
                styles.disclosureItem,
                { backgroundColor: colors.surfaceSubtle, borderColor: colors.border },
              ]}
            >
              <Ionicons
                name="notifications-outline"
                size={20}
                color={isDark ? '#FFFFFF' : '#102F53'}
                style={styles.itemIcon}
              />
              <View style={{ flex: 1 }}>
                <Text style={[styles.itemTitle, { color: colors.text }]}>
                  {isBangla
                    ? 'পুশ নোটিফিকেশন ও ডিভাইস টোকেন'
                    : 'Push Notifications & Device Token'}
                </Text>
                <Text style={[styles.itemDesc, { color: colors.textMuted }]}>
                  {isBangla
                    ? 'কোর্স রিমাইন্ডার এবং লাইভ ক্লাস অ্যালার্ট পাঠাতে আপনার ডিভাইসের পুশ টোকেন ও প্ল্যাটফর্ম তথ্য সার্ভারে সংরক্ষণ করা হয়।'
                    : 'Transmits your device push token and platform to deliver course reminders, live workshop alerts, and learning updates.'}
                </Text>
              </View>
            </View>

            <Text style={[styles.noteText, { color: colors.textMuted }]}>
              {isBangla
                ? 'আপনি চাইলে শুধুমাত্র প্রয়োজনীয় ফিচার চালু রেখে ঐচ্ছিক ডেটা সংগ্রহ প্রত্যাখ্যান করতে পারেন।'
                : 'You can decline optional diagnostics and push token sync while still using core learning features.'}
            </Text>
          </ScrollView>

          <View style={styles.actionsCol}>
            <TouchableOpacity
              style={styles.primaryBtn}
              onPress={() => {
                triggerHaptic('success');
                onAcceptAll();
              }}
              activeOpacity={0.88}
              accessibilityRole="button"
              accessibilityLabel={
                isBangla ? 'সম্মতি দিন ও চালিয়ে যান' : 'Accept and continue'
              }
            >
              <Ionicons name="checkmark-circle" size={18} color="#FFFFFF" />
              <Text style={styles.primaryBtnText}>
                {isBangla ? 'সম্মতি দিন ও চালিয়ে যান' : 'Accept & Continue'}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.secondaryBtn,
                { borderColor: colors.border, backgroundColor: colors.surfaceSubtle },
              ]}
              onPress={() => {
                triggerHaptic('light');
                onDeclineOptional();
              }}
              activeOpacity={0.8}
              accessibilityRole="button"
              accessibilityLabel={
                isBangla ? 'শুধু প্রয়োজনীয় ফিচার ব্যবহার করুন' : 'Essential only, decline optional'
              }
            >
              <Text style={[styles.secondaryBtnText, { color: colors.text }]}>
                {isBangla ? 'শুধু প্রয়োজনীয় (প্রত্যাখ্যান করুন)' : 'Essential Only (Decline Optional)'}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(7, 13, 24, 0.78)',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 20,
  },
  card: {
    width: '100%',
    maxWidth: 460,
    maxHeight: '86%',
    borderRadius: shape.extraLarge,
    borderWidth: 1,
    padding: 20,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 14,
  },
  iconBadge: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontSize: 17,
    fontWeight: '800',
  },
  subtitle: {
    fontSize: 12,
    marginTop: 2,
  },
  bodyScroll: {
    flexGrow: 0,
  },
  bodyContent: {
    gap: 10,
    paddingBottom: 6,
  },
  disclosureItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    padding: 12,
    borderRadius: shape.medium,
    borderWidth: 1,
  },
  itemIcon: {
    marginTop: 2,
  },
  itemTitle: {
    fontSize: 13.5,
    fontWeight: '700',
    marginBottom: 3,
  },
  itemDesc: {
    fontSize: 12,
    lineHeight: 17,
  },
  noteText: {
    fontSize: 11.5,
    lineHeight: 16,
    marginTop: 2,
  },
  actionsCol: {
    gap: 10,
    marginTop: 16,
  },
  primaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#E34234',
    minHeight: MIN_TOUCH_TARGET,
    borderRadius: shape.medium,
    paddingHorizontal: 16,
    paddingVertical: 11,
  },
  primaryBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '800',
  },
  secondaryBtn: {
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: MIN_TOUCH_TARGET,
    borderRadius: shape.medium,
    borderWidth: 1,
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  secondaryBtnText: {
    fontSize: 13,
    fontWeight: '700',
  },
});
