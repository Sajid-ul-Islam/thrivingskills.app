import React, { useState, useRef, useEffect } from 'react';
import { ScrollView, TextInput, Alert, Keyboard, Linking, Platform } from 'react-native';
import { useLanguage } from '../../../context/LanguageContext';
import { useAuth } from '../../../context/AuthContext';
import { useFeedbackActions } from '../../../context/FeedbackContext';
import { triggerHaptic } from '../../../utils/haptics';
import { AuthService } from '../../../services/api/authService';
import { Env } from '../../../config/env';
import { AuthMode, generateUsernameFromEmail } from './authHelpers';

let consumedInitialResetUrl: string | null = null;

export function useAuthModalState({
  visible,
  onClose,
  initialMode,
  initialResetKey,
  initialResetLogin,
  initialInfoMessage,
  parseResetPasswordUrl,
}: {
  visible: boolean;
  onClose: () => void;
  initialMode?: AuthMode;
  initialResetKey?: string;
  initialResetLogin?: string;
  initialInfoMessage?: string | null;
  parseResetPasswordUrl: (url: string) => { key: string; login: string } | null;
}) {
  const { isBangla } = useLanguage();
  const { showToast } = useFeedbackActions();
  const {
    login,
    register,
    verifyRegistrationOtp,
    confirmPasswordReset,
    isLoading,
    setAuthModalVisible,
  } = useAuth();

  const [mode, setMode] = useState<AuthMode>(initialMode || 'login');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);
  const [isResetLoading, setIsResetLoading] = useState(false);
  const [isKeyboardVisible, setIsKeyboardVisible] = useState(false);
  const [keyboardHeight, setKeyboardHeight] = useState(0);

  const [regFullName, setRegFullName] = useState('');
  const [regUsername, setRegUsername] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPhone, setRegPhone] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [showRegPassword, setShowRegPassword] = useState(false);
  const [isRegistering, setIsRegistering] = useState(false);

  const [registeredSuccessEmail, setRegisteredSuccessEmail] = useState('');
  const [registeredSuccessUsername, setRegisteredSuccessUsername] = useState('');
  const [requiresEmailOtp, setRequiresEmailOtp] = useState(false);
  const [regOtpCode, setRegOtpCode] = useState('');
  const [isVerifyingEmailOtp, setIsVerifyingEmailOtp] = useState(false);
  const [isResendingEmailOtp, setIsResendingEmailOtp] = useState(false);
  const [resendCooldownSeconds, setResendCooldownSeconds] = useState(0);
  const [stagingOtpHint, setStagingOtpHint] = useState<string | null>(null);

  const [resetLogin, setResetLogin] = useState(initialResetLogin || '');
  const [resetKey, setResetKey] = useState(initialResetKey || '');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [isSettingPassword, setIsSettingPassword] = useState(false);
  const [pastedLink, setPastedLink] = useState('');

  const scrollViewRef = useRef<React.ElementRef<typeof ScrollView>>(null);
  const usernameInputRef = useRef<React.ElementRef<typeof TextInput>>(null);
  const passwordInputRef = useRef<React.ElementRef<typeof TextInput>>(null);
  const forgotEmailInputRef = useRef<React.ElementRef<typeof TextInput>>(null);
  const regNameInputRef = useRef<React.ElementRef<typeof TextInput>>(null);
  const regUsernameInputRef = useRef<React.ElementRef<typeof TextInput>>(null);
  const regEmailInputRef = useRef<React.ElementRef<typeof TextInput>>(null);
  const regPhoneInputRef = useRef<React.ElementRef<typeof TextInput>>(null);
  const regPasswordInputRef = useRef<React.ElementRef<typeof TextInput>>(null);
  const resetLoginInputRef = useRef<React.ElementRef<typeof TextInput>>(null);
  const resetKeyInputRef = useRef<React.ElementRef<typeof TextInput>>(null);
  const newPasswordInputRef = useRef<React.ElementRef<typeof TextInput>>(null);
  const confirmPasswordInputRef = useRef<React.ElementRef<typeof TextInput>>(null);
  const scrollTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const resendTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    if (visible) {
      if (initialMode) setMode(initialMode);
      if (initialResetKey) setResetKey(initialResetKey);
      if (initialResetLogin) setResetLogin(initialResetLogin);
      if (initialInfoMessage) {
        setErrorMessage(null);
        setInfoMessage(initialInfoMessage);
      }
    } else {
      setMode(initialMode || 'login');
      setErrorMessage(null);
      setInfoMessage(null);
    }
  }, [initialMode, initialResetKey, initialResetLogin, initialInfoMessage, visible]);

  useEffect(() => {
    const handleIncomingUrl = (incomingUrl?: string | null, isInitial: boolean = false) => {
      if (!incomingUrl) return;
      if (isInitial && consumedInitialResetUrl === incomingUrl) return;
      const parsed = parseResetPasswordUrl(incomingUrl);
      if (parsed) {
        if (isInitial) consumedInitialResetUrl = incomingUrl;
        setResetKey(parsed.key);
        setResetLogin(parsed.login);
        setMode('set_password');
        setErrorMessage(null);
        setInfoMessage(
          `Verification link detected for @${parsed.login}. Please set your password below.`
        );
        setAuthModalVisible(true);
        triggerHaptic('success');
      }
    };

    Linking.getInitialURL()
      .then((url) => handleIncomingUrl(url, true))
      .catch(() => {});
    const sub = Linking.addEventListener('url', (e) => handleIncomingUrl(e.url, false));
    return () => sub.remove();
  }, [parseResetPasswordUrl, setAuthModalVisible]);

  useEffect(() => {
    const showSub = Keyboard.addListener(
      Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow',
      (e) => {
        setIsKeyboardVisible(true);
        setKeyboardHeight(e.endCoordinates.height);
      }
    );
    const hideSub = Keyboard.addListener(
      Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide',
      () => {
        setIsKeyboardVisible(false);
        setKeyboardHeight(0);
      }
    );

    return () => {
      showSub.remove();
      hideSub.remove();
      if (scrollTimerRef.current) {
        clearTimeout(scrollTimerRef.current);
      }
      if (resendTimerRef.current) {
        clearInterval(resendTimerRef.current);
      }
    };
  }, []);

  const startResendCooldown = (seconds: number = 60) => {
    if (resendTimerRef.current) {
      clearInterval(resendTimerRef.current);
      resendTimerRef.current = null;
    }
    setResendCooldownSeconds(seconds);
    if (seconds <= 0) return;

    resendTimerRef.current = setInterval(() => {
      setResendCooldownSeconds((prev) => {
        if (prev <= 1) {
          if (resendTimerRef.current) {
            clearInterval(resendTimerRef.current);
            resendTimerRef.current = null;
          }
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
  };

  const scrollToInput = (yOffset: number) => {
    if (scrollTimerRef.current) clearTimeout(scrollTimerRef.current);
    scrollTimerRef.current = setTimeout(() => {
      scrollViewRef.current?.scrollTo({ y: yOffset, animated: true });
    }, 100);
  };

  const handlePasteVerificationLink = (text: string) => {
    setPastedLink(text);
    const parsed = parseResetPasswordUrl(text);
    if (parsed) {
      setResetKey(parsed.key);
      setResetLogin(parsed.login);
      setMode('set_password');
      setErrorMessage(null);
      setInfoMessage(`Verified link for @${parsed.login}! Enter your new password below.`);
      triggerHaptic('success');
    }
  };

  const handleLogin = async () => {
    setTouched({ username: true, password: true });
    if (!username.trim() || !password.trim()) {
      setErrorMessage(
        isBangla
          ? 'অনুগ্রহ করে ইমেইল/ইউজারনেম এবং পাসওয়ার্ড লিখুন।'
          : 'Please enter both username/email and password.'
      );
      triggerHaptic('warning');
      return;
    }

    Keyboard.dismiss();
    setErrorMessage(null);
    try {
      await login(username.trim(), password, false);
      triggerHaptic('success');
      showToast({
        message: isBangla ? 'সফলভাবে সাইন ইন হয়েছে!' : 'Signed in successfully!',
        type: 'success',
      });
      setInfoMessage(null);
      setUsername('');
      setPassword('');
      setTouched({});
      onClose();
    } catch (err: any) {
      triggerHaptic('error');
      const status = Number(err?.status ?? err?.data?.status ?? err?.data?.data?.status ?? 0);
      const code = String(err?.code || err?.data?.code || '');
      const normalizedCode = code.toLowerCase();
      const message = String(err?.message || '').trim();

      const isReachabilityError =
        status === 0 ||
        code === 'NETWORK_ERROR' ||
        code === 'REQUEST_TIMEOUT' ||
        code === 'MAX_RETRIES_EXCEEDED' ||
        code === 'INVALID_JSON_RESPONSE' ||
        status >= 500;

      if (code === 'SERVER_BLOCKED' || code === 'PLUGIN_UNAVAILABLE') {
        setErrorMessage(message);
        Alert.alert(
          isBangla ? 'সার্ভার সংযোগ সমস্যা' : 'Server Connection Unavailable',
          message,
          [
            { text: isBangla ? 'বাতিল' : 'Cancel', style: 'cancel' },
            {
              text: isBangla ? 'ওয়েবসাইটে সাইন ইন করুন' : 'Sign In on Website',
              onPress: () => Linking.openURL('https://thrivingskill.com/profile/').catch(() => {}),
            },
          ]
        );
      } else if (isReachabilityError) {
        if (status >= 500) {
          setErrorMessage(
            message
              ? isBangla
                ? `সার্ভার ত্রুটি (HTTP ${status}): ${message}`
                : `Server error (HTTP ${status}): ${message}`
              : isBangla
                ? `সার্ভারে সংযোগ করা যায়নি (HTTP ${status})। অনুগ্রহ করে কিছুক্ষণ পর আবার চেষ্টা করুন।`
                : `Server error (HTTP ${status}). The server could not process your request right now.`
          );
        } else {
          setErrorMessage(
            message ||
              (isBangla
                ? 'সার্ভারে সংযোগ করা যায়নি। আপনার ইন্টারনেট সংযোগ যাচাই করে আবার চেষ্টা করুন।'
                : 'Could not reach the server. Please check your connection and try again.')
          );
        }
      } else if (status >= 400 && status < 500 && normalizedCode.includes('invalid_username')) {
        setErrorMessage(
          isBangla
            ? 'এই ইউজারনেম বা ইমেইলটি নিবন্ধিত নয়। বানান যাচাই করুন অথবা নতুন অ্যাকাউন্ট তৈরি করুন।'
            : 'Username or email is not registered. Please check spelling or create an account.'
        );
      } else if (status >= 400 && status < 500 && normalizedCode.includes('incorrect_password')) {
        setErrorMessage(
          isBangla
            ? "পাসওয়ার্ডটি সঠিক নয়। আবার চেষ্টা করুন অথবা 'পাসওয়ার্ড ভুলে গেছেন' এ ট্যাপ করুন।"
            : "Incorrect password. Please try again or tap 'Forgot Password' below."
        );
      } else if (status >= 400 && status < 500 && normalizedCode.includes('empty_username')) {
        setErrorMessage(
          isBangla
            ? 'অনুগ্রহ করে আপনার ইউজারনেম বা ইমেইল লিখুন।'
            : 'Please enter your username or email address.'
        );
      } else {
        setErrorMessage(
          message ||
            (isBangla
              ? `সাইন ইন ব্যর্থ হয়েছে${status ? ` (HTTP ${status})` : ''}। অনুগ্রহ করে আবার চেষ্টা করুন।`
              : `Sign in failed${status ? ` (HTTP ${status})` : ''}. Please try again.`)
        );
      }
    }
  };

  const handleOpenMailApp = async () => {
    triggerHaptic('selection');
    try {
      const mailUrl = Platform.OS === 'ios' ? 'message://' : 'mailto:';
      const supported = await Linking.canOpenURL(mailUrl).catch(() => false);
      await Linking.openURL(supported ? mailUrl : 'mailto:');
    } catch {
      showToast({
        message: isBangla
          ? 'অনুগ্রহ করে আপনার ডিভাইসের ইমেইল অ্যাপ ওপেন করুন।'
          : 'Please open your email application to check incoming mail.',
        type: 'info',
      });
    }
  };

  const commitRegistrationSuccess = (
    regRes: any,
    trimmedEmail: string,
    assignedUsername: string
  ) => {
    const needsOtp = Boolean(
      regRes &&
      typeof regRes === 'object' &&
      'requiresVerification' in regRes &&
      regRes.requiresVerification
    );
    const finalUsername =
      typeof regRes?.assignedUsername === 'string' && regRes.assignedUsername.trim().length > 0
        ? regRes.assignedUsername.trim()
        : assignedUsername || trimmedEmail.split('@')[0];

    setRegPassword('');
    setTouched({});

    if (!needsOtp && regRes?.autoLoggedIn) {
      setRegFullName('');
      setRegUsername('');
      setRegEmail('');
      setRegPhone('');
      setStagingOtpHint(null);
      setRequiresEmailOtp(false);
      triggerHaptic('success');
      showToast({
        message: isBangla
          ? 'অ্যাকাউন্ট তৈরি ও সাইন ইন সম্পন্ন হয়েছে!'
          : 'Account created and signed in!',
        type: 'success',
      });
      onClose();
      return;
    }

    if (!needsOtp) {
      setRegFullName('');
      setRegUsername('');
      setRegEmail('');
      setRegPhone('');
    }

    setRegisteredSuccessEmail(trimmedEmail);
    setRegisteredSuccessUsername(finalUsername);
    setRequiresEmailOtp(needsOtp);
    setStagingOtpHint(
      typeof regRes?.devVerificationOtp === 'string' ? regRes.devVerificationOtp : null
    );
    setRegOtpCode('');
    startResendCooldown(0);
    setInfoMessage(null);
    setMode('register_success');
    scrollViewRef.current?.scrollTo({ y: 0, animated: false });
    triggerHaptic('success');
    showToast({
      message: isBangla
        ? needsOtp
          ? 'ইমেইলে ৬-ডিজিটের ভেরিফিকেশন কোড পাঠানো হয়েছে।'
          : 'রেজিস্ট্রেশন সম্পন্ন হয়েছে! নিশ্চিতকরণ ইমেইল পাঠানো হয়েছে।'
        : needsOtp
          ? 'Check your email inbox for the 6-digit verification code.'
          : 'Registration completed! Confirmation email sent.',
      type: 'success',
    });
  };

  const handleEditRegistration = () => {
    triggerHaptic('selection');
    if (registeredSuccessEmail && !regEmail) {
      setRegEmail(registeredSuccessEmail);
    }
    setRegOtpCode('');
    setErrorMessage(null);
    setInfoMessage(null);
    setMode('register');
    scrollViewRef.current?.scrollTo({ y: 0, animated: false });
  };

  const handleRegister = async () => {
    const trimmedName = regFullName.trim();
    const trimmedUsername = regUsername.trim();
    const trimmedEmail = regEmail.trim().toLowerCase();
    const trimmedPhone = regPhone.trim().replace(/[\s\-()]/g, '');
    const trimmedPassword = regPassword;

    setTouched((p) => ({
      ...p,
      regFullName: true,
      regUsername: true,
      regEmail: true,
      regPhone: true,
      regPassword: true,
    }));

    if (!trimmedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setErrorMessage(
        isBangla ? 'সঠিক ইমেইল এড্রেস প্রদান করুন।' : 'Please enter a valid email address.'
      );
      triggerHaptic('warning');
      return;
    }

    if (trimmedUsername.length > 0 && !/^[a-zA-Z0-9._-]{3,60}$/.test(trimmedUsername)) {
      setErrorMessage(
        isBangla
          ? 'ইউজারনেম ৩ থেকে ৬০ অক্ষরের হতে হবে (শুধুমাত্র অক্ষর, সংখ্যা, ., _, বা - ব্যবহার করুন)।'
          : 'Username must be 3–60 characters (letters, numbers, ., _, or - only).'
      );
      triggerHaptic('warning');
      return;
    }

    if (trimmedPhone.length > 0 && trimmedPhone.replace(/\D/g, '').length < 10) {
      setErrorMessage(
        isBangla
          ? 'অনুগ্রহ করে সঠিক মোবাইল নম্বর লিখুন (যেমন: 017xxxxxxxx)।'
          : 'Please enter a valid mobile number (e.g. 017xxxxxxxx).'
      );
      triggerHaptic('warning');
      return;
    }

    if (!trimmedPassword || trimmedPassword.length < 12) {
      setErrorMessage(
        isBangla
          ? 'পাসওয়ার্ড কমপক্ষে ১২ অক্ষরের হতে হবে (অফিসিয়াল প্ল্যাটফর্মের নিয়ম)।'
          : 'Password must be at least 12 characters long per official site rules.'
      );
      triggerHaptic('warning');
      return;
    }

    setErrorMessage(null);
    setIsRegistering(true);
    const chosenUsername = trimmedUsername;

    try {
      const regRes = await register(
        chosenUsername,
        trimmedEmail,
        trimmedPassword,
        trimmedPhone || undefined,
        trimmedName || undefined
      );
      commitRegistrationSuccess(regRes, trimmedEmail, chosenUsername);
    } catch (err: any) {
      triggerHaptic('error');
      const code = String(err?.code || err?.data?.code || '');
      const msg = String(err?.message || '');

      if (code.includes('invalid-email') || msg.toLowerCase().includes('valid email')) {
        setErrorMessage(
          isBangla ? 'অনুগ্রহ করে সঠিক ইমেইল এড্রেস লিখুন।' : 'Please provide a valid email address.'
        );
      } else if (
        code.includes('email-exists') ||
        msg.toLowerCase().includes('already registered')
      ) {
        setErrorMessage(
          isBangla
            ? 'এই ইমেইল দিয়ে ইতিমধ্যেই অ্যাকাউন্ট রয়েছে। অনুগ্রহ করে সাইন ইন করুন।'
            : 'An account with this email already exists. Please sign in instead.'
        );
      } else if (
        code.includes('username-exists') ||
        msg.toLowerCase().includes('username already')
      ) {
        if (trimmedUsername) {
          setErrorMessage(
            isBangla
              ? 'এই ইউজারনেমটি ইতিমধ্যেই ব্যবহৃত হচ্ছে। অন্য একটি লিখুন অথবা খালি রাখুন।'
              : 'This username is already taken. Please choose another or leave Username blank.'
          );
          return;
        }
        try {
          const baseSeed = chosenUsername || generateUsernameFromEmail(trimmedEmail);
          const retryUsername = chosenUsername
            ? `${baseSeed}${Math.floor(10 + Math.random() * 90)}`
            : baseSeed;
          const retryRes = await register(
            retryUsername,
            trimmedEmail,
            trimmedPassword,
            trimmedPhone || undefined,
            trimmedName || undefined
          );
          commitRegistrationSuccess(retryRes, trimmedEmail, retryUsername);
          return;
        } catch (retryErr: any) {
          setErrorMessage(
            retryErr?.message ||
              (isBangla ? 'রেজিস্ট্রেশন সম্পন্ন করা যায়নি।' : 'Registration failed. Please try again.')
          );
        }
      } else if (code === 'registration_email_delivery_failed' || err?.status === 503) {
        setErrorMessage(
          isBangla
            ? 'এই মুহূর্তে ভেরিফিকেশন ইমেইল পাঠানো সম্ভব হয়নি (ইমেইল সার্ভার ব্যস্ত)। অনুগ্রহ করে কিছুক্ষণ পর আবার চেষ্টা করুন অথবা সাপোর্টে যোগাযোগ করুন।'
            : 'Could not send the verification email right now (mail server unavailable). Please try again shortly or contact support.'
        );
      } else {
        setErrorMessage(
          msg ||
            (isBangla
              ? 'রেজিস্ট্রেশন সম্পন্ন করা যায়নি। আবার চেষ্টা করুন।'
              : 'Registration could not be completed. Please try again.')
        );
      }
    } finally {
      setIsRegistering(false);
    }
  };

  const handleResetPassword = async () => {
    const userLogin = username.trim();
    if (!userLogin) {
      setErrorMessage('Please enter your username or email address.');
      return;
    }

    setErrorMessage(null);
    setInfoMessage(null);
    setIsResetLoading(true);

    try {
      const res = await AuthService.resetPassword(userLogin);
      if (res?.mail_sent === false) {
        const mailFailMsg =
          res?.message ||
          'The server could not send the password reset email. Please try again later or reset your password on the website.';
        setErrorMessage(mailFailMsg);
        Alert.alert('Email Not Sent', mailFailMsg);
      } else if (res?.code === 'success' || res?.status === 'success' || res?.message) {
        const successMsg =
          'A link to set/reset your password has been emailed to you. When you tap the link, it will open directly in this app!';
        setInfoMessage(successMsg);
        Alert.alert('Verification Link Sent', successMsg);
      } else {
        const unknownMsg =
          'Could not confirm password reset email delivery. Please try resetting your password on the website.';
        setErrorMessage(unknownMsg);
      }
    } catch (err: any) {
      const code = String(err?.code || err?.data?.code || '');
      const msg = String(err?.message || '');
      if (
        code.includes('error_not_user') ||
        msg.includes('error_not_user') ||
        msg.includes('Invalid username or email')
      ) {
        const notFoundMsg = 'No account found with this username or email address.';
        setErrorMessage(notFoundMsg);
        Alert.alert('User Not Found', notFoundMsg);
      } else if (code === 'SERVER_BLOCKED' || code === 'PLUGIN_UNAVAILABLE') {
        setErrorMessage(msg);
        Alert.alert('Server Connection Unavailable', msg, [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Reset on Website',
            onPress: () =>
              Linking.openURL('https://thrivingskill.com/wp-login.php?action=lostpassword').catch(
                () => {}
              ),
          },
        ]);
      } else {
        setErrorMessage(msg || 'Failed to send password reset email. Please try again.');
      }
    } finally {
      setIsResetLoading(false);
    }
  };

  const handleSetNewPassword = async () => {
    if (!resetLogin.trim()) {
      setErrorMessage('Username is required. Please check your verification email.');
      triggerHaptic('warning');
      return;
    }
    if (!resetKey.trim()) {
      setErrorMessage('Security key is required. Please paste your email link.');
      triggerHaptic('warning');
      return;
    }
    if (newPassword.length < 12) {
      setErrorMessage(
        'The password should be at least twelve characters long as required by the website.'
      );
      triggerHaptic('warning');
      return;
    }
    if (newPassword !== confirmPassword) {
      setErrorMessage('Passwords do not match. Please verify both fields.');
      triggerHaptic('warning');
      return;
    }

    Keyboard.dismiss();
    setErrorMessage(null);
    setIsSettingPassword(true);
    try {
      await confirmPasswordReset(resetLogin.trim(), resetKey.trim(), newPassword);
      showToast({
        message: isBangla
          ? 'পাসওয়ার্ড সফলভাবে সেট হয়েছে! থ্রাইভিং স্কিলসে স্বাগতম'
          : 'Password set successfully! Welcome to Thriving Skills',
        type: 'success',
      });
      triggerHaptic('success');
      setNewPassword('');
      setConfirmPassword('');
      setResetLogin('');
      setResetKey('');
      onClose();
    } catch (err: any) {
      setErrorMessage(
        err?.message || 'Failed to set password. This verification link may be invalid or expired.'
      );
      triggerHaptic('error');
    } finally {
      setIsSettingPassword(false);
    }
  };

  const handleVerifyEmailOtp = async () => {
    const cleanOtp = regOtpCode.trim();
    if (!/^\d{6}$/.test(cleanOtp)) {
      setErrorMessage(
        isBangla
          ? 'ইমেইলে পাঠানো সঠিক ৬-ডিজিটের কোডটি লিখুন।'
          : 'Please enter the 6-digit verification code sent to your email.'
      );
      triggerHaptic('warning');
      return;
    }

    Keyboard.dismiss();
    setErrorMessage(null);
    setIsVerifyingEmailOtp(true);
    try {
      await verifyRegistrationOtp(registeredSuccessEmail, cleanOtp);
      triggerHaptic('success');
      showToast({
        message: isBangla ? 'অ্যাকাউন্ট ভেরিফাই ও সক্রিয় হয়েছে!' : 'Account verified and activated!',
        type: 'success',
      });
      setRegFullName('');
      setRegUsername('');
      setRegEmail('');
      setRegPhone('');
      setRegPassword('');
      setRegOtpCode('');
      setStagingOtpHint(null);
      setRequiresEmailOtp(false);
      onClose();
    } catch (err: any) {
      triggerHaptic('error');
      setErrorMessage(
        err?.message ||
          (isBangla
            ? 'ভেরিফিকেশন কোডটি সঠিক নয় বা মেয়াদ শেষ হয়েছে।'
            : 'Verification code is invalid or expired. Please try again.')
      );
      scrollViewRef.current?.scrollTo({ y: 0, animated: true });
    } finally {
      setIsVerifyingEmailOtp(false);
    }
  };

  const handleResendEmailOtp = async () => {
    const targetEmail = (registeredSuccessEmail || regEmail).trim().toLowerCase();
    if (!targetEmail || isResendingEmailOtp || resendCooldownSeconds > 0) {
      return;
    }

    setErrorMessage(null);
    setInfoMessage(null);
    setIsResendingEmailOtp(true);
    try {
      const res = await AuthService.resendRegistrationOtp(targetEmail);
      const isNonProd =
        (typeof __DEV__ !== 'undefined' && __DEV__) || Env.currentEnvironment === 'staging';
      const nextHint = res?.staging_verification_otp ?? res?.dev_verification_otp;
      if (isNonProd && typeof nextHint === 'string') {
        setStagingOtpHint(nextHint);
      }
      startResendCooldown(60);
      triggerHaptic('success');
      const sentMsg = isBangla
        ? 'আপনার ইমেইলে নতুন ৬-ডিজিটের ভেরিফিকেশন কোড পাঠানো হয়েছে।'
        : 'A new 6-digit verification code has been emailed to you.';
      setInfoMessage(sentMsg);
      showToast({ message: sentMsg, type: 'success' });
      scrollViewRef.current?.scrollTo({ y: 0, animated: true });
    } catch (err: any) {
      triggerHaptic('error');
      const code = String(err?.code || err?.data?.code || '');
      if (code === 'registration_email_delivery_failed' || err?.status === 503) {
        setErrorMessage(
          isBangla
            ? 'এই মুহূর্তে ভেরিফিকেশন ইমেইল পুনরায় পাঠানো সম্ভব হয়নি। অনুগ্রহ করে কিছুক্ষণ পর আবার চেষ্টা করুন।'
            : 'Could not send the verification email right now. Please try again shortly or contact support.'
        );
      } else {
        setErrorMessage(
          err?.message ||
            (isBangla
              ? 'ভেরিফিকেশন ইমেইল পুনরায় পাঠানো যায়নি। আবার চেষ্টা করুন।'
              : 'Could not resend verification email. Please try again.')
        );
      }
      scrollViewRef.current?.scrollTo({ y: 0, animated: true });
    } finally {
      setIsResendingEmailOtp(false);
    }
  };

  return {
    mode,
    setMode,
    username,
    setUsername,
    password,
    setPassword,
    showPassword,
    setShowPassword,
    touched,
    setTouched,
    errorMessage,
    setErrorMessage,
    infoMessage,
    setInfoMessage,
    isResetLoading,
    isKeyboardVisible,
    keyboardHeight,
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
    isRegistering,
    registeredSuccessEmail,
    registeredSuccessUsername,
    requiresEmailOtp,
    regOtpCode,
    setRegOtpCode,
    isVerifyingEmailOtp,
    isResendingEmailOtp,
    resendCooldownSeconds,
    stagingOtpHint,
    resetLogin,
    setResetLogin,
    resetKey,
    setResetKey,
    newPassword,
    setNewPassword,
    confirmPassword,
    setConfirmPassword,
    showNewPassword,
    setShowNewPassword,
    isSettingPassword,
    pastedLink,
    scrollViewRef,
    usernameInputRef,
    passwordInputRef,
    forgotEmailInputRef,
    regNameInputRef,
    regUsernameInputRef,
    regEmailInputRef,
    regPhoneInputRef,
    regPasswordInputRef,
    resetLoginInputRef,
    resetKeyInputRef,
    newPasswordInputRef,
    confirmPasswordInputRef,
    scrollToInput,
    handlePasteVerificationLink,
    handleLogin,
    handleOpenMailApp,
    handleRegister,
    handleResetPassword,
    handleSetNewPassword,
    handleVerifyEmailOtp,
    handleResendEmailOtp,
    handleEditRegistration,
    isLoading,
  };
}
