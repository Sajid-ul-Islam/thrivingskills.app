import React, { useState, useRef } from 'react';
import { styles } from './ProfileSettingsModal.styles';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TextInput,
  TouchableOpacity,
  Linking,
  Modal,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
} from 'react-native';
import { NativeSwitch } from '../common/NativeSwitch';
import { Image } from 'expo-image';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { UserProfile, ProfileMediaType } from '../../services/api/userService';
import type { ProfileImageSource } from '../../utils/profileImagePicker';
import { triggerHaptic } from '../../utils/haptics';
import { useResponsive } from '../../theme/responsive';
import { getSafeImageSource } from '../../utils/imageUtils';
import { useBottomSheetDismiss } from '../../hooks/useBottomSheetDismiss';
import {
  BottomDrawerBackdrop,
  BottomDrawerGrabHandle,
  BottomDrawerLeftAction,
} from '../common/BottomDrawerControls';

import Reanimated from 'react-native-reanimated';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
export type SettingsTabId = 'general' | 'avatar' | 'cover' | 'password' | 'privacy';

interface ProfileSettingsModalProps {
  visible: boolean;
  onClose: () => void;
  user: UserProfile | null;
  colors: any;
  isDark: boolean;
  isBangla: boolean;

  // General tab props
  firstName: string;
  setFirstName: (val: string) => void;
  lastName: string;
  setLastName: (val: string) => void;
  displayName: string;
  setDisplayName: (val: string) => void;
  userEmail: string;
  bioInfo: string;
  setBioInfo: (val: string) => void;
  phoneNumber: string;
  setPhoneNumber: (val: string) => void;
  city: string;
  setCity: (val: string) => void;
  avatarUrl: string;
  setAvatarUrl: (val: string) => void;
  coverPhotoUrl: string;
  setCoverPhotoUrl: (val: string) => void;
  socialFacebook: string;
  setSocialFacebook: (val: string) => void;
  socialTwitter: string;
  setSocialTwitter: (val: string) => void;
  socialYoutube: string;
  setSocialYoutube: (val: string) => void;
  socialLinkedin: string;
  setSocialLinkedin: (val: string) => void;
  handleSaveProfile: () => void;
  isSavingProfile: boolean;
  uploadingMediaType?: ProfileMediaType | null;
  onUploadProfileMedia?: (type: ProfileMediaType, source: ProfileImageSource) => void;

  // Password tab props
  currentPass: string;
  setCurrentPass: (val: string) => void;
  newPass: string;
  setNewPass: (val: string) => void;
  confirmPass: string;
  setConfirmPass: (val: string) => void;
  showCurrentPass: boolean;
  setShowCurrentPass: (val: boolean) => void;
  showNewPass: boolean;
  setShowNewPass: (val: boolean) => void;
  showConfirmPass: boolean;
  setShowConfirmPass: (val: boolean) => void;
  handleChangePassword: () => void;
  isChangingPass: boolean;

  // Privacy tab props
  privacyPublic: boolean;
  setPrivacyPublic: (val: boolean) => void;
  privacyCourses: boolean;
  setPrivacyCourses: (val: boolean) => void;
  privacyCertificates: boolean;
  setPrivacyCertificates: (val: boolean) => void;
}

const AVATAR_PRESETS = [
  { id: 'av1', label: 'Classic Silhouette', uri: 'https://secure.gravatar.com/avatar/?d=mp&s=256' },
  {
    id: 'av2',
    label: 'Geometric Identicon',
    uri: 'https://secure.gravatar.com/avatar/?d=identicon&s=256',
  },
  { id: 'av3', label: 'Retro Pixel', uri: 'https://secure.gravatar.com/avatar/?d=retro&s=256' },
  { id: 'av4', label: 'Robo Avatar', uri: 'https://secure.gravatar.com/avatar/?d=robohash&s=256' },
  { id: 'av5', label: 'Wavatar', uri: 'https://secure.gravatar.com/avatar/?d=wavatar&s=256' },
  { id: 'av6', label: 'Monster ID', uri: 'https://secure.gravatar.com/avatar/?d=monsterid&s=256' },
];

const COVER_PRESETS = [
  {
    id: 'cov1',
    label: 'TSL Executive',
    uri: 'https://thrivingskill.com/wp-content/uploads/2026/05/cover2.jpg2_.jpeg',
  },
  {
    id: 'cov2',
    label: 'AI Era Innovation',
    uri: 'https://thrivingskill.com/wp-content/uploads/2026/10/sty-ai-era.png',
  },
  {
    id: 'cov3',
    label: 'Skills Bundle',
    uri: 'https://thrivingskill.com/wp-content/uploads/2026/05/bundle.jpeg',
  },
  {
    id: 'cov4',
    label: 'AI Enterprise',
    uri: 'https://thrivingskill.com/wp-content/uploads/2026/05/AI-Bundle-Promotional-Poster.jpg',
  },
];

export const ProfileSettingsModal: React.FC<ProfileSettingsModalProps> = ({
  visible,
  onClose,
  user,
  colors,
  isDark,
  isBangla,
  firstName,
  setFirstName,
  lastName,
  setLastName,
  displayName,
  setDisplayName,
  userEmail,
  bioInfo,
  setBioInfo,
  phoneNumber,
  setPhoneNumber,
  city,
  setCity,
  avatarUrl,
  setAvatarUrl,
  coverPhotoUrl,
  setCoverPhotoUrl,
  socialFacebook,
  setSocialFacebook,
  socialTwitter,
  setSocialTwitter,
  socialYoutube,
  setSocialYoutube,
  socialLinkedin,
  setSocialLinkedin,
  handleSaveProfile,
  isSavingProfile,
  uploadingMediaType = null,
  onUploadProfileMedia,
  currentPass,
  setCurrentPass,
  newPass,
  setNewPass,
  confirmPass,
  setConfirmPass,
  showCurrentPass,
  setShowCurrentPass,
  showNewPass,
  setShowNewPass,
  showConfirmPass,
  setShowConfirmPass,
  handleChangePassword,
  isChangingPass,
  privacyPublic,
  setPrivacyPublic,
  privacyCourses,
  setPrivacyCourses,
  privacyCertificates,
  setPrivacyCertificates,
}) => {
  const insets = useSafeAreaInsets();
  const [activeTab, setActiveTab] = useState<SettingsTabId>('general');
  const { isTablet } = useResponsive();
  const tabNewPassRef = useRef<React.ElementRef<typeof TextInput>>(null);
  const tabConfirmPassRef = useRef<React.ElementRef<typeof TextInput>>(null);

  const tabs: { id: SettingsTabId; label: string }[] = [
    { id: 'general', label: 'General' },
    { id: 'avatar', label: 'Avatar' },
    { id: 'cover', label: 'Cover Image' },
    { id: 'password', label: 'Password' },
    { id: 'privacy', label: 'Privacy' },
  ];

  const { sheetAnimatedStyle, panGesture, handleBackOrDismiss } = useBottomSheetDismiss({
    visible,
    onDismiss: onClose,
    canGoBack: activeTab !== 'general',
    onBack: () => setActiveTab('general'),
  });

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      statusBarTranslucent={true}
      onRequestClose={() => {
        handleBackOrDismiss();
      }}
    >
      <GestureHandlerRootView style={{ flex: 1 }}>
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 20}
          style={[
            styles.modalBackdrop,
            isTablet && styles.modalBackdropTablet,
            {
              paddingTop: Math.max(16, insets.top),
              paddingBottom: Math.max(16, insets.bottom),
            },
          ]}
        >
          <BottomDrawerBackdrop
            onPress={onClose}
            accessibilityLabel={isBangla ? 'সেটিংস বন্ধ করুন' : 'Close settings'}
          />
          <Reanimated.View
            style={[
              styles.modalCard,
              isTablet && styles.modalCardTablet,
              {
                backgroundColor: colors.surfaceCard,
                borderColor: colors.border,
                maxHeight: '92%',
              },
              sheetAnimatedStyle,
            ]}
          >
            <BottomDrawerGrabHandle
              panGesture={panGesture}
              onPress={onClose}
              accessibilityLabel={
                isBangla ? 'নিচে টানুন বা মিনিমাইজ করুন' : 'Swipe down or tap to close settings'
              }
            />
            <View style={styles.modalHeader}>
              <BottomDrawerLeftAction
                canGoBack={activeTab !== 'general'}
                onBack={() => setActiveTab('general')}
                onMinimize={onClose}
                backLabel={isBangla ? 'সাধারণ সেটিংসে ফিরুন' : 'Back to General'}
                minimizeLabel={isBangla ? 'সেটিংস মিনিমাইজ করুন' : 'Minimize settings'}
              />
              <View style={{ flex: 1, minWidth: 0, marginHorizontal: 8 }}>
                <Text style={[styles.modalTitle, { color: colors.text }]}>
                  {isBangla ? 'প্রোফাইল সেটিংস' : 'Profile Settings'}
                </Text>
                <Text style={[styles.modalSubtitle, { color: colors.textMuted }]}>
                  thrivingskill.com •{' '}
                  {isBangla ? 'অফিসিয়াল অ্যাকাউন্ট কন্ট্রোল' : 'Official Account Settings'}
                </Text>
              </View>
              <TouchableOpacity
                onPress={onClose}
                style={styles.modalCloseBtn}
                accessibilityRole="button"
                accessibilityLabel="Close settings"
              >
                <Ionicons name="close" size={20} color={colors.text} />
              </TouchableOpacity>
            </View>

            {/* Subtabs Bar: General | Avatar | Cover Image | Password | Privacy */}
            <View style={[styles.settingsTabBar, { borderBottomColor: colors.border }]}>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.settingsTabScroll}
              >
                {tabs.map((tab) => {
                  const isActive = activeTab === tab.id;
                  return (
                    <TouchableOpacity
                      key={tab.id}
                      style={[
                        styles.settingsTabItem,
                        isActive && [
                          styles.settingsTabItemActive,
                          { borderBottomColor: colors.primary },
                        ],
                      ]}
                      onPress={() => {
                        triggerHaptic('selection');
                        setActiveTab(tab.id);
                      }}
                      accessibilityRole="tab"
                      accessibilityState={{ selected: isActive }}
                      accessibilityLabel={tab.label}
                    >
                      <Text
                        style={[
                          styles.settingsTabText,
                          { color: isActive ? colors.primary : colors.textMuted },
                          isActive && { fontWeight: '700' },
                        ]}
                      >
                        {tab.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
            </View>

            <ScrollView
              style={{ flexShrink: 1 }}
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              keyboardDismissMode="on-drag"
              contentContainerStyle={{ paddingBottom: 24 }}
            >
              {activeTab === 'general' && (
                <View style={{ paddingVertical: 10 }}>
                  {/* First Name & Last Name */}
                  <View style={styles.twoColRow}>
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.inputLabel, { color: colors.text }]}>First name</Text>
                      <TextInput
                        style={[
                          styles.modalInput,
                          {
                            backgroundColor: colors.surfaceSubtle,
                            color: colors.text,
                            borderColor: colors.border,
                          },
                        ]}
                        value={firstName}
                        onChangeText={setFirstName}
                        placeholder="First name"
                        placeholderTextColor={colors.textMuted}
                        autoCapitalize="words"
                        accessibilityLabel="First name"
                      />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.inputLabel, { color: colors.text }]}>Last name</Text>
                      <TextInput
                        style={[
                          styles.modalInput,
                          {
                            backgroundColor: colors.surfaceSubtle,
                            color: colors.text,
                            borderColor: colors.border,
                          },
                        ]}
                        value={lastName}
                        onChangeText={setLastName}
                        placeholder="Last name"
                        placeholderTextColor={colors.textMuted}
                        autoCapitalize="words"
                        accessibilityLabel="Last name"
                      />
                    </View>
                  </View>

                  {/* Display Name* & Email Address* */}
                  <View style={[styles.twoColRow, { marginTop: 12 }]}>
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.inputLabel, { color: colors.text }]}>
                        Display name<Text style={{ color: colors.danger }}>*</Text>
                      </Text>
                      <TextInput
                        style={[
                          styles.modalInput,
                          {
                            backgroundColor: colors.surfaceSubtle,
                            color: colors.text,
                            borderColor: colors.border,
                          },
                        ]}
                        value={displayName}
                        onChangeText={setDisplayName}
                        placeholder="Display name"
                        placeholderTextColor={colors.textMuted}
                        accessibilityLabel="Display name"
                      />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.inputLabel, { color: colors.text }]}>
                        Email address<Text style={{ color: colors.danger }}>*</Text>
                      </Text>
                      <TextInput
                        style={[
                          styles.modalInput,
                          {
                            backgroundColor: colors.surfaceSubtle,
                            color: colors.text,
                            borderColor: colors.border,
                          },
                        ]}
                        value={userEmail}
                        editable={false}
                        placeholder="Email address"
                        placeholderTextColor={colors.textMuted}
                        keyboardType="email-address"
                        accessibilityLabel="Email address"
                      />
                    </View>
                  </View>

                  {/* Biographical Info */}
                  <View style={{ marginTop: 12 }}>
                    <Text style={[styles.inputLabel, { color: colors.text }]}>
                      Biographical Info
                    </Text>
                    <TextInput
                      style={[
                        styles.modalInput,
                        {
                          backgroundColor: colors.surfaceSubtle,
                          color: colors.text,
                          borderColor: colors.border,
                          minHeight: 74,
                          textAlignVertical: 'top',
                        },
                      ]}
                      value={bioInfo}
                      onChangeText={setBioInfo}
                      placeholder="Share a little biographical information..."
                      placeholderTextColor={colors.textMuted}
                      multiline
                      accessibilityLabel="Biographical Info"
                    />
                    <Text style={[styles.helperText, { color: colors.textMuted }]}>
                      Share a little biographical information to fill out your profile. This may be
                      shown publicly.
                    </Text>
                  </View>

                  {/* Phone Number & City */}
                  <View style={[styles.twoColRow, { marginTop: 12 }]}>
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.inputLabel, { color: colors.text }]}>Phone Number</Text>
                      <TextInput
                        style={[
                          styles.modalInput,
                          {
                            backgroundColor: colors.surfaceSubtle,
                            color: colors.text,
                            borderColor: colors.border,
                          },
                        ]}
                        value={phoneNumber}
                        onChangeText={setPhoneNumber}
                        placeholder="Phone Number"
                        placeholderTextColor={colors.textMuted}
                        keyboardType="phone-pad"
                        accessibilityLabel="Phone Number"
                      />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.inputLabel, { color: colors.text }]}>City / Region</Text>
                      <TextInput
                        style={[
                          styles.modalInput,
                          {
                            backgroundColor: colors.surfaceSubtle,
                            color: colors.text,
                            borderColor: colors.border,
                          },
                        ]}
                        value={city}
                        onChangeText={setCity}
                        placeholder="e.g. Dhaka"
                        placeholderTextColor={colors.textMuted}
                        autoCapitalize="words"
                        accessibilityLabel="City / Region"
                      />
                    </View>
                  </View>

                  {/* Social Links: Facebook & X Profile */}
                  <View style={[styles.twoColRow, { marginTop: 12 }]}>
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.inputLabel, { color: colors.text }]}>
                        Facebook Profile
                      </Text>
                      <TextInput
                        style={[
                          styles.modalInput,
                          {
                            backgroundColor: colors.surfaceSubtle,
                            color: colors.text,
                            borderColor: colors.border,
                          },
                        ]}
                        value={socialFacebook}
                        onChangeText={setSocialFacebook}
                        placeholder="https://"
                        placeholderTextColor={colors.textMuted}
                        autoCapitalize="none"
                        accessibilityLabel="Facebook Profile URL"
                      />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.inputLabel, { color: colors.text }]}>X Profile</Text>
                      <TextInput
                        style={[
                          styles.modalInput,
                          {
                            backgroundColor: colors.surfaceSubtle,
                            color: colors.text,
                            borderColor: colors.border,
                          },
                        ]}
                        value={socialTwitter}
                        onChangeText={setSocialTwitter}
                        placeholder="https://"
                        placeholderTextColor={colors.textMuted}
                        autoCapitalize="none"
                        accessibilityLabel="X Profile URL"
                      />
                    </View>
                  </View>

                  {/* Social Links: Youtube Channel & Linkedin Profile */}
                  <View style={[styles.twoColRow, { marginTop: 12 }]}>
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.inputLabel, { color: colors.text }]}>
                        Youtube Channel
                      </Text>
                      <TextInput
                        style={[
                          styles.modalInput,
                          {
                            backgroundColor: colors.surfaceSubtle,
                            color: colors.text,
                            borderColor: colors.border,
                          },
                        ]}
                        value={socialYoutube}
                        onChangeText={setSocialYoutube}
                        placeholder="https://"
                        placeholderTextColor={colors.textMuted}
                        autoCapitalize="none"
                        accessibilityLabel="Youtube Channel URL"
                      />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.inputLabel, { color: colors.text }]}>
                        Linkedin Profile
                      </Text>
                      <TextInput
                        style={[
                          styles.modalInput,
                          {
                            backgroundColor: colors.surfaceSubtle,
                            color: colors.text,
                            borderColor: colors.border,
                          },
                        ]}
                        value={socialLinkedin}
                        onChangeText={setSocialLinkedin}
                        placeholder="https://"
                        placeholderTextColor={colors.textMuted}
                        autoCapitalize="none"
                        accessibilityLabel="Linkedin Profile URL"
                      />
                    </View>
                  </View>

                  {/* Save Changes CTA */}
                  <TouchableOpacity
                    style={[
                      styles.saveChangesBtn,
                      { backgroundColor: isDark ? colors.primary : '#102F53' },
                    ]}
                    onPress={handleSaveProfile}
                    disabled={isSavingProfile}
                    activeOpacity={0.88}
                    accessibilityRole="button"
                    accessibilityLabel="Save profile changes"
                  >
                    {isSavingProfile ? (
                      <ActivityIndicator size="small" color={isDark ? '#0F172A' : '#FFFFFF'} />
                    ) : (
                      <Text
                        style={[
                          styles.saveChangesBtnText,
                          { color: isDark ? '#0F172A' : '#FFFFFF' },
                        ]}
                      >
                        SAVE CHANGES
                      </Text>
                    )}
                  </TouchableOpacity>
                </View>
              )}

              {activeTab === 'avatar' && (
                <View style={{ paddingVertical: 18, alignItems: 'center' }}>
                  <View style={[styles.avatarWrapBig, { borderColor: colors.primary }]}>
                    {avatarUrl || user?.avatar ? (
                      <Image
                        accessibilityLabel="Current profile avatar"
                        source={getSafeImageSource(avatarUrl || user?.avatar)}
                        style={styles.avatarImgBig}
                        {...(Platform.OS === 'web' ? { referrerPolicy: 'no-referrer' } : {})}
                      />
                    ) : (
                      <Ionicons name="person" size={54} color={colors.primary} />
                    )}
                  </View>
                  <Text style={[styles.avatarNameBig, { color: colors.text }]}>
                    {displayName || (isBangla ? 'শিক্ষার্থী প্রোফাইল' : 'Learner Profile')}
                  </Text>
                  <Text style={[styles.avatarSubBig, { color: colors.textMuted }]}>
                    {isBangla
                      ? 'ডিভাইস থেকে নতুন ছবি আপলোড করুন অথবা নিচের প্রিসেট/URL বেছে নিন।'
                      : 'Upload a photo directly from your device or choose a preset below. Changes sync to your LMS profile.'}
                  </Text>

                  {onUploadProfileMedia ? (
                    <View style={styles.uploadActionRow}>
                      <TouchableOpacity
                        style={[
                          styles.uploadPrimaryBtn,
                          { backgroundColor: isDark ? colors.primary : '#102F53' },
                        ]}
                        onPress={() => {
                          triggerHaptic('light');
                          onUploadProfileMedia('avatar', 'library');
                        }}
                        disabled={uploadingMediaType !== null}
                        activeOpacity={0.85}
                        accessibilityRole="button"
                        accessibilityLabel={
                          isBangla
                            ? 'গ্যালারি থেকে প্রোফাইল ছবি আপলোড করুন'
                            : 'Upload avatar from gallery'
                        }
                      >
                        {uploadingMediaType === 'avatar' ? (
                          <ActivityIndicator size="small" color={isDark ? '#0F172A' : '#FFFFFF'} />
                        ) : (
                          <>
                            <Ionicons
                              name="images-outline"
                              size={16}
                              color={isDark ? '#0F172A' : '#FFFFFF'}
                            />
                            <Text
                              style={[
                                styles.uploadPrimaryText,
                                { color: isDark ? '#0F172A' : '#FFFFFF' },
                              ]}
                            >
                              {isBangla ? 'গ্যালারি থেকে নিন' : 'Upload Photo'}
                            </Text>
                          </>
                        )}
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={[
                          styles.uploadSecondaryBtn,
                          { borderColor: colors.border, backgroundColor: colors.surfaceSubtle },
                        ]}
                        onPress={() => {
                          triggerHaptic('light');
                          onUploadProfileMedia('avatar', 'camera');
                        }}
                        disabled={uploadingMediaType !== null}
                        activeOpacity={0.85}
                        accessibilityRole="button"
                        accessibilityLabel={
                          isBangla
                            ? 'ক্যামেরা দিয়ে প্রোফাইল ছবি তুলুন'
                            : 'Take avatar photo with camera'
                        }
                      >
                        <Ionicons name="camera-outline" size={16} color={colors.primary} />
                        <Text style={[styles.uploadSecondaryText, { color: colors.primary }]}>
                          {isBangla ? 'ক্যামেরা' : 'Camera'}
                        </Text>
                      </TouchableOpacity>
                    </View>
                  ) : null}

                  {/* Preset Avatars Grid */}
                  <View style={{ width: '100%', marginTop: 16 }}>
                    <Text style={[styles.inputLabel, { color: colors.text, marginBottom: 8 }]}>
                      Choose Avatar Preset
                    </Text>
                    <ScrollView
                      horizontal
                      showsHorizontalScrollIndicator={false}
                      contentContainerStyle={{ gap: 10, paddingVertical: 4 }}
                    >
                      {AVATAR_PRESETS.map((p) => {
                        const isSelected = avatarUrl === p.uri;
                        return (
                          <TouchableOpacity
                            key={p.id}
                            style={[
                              styles.presetAvatarItem,
                              { borderColor: isSelected ? colors.primary : colors.border },
                              isSelected && { borderWidth: 2.5 },
                            ]}
                            onPress={() => {
                              triggerHaptic('selection');
                              setAvatarUrl(p.uri);
                            }}
                            accessibilityRole="button"
                            accessibilityLabel={p.label}
                          >
                            <Image
                              accessible={false}
                              source={getSafeImageSource(p.uri)}
                              style={styles.presetAvatarImg}
                              {...(Platform.OS === 'web' ? { referrerPolicy: 'no-referrer' } : {})}
                            />
                            {isSelected && (
                              <View
                                style={[
                                  styles.presetCheckmark,
                                  { backgroundColor: colors.primary },
                                ]}
                              >
                                <Ionicons name="checkmark" size={12} color={colors.onPrimary} />
                              </View>
                            )}
                          </TouchableOpacity>
                        );
                      })}
                    </ScrollView>
                  </View>

                  {/* Custom Avatar URL Input */}
                  <View style={{ width: '100%', marginTop: 14 }}>
                    <Text style={[styles.inputLabel, { color: colors.text }]}>
                      Custom Avatar Image URL
                    </Text>
                    <TextInput
                      style={[
                        styles.modalInput,
                        {
                          backgroundColor: colors.surfaceSubtle,
                          color: colors.text,
                          borderColor: colors.border,
                        },
                      ]}
                      value={avatarUrl}
                      onChangeText={setAvatarUrl}
                      placeholder="https://..."
                      placeholderTextColor={colors.textMuted}
                      autoCapitalize="none"
                      accessibilityLabel="Custom Avatar Image URL"
                    />
                  </View>

                  {/* Save Avatar Button */}
                  <TouchableOpacity
                    style={[
                      styles.saveChangesBtn,
                      {
                        backgroundColor: isDark ? colors.primary : '#102F53',
                        width: '100%',
                        marginTop: 16,
                      },
                    ]}
                    onPress={handleSaveProfile}
                    disabled={isSavingProfile}
                    activeOpacity={0.88}
                    accessibilityRole="button"
                    accessibilityLabel="Save avatar"
                  >
                    {isSavingProfile ? (
                      <ActivityIndicator size="small" color={isDark ? '#0F172A' : '#FFFFFF'} />
                    ) : (
                      <Text
                        style={[
                          styles.saveChangesBtnText,
                          { color: isDark ? '#0F172A' : '#FFFFFF' },
                        ]}
                      >
                        APPLY & SYNC AVATAR
                      </Text>
                    )}
                  </TouchableOpacity>

                  {/* Gravatar Option */}
                  <TouchableOpacity
                    style={[
                      styles.secondaryActionBtn,
                      {
                        borderColor: colors.border,
                        backgroundColor: colors.surfaceSubtle,
                        marginTop: 12,
                      },
                    ]}
                    onPress={() => Linking.openURL('https://gravatar.com').catch(() => {})}
                    accessibilityRole="button"
                    accessibilityLabel="Update avatar on Gravatar"
                  >
                    <Ionicons name="image-outline" size={16} color={colors.primary} />
                    <Text style={[styles.secondaryActionText, { color: colors.primary }]}>
                      Or Sync via Gravatar.com
                    </Text>
                  </TouchableOpacity>
                </View>
              )}

              {activeTab === 'cover' && (
                <View style={{ paddingVertical: 18, alignItems: 'center' }}>
                  <View
                    style={[
                      styles.coverPreviewCard,
                      { backgroundColor: '#102F53', overflow: 'hidden' },
                    ]}
                  >
                    {coverPhotoUrl || user?.cover_photo ? (
                      <Image
                        accessibilityLabel="Current cover photo"
                        source={getSafeImageSource(coverPhotoUrl || user?.cover_photo)}
                        style={StyleSheet.absoluteFill}
                        contentFit="cover"
                        {...(Platform.OS === 'web' ? { referrerPolicy: 'no-referrer' } : {})}
                      />
                    ) : null}
                    <View
                      style={[
                        StyleSheet.absoluteFill,
                        { backgroundColor: 'rgba(16, 47, 83, 0.4)' },
                      ]}
                    />
                    <Ionicons name="school" size={36} color="#E34234" />
                    <Text style={styles.coverCardTitle}>
                      THRIVING <Text style={{ color: '#E34234' }}>SKILLS</Text>
                    </Text>
                    <Text style={styles.coverCardSub}>Executive Learning & Career Advancement</Text>
                  </View>
                  <Text style={[styles.avatarSubBig, { color: colors.textMuted, marginTop: 14 }]}>
                    {isBangla
                      ? 'আপনার ডিভাইস থেকে কভার ছবি আপলোড করুন অথবা নিচের প্রিসেট থিম বেছে নিন।'
                      : 'Upload a custom cover banner from your device or choose a preset theme below.'}
                  </Text>

                  {onUploadProfileMedia ? (
                    <View style={styles.uploadActionRow}>
                      <TouchableOpacity
                        style={[
                          styles.uploadPrimaryBtn,
                          { backgroundColor: isDark ? colors.primary : '#102F53' },
                        ]}
                        onPress={() => {
                          triggerHaptic('light');
                          onUploadProfileMedia('cover', 'library');
                        }}
                        disabled={uploadingMediaType !== null}
                        activeOpacity={0.85}
                        accessibilityRole="button"
                        accessibilityLabel={
                          isBangla
                            ? 'গ্যালারি থেকে কভার ছবি আপলোড করুন'
                            : 'Upload cover photo from gallery'
                        }
                      >
                        {uploadingMediaType === 'cover' ? (
                          <ActivityIndicator size="small" color={isDark ? '#0F172A' : '#FFFFFF'} />
                        ) : (
                          <>
                            <Ionicons
                              name="images-outline"
                              size={16}
                              color={isDark ? '#0F172A' : '#FFFFFF'}
                            />
                            <Text
                              style={[
                                styles.uploadPrimaryText,
                                { color: isDark ? '#0F172A' : '#FFFFFF' },
                              ]}
                            >
                              {isBangla ? 'কভার আপলোড করুন' : 'Upload Cover'}
                            </Text>
                          </>
                        )}
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={[
                          styles.uploadSecondaryBtn,
                          { borderColor: colors.border, backgroundColor: colors.surfaceSubtle },
                        ]}
                        onPress={() => {
                          triggerHaptic('light');
                          onUploadProfileMedia('cover', 'camera');
                        }}
                        disabled={uploadingMediaType !== null}
                        activeOpacity={0.85}
                        accessibilityRole="button"
                        accessibilityLabel={
                          isBangla ? 'ক্যামেরা দিয়ে কভার ছবি তুলুন' : 'Take cover photo with camera'
                        }
                      >
                        <Ionicons name="camera-outline" size={16} color={colors.primary} />
                        <Text style={[styles.uploadSecondaryText, { color: colors.primary }]}>
                          {isBangla ? 'ক্যামেরা' : 'Camera'}
                        </Text>
                      </TouchableOpacity>
                    </View>
                  ) : null}

                  {/* Cover Presets */}
                  <View style={{ width: '100%', marginTop: 16 }}>
                    <Text style={[styles.inputLabel, { color: colors.text, marginBottom: 8 }]}>
                      Choose Cover Preset Theme
                    </Text>
                    <ScrollView
                      horizontal
                      showsHorizontalScrollIndicator={false}
                      contentContainerStyle={{ gap: 10, paddingVertical: 4 }}
                    >
                      {COVER_PRESETS.map((p) => {
                        const isSelected = coverPhotoUrl === p.uri;
                        return (
                          <TouchableOpacity
                            key={p.id}
                            style={[
                              styles.presetCoverItem,
                              { borderColor: isSelected ? colors.primary : colors.border },
                              isSelected && { borderWidth: 2.5 },
                            ]}
                            onPress={() => {
                              triggerHaptic('selection');
                              setCoverPhotoUrl(p.uri);
                            }}
                            accessibilityRole="button"
                            accessibilityLabel={p.label}
                          >
                            <Image
                              accessible={false}
                              source={getSafeImageSource(p.uri)}
                              style={styles.presetCoverImg}
                              {...(Platform.OS === 'web' ? { referrerPolicy: 'no-referrer' } : {})}
                            />
                            <View style={styles.presetCoverOverlay}>
                              <Text style={styles.presetCoverText} numberOfLines={1}>
                                {p.label}
                              </Text>
                            </View>
                            {isSelected && (
                              <View
                                style={[
                                  styles.presetCheckmark,
                                  { backgroundColor: colors.primary },
                                ]}
                              >
                                <Ionicons name="checkmark" size={12} color={colors.onPrimary} />
                              </View>
                            )}
                          </TouchableOpacity>
                        );
                      })}
                    </ScrollView>
                  </View>

                  {/* Custom Cover Photo URL */}
                  <View style={{ width: '100%', marginTop: 14 }}>
                    <Text style={[styles.inputLabel, { color: colors.text }]}>
                      Custom Cover Image URL
                    </Text>
                    <TextInput
                      style={[
                        styles.modalInput,
                        {
                          backgroundColor: colors.surfaceSubtle,
                          color: colors.text,
                          borderColor: colors.border,
                        },
                      ]}
                      value={coverPhotoUrl}
                      onChangeText={setCoverPhotoUrl}
                      placeholder="https://..."
                      placeholderTextColor={colors.textMuted}
                      autoCapitalize="none"
                      accessibilityLabel="Custom Cover Image URL"
                    />
                  </View>

                  {/* Save Cover Button */}
                  <TouchableOpacity
                    style={[
                      styles.saveChangesBtn,
                      {
                        backgroundColor: isDark ? colors.primary : '#102F53',
                        width: '100%',
                        marginTop: 16,
                      },
                    ]}
                    onPress={handleSaveProfile}
                    disabled={isSavingProfile}
                    activeOpacity={0.88}
                    accessibilityRole="button"
                    accessibilityLabel="Save cover photo"
                  >
                    {isSavingProfile ? (
                      <ActivityIndicator size="small" color={isDark ? '#0F172A' : '#FFFFFF'} />
                    ) : (
                      <Text
                        style={[
                          styles.saveChangesBtnText,
                          { color: isDark ? '#0F172A' : '#FFFFFF' },
                        ]}
                      >
                        APPLY & SYNC COVER PHOTO
                      </Text>
                    )}
                  </TouchableOpacity>
                </View>
              )}

              {activeTab === 'password' && (
                <View style={{ paddingVertical: 10 }}>
                  <Text style={[styles.inputLabel, { color: colors.text }]}>Old Password</Text>
                  <View
                    style={[
                      styles.passwordInputRow,
                      { backgroundColor: colors.surfaceSubtle, borderColor: colors.border },
                    ]}
                  >
                    <TextInput
                      style={[styles.passwordInputFlex, { color: colors.text }]}
                      value={currentPass}
                      onChangeText={setCurrentPass}
                      secureTextEntry={!showCurrentPass}
                      autoCapitalize="none"
                      autoCorrect={false}
                      returnKeyType="next"
                      onSubmitEditing={() => tabNewPassRef.current?.focus()}
                      blurOnSubmit={false}
                      placeholder="Enter current password"
                      placeholderTextColor={colors.textMuted}
                      accessibilityLabel="Current password"
                    />
                    <TouchableOpacity
                      style={styles.eyeToggleBtn}
                      onPress={() => {
                        triggerHaptic('light');
                        setShowCurrentPass(!showCurrentPass);
                      }}
                      accessibilityRole="button"
                      accessibilityLabel={
                        showCurrentPass ? 'Hide current password' : 'Show current password'
                      }
                      hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                    >
                      <Ionicons
                        name={showCurrentPass ? 'eye-off-outline' : 'eye-outline'}
                        size={18}
                        color={colors.textMuted}
                      />
                    </TouchableOpacity>
                  </View>

                  <Text style={[styles.inputLabel, { color: colors.text, marginTop: 12 }]}>
                    New Password * (Min 12 Chars)
                  </Text>
                  <View
                    style={[
                      styles.passwordInputRow,
                      {
                        backgroundColor: colors.surfaceSubtle,
                        borderColor:
                          newPass.length > 0 && newPass.length < 12 ? colors.danger : colors.border,
                      },
                    ]}
                  >
                    <TextInput
                      ref={tabNewPassRef}
                      style={[styles.passwordInputFlex, { color: colors.text }]}
                      value={newPass}
                      onChangeText={setNewPass}
                      secureTextEntry={!showNewPass}
                      autoCapitalize="none"
                      autoCorrect={false}
                      autoComplete="new-password"
                      textContentType="newPassword"
                      returnKeyType="next"
                      onSubmitEditing={() => tabConfirmPassRef.current?.focus()}
                      blurOnSubmit={false}
                      placeholder="Enter new password (min 12 chars)"
                      placeholderTextColor={colors.textMuted}
                      accessibilityLabel="New password"
                    />
                    <TouchableOpacity
                      style={styles.eyeToggleBtn}
                      onPress={() => {
                        triggerHaptic('light');
                        setShowNewPass(!showNewPass);
                      }}
                      accessibilityRole="button"
                      accessibilityLabel={showNewPass ? 'Hide new password' : 'Show new password'}
                      hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                    >
                      <Ionicons
                        name={showNewPass ? 'eye-off-outline' : 'eye-outline'}
                        size={18}
                        color={colors.textMuted}
                      />
                    </TouchableOpacity>
                  </View>
                  {/* Official Password Hint from thrivingskill.com / WordPress */}
                  <View
                    style={[
                      styles.siteHintBox,
                      { backgroundColor: colors.surfaceSubtle, borderColor: colors.border },
                    ]}
                  >
                    <Ionicons
                      name="information-circle"
                      size={16}
                      color={colors.primary}
                      style={{ marginTop: 1 }}
                    />
                    <Text style={[styles.siteHintText, { color: colors.textMuted }]}>
                      <Text style={{ fontWeight: '700', color: colors.text }}>Hint: </Text>
                      The password should be at least twelve characters long. To make it stronger,
                      use upper and lower case letters, numbers, and symbols like ! " ? $ % ^ & ).
                    </Text>
                  </View>

                  <Text style={[styles.inputLabel, { color: colors.text, marginTop: 12 }]}>
                    Confirm New Password
                  </Text>
                  <View
                    style={[
                      styles.passwordInputRow,
                      {
                        backgroundColor: colors.surfaceSubtle,
                        borderColor:
                          confirmPass.length > 0 && confirmPass !== newPass
                            ? colors.danger
                            : colors.border,
                      },
                    ]}
                  >
                    <TextInput
                      ref={tabConfirmPassRef}
                      style={[styles.passwordInputFlex, { color: colors.text }]}
                      value={confirmPass}
                      onChangeText={setConfirmPass}
                      secureTextEntry={!showConfirmPass}
                      autoCapitalize="none"
                      autoCorrect={false}
                      returnKeyType="done"
                      placeholder="Confirm new password"
                      placeholderTextColor={colors.textMuted}
                      accessibilityLabel="Confirm new password"
                    />
                    <TouchableOpacity
                      style={styles.eyeToggleBtn}
                      onPress={() => {
                        triggerHaptic('light');
                        setShowConfirmPass(!showConfirmPass);
                      }}
                      accessibilityRole="button"
                      accessibilityLabel={
                        showConfirmPass ? 'Hide confirm password' : 'Show confirm password'
                      }
                      hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                    >
                      <Ionicons
                        name={showConfirmPass ? 'eye-off-outline' : 'eye-outline'}
                        size={18}
                        color={colors.textMuted}
                      />
                    </TouchableOpacity>
                  </View>

                  <TouchableOpacity
                    style={[
                      styles.saveChangesBtn,
                      {
                        backgroundColor: isDark ? colors.primary : '#102F53',
                        marginTop: 18,
                      },
                    ]}
                    onPress={handleChangePassword}
                    disabled={isChangingPass}
                    activeOpacity={0.88}
                    accessibilityRole="button"
                    accessibilityLabel="Save password changes"
                  >
                    {isChangingPass ? (
                      <ActivityIndicator size="small" color={isDark ? '#0F172A' : '#FFFFFF'} />
                    ) : (
                      <Text
                        style={[
                          styles.saveChangesBtnText,
                          { color: isDark ? '#0F172A' : '#FFFFFF' },
                        ]}
                      >
                        SAVE CHANGES
                      </Text>
                    )}
                  </TouchableOpacity>
                </View>
              )}

              {activeTab === 'privacy' && (
                <View style={{ paddingVertical: 12 }}>
                  <View style={[styles.privacyRow, { borderBottomColor: colors.borderSubtle }]}>
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.privacyLabel, { color: colors.text }]}>
                        Public Profile
                      </Text>
                      <Text style={[styles.privacySub, { color: colors.textMuted }]}>
                        Allow fellow professionals and instructors to view your achievements.
                      </Text>
                    </View>
                    <NativeSwitch
                      value={privacyPublic}
                      onValueChange={setPrivacyPublic}
                      accessibilityLabel="Toggle Public Profile"
                    />
                  </View>

                  <View style={[styles.privacyRow, { borderBottomColor: colors.borderSubtle }]}>
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.privacyLabel, { color: colors.text }]}>
                        Show Enrolled Courses
                      </Text>
                      <Text style={[styles.privacySub, { color: colors.textMuted }]}>
                        Display course progress on your profile.
                      </Text>
                    </View>
                    <NativeSwitch
                      value={privacyCourses}
                      onValueChange={setPrivacyCourses}
                      accessibilityLabel="Toggle Show Enrolled Courses"
                    />
                  </View>

                  <View style={styles.privacyRow}>
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.privacyLabel, { color: colors.text }]}>
                        Show Certificates
                      </Text>
                      <Text style={[styles.privacySub, { color: colors.textMuted }]}>
                        Display verified digital certificates on your public portfolio.
                      </Text>
                    </View>
                    <NativeSwitch
                      value={privacyCertificates}
                      onValueChange={setPrivacyCertificates}
                      accessibilityLabel="Toggle Show Certificates"
                    />
                  </View>
                </View>
              )}
            </ScrollView>
          </Reanimated.View>
        </KeyboardAvoidingView>
      </GestureHandlerRootView>
    </Modal>
  );
};
