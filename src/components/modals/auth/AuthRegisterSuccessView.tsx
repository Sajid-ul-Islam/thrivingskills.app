import React from 'react';
import { View, Text, TextInput, TouchableOpacity, ActivityIndicator } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { triggerHaptic } from '../../../utils/haptics';
import { authModalStyles as styles } from './authModal.styles';

import { SpringPressable } from '../../common/SpringPressable';

interface Props {
  colors: any;
  isDark: boolean;
  isBangla: boolean;
  registeredSuccessEmail: string;
  registeredSuccessUsername: string;
  regEmail: string;
  requiresEmailOtp: boolean;
  regOtpCode: string;
  setRegOtpCode: (v: string) => void;
  isVerifyingEmailOtp: boolean;
  isResendingEmailOtp: boolean;
  resendCooldownSeconds: number;
  stagingOtpHint: string | null;
  errorMessage: string | null;
  setErrorMessage: (v: string | null) => void;
  onVerifyEmailOtp: () => void;
  onResendEmailOtp: () => void;
  onOpenMailApp: () => void;
  onProceedToSignIn: () => void;
  onSwitchToSetPassword: () => void;
  onEditRegistration?: () => void;
  isDismissible?: boolean;
  onClose: () => void;
}

export const AuthRegisterSuccessView: React.FC<Props> = ({
  colors,
  isDark,
  isBangla,
  registeredSuccessEmail,
  registeredSuccessUsername,
  regEmail,
  requiresEmailOtp,
  regOtpCode,
  setRegOtpCode,
  isVerifyingEmailOtp,
  isResendingEmailOtp,
  resendCooldownSeconds,
  stagingOtpHint,
  errorMessage,
  setErrorMessage,
  onVerifyEmailOtp,
  onResendEmailOtp,
  onOpenMailApp,
  onProceedToSignIn,
  onSwitchToSetPassword,
  onEditRegistration,
  isDismissible = true,
  onClose,
}) => (
  <View style={styles.registerSuccessContainer}>
    <View style={styles.successIconOuterRing}>
      <View
        style={[
          styles.successIconCircle,
          { backgroundColor: isDark ? 'rgba(16, 47, 83, 0.4)' : '#F5F7FA' },
        ]}
      >
        <Ionicons
          name={requiresEmailOtp ? 'mail-unread' : 'mail-open'}
          size={42}
          color={isDark ? '#FFFFFF' : '#102F53'}
        />
        <View style={styles.successMiniBadge}>
          <Ionicons
            name={requiresEmailOtp ? 'shield-checkmark' : 'checkmark-circle'}
            size={20}
            color="#E34234"
          />
        </View>
      </View>
    </View>

    <Text style={[styles.successTitle, { color: colors.text }]}>
      {requiresEmailOtp
        ? isBangla
          ? 'আপনার ইমেইল ভেরিফাই করুন'
          : 'Verify Your Email Address'
        : isBangla
          ? 'রেজিস্ট্রেশন সফল হয়েছে!'
          : 'Registration Successful!'}
    </Text>

    <Text style={[styles.successSubtitle, { color: colors.textMuted }]}>
      {requiresEmailOtp
        ? isBangla
          ? 'আপনার নিবন্ধিত ইমেইলে ৬-ডিজিটের ভেরিফিকেশন কোড পাঠানো হয়েছে। অ্যাকাউন্ট সক্রিয় করতে ১৫ মিনিটের মধ্যে নিচে কোডটি লিখুন।'
          : 'We sent a 6-digit verification code to your email. Enter it below within 15 minutes to activate your account.'
        : isBangla
          ? 'আপনার অ্যাকাউন্টের একটি কনফার্মেশন ও অ্যাক্টিভেশন ইমেইল পাঠানো হয়েছে।'
          : 'A confirmation & activation email has been sent to your registered address.'}
    </Text>

    <View
      style={[
        styles.emailNoticeBox,
        {
          backgroundColor: isDark ? 'rgba(227, 66, 52, 0.08)' : '#FFF1F2',
          borderColor: 'rgba(227, 66, 52, 0.3)',
        },
      ]}
    >
      <View style={styles.emailNoticeRow}>
        <Ionicons name="mail" size={16} color="#E34234" />
        <Text style={[styles.emailNoticeLabel, { color: colors.textMuted }]}>
          {isBangla ? 'নিবন্ধিত ইমেইল ঠিকানা:' : 'Registered Email Address:'}
        </Text>
      </View>
      <Text
        style={[styles.registeredEmailHighlight, { color: colors.text }]}
        numberOfLines={1}
        selectable
      >
        {registeredSuccessEmail || regEmail || 'your email'}
      </Text>
      {registeredSuccessUsername ? (
        <View style={styles.usernameRow}>
          <Text style={[styles.usernameLabel, { color: colors.textMuted }]}>
            {isBangla ? 'ইউজারনেম:' : 'Username:'}
          </Text>
          <Text style={[styles.usernameValue, { color: colors.text }]} selectable>
            @{registeredSuccessUsername}
          </Text>
        </View>
      ) : null}
    </View>

    {requiresEmailOtp && (
      <View
        style={[
          styles.guidanceCard,
          { backgroundColor: colors.surfaceSubtle, borderColor: colors.border },
        ]}
      >
        <Text style={[styles.guidanceHeading, { color: colors.text }]}>
          {isBangla
            ? '৬-ডিজিটের ইমেইল ভেরিফিকেশন কোড লিখুন'
            : 'Enter 6-Digit Email Verification Code'}
        </Text>
        {stagingOtpHint ? (
          <View
            style={[
              styles.stagingOtpBanner,
              {
                backgroundColor: isDark ? 'rgba(16, 47, 83, 0.35)' : '#EFF6FF',
                borderColor: colors.primary,
              },
            ]}
          >
            <Text style={[styles.stagingOtpBannerText, { color: colors.text }]} selectable>
              {isBangla
                ? `স্টেজিং টেস্ট ইমেইল কোড: ${stagingOtpHint}`
                : `Staging QA Email Code: ${stagingOtpHint}`}
            </Text>
            <SpringPressable
              style={[styles.stagingOtpUseBtn, { backgroundColor: '#102F53' }]}
              onPress={() => {
                triggerHaptic('selection');
                setRegOtpCode(stagingOtpHint);
                if (errorMessage) setErrorMessage(null);
              }}
              activeOpacity={0.85}
              accessibilityRole="button"
              accessibilityLabel={isBangla ? 'টেস্ট কোড বসান' : 'Use Staging Email Code'}
            >
              <Text style={styles.stagingOtpUseBtnText}>{isBangla ? 'কোড বসান' : 'Use Code'}</Text>
            </SpringPressable>
          </View>
        ) : null}
        <View
          style={[
            styles.inputWrapper,
            { backgroundColor: colors.surfaceCard, borderColor: colors.border, marginBottom: 4 },
          ]}
        >
          <Ionicons
            name="shield-checkmark-outline"
            size={18}
            color={colors.primary}
            style={styles.inputIcon}
          />
          <TextInput
            style={[styles.input, { color: colors.text }]}
            placeholder="123456"
            placeholderTextColor={colors.textLight}
            value={regOtpCode}
            onChangeText={(val) => {
              setRegOtpCode(val.replace(/\D/g, '').slice(0, 6));
              if (errorMessage) setErrorMessage(null);
            }}
            keyboardType="number-pad"
            autoComplete="one-time-code"
            textContentType="oneTimeCode"
            maxLength={6}
            returnKeyType="done"
            onSubmitEditing={onVerifyEmailOtp}
            accessibilityLabel={
              isBangla ? '৬-ডিজিটের ইমেইল ভেরিফিকেশন কোড' : '6-Digit Email Verification Code'
            }
          />
        </View>
        <SpringPressable
          style={[styles.submitButton, { backgroundColor: '#102F53' }]}
          onPress={onVerifyEmailOtp}
          disabled={isVerifyingEmailOtp}
          activeOpacity={0.88}
          accessibilityRole="button"
          accessibilityLabel={
            isBangla ? 'কোড ভেরিফাই ও অ্যাকাউন্ট সক্রিয় করুন' : 'Verify Code & Activate Account'
          }
        >
          {isVerifyingEmailOtp ? (
            <ActivityIndicator color="#FFFFFF" size="small" />
          ) : (
            <Text style={[styles.submitButtonText, { color: '#FFFFFF' }]}>
              {isBangla ? 'কোড ভেরিফাই ও অ্যাকাউন্ট সক্রিয় করুন' : 'Verify Code & Activate Account'}
            </Text>
          )}
        </SpringPressable>

        <TouchableOpacity
          style={[
            styles.resendCodeButton,
            {
              borderColor: colors.border,
              backgroundColor: colors.surfaceCard,
              opacity: isResendingEmailOtp || resendCooldownSeconds > 0 ? 0.6 : 1,
            },
          ]}
          onPress={onResendEmailOtp}
          disabled={isResendingEmailOtp || resendCooldownSeconds > 0}
          activeOpacity={0.85}
          accessibilityRole="button"
          accessibilityState={{ disabled: isResendingEmailOtp || resendCooldownSeconds > 0 }}
          accessibilityLabel={
            isBangla ? 'ভেরিফিকেশন ইমেইল পুনরায় পাঠান' : 'Resend Verification Email'
          }
        >
          {isResendingEmailOtp ? (
            <ActivityIndicator color={colors.primary} size="small" />
          ) : (
            <>
              <Ionicons name="refresh-outline" size={16} color={colors.primary} />
              <Text style={[styles.resendCodeText, { color: colors.primary }]}>
                {resendCooldownSeconds > 0
                  ? isBangla
                    ? `ইমেইল কোড পুনরায় পাঠান (${resendCooldownSeconds}s)`
                    : `Resend Email Code (${resendCooldownSeconds}s)`
                  : isBangla
                    ? 'ভেরিফিকেশন ইমেইল পুনরায় পাঠান'
                    : 'Resend Verification Email'}
              </Text>
            </>
          )}
        </TouchableOpacity>
      </View>
    )}

    <View
      style={[
        styles.guidanceCard,
        { backgroundColor: colors.surfaceCard, borderColor: colors.border },
      ]}
    >
      <Text style={[styles.guidanceHeading, { color: colors.text }]}>
        {requiresEmailOtp
          ? isBangla
            ? 'ইমেইল কোড না পেলে করণীয়:'
            : 'Where to find your email code:'
          : isBangla
            ? 'পরবর্তী করণীয় ৩টি সহজ ধাপ:'
            : 'What to do next:'}
      </Text>

      <View style={styles.guidanceStepRow}>
        <View style={[styles.guidanceStepBadge, { backgroundColor: 'rgba(227, 66, 52, 0.12)' }]}>
          <Ionicons name="mail-unread" size={14} color="#E34234" />
        </View>
        <View style={styles.guidanceStepContent}>
          <Text style={[styles.guidanceStepTitle, { color: colors.text }]}>
            {isBangla ? '১. ইনবক্স চেক করুন' : '1. Check Your Inbox'}
          </Text>
          <Text style={[styles.guidanceStepBody, { color: colors.textMuted }]}>
            {requiresEmailOtp
              ? isBangla
                ? 'থ্রাইভিং স্কিলস (Thriving Skills) থেকে পাঠানো ইমেইলটি খুলে ৬-ডিজিটের কোডটি কপি করুন।'
                : 'Open the verification email from Thriving Skills and copy your 6-digit code.'
              : isBangla
                ? 'থ্রাইভিং স্কিলস (Thriving Skills) থেকে পাঠানো স্বাগতম ও নিশ্চিতকরণ ইমেইলটি ওপেন করুন।'
                : 'Open the welcome & confirmation email sent to your inbox from Thriving Skills.'}
          </Text>
        </View>
      </View>

      <View style={styles.guidanceStepRow}>
        <View style={[styles.guidanceStepBadge, { backgroundColor: 'rgba(16, 47, 83, 0.12)' }]}>
          <Ionicons
            name="file-tray-full-outline"
            size={14}
            color={isDark ? '#FFFFFF' : '#102F53'}
          />
        </View>
        <View style={styles.guidanceStepContent}>
          <Text style={[styles.guidanceStepTitle, { color: colors.text }]}>
            {isBangla ? '২. স্প্যাম / প্রোমোশনস ফোল্ডার দেখুন' : '2. Check Spam / Promotions Folder'}
          </Text>
          <Text style={[styles.guidanceStepBody, { color: colors.textMuted }]}>
            {isBangla
              ? 'ইনবক্সে তাৎক্ষণিক না পেলে Spam, Junk বা Promotions ফোল্ডার দেখুন অথবা উপরে পুণরায় পাঠান বাটনে ট্যাপ করুন।'
              : 'If not in your primary inbox, check Spam, Junk, or Promotions, or tap Resend Verification Email above.'}
          </Text>
        </View>
      </View>

      {!requiresEmailOtp && (
        <View style={styles.guidanceStepRow}>
          <View style={[styles.guidanceStepBadge, { backgroundColor: 'rgba(16, 47, 83, 0.12)' }]}>
            <Ionicons name="key-outline" size={14} color={isDark ? '#FFFFFF' : '#102F53'} />
          </View>
          <View style={styles.guidanceStepContent}>
            <Text style={[styles.guidanceStepTitle, { color: colors.text }]}>
              {isBangla ? '৩. লিংক ট্যাপ অথবা সাইন ইন' : '3. Tap Link or Sign In'}
            </Text>
            <Text style={[styles.guidanceStepBody, { color: colors.textMuted }]}>
              {isBangla
                ? 'ইমেইলে থাকা লিংকে ট্যাপ করলে সরাসরি অ্যাপে আপনার পাসওয়ার্ড নিশ্চিত হবে, অথবা নিচে সরাসরি সাইন ইন করুন।'
                : 'Tapping the link in your email will open directly in this app to finalize access.'}
            </Text>
          </View>
        </View>
      )}
    </View>

    <View style={styles.successActionsContainer}>
      <TouchableOpacity
        style={[styles.submitButton, { backgroundColor: '#E34234' }]}
        onPress={onOpenMailApp}
        activeOpacity={0.88}
        accessibilityRole="button"
        accessibilityLabel={isBangla ? 'ইমেইল অ্যাপ খুলুন' : 'Open Email App'}
      >
        <Ionicons name="mail-open" size={18} color="#FFFFFF" />
        <Text style={[styles.submitButtonText, { color: '#FFFFFF' }]}>
          {isBangla ? 'ইমেইল অ্যাপ খুলুন' : 'Open Email App'}
        </Text>
      </TouchableOpacity>

      {requiresEmailOtp ? (
        onEditRegistration ? (
          <TouchableOpacity
            style={[
              styles.secondaryActionButton,
              { borderColor: colors.border, backgroundColor: colors.surfaceCard },
            ]}
            onPress={onEditRegistration}
            activeOpacity={0.85}
            accessibilityRole="button"
            accessibilityLabel={
              isBangla ? 'ইমেইল ভুল হয়েছে? ফিরে গিয়ে সংশোধন করুন' : 'Wrong email? Go back & edit'
            }
          >
            <Ionicons name="create-outline" size={18} color={colors.primary} />
            <Text style={[styles.secondaryActionText, { color: colors.primary }]}>
              {isBangla ? 'ইমেইল ভুল হয়েছে? ফিরে গিয়ে সংশোধন করুন' : 'Wrong email? Go back & edit'}
            </Text>
          </TouchableOpacity>
        ) : null
      ) : (
        <>
          <TouchableOpacity
            style={[
              styles.secondaryActionButton,
              { borderColor: colors.border, backgroundColor: colors.surfaceCard },
            ]}
            onPress={onProceedToSignIn}
            activeOpacity={0.85}
            accessibilityRole="button"
            accessibilityLabel={isBangla ? 'পাসওয়ার্ড দিয়ে সাইন ইন করুন' : 'Proceed to Sign In'}
          >
            <Ionicons name="log-in-outline" size={18} color={colors.primary} />
            <Text style={[styles.secondaryActionText, { color: colors.primary }]}>
              {isBangla ? 'পাসওয়ার্ড দিয়ে সাইন ইন করুন' : 'Proceed to Sign In'}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.keyEntryLink}
            onPress={() => {
              triggerHaptic('selection');
              onSwitchToSetPassword();
            }}
            accessibilityRole="button"
            accessibilityLabel={
              isBangla
                ? 'ইমেইল লিংক কপি করেছেন? এখানে পেস্ট করুন'
                : 'Have a link from email? Enter key here'
            }
          >
            <Text style={[styles.keyEntryLinkText, { color: colors.textMuted }]}>
              {isBangla
                ? 'ইমেইল লিংক কপি করেছেন? এখানে পেস্ট করুন'
                : 'Have a link from email? Enter key here'}
            </Text>
          </TouchableOpacity>
        </>
      )}

      {isDismissible && (
        <TouchableOpacity
          style={styles.textDismissButton}
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel={isBangla ? 'বন্ধ করুন' : 'Close and Browse'}
        >
          <Text style={[styles.textDismissText, { color: colors.textMuted }]}>
            {isBangla ? 'পরে ভেরিফাই করব, বন্ধ করুন' : 'Verify Later, Continue Browsing'}
          </Text>
        </TouchableOpacity>
      )}
    </View>
  </View>
);
