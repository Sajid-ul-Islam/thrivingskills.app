import React, { useEffect, useRef } from 'react';
import { styles } from './FullProfileModal.styles';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  Modal,
  Linking,
  ActivityIndicator,
} from 'react-native';
import { Image } from 'expo-image';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { UserProfile, ProfileMediaType } from '../../services/api/userService';
import { Certificate } from '../../types';
import { triggerHaptic } from '../../utils/haptics';
import { getSafeImageSource } from '../../utils/imageUtils';
import { useBottomSheetDismiss } from '../../hooks/useBottomSheetDismiss';
import { BottomDrawerGrabHandle, BottomDrawerLeftAction } from '../common/BottomDrawerControls';

import Reanimated from 'react-native-reanimated';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
export interface FullProfileModalProps {
  visible: boolean;
  onClose: () => void;
  onEditProfile: () => void;
  user: UserProfile | null;
  isAuthenticated: boolean;
  isAdmin: boolean;
  activeWorkspaceName?: string;
  colors: any;
  isDark: boolean;
  isBangla: boolean;
  enrolledCount?: number;
  completedCount?: number;
  certificates?: Certificate[];
  streakDays?: number;
  totalHoursLearned?: string;
  onSelectCertificate?: (cert: Certificate) => void;
  uploadingMediaType?: ProfileMediaType | null;
  onChangeProfileMedia?: (type: ProfileMediaType) => void;
}

export const FullProfileModal: React.FC<FullProfileModalProps> = ({
  visible,
  onClose,
  onEditProfile,
  user,
  isAuthenticated,
  isAdmin,
  activeWorkspaceName = 'Default Workspace',
  colors,
  isDark,
  isBangla,
  enrolledCount = 0,
  completedCount = 0,
  certificates = [],
  streakDays = 0,
  totalHoursLearned = '0.0',
  onSelectCertificate,
  uploadingMediaType = null,
  onChangeProfileMedia,
}) => {
  const insets = useSafeAreaInsets();
  const editTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const { sheetAnimatedStyle, panGesture } = useBottomSheetDismiss({
    visible,
    onDismiss: onClose,
  });

  useEffect(() => {
    return () => {
      if (editTimerRef.current) {
        clearTimeout(editTimerRef.current);
        editTimerRef.current = null;
      }
    };
  }, []);

  if (!visible) return null;

  const displayName =
    user?.name || user?.displayName || user?.username || (isBangla ? 'শিক্ষার্থী' : 'Learner');

  const username = user?.username ? `@${user.username}` : '';
  const email = user?.email || (isBangla ? 'যোগ করা হয়নি' : 'Not provided');
  const phone = user?.phone || '';
  const city = user?.city || '';
  const bio = user?.description || '';
  const avatarUri =
    user?.avatar ||
    (user?.avatar_urls &&
      (user.avatar_urls['96'] || user.avatar_urls['48'] || user.avatar_urls['24']));

  // Calculate profile completion metrics
  const completionItems = [
    { label: isBangla ? 'নাম' : 'Name', completed: Boolean(user?.name || user?.first_name) },
    { label: isBangla ? 'ইমেইল' : 'Email', completed: Boolean(user?.email) },
    { label: isBangla ? 'ফোন নম্বর' : 'Phone Number', completed: Boolean(user?.phone) },
    { label: isBangla ? 'প্রোফাইল ছবি' : 'Avatar Photo', completed: Boolean(avatarUri) },
    { label: isBangla ? 'বায়ো/বিবরণ' : 'Bio / Tagline', completed: Boolean(user?.description) },
    { label: isBangla ? 'শহর/ঠিকানা' : 'City / Location', completed: Boolean(user?.city) },
  ];
  const completedProfileFieldsCount = completionItems.filter((i) => i.completed).length;
  const completionPct = Math.round((completedProfileFieldsCount / completionItems.length) * 100);

  const handleEditPress = () => {
    triggerHaptic('medium');
    onClose();
    if (editTimerRef.current) {
      clearTimeout(editTimerRef.current);
    }
    // Allow sheet to dismiss before presenting settings form
    editTimerRef.current = setTimeout(() => {
      editTimerRef.current = null;
      onEditProfile();
    }, 280);
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <GestureHandlerRootView style={{ flex: 1 }}>
        <View style={styles.backdrop}>
          <TouchableOpacity
            style={styles.backdropOverlay}
            activeOpacity={1}
            onPress={onClose}
            accessibilityRole="button"
            accessibilityLabel="Close profile view"
          />

          <Reanimated.View
            style={[
              styles.sheetCard,
              {
                backgroundColor: colors.surfaceCard,
                borderColor: colors.border,
                paddingBottom: Math.max(insets.bottom, 20),
              },
              sheetAnimatedStyle,
            ]}
          >
            {/* Top Handle Bar */}
            <BottomDrawerGrabHandle
              panGesture={panGesture}
              onPress={onClose}
              accessibilityLabel={
                isBangla ? 'নিচে টানুন বা মিনিমাইজ করুন' : 'Swipe down or tap to minimize profile'
              }
            />

            {/* Header Row */}
            <View style={[styles.sheetHeader, { borderBottomColor: colors.borderSubtle }]}>
              <View style={styles.headerTitleWrap}>
                <BottomDrawerLeftAction
                  onMinimize={onClose}
                  minimizeLabel={isBangla ? 'মিনিমাইজ করুন' : 'Minimize profile view'}
                />
                <Ionicons name="person-circle" size={20} color={colors.primary} />
                <Text style={[styles.sheetTitle, { color: colors.text }]}>
                  {isBangla ? 'সম্পূর্ণ প্রোফাইল বিবরণ' : 'Full Learner Profile'}
                </Text>
              </View>
              <TouchableOpacity
                onPress={onClose}
                style={[
                  styles.closeBtn,
                  { backgroundColor: isDark ? colors.surfaceSubtle : '#F1F5F9' },
                ]}
                accessibilityRole="button"
                accessibilityLabel="Close"
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              >
                <Ionicons name="close" size={18} color={colors.textMuted} />
              </TouchableOpacity>
            </View>

            <ScrollView
              showsVerticalScrollIndicator={false}
              contentContainerStyle={styles.scrollContent}
            >
              {/* Cover Banner with Avatar Overlap */}
              <View style={styles.coverWrapper}>
                {user?.cover_photo ? (
                  <Image
                    source={getSafeImageSource(user.cover_photo)}
                    style={styles.coverImage}
                    contentFit="cover"
                    accessible={false}
                  />
                ) : (
                  <View style={styles.coverFallback}>
                    <View style={styles.coverOverlayPattern} />
                  </View>
                )}

                {isAuthenticated && onChangeProfileMedia ? (
                  <TouchableOpacity
                    style={styles.coverEditBtn}
                    onPress={() => onChangeProfileMedia('cover')}
                    disabled={uploadingMediaType !== null}
                    activeOpacity={0.82}
                    accessibilityRole="button"
                    accessibilityLabel={isBangla ? 'কভার ছবি পরিবর্তন করুন' : 'Change cover photo'}
                  >
                    {uploadingMediaType === 'cover' ? (
                      <ActivityIndicator size="small" color="#FFFFFF" />
                    ) : (
                      <>
                        <Ionicons name="camera-outline" size={15} color="#FFFFFF" />
                        <Text style={styles.coverEditBtnText}>{isBangla ? 'কভার' : 'Cover'}</Text>
                      </>
                    )}
                  </TouchableOpacity>
                ) : null}

                {/* Large Overlapping Avatar */}
                <View style={styles.avatarAnchor}>
                  <TouchableOpacity
                    activeOpacity={isAuthenticated && onChangeProfileMedia ? 0.85 : 1}
                    disabled={
                      !isAuthenticated || !onChangeProfileMedia || uploadingMediaType !== null
                    }
                    onPress={() => onChangeProfileMedia?.('avatar')}
                    accessibilityRole={
                      isAuthenticated && onChangeProfileMedia ? 'button' : undefined
                    }
                    accessibilityLabel={
                      isAuthenticated && onChangeProfileMedia
                        ? isBangla
                          ? 'প্রোফাইল ছবি পরিবর্তন করুন'
                          : 'Change profile photo'
                        : `${displayName} profile photo`
                    }
                  >
                    {avatarUri ? (
                      <Image
                        source={getSafeImageSource(avatarUri)}
                        style={[styles.largeAvatar, { borderColor: colors.surfaceCard }]}
                        accessible={false}
                      />
                    ) : (
                      <View
                        style={[
                          styles.largeAvatar,
                          styles.avatarFallback,
                          { backgroundColor: colors.primary, borderColor: colors.surfaceCard },
                        ]}
                      >
                        <Text style={[styles.avatarInitial, { color: colors.onPrimary }]}>
                          {displayName.charAt(0).toUpperCase()}
                        </Text>
                      </View>
                    )}

                    {uploadingMediaType === 'avatar' ? (
                      <View
                        style={[
                          styles.avatarUploadingOverlay,
                          { backgroundColor: colors.primary, opacity: 0.78 },
                        ]}
                      >
                        <ActivityIndicator size="small" color={colors.onPrimary} />
                      </View>
                    ) : isAuthenticated && onChangeProfileMedia ? (
                      <View
                        style={[
                          styles.avatarCameraBadge,
                          { backgroundColor: colors.primary, borderColor: colors.surfaceCard },
                        ]}
                      >
                        <Ionicons name="camera" size={13} color={colors.onPrimary} />
                      </View>
                    ) : (
                      <View style={styles.statusDot} />
                    )}
                  </TouchableOpacity>
                </View>
              </View>

              {/* User Title & Role Block */}
              <View style={styles.identityBlock}>
                <View style={styles.nameBadgeRow}>
                  <Text style={[styles.profileName, { color: colors.text }]}>{displayName}</Text>
                  <View
                    style={[
                      styles.roleBadge,
                      {
                        backgroundColor: isAdmin
                          ? 'rgba(227, 66, 52, 0.12)'
                          : 'rgba(16, 47, 83, 0.10)',
                        borderColor: isAdmin ? '#E34234' : colors.primary,
                      },
                    ]}
                  >
                    <Ionicons
                      name={isAdmin ? 'shield-checkmark' : 'school-outline'}
                      size={13}
                      color={isAdmin ? '#E34234' : colors.primary}
                    />
                    <Text
                      style={[
                        styles.roleBadgeText,
                        { color: isAdmin ? '#E34234' : colors.primary },
                      ]}
                    >
                      {isAdmin ? 'ADMINISTRATOR' : isAuthenticated ? 'VERIFIED STUDENT' : 'GUEST'}
                    </Text>
                  </View>
                </View>

                {username ? (
                  <Text style={[styles.usernameText, { color: colors.textMuted }]}>{username}</Text>
                ) : null}

                {bio ? (
                  <Text style={[styles.bioText, { color: colors.textMuted }]}>{bio}</Text>
                ) : null}
              </View>

              {/* Academic Learning & Credentials Section (Enrolled Courses & Certificates Got) */}
              <View
                style={[
                  styles.academicCard,
                  { backgroundColor: colors.surfaceSubtle, borderColor: colors.border },
                ]}
              >
                <View style={styles.academicHeaderRow}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                    <Ionicons name="school" size={16} color={colors.primary} />
                    <Text style={[styles.academicSectionTitle, { color: colors.text }]}>
                      {isBangla ? 'কোর্স ও অর্জিত সনদপত্র' : 'Enrolled Courses & Certificates'}
                    </Text>
                  </View>
                  <View
                    style={[
                      styles.verifiedCredPill,
                      { backgroundColor: 'rgba(227, 66, 52, 0.12)' },
                    ]}
                  >
                    <Text style={[styles.verifiedCredPillText, { color: '#E34234' }]}>
                      {certificates.length > 0
                        ? isBangla
                          ? `${certificates.length}টি সনদপত্র`
                          : `${certificates.length} EARNED`
                        : 'ACCREDITED'}
                    </Text>
                  </View>
                </View>

                {/* 4 Stat KPI Grid */}
                <View style={styles.academicGrid}>
                  {/* Enrolled Courses */}
                  <View
                    style={[
                      styles.academicStatBox,
                      {
                        backgroundColor: colors.surfaceCard,
                        borderColor: colors.border,
                      },
                    ]}
                  >
                    <View
                      style={[
                        styles.statIconCircle,
                        { backgroundColor: isDark ? 'rgba(16, 47, 83, 0.35)' : '#E8EEF5' },
                      ]}
                    >
                      <Ionicons name="book" size={15} color={colors.primary} />
                    </View>
                    <Text style={[styles.statNumber, { color: colors.primary }]}>
                      {enrolledCount}
                    </Text>
                    <Text style={[styles.statLabel, { color: colors.text }]}>
                      {isBangla ? 'এনরোল্ড কোর্স' : 'Enrolled Courses'}
                    </Text>
                    <Text style={[styles.statSub, { color: colors.textMuted }]}>
                      {isBangla ? 'মোট কোর্স' : 'Active Learning'}
                    </Text>
                  </View>

                  {/* Certificates Got/Earned */}
                  <View
                    style={[
                      styles.academicStatBox,
                      {
                        backgroundColor: colors.surfaceCard,
                        borderColor: '#E34234',
                        borderWidth: 1.5,
                      },
                    ]}
                  >
                    <View
                      style={[
                        styles.statIconCircle,
                        { backgroundColor: 'rgba(227, 66, 52, 0.12)' },
                      ]}
                    >
                      <Ionicons name="ribbon" size={15} color="#E34234" />
                    </View>
                    <Text style={[styles.statNumber, { color: '#E34234' }]}>
                      {certificates.length}
                    </Text>
                    <Text style={[styles.statLabel, { color: colors.text }]}>
                      {isBangla ? 'অর্জিত সনদ' : 'Certificates Got'}
                    </Text>
                    <Text style={[styles.statSub, { color: colors.textMuted }]}>
                      {isBangla ? 'ভেরিফাইড সনদ' : 'Official Credentials'}
                    </Text>
                  </View>

                  {/* Completed Courses */}
                  <View
                    style={[
                      styles.academicStatBox,
                      {
                        backgroundColor: colors.surfaceCard,
                        borderColor: colors.border,
                      },
                    ]}
                  >
                    <View
                      style={[
                        styles.statIconCircle,
                        { backgroundColor: 'rgba(16, 185, 129, 0.12)' },
                      ]}
                    >
                      <Ionicons name="checkmark-done-circle" size={15} color="#10B981" />
                    </View>
                    <Text style={[styles.statNumber, { color: '#10B981' }]}>{completedCount}</Text>
                    <Text style={[styles.statLabel, { color: colors.text }]}>
                      {isBangla ? 'সম্পন্ন কোর্স' : 'Completed'}
                    </Text>
                    <Text style={[styles.statSub, { color: colors.textMuted }]}>
                      {isBangla ? '১০০% শেষ' : '100% Finished'}
                    </Text>
                  </View>

                  {/* Daily Learning Streak */}
                  <View
                    style={[
                      styles.academicStatBox,
                      {
                        backgroundColor: colors.surfaceCard,
                        borderColor: colors.border,
                      },
                    ]}
                  >
                    <View
                      style={[
                        styles.statIconCircle,
                        { backgroundColor: 'rgba(227, 66, 52, 0.12)' },
                      ]}
                    >
                      <Ionicons name="flame" size={15} color="#E34234" />
                    </View>
                    <Text style={[styles.statNumber, { color: '#E34234' }]}>{streakDays}d</Text>
                    <Text style={[styles.statLabel, { color: colors.text }]}>
                      {isBangla ? 'লার্নিং স্ট্রিক' : 'Study Streak'}
                    </Text>
                    <Text style={[styles.statSub, { color: colors.textMuted }]}>
                      {totalHoursLearned ? `${totalHoursLearned}h learned` : 'Daily Habit'}
                    </Text>
                  </View>
                </View>

                {/* Earned Certificates List (if any already got) */}
                {certificates.length > 0 ? (
                  <View style={styles.certsListWrap}>
                    <Text style={[styles.certsSubHeading, { color: colors.text }]}>
                      {isBangla
                        ? 'অর্জিত অফিসিয়াল সার্টিফিকেটসমূহ:'
                        : 'Official Accredited Certificates Already Got:'}
                    </Text>
                    {certificates.map((cert) => (
                      <TouchableOpacity
                        key={cert.id}
                        style={[
                          styles.certItemCard,
                          { backgroundColor: colors.surfaceCard, borderColor: colors.border },
                        ]}
                        accessibilityRole="button"
                        accessibilityLabel={
                          isBangla
                            ? `${cert.courseTitle} সনদ দেখুন`
                            : `View certificate for ${cert.courseTitle}`
                        }
                        onPress={() => {
                          triggerHaptic('light');
                          onClose();
                          onSelectCertificate?.(cert);
                        }}
                        activeOpacity={0.8}
                      >
                        <View
                          style={[
                            styles.certRibbonBadge,
                            { backgroundColor: 'rgba(227, 66, 52, 0.12)' },
                          ]}
                        >
                          <Ionicons name="ribbon" size={16} color="#E34234" />
                        </View>
                        <View style={{ flex: 1, minWidth: 0 }}>
                          <Text
                            style={[styles.certItemTitle, { color: colors.text }]}
                            numberOfLines={1}
                          >
                            {cert.courseTitle}
                          </Text>
                          <Text
                            style={[styles.certItemMeta, { color: colors.textMuted }]}
                            numberOfLines={1}
                          >
                            {cert.credentialId ? `ID: ${cert.credentialId} • ` : ''}Issued:{' '}
                            {cert.issueDate}
                          </Text>
                        </View>
                        <Ionicons name="chevron-forward" size={16} color={colors.textMuted} />
                      </TouchableOpacity>
                    ))}
                  </View>
                ) : (
                  <View
                    style={[
                      styles.noCertCard,
                      { backgroundColor: colors.surfaceCard, borderColor: colors.border },
                    ]}
                  >
                    <Ionicons name="ribbon-outline" size={20} color="#E34234" />
                    <Text style={[styles.noCertText, { color: colors.textMuted }]}>
                      {isBangla
                        ? 'এখনো কোনো সনদপত্র পাওয়া যায়নি। কোর্স ১০০% শেষ করলেই ভেরিফাইড সনদপত্র এখানে যুক্ত হবে।'
                        : 'No certificates earned yet. Complete 100% of any enrolled course to receive your accredited credential.'}
                    </Text>
                  </View>
                )}
              </View>

              {/* Profile Completion Indicator */}
              <View
                style={[
                  styles.completionCard,
                  { backgroundColor: colors.surfaceSubtle, borderColor: colors.border },
                ]}
              >
                <View style={styles.completionTopRow}>
                  <View style={styles.completionLabelWrap}>
                    <Ionicons
                      name="sparkles"
                      size={16}
                      color={completionPct >= 80 ? '#10B981' : '#E34234'}
                    />
                    <Text style={[styles.completionTitle, { color: colors.text }]}>
                      {isBangla ? 'প্রোফাইল সম্পূর্ণতা' : 'Profile Strength'}
                    </Text>
                  </View>
                  <Text
                    style={[
                      styles.completionPct,
                      { color: completionPct >= 80 ? '#10B981' : '#E34234' },
                    ]}
                  >
                    {completionPct}%
                  </Text>
                </View>

                <View style={[styles.trackBg, { backgroundColor: isDark ? '#334155' : '#E2E8F0' }]}>
                  <View
                    style={[
                      styles.trackFill,
                      {
                        width: `${completionPct}%`,
                        backgroundColor: completionPct >= 80 ? '#10B981' : '#E34234',
                      },
                    ]}
                  />
                </View>

                <View style={styles.checklistRow}>
                  {completionItems.map((item, idx) => (
                    <View key={idx} style={styles.checkItem}>
                      <Ionicons
                        name={item.completed ? 'checkmark-circle' : 'ellipse-outline'}
                        size={13}
                        color={item.completed ? '#10B981' : colors.textLight}
                      />
                      <Text
                        style={[
                          styles.checkItemText,
                          { color: item.completed ? colors.text : colors.textMuted },
                        ]}
                      >
                        {item.label}
                      </Text>
                    </View>
                  ))}
                </View>
              </View>

              {/* Detailed Account Attributes Card */}
              <View
                style={[
                  styles.detailsCard,
                  { backgroundColor: colors.surfaceSubtle, borderColor: colors.border },
                ]}
              >
                <Text style={[styles.detailsSectionTitle, { color: colors.text }]}>
                  {isBangla ? 'যোগাযোগ ও অ্যাকাউন্ট তথ্য' : 'Contact & Account Details'}
                </Text>

                {/* Email */}
                <View style={styles.attributeRow}>
                  <View
                    style={[
                      styles.attrIconBox,
                      { backgroundColor: isDark ? 'rgba(16,47,83,0.35)' : '#E8EEF5' },
                    ]}
                  >
                    <Ionicons name="mail-outline" size={16} color={colors.primary} />
                  </View>
                  <View style={styles.attrContent}>
                    <Text style={[styles.attrLabel, { color: colors.textMuted }]}>
                      {isBangla ? 'ইমেইল এড্রেস' : 'Email Address'}
                    </Text>
                    <Text style={[styles.attrValue, { color: colors.text }]}>{email}</Text>
                  </View>
                  <Ionicons name="shield-checkmark" size={16} color="#10B981" />
                </View>

                {/* Phone */}
                <View style={styles.attributeRow}>
                  <View
                    style={[
                      styles.attrIconBox,
                      { backgroundColor: isDark ? 'rgba(16,47,83,0.35)' : '#E8EEF5' },
                    ]}
                  >
                    <Ionicons name="call-outline" size={16} color={colors.primary} />
                  </View>
                  <View style={styles.attrContent}>
                    <Text style={[styles.attrLabel, { color: colors.textMuted }]}>
                      {isBangla ? 'মোবাইল নম্বর' : 'Phone Number'}
                    </Text>
                    <Text style={[styles.attrValue, { color: phone ? colors.text : '#E34234' }]}>
                      {phone ||
                        (isBangla
                          ? '+ ফোন নম্বর যোগ করুন (প্রয়োজনীয়)'
                          : '+ Add Phone Number (Required)')}
                    </Text>
                  </View>
                  {phone ? (
                    <Ionicons name="checkmark-circle" size={16} color="#10B981" />
                  ) : (
                    <TouchableOpacity
                      onPress={handleEditPress}
                      hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                      accessibilityRole="button"
                      accessibilityLabel={isBangla ? 'ফোন নম্বর যোগ করুন' : 'Add Phone Number'}
                    >
                      <Text style={{ fontSize: 11, fontWeight: '700', color: '#E34234' }}>
                        {isBangla ? 'যোগ করুন' : 'Add'}
                      </Text>
                    </TouchableOpacity>
                  )}
                </View>

                {/* City / Location */}
                <View style={styles.attributeRow}>
                  <View
                    style={[
                      styles.attrIconBox,
                      { backgroundColor: isDark ? 'rgba(16,47,83,0.35)' : '#E8EEF5' },
                    ]}
                  >
                    <Ionicons name="location-outline" size={16} color={colors.primary} />
                  </View>
                  <View style={styles.attrContent}>
                    <Text style={[styles.attrLabel, { color: colors.textMuted }]}>
                      {isBangla ? 'শহর / ঠিকানা' : 'City / Location'}
                    </Text>
                    <Text style={[styles.attrValue, { color: colors.text }]}>
                      {city || (isBangla ? 'উল্লেখ করা হয়নি' : 'Not specified')}
                    </Text>
                  </View>
                </View>

                {/* Workspace / Platform */}
                <View style={styles.attributeRow}>
                  <View
                    style={[
                      styles.attrIconBox,
                      { backgroundColor: isDark ? 'rgba(16,47,83,0.35)' : '#E8EEF5' },
                    ]}
                  >
                    <Ionicons name="briefcase-outline" size={16} color={colors.primary} />
                  </View>
                  <View style={styles.attrContent}>
                    <Text style={[styles.attrLabel, { color: colors.textMuted }]}>
                      {isBangla ? 'অ্যাক্টিভ ওয়ার্কস্পেস' : 'Active Workspace'}
                    </Text>
                    <Text style={[styles.attrValue, { color: colors.text }]}>
                      {activeWorkspaceName}
                    </Text>
                  </View>
                </View>

                {/* Security & LMS Connection */}
                <View style={[styles.attributeRow, { borderBottomWidth: 0 }]}>
                  <View
                    style={[
                      styles.attrIconBox,
                      { backgroundColor: isDark ? 'rgba(16,47,83,0.35)' : '#E8EEF5' },
                    ]}
                  >
                    <Ionicons name="lock-closed-outline" size={16} color={colors.primary} />
                  </View>
                  <View style={styles.attrContent}>
                    <Text style={[styles.attrLabel, { color: colors.textMuted }]}>
                      {isBangla ? 'অ্যাকাউন্ট স্ট্যাটাস' : 'Account Status'}
                    </Text>
                    <Text style={[styles.attrValue, { color: '#10B981', fontWeight: '700' }]}>
                      Active • TLS Encrypted LMS
                    </Text>
                  </View>
                </View>
              </View>

              {/* Social Links (if configured) */}
              {user?.social?.facebook ||
              user?.social?.linkedin ||
              user?.social?.twitter ||
              user?.social?.youtube ? (
                <View
                  style={[
                    styles.detailsCard,
                    { backgroundColor: colors.surfaceSubtle, borderColor: colors.border },
                  ]}
                >
                  <Text style={[styles.detailsSectionTitle, { color: colors.text }]}>
                    {isBangla ? 'সোশ্যাল প্রোফাইল' : 'Social Profiles'}
                  </Text>
                  <View style={styles.socialRow}>
                    {user.social.facebook ? (
                      <TouchableOpacity
                        style={styles.socialBtn}
                        accessibilityRole="link"
                        accessibilityLabel="Open Facebook Social Profile"
                        onPress={() =>
                          user.social?.facebook &&
                          Linking.openURL(user.social.facebook).catch(() => {})
                        }
                      >
                        <Ionicons name="logo-facebook" size={18} color="#1877F2" />
                        <Text style={[styles.socialText, { color: colors.text }]}>Facebook</Text>
                      </TouchableOpacity>
                    ) : null}
                    {user.social.linkedin ? (
                      <TouchableOpacity
                        style={styles.socialBtn}
                        accessibilityRole="link"
                        accessibilityLabel="Open LinkedIn profile"
                        onPress={() =>
                          user.social?.linkedin &&
                          Linking.openURL(user.social.linkedin).catch(() => {})
                        }
                      >
                        <Ionicons name="logo-linkedin" size={18} color="#0A66C2" />
                        <Text style={[styles.socialText, { color: colors.text }]}>LinkedIn</Text>
                      </TouchableOpacity>
                    ) : null}
                    {user.social.youtube ? (
                      <TouchableOpacity
                        style={styles.socialBtn}
                        accessibilityRole="link"
                        accessibilityLabel="Open YouTube channel"
                        onPress={() =>
                          user.social?.youtube &&
                          Linking.openURL(user.social.youtube).catch(() => {})
                        }
                      >
                        <Ionicons name="logo-youtube" size={18} color="#FF0000" />
                        <Text style={[styles.socialText, { color: colors.text }]}>YouTube</Text>
                      </TouchableOpacity>
                    ) : null}
                  </View>
                </View>
              ) : null}

              {/* Primary Action Button: Edit Profile Details */}
              <TouchableOpacity
                style={[styles.editButtonCta, { backgroundColor: '#E34234' }]}
                onPress={handleEditPress}
                activeOpacity={0.88}
                accessibilityRole="button"
                accessibilityLabel="Edit Profile Details"
              >
                <Ionicons
                  name="create-outline"
                  size={18}
                  color="#FFFFFF"
                  style={{ marginRight: 8 }}
                />
                <Text style={styles.editButtonCtaText}>
                  {isBangla ? 'প্রোফাইল তথ্য সম্পাদন করুন' : 'Edit Profile Details'}
                </Text>
              </TouchableOpacity>
            </ScrollView>
          </Reanimated.View>
        </View>
      </GestureHandlerRootView>
    </Modal>
  );
};
