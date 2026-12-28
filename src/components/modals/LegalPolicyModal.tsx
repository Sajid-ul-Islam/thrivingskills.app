import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, Modal, ScrollView, TouchableOpacity, Linking } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../../context/ThemeContext';
import { useLanguage } from '../../context/LanguageContext';
import { typography, MIN_TOUCH_TARGET } from '../../theme/typography';
import { shape } from '../../theme/shapes';
import { useResponsive } from '../../theme/responsive';

import { SpringPressable } from '../common/SpringPressable';

export type LegalTabKey = 'terms' | 'privacy';

interface LegalPolicyModalProps {
  visible: boolean;
  onClose: () => void;
  initialTab?: LegalTabKey;
  initialPrivacyLang?: 'en' | 'bn';
}

export const LegalPolicyModal: React.FC<LegalPolicyModalProps> = ({
  visible,
  onClose,
  initialTab = 'terms',
  initialPrivacyLang,
}) => {
  const { colors, isDark } = useTheme();
  const { isBangla } = useLanguage();
  const insets = useSafeAreaInsets();
  const { containerClampStyle } = useResponsive();
  const [activeTab, setActiveTab] = useState<LegalTabKey>(initialTab);
  const [privacyLang, setPrivacyLang] = useState<'en' | 'bn'>(
    initialPrivacyLang || (isBangla ? 'bn' : 'en')
  );

  useEffect(() => {
    if (visible) {
      if (initialTab) setActiveTab(initialTab);
      if (initialPrivacyLang) setPrivacyLang(initialPrivacyLang);
    }
  }, [visible, initialTab, initialPrivacyLang]);

  if (!visible) return null;

  const handleOpenWebLegal = (url: string) => {
    Linking.openURL(url).catch(() => {});
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={onClose}
    >
      <View style={[styles.container, { backgroundColor: colors.background }]}>
        {/* Header */}
        <View
          style={[
            styles.header,
            {
              borderBottomColor: colors.border,
              backgroundColor: colors.surfaceCard,
              paddingTop: insets.top ? insets.top + 8 : 16,
            },
          ]}
        >
          <View style={styles.headerLeft}>
            <View style={[styles.legalIconBadge, { backgroundColor: colors.primary + '18' }]}>
              <Ionicons name="document-text" size={20} color={colors.primary} />
            </View>
            <View>
              <Text style={[styles.headerTitle, { color: colors.text }]}>
                {isBangla ? 'আইনি নীতিমালা ও অধিকার' : 'Legal & Policies'}
              </Text>
              <Text style={[styles.headerSub, { color: colors.textMuted }]}>
                Thriving Skills Limited • thrivingskill.com
              </Text>
            </View>
          </View>
          <TouchableOpacity
            style={[
              styles.closeBtn,
              { backgroundColor: isDark ? colors.surfaceSubtle : '#F1F5F9' },
            ]}
            onPress={onClose}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            accessibilityLabel="Close Legal Modal"
          >
            <Ionicons name="close" size={20} color={colors.text} />
          </TouchableOpacity>
        </View>

        {/* Tab Selector - Clean 2-tab structure */}
        <View
          style={[
            styles.tabBar,
            { backgroundColor: colors.surfaceCard, borderBottomColor: colors.border },
          ]}
        >
          {[
            {
              key: 'terms' as LegalTabKey,
              label: isBangla ? 'শর্তাবলী' : 'Terms & Conditions',
              icon: 'shield-checkmark-outline',
            },
            {
              key: 'privacy' as LegalTabKey,
              label: isBangla ? 'প্রাইভেসি পলিসি' : 'Privacy Policy',
              icon: 'lock-closed-outline',
            },
          ].map((tab) => {
            const isActive = activeTab === tab.key;
            return (
              <TouchableOpacity
                key={tab.key}
                style={[
                  styles.tabItem,
                  isActive && { borderBottomColor: colors.primary, borderBottomWidth: 2.5 },
                ]}
                onPress={() => setActiveTab(tab.key)}
                accessibilityRole="tab"
                accessibilityState={{ selected: isActive }}
                accessibilityLabel={tab.label}
              >
                <Ionicons
                  name={tab.icon as any}
                  size={15}
                  color={isActive ? colors.primary : colors.textMuted}
                />
                <Text
                  style={[
                    styles.tabLabel,
                    {
                      color: isActive ? colors.primary : colors.textMuted,
                      fontWeight: isActive ? '700' : '500',
                    },
                  ]}
                >
                  {tab.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        <ScrollView
          style={styles.scrollArea}
          contentContainerStyle={[
            styles.scrollContent,
            containerClampStyle,
            { paddingBottom: insets.bottom + 40 },
          ]}
          showsVerticalScrollIndicator={false}
        >
          {/* TAB 1: TERMS AND CONDITIONS */}
          {activeTab === 'terms' && (
            <View style={styles.contentBlock}>
              <View
                style={[
                  styles.metaBanner,
                  {
                    backgroundColor: colors.primaryLight,
                    borderColor: colors.border,
                  },
                ]}
              >
                <Ionicons name="information-circle" size={18} color={colors.primary} />
                <Text style={[styles.metaBannerText, { color: colors.text }]}>
                  Please review our standard Terms & Conditions governing course enrollment,
                  certifications, and acceptable use.
                </Text>
              </View>

              <Text style={[styles.sectionHeading, { color: colors.text }]}>
                1. Intellectual Property Rights
              </Text>
              <Text style={[styles.bodyText, { color: colors.textMuted }]}>
                All masterclass videos, slides, quizzes, financial models, datasets, and source
                files hosted on Thriving Skills Limited (thrivingskill.com) are the intellectual
                property of Thriving Skills Limited and verified instructors. Content is licensed
                for individual educational use only.
              </Text>

              <Text style={[styles.sectionHeading, { color: colors.text }]}>
                2. Non-Transferable Single-User License
              </Text>
              <Text style={[styles.bodyText, { color: colors.textMuted }]}>
                Your learner account and course credentials are strictly for your personal,
                non-commercial use. Account sharing, unauthorized screen recording, ripping, or
                distributing proprietary training material without written corporate authorization
                is strictly prohibited.
              </Text>

              <Text style={[styles.sectionHeading, { color: colors.text }]}>
                3. Account Access & Sync
              </Text>
              <Text style={[styles.bodyText, { color: colors.textMuted }]}>
                Access to course materials inside the mobile application is synchronized with your
                registered Thriving Skills account and active LearnPress enrollments. Free courses
                can be started directly within the app.
              </Text>

              <Text style={[styles.sectionHeading, { color: colors.text }]}>
                4. User Code of Conduct
              </Text>
              <Text style={[styles.bodyText, { color: colors.textMuted }]}>
                Users agree not to post defamatory, offensive, or unlawful material in discussion
                boards, Q&A forums, or course discussion prompts. Thriving Skills reserves the right
                to moderate and revoke access in cases of ethical breach or harmful conduct.
              </Text>

              <TouchableOpacity
                style={[styles.webLinkBtn, { borderColor: colors.primary }]}
                onPress={() =>
                  handleOpenWebLegal('https://thrivingskill.com/terms-and-conditions/')
                }
                accessibilityRole="button"
                accessibilityLabel="View live terms and conditions on website"
              >
                <Ionicons name="globe-outline" size={16} color={colors.primary} />
                <Text style={[styles.webLinkText, { color: colors.primary }]}>
                  View Live Terms & Conditions on thrivingskill.com
                </Text>
                <Ionicons name="open-outline" size={14} color={colors.primary} />
              </TouchableOpacity>
            </View>
          )}

          {/* TAB 2: PRIVACY POLICY */}
          {activeTab === 'privacy' && (
            <View style={styles.contentBlock}>
              {/* Language Switcher Pill */}
              <View style={styles.langSwitchRow}>
                <SpringPressable
                  style={[
                    styles.langSwitchBtn,
                    privacyLang === 'en'
                      ? { backgroundColor: colors.primary, borderColor: colors.primary }
                      : { backgroundColor: colors.surfaceSubtle, borderColor: colors.border },
                  ]}
                  onPress={() => setPrivacyLang('en')}
                  accessibilityRole="button"
                  accessibilityState={{ selected: privacyLang === 'en' }}
                  accessibilityLabel="Switch to English privacy policy"
                >
                  <Text
                    style={[
                      styles.langSwitchText,
                      { color: privacyLang === 'en' ? colors.onPrimary : colors.textMuted },
                    ]}
                  >
                    English
                  </Text>
                </SpringPressable>

                <SpringPressable
                  style={[
                    styles.langSwitchBtn,
                    privacyLang === 'bn'
                      ? { backgroundColor: colors.primary, borderColor: colors.primary }
                      : { backgroundColor: colors.surfaceSubtle, borderColor: colors.border },
                  ]}
                  onPress={() => setPrivacyLang('bn')}
                  accessibilityRole="button"
                  accessibilityState={{ selected: privacyLang === 'bn' }}
                  accessibilityLabel="Switch to Bangla privacy policy"
                >
                  <Text
                    style={[
                      styles.langSwitchText,
                      { color: privacyLang === 'bn' ? colors.onPrimary : colors.textMuted },
                    ]}
                  >
                    বাংলা
                  </Text>
                </SpringPressable>
              </View>

              {privacyLang === 'en' ? (
                <>
                  <View
                    style={[
                      styles.metaBanner,
                      {
                        backgroundColor: isDark ? 'rgba(16, 185, 129, 0.1)' : '#ECFDF5',
                        borderColor: '#10B98144',
                      },
                    ]}
                  >
                    <Ionicons name="shield-checkmark" size={18} color="#10B981" />
                    <Text
                      style={[styles.metaBannerText, { color: isDark ? '#6EE7B7' : '#065F46' }]}
                    >
                      We prioritize your privacy. Learn how your learner data is safeguarded and
                      encrypted.
                    </Text>
                  </View>

                  <Text style={[styles.sectionHeading, { color: colors.text }]}>
                    1. Overview & Scope
                  </Text>
                  <Text style={[styles.bodyText, { color: colors.textMuted }]}>
                    At thrivingskill.com, accessible from https://www.thrivingskill.com, one of our
                    main priorities is the privacy and security of our visitors and learners. This
                    Privacy Policy document outlines the types of information that is collected and
                    recorded by Thriving Skills Limited and how we securely utilize it.
                  </Text>

                  <Text style={[styles.sectionHeading, { color: colors.text }]}>
                    2. Information We Collect
                  </Text>
                  <Text style={[styles.bodyText, { color: colors.textMuted }]}>
                    When you create an account, enroll in courses, or contact our support desk, we
                    may collect your name, email address, phone number, institutional affiliation,
                    course progress metrics, and certificate verification records. Standard log
                    files capture IP addresses, browser types, and session timestamps for analytics
                    and system security.
                  </Text>

                  <Text style={[styles.sectionHeading, { color: colors.text }]}>
                    3. Data Protection & Cookies
                  </Text>
                  <Text style={[styles.bodyText, { color: colors.textMuted }]}>
                    We employ industry-standard encryption, SSL transmission protocols, and
                    tokenized authorization. Cookies are utilized to remember learner session
                    states, course playback positions, and personalized language preferences.
                  </Text>

                  <Text style={[styles.sectionHeading, { color: colors.text }]}>
                    4. Children’s Information Protection
                  </Text>
                  <Text style={[styles.bodyText, { color: colors.textMuted }]}>
                    thrivingskill.com does not knowingly collect Personally Identifiable Information
                    from children under the age of 13. If you believe such data has been entered
                    without parental consent, contact our Data Protection Officer immediately for
                    swift removal.
                  </Text>

                  <Text style={[styles.sectionHeading, { color: colors.text }]}>
                    5. Account Deletion & Right to Erasure (Google Play Policy)
                  </Text>
                  <Text style={[styles.bodyText, { color: colors.textMuted }]}>
                    In compliance with Google Play User Data policies, any registered user can
                    request permanent deletion of their account and all associated data at any time.
                    You may initiate deletion in the app via Profile → Account Settings → Delete
                    Account, or submit an online request directly at
                    https://thrivingskill.com/delete-account/ without having the app installed. Upon
                    confirmation, your user profile, course progress records, and personal
                    identifiers will be purged within 48 hours.
                  </Text>

                  <TouchableOpacity
                    style={[styles.webLinkBtn, { borderColor: colors.danger, marginBottom: 12 }]}
                    onPress={() => handleOpenWebLegal('https://thrivingskill.com/delete-account/')}
                    accessibilityRole="button"
                    accessibilityLabel="Submit web account deletion request"
                  >
                    <Ionicons name="trash-bin-outline" size={16} color={colors.danger} />
                    <Text style={[styles.webLinkText, { color: colors.danger }]}>
                      Submit Web Account Deletion Request
                    </Text>
                    <Ionicons name="open-outline" size={14} color={colors.danger} />
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[styles.webLinkBtn, { borderColor: colors.primary }]}
                    onPress={() => handleOpenWebLegal('https://thrivingskill.com/privacy-policy/')}
                    accessibilityRole="button"
                    accessibilityLabel="View live privacy policy on website"
                  >
                    <Ionicons name="globe-outline" size={16} color={colors.primary} />
                    <Text style={[styles.webLinkText, { color: colors.primary }]}>
                      View Live Privacy Policy on thrivingskill.com
                    </Text>
                    <Ionicons name="open-outline" size={14} color={colors.primary} />
                  </TouchableOpacity>
                </>
              ) : (
                <>
                  <View
                    style={[
                      styles.metaBanner,
                      {
                        backgroundColor: isDark ? 'rgba(168, 85, 247, 0.1)' : '#FAF5FF',
                        borderColor: '#A855F744',
                      },
                    ]}
                  >
                    <Ionicons name="lock-closed" size={18} color="#A855F7" />
                    <Text
                      style={[styles.metaBannerText, { color: isDark ? '#D8B4FE' : '#6B21A8' }]}
                    >
                      থ্রাইভিং স্কিলস লিমিটেডের অফিসিয়াল প্রাইভেসি পলিসি।
                    </Text>
                  </View>

                  <Text style={[styles.sectionHeading, { color: colors.text }]}>
                    ১. সাধারণ তথ্য ও সম্মতি
                  </Text>
                  <Text style={[styles.bodyText, { color: colors.textMuted }]}>
                    thrivingskill.com-এ আমাদের প্রধান অগ্রাধিকার হল আমাদের শিক্ষার্থী ও ভিজিটরদের তথ্যের
                    সর্বোচ্চ সুরক্ষা নিশ্চিত করা। আমাদের প্ল্যাটফর্ম ব্যবহারের মাধ্যমে আপনি এই নীতিমালায় সম্মতি
                    প্রকাশ করছেন।
                  </Text>

                  <Text style={[styles.sectionHeading, { color: colors.text }]}>
                    ২. সংগৃহীত তথ্য ও ব্যবহার
                  </Text>
                  <Text style={[styles.bodyText, { color: colors.textMuted }]}>
                    লার্নার অ্যাকাউন্ট, কোর্স এনরোলমেন্ট এবং সার্টিফিকেট ভেরিফিকেশনের জন্য নাম, ইমেইল,
                    মোবাইল নম্বর এবং প্রগ্রেস ডাটা ব্যবহৃত হয়। এই তথ্য তৃতীয় পক্ষের কাছে বিক্রি বা অপব্যবহার
                    করা হয় না।
                  </Text>

                  <Text style={[styles.sectionHeading, { color: colors.text }]}>
                    ৩. কুকিজ এবং নিরাপত্তা
                  </Text>
                  <Text style={[styles.bodyText, { color: colors.textMuted }]}>
                    ব্যবহারকারীদের পছন্দ এবং লগইন সেশন সংরক্ষণের জন্য কুকিজ ও নিরাপদ এনক্রিপশন প্রোটোকল
                    ব্যবহার করা হয়।
                  </Text>

                  <TouchableOpacity
                    style={[styles.webLinkBtn, { borderColor: colors.primary }]}
                    onPress={() =>
                      handleOpenWebLegal('https://thrivingskill.com/privacy-policy-bangla/')
                    }
                    accessibilityRole="button"
                    accessibilityLabel="ওয়েবসাইটে প্রাইভেসি পলিসি দেখুন"
                  >
                    <Ionicons name="globe-outline" size={16} color={colors.primary} />
                    <Text style={[styles.webLinkText, { color: colors.primary }]}>
                      ওয়েবসাইটে প্রাইভেসি পলিসি দেখুন
                    </Text>
                    <Ionicons name="open-outline" size={14} color={colors.primary} />
                  </TouchableOpacity>
                </>
              )}
            </View>
          )}

          {/* ALL RIGHTS RESERVED COPYRIGHT FOOTER */}
          <View
            style={[
              styles.copyrightContainer,
              { backgroundColor: colors.surfaceCard, borderColor: colors.border },
            ]}
          >
            <View style={styles.sealRow}>
              <Ionicons name="ribbon" size={22} color={colors.accent} />
              <View style={{ flex: 1 }}>
                <Text style={[styles.sealTitle, { color: colors.text }]}>
                  {isBangla
                    ? 'সর্বস্বত্ব সংরক্ষিত • থ্রাইভিং স্কিলস লিমিটেড'
                    : 'All Rights Reserved • Thriving Skills Ltd.'}
                </Text>
                <Text style={[styles.sealDesc, { color: colors.textMuted }]}>
                  Registered Corporate Enterprise under the Companies Act of Bangladesh
                </Text>
              </View>
            </View>

            <View style={[styles.divider, { backgroundColor: colors.border }]} />

            <View style={styles.legalInfoGrid}>
              <View style={styles.legalInfoRow}>
                <Ionicons name="business-outline" size={14} color={colors.primary} />
                <Text style={[styles.legalInfoText, { color: colors.textMuted }]}>
                  Gulshan-2, Dhaka, Bangladesh • Helpline: 01312 100288
                </Text>
              </View>
              <View style={styles.legalInfoRow}>
                <Ionicons name="mail-outline" size={14} color={colors.primary} />
                <Text style={[styles.legalInfoText, { color: colors.textMuted }]}>
                  Official Inquiries: info@thrivingskill.com
                </Text>
              </View>
              <View style={styles.legalInfoRow}>
                <Ionicons name="shield-checkmark-outline" size={14} color={colors.success} />
                <Text style={[styles.legalInfoText, { color: colors.success, fontWeight: '700' }]}>
                  Contributing to UN SDG-4 (Quality Education) & 4IR Readiness
                </Text>
              </View>
            </View>

            <Text style={[styles.copyrightNotice, { color: colors.textMuted }]}>
              © 2026 Thriving Skills Limited. All rights reserved. No part of this mobile
              application or associated digital learning platforms may be reproduced, distributed,
              or transmitted in any form without prior written authorization.
            </Text>
          </View>
        </ScrollView>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingBottom: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  legalIconBadge: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    ...typography.h4,
  },
  headerSub: {
    ...typography.caption,
    marginTop: 1,
  },
  closeBtn: {
    width: MIN_TOUCH_TARGET,
    height: MIN_TOUCH_TARGET,
    borderRadius: shape.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabBar: {
    flexDirection: 'row',
    borderBottomWidth: 1,
  },
  tabItem: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 12,
  },
  tabLabel: {
    fontSize: 12.5,
  },
  scrollArea: {
    flex: 1,
  },
  scrollContent: {
    padding: 16,
    gap: 14,
  },
  contentBlock: {
    gap: 12,
  },
  metaBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
  },
  metaBannerText: {
    fontSize: 12,
    fontWeight: '600',
    flex: 1,
    lineHeight: 17,
  },
  sectionHeading: {
    fontSize: 14.5,
    fontWeight: '800',
    marginTop: 6,
  },
  bodyText: {
    fontSize: 13,
    lineHeight: 19,
  },
  webLinkBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 11,
    paddingHorizontal: 16,
    borderRadius: 12,
    borderWidth: 1,
    marginTop: 10,
  },
  webLinkText: {
    fontSize: 12.5,
    fontWeight: '700',
  },
  copyrightContainer: {
    padding: 16,
    borderRadius: 16,
    borderWidth: 1,
    gap: 12,
    marginTop: 14,
  },
  sealRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  sealTitle: {
    fontSize: 14,
    fontWeight: '800',
  },
  sealDesc: {
    fontSize: 11,
    marginTop: 1,
  },
  divider: {
    height: StyleSheet.hairlineWidth,
  },
  legalInfoGrid: {
    gap: 6,
  },
  legalInfoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  legalInfoText: {
    fontSize: 11.5,
  },
  copyrightNotice: {
    fontSize: 10.5,
    lineHeight: 15,
    fontStyle: 'italic',
    textAlign: 'center',
    marginTop: 4,
  },
  langSwitchRow: {
    flexDirection: 'row',
    alignSelf: 'flex-end',
    gap: 8,
    marginBottom: 4,
  },
  langSwitchBtn: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
    borderWidth: 1,
  },
  langSwitchText: {
    fontSize: 11,
    fontWeight: '700',
  },
});
