import React from 'react';
import { View, Text, TextInput, TouchableOpacity, ActivityIndicator } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { authModalStyles as styles } from './authModal.styles';

interface Props {
  colors: any;
  isBangla: boolean;
  regFullName: string;
  setRegFullName: (v: string) => void;
  regUsername: string;
  setRegUsername: (v: string) => void;
  regEmail: string;
  setRegEmail: (v: string) => void;
  regPhone: string;
  setRegPhone: (v: string) => void;
  regPassword: string;
  setRegPassword: (v: string) => void;
  showRegPassword: boolean;
  setShowRegPassword: (v: boolean) => void;
  touched: Record<string, boolean>;
  setTouched: React.Dispatch<React.SetStateAction<Record<string, boolean>>>;
  errorMessage: string | null;
  setErrorMessage: (v: string | null) => void;
  setInfoMessage: (v: string | null) => void;
  isRegistering: boolean;
  regNameInputRef: React.RefObject<React.ElementRef<typeof TextInput> | null>;
  regUsernameInputRef: React.RefObject<React.ElementRef<typeof TextInput> | null>;
  regEmailInputRef: React.RefObject<React.ElementRef<typeof TextInput> | null>;
  regPhoneInputRef: React.RefObject<React.ElementRef<typeof TextInput> | null>;
  regPasswordInputRef: React.RefObject<React.ElementRef<typeof TextInput> | null>;
  scrollToInput: (y: number) => void;
  onSubmitRegister: () => void;
  onSwitchToLogin: () => void;
  onSwitchToSetPassword: () => void;
}

export const AuthRegisterForm: React.FC<Props> = ({
  colors,
  isBangla,
  regFullName,
  setRegFullName,
  regUsername,
  setRegUsername,
  regEmail,
  setRegEmail,
  regPhone,
  setRegPhone,
  regPassword,
  setRegPassword,
  showRegPassword,
  setShowRegPassword,
  touched,
  setTouched,
  errorMessage,
  setErrorMessage,
  setInfoMessage,
  isRegistering,
  regNameInputRef,
  regUsernameInputRef,
  regEmailInputRef,
  regPhoneInputRef,
  regPasswordInputRef,
  scrollToInput,
  onSubmitRegister,
  onSwitchToLogin,
  onSwitchToSetPassword,
}) => (
  <>
    <View style={styles.inputGroup}>
      <Text style={[styles.inputLabel, { color: colors.textMuted }]}>
        {isBangla ? 'ইমেইল এড্রেস *' : 'Email Address *'}
      </Text>
      <View
        style={[
          styles.inputWrapper,
          {
            backgroundColor: colors.surfaceSubtle,
            borderColor: touched.regEmail && !regEmail.trim() ? colors.danger : colors.border,
          },
        ]}
      >
        <Ionicons name="mail-outline" size={18} color={colors.textMuted} style={styles.inputIcon} />
        <TextInput
          accessibilityLabel="Email address"
          ref={regEmailInputRef}
          style={[styles.input, { color: colors.text }]}
          placeholder="student@example.com"
          placeholderTextColor={colors.textLight}
          value={regEmail}
          onChangeText={(t) => {
            setRegEmail(t);
            if (errorMessage) setErrorMessage(null);
          }}
          onFocus={() => scrollToInput(20)}
          onBlur={() => setTouched((p) => ({ ...p, regEmail: true }))}
          keyboardType="email-address"
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="email"
          textContentType="emailAddress"
          returnKeyType="next"
          onSubmitEditing={() => regUsernameInputRef.current?.focus()}
        />
      </View>
      {touched.regEmail && !regEmail.trim() && (
        <Text style={[styles.inlineFieldError, { color: colors.danger }]}>
          {isBangla ? 'সঠিক ইমেইল এড্রেস লিখুন।' : 'Please enter a valid email address.'}
        </Text>
      )}
    </View>

    <View style={styles.inputGroup}>
      <Text style={[styles.inputLabel, { color: colors.textMuted }]}>
        {isBangla ? 'ইউজারনেম (ঐচ্ছিক)' : 'Username (Optional)'}
      </Text>
      <View
        style={[
          styles.inputWrapper,
          {
            backgroundColor: colors.surfaceSubtle,
            borderColor:
              touched.regUsername &&
              regUsername.trim().length > 0 &&
              !/^[a-zA-Z0-9._-]{3,60}$/.test(regUsername.trim())
                ? colors.danger
                : colors.border,
          },
        ]}
      >
        <Ionicons name="at-outline" size={18} color={colors.textMuted} style={styles.inputIcon} />
        <TextInput
          accessibilityLabel="Username"
          ref={regUsernameInputRef}
          style={[styles.input, { color: colors.text }]}
          placeholder={
            isBangla
              ? 'যেমন: sajid_islam (খালি রাখলে তৈরি হবে)'
              : 'e.g. sajid_islam (auto-created if blank)'
          }
          placeholderTextColor={colors.textLight}
          value={regUsername}
          onChangeText={(t) => {
            setRegUsername(t);
            if (errorMessage) setErrorMessage(null);
          }}
          onFocus={() => scrollToInput(70)}
          onBlur={() => setTouched((p) => ({ ...p, regUsername: true }))}
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="username-new"
          textContentType="username"
          returnKeyType="next"
          onSubmitEditing={() => regNameInputRef.current?.focus()}
        />
      </View>
      {touched.regUsername &&
        regUsername.trim().length > 0 &&
        !/^[a-zA-Z0-9._-]{3,60}$/.test(regUsername.trim()) && (
          <Text style={[styles.inlineFieldError, { color: colors.danger }]}>
            {isBangla
              ? 'ইউজারনেম ৩–৬০ অক্ষরের হতে হবে (অক্ষর, সংখ্যা, ., _, -)।'
              : 'Username must be 3–60 characters (letters, numbers, ., _, or - only).'}
          </Text>
        )}
    </View>

    <View style={styles.inputGroup}>
      <Text style={[styles.inputLabel, { color: colors.textMuted }]}>
        {isBangla ? 'আপনার নাম (ঐচ্ছিক)' : 'Full Name (Optional)'}
      </Text>
      <View
        style={[
          styles.inputWrapper,
          {
            backgroundColor: colors.surfaceSubtle,
            borderColor: colors.border,
          },
        ]}
      >
        <Ionicons
          name="person-outline"
          size={18}
          color={colors.textMuted}
          style={styles.inputIcon}
        />
        <TextInput
          accessibilityLabel="Full name (optional)"
          ref={regNameInputRef}
          style={[styles.input, { color: colors.text }]}
          placeholder={isBangla ? 'যেমন: সাজিদ ইসলাম (ঐচ্ছিক)' : 'e.g. Sajid Islam (optional)'}
          placeholderTextColor={colors.textLight}
          value={regFullName}
          onChangeText={(t) => {
            setRegFullName(t);
            if (errorMessage) setErrorMessage(null);
          }}
          onFocus={() => scrollToInput(120)}
          onBlur={() => setTouched((p) => ({ ...p, regFullName: true }))}
          autoCapitalize="words"
          autoCorrect={false}
          returnKeyType="next"
          onSubmitEditing={() => regPhoneInputRef.current?.focus()}
        />
      </View>
    </View>

    <View style={styles.inputGroup}>
      <Text style={[styles.inputLabel, { color: colors.textMuted }]}>
        {isBangla ? 'মোবাইল নম্বর (ঐচ্ছিক)' : 'Phone Number (Optional)'}
      </Text>
      <View
        style={[
          styles.inputWrapper,
          {
            backgroundColor: colors.surfaceSubtle,
            borderColor:
              touched.regPhone &&
              regPhone.trim().length > 0 &&
              regPhone.replace(/\D/g, '').length < 10
                ? colors.danger
                : colors.border,
          },
        ]}
      >
        <Ionicons name="call-outline" size={18} color={colors.textMuted} style={styles.inputIcon} />
        <TextInput
          accessibilityLabel="Phone number (optional)"
          ref={regPhoneInputRef}
          style={[styles.input, { color: colors.text }]}
          placeholder="017xxxxxxxx (optional)"
          placeholderTextColor={colors.textLight}
          value={regPhone}
          onChangeText={(t) => {
            setRegPhone(t);
            if (errorMessage) setErrorMessage(null);
          }}
          onFocus={() => scrollToInput(140)}
          onBlur={() => setTouched((p) => ({ ...p, regPhone: true }))}
          keyboardType="phone-pad"
          returnKeyType="next"
          onSubmitEditing={() => regPasswordInputRef.current?.focus()}
        />
      </View>
      {touched.regPhone &&
        regPhone.trim().length > 0 &&
        regPhone.replace(/\D/g, '').length < 10 && (
          <Text style={[styles.inlineFieldError, { color: colors.danger }]}>
            {isBangla
              ? 'অনুগ্রহ করে সঠিক মোবাইল নম্বর লিখুন (যেমন: 017xxxxxxxx)।'
              : 'Please enter a valid mobile number (e.g. 017xxxxxxxx).'}
          </Text>
        )}
    </View>

    <View style={styles.inputGroup}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <Text style={[styles.inputLabel, { color: colors.textMuted }]}>
          {isBangla ? 'পাসওয়ার্ড * (কমপক্ষে ১২ অক্ষর)' : 'Password * (Min 12 characters)'}
        </Text>
        {regPassword.length > 0 && (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
            <Text
              style={[
                styles.charCountPill,
                { color: regPassword.length >= 12 ? '#10B981' : colors.textMuted },
              ]}
            >
              {regPassword.length}/12
            </Text>
            {regPassword.length >= 12 && (
              <Ionicons name="checkmark-circle" size={14} color="#10B981" />
            )}
          </View>
        )}
      </View>
      <View
        style={[
          styles.inputWrapper,
          {
            backgroundColor: colors.surfaceSubtle,
            borderColor:
              touched.regPassword && regPassword.length < 12 ? colors.danger : colors.border,
          },
        ]}
      >
        <Ionicons
          name="lock-closed-outline"
          size={18}
          color={colors.textMuted}
          style={styles.inputIcon}
        />
        <TextInput
          accessibilityLabel="New password (at least 12 characters)"
          ref={regPasswordInputRef}
          style={[styles.input, { color: colors.text }]}
          placeholder={
            isBangla ? 'কমপক্ষে ১২ অক্ষরের পাসওয়ার্ড লিখুন' : 'Enter at least 12 character password'
          }
          placeholderTextColor={colors.textLight}
          value={regPassword}
          onChangeText={(t) => {
            setRegPassword(t);
            if (errorMessage) setErrorMessage(null);
          }}
          onFocus={() => scrollToInput(200)}
          onBlur={() => setTouched((p) => ({ ...p, regPassword: true }))}
          secureTextEntry={!showRegPassword}
          autoCapitalize="none"
          autoCorrect={false}
          returnKeyType="done"
          onSubmitEditing={onSubmitRegister}
        />
        <TouchableOpacity
          onPress={() => setShowRegPassword(!showRegPassword)}
          style={styles.eyeButton}
          accessibilityRole="button"
          accessibilityLabel={showRegPassword ? 'Hide password' : 'Show password'}
        >
          <Ionicons
            name={showRegPassword ? 'eye-off-outline' : 'eye-outline'}
            size={20}
            color={colors.textMuted}
          />
        </TouchableOpacity>
      </View>

      {regPassword.length > 0 && (
        <View style={[styles.charCountTrack, { backgroundColor: colors.surfaceSubtle }]}>
          <View
            style={[
              styles.charCountFill,
              {
                width: `${Math.min(100, (regPassword.length / 12) * 100)}%`,
                backgroundColor: regPassword.length >= 12 ? '#10B981' : '#E34234',
              },
            ]}
          />
        </View>
      )}

      {touched.regPassword && regPassword.length > 0 && regPassword.length < 12 && (
        <Text style={[styles.inlineFieldError, { color: colors.danger }]}>
          {isBangla
            ? `পাসওয়ার্ড কমপক্ষে ১২ অক্ষরের হতে হবে (বর্তমানে ${regPassword.length}/১২)।`
            : `Password must be at least 12 characters long (currently ${regPassword.length}/12).`}
        </Text>
      )}

      <View
        style={[
          styles.siteHintBox,
          { backgroundColor: colors.surfaceSubtle, borderColor: colors.border, marginTop: 8 },
        ]}
      >
        <Ionicons name="shield-checkmark" size={15} color="#E34234" style={{ marginTop: 1 }} />
        <Text style={[styles.siteHintText, { color: colors.textMuted }]}>
          <Text style={{ fontWeight: '700', color: colors.text }}>
            {isBangla ? 'পাসওয়ার্ড নিয়ম: ' : 'Password Rule: '}
          </Text>
          {isBangla
            ? 'পাসওয়ার্ড কমপক্ষে ১২ অক্ষরের হতে হবে। আরও শক্তিশালী করতে বড় ও ছোট হাতের অক্ষর, সংখ্যা এবং চিহ্ন (! " ? $ % ^ &) ব্যবহার করুন।'
            : 'The password must be at least twelve (12) characters long. To make it stronger, use uppercase, lowercase, numbers, and symbols like ! " ? $ % ^ & ).'}
        </Text>
      </View>
    </View>

    <TouchableOpacity
      style={[styles.submitButton, { backgroundColor: '#E34234' }]}
      onPress={onSubmitRegister}
      disabled={isRegistering}
      activeOpacity={0.88}
      accessibilityRole="button"
      accessibilityLabel={isBangla ? 'অ্যাকাউন্ট তৈরি করুন' : 'Create Account'}
    >
      {isRegistering ? (
        <ActivityIndicator color="#FFFFFF" size="small" />
      ) : (
        <>
          <Text style={[styles.submitButtonText, { color: '#FFFFFF' }]}>
            {isBangla ? 'অ্যাকাউন্ট তৈরি করুন' : 'Create Account'}
          </Text>
          <Ionicons name="arrow-forward" size={18} color="#FFFFFF" style={{ marginLeft: 8 }} />
        </>
      )}
    </TouchableOpacity>

    <View style={styles.switchRow}>
      <Text style={[styles.switchText, { color: colors.textMuted }]}>
        {isBangla ? 'ইতিমধ্যে অ্যাকাউন্ট রয়েছে?' : 'Already have an account?'}
      </Text>
      <TouchableOpacity
        onPress={() => {
          onSwitchToLogin();
          setErrorMessage(null);
          setInfoMessage(null);
        }}
        accessibilityRole="button"
        accessibilityLabel={isBangla ? 'সাইন ইন করুন' : 'Sign In'}
      >
        <Text style={[styles.switchActionText, { color: colors.primary }]}>
          {isBangla ? ' সাইন ইন করুন' : ' Sign In'}
        </Text>
      </TouchableOpacity>
    </View>

    <View style={{ marginTop: 14, alignItems: 'center' }}>
      <TouchableOpacity
        onPress={() => {
          onSwitchToSetPassword();
          setErrorMessage(null);
        }}
        accessibilityRole="button"
        accessibilityLabel={
          isBangla
            ? 'ইমেইল ভেরিফিকেশন বা পাসওয়ার্ড রিসেট লিংক লিখুন'
            : 'Have a verification or reset link? Enter here'
        }
      >
        <Text style={{ fontSize: 12, color: colors.textMuted, textDecorationLine: 'underline' }}>
          {isBangla
            ? 'ইমেইল ভেরিফিকেশন বা পাসওয়ার্ড রিসেট লিংক রয়েছে?'
            : 'Have a verification or reset link? Enter here'}
        </Text>
      </TouchableOpacity>
    </View>
  </>
);
