import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  ScrollView,
  TouchableOpacity,
  TextInput,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Alert,
  Share,
} from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../../context/ThemeContext';
import { useLanguage } from '../../context/LanguageContext';
import { useLearning } from '../../context/LearningContext';
import { useFeedbackActions } from '../../context/FeedbackContext';
import { RichMarkdownText } from './RichMarkdownText';
import { triggerHaptic } from '../../utils/haptics';
import { AiTutorService, AiTutorContext, TutorMessage } from '../../services/ai/aiTutorService';
import {
  BYOK_PROVIDER_OPTIONS,
  ByokAiService,
  ByokProvider,
  ByokPublicConfig,
  detectProviderFromKey,
} from '../../services/ai/byokAiService';
import { AiAssessmentService } from '../../services/ai/aiAssessmentService';
import { MIN_TOUCH_TARGET } from '../../theme/typography';
import { Course, Lesson } from '../../types';
import { useBottomSheetDismiss } from '../../hooks/useBottomSheetDismiss';
import {
  BottomDrawerBackdrop,
  BottomDrawerGrabHandle,
  BottomDrawerLeftAction,
} from '../common/BottomDrawerControls';

import Reanimated from 'react-native-reanimated';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
interface LessonAiTutorModalProps {
  visible: boolean;
  context: AiTutorContext;
  course?: Course;
  currentLesson?: Lesson;
  onClose: () => void;
}

export const LessonAiTutorModal: React.FC<LessonAiTutorModalProps> = ({
  visible,
  context,
  course,
  currentLesson,
  onClose,
}) => {
  const { colors, isDark } = useTheme();
  const { isBangla } = useLanguage();
  const { addNote } = useLearning();
  const { showToast } = useFeedbackActions();
  const insets = useSafeAreaInsets();
  const [messages, setMessages] = useState<TutorMessage[]>([]);
  const [inputText, setInputText] = useState('');
  const [isThinking, setIsThinking] = useState(false);
  const [streamingMessageId, setStreamingMessageId] = useState<string | null>(null);
  const streamTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const generationCancelledRef = useRef(false);

  useEffect(() => {
    return () => {
      if (streamTimerRef.current) {
        clearInterval(streamTimerRef.current);
        streamTimerRef.current = null;
      }
    };
  }, []);

  const stopStreaming = () => {
    generationCancelledRef.current = true;
    if (streamTimerRef.current) {
      clearInterval(streamTimerRef.current);
      streamTimerRef.current = null;
    }
    setIsThinking(false);
    setStreamingMessageId(null);
  };

  const streamAssistantReply = (fullText: string, messageId: string) => {
    if (streamTimerRef.current) {
      clearInterval(streamTimerRef.current);
      streamTimerRef.current = null;
    }
    const words = fullText.split(/(\s+)/);
    if (words.length <= 8) {
      setMessages((prev) => [
        ...prev,
        { id: messageId, role: 'assistant', content: fullText, timestamp: Date.now() },
      ]);
      return;
    }
    setStreamingMessageId(messageId);
    setMessages((prev) => [
      ...prev,
      { id: messageId, role: 'assistant', content: '', timestamp: Date.now() },
    ]);
    let cursor = 0;
    streamTimerRef.current = setInterval(() => {
      if (generationCancelledRef.current) {
        if (streamTimerRef.current) clearInterval(streamTimerRef.current);
        streamTimerRef.current = null;
        setStreamingMessageId(null);
        return;
      }
      cursor = Math.min(words.length, cursor + 6);
      const partial = words.slice(0, cursor).join('');
      setMessages((prev) => prev.map((m) => (m.id === messageId ? { ...m, content: partial } : m)));
      if (cursor >= words.length) {
        if (streamTimerRef.current) clearInterval(streamTimerRef.current);
        streamTimerRef.current = null;
        setStreamingMessageId(null);
      }
    }, 28);
  };

  const handleSaveReplyToNotes = (text: string) => {
    triggerHaptic('success');
    addNote(context.courseId, context.lessonId, text, context.currentTimestamp);
    showToast({
      message: isBangla ? 'নোটসে সংরক্ষণ করা হয়েছে' : 'Saved to Lesson Notes',
      type: 'success',
    });
  };

  const handleCopyOrShareReply = async (text: string) => {
    triggerHaptic('light');
    if (
      Platform.OS === 'web' &&
      typeof navigator !== 'undefined' &&
      navigator.clipboard?.writeText
    ) {
      try {
        await navigator.clipboard.writeText(text);
        showToast({ message: isBangla ? 'কপি করা হয়েছে' : 'Copied to clipboard', type: 'success' });
        return;
      } catch {
        // Fallback to Share
      }
    }
    Share.share({ message: text }).catch(() => {});
  };
  const [nanoStatus, setNanoStatus] = useState<string>('Skill Assistant');
  const [isNanoOfflineReady, setIsNanoOfflineReady] = useState(false);
  const [byokConfigs, setByokConfigs] = useState<ByokPublicConfig[]>([]);
  const byokConfig = byokConfigs[0] || null;
  const [showByokPanel, setShowByokPanel] = useState(false);
  const [byokKeyInput, setByokKeyInput] = useState('');
  const [showByokKey, setShowByokKey] = useState(false);
  const [selectedProvider, setSelectedProvider] = useState<ByokProvider | 'auto'>('auto');
  const [isSavingByok, setIsSavingByok] = useState(false);
  const [byokError, setByokError] = useState<string | null>(null);
  const [smartReplies, setSmartReplies] = useState<string[]>([]);
  const scrollRef = useRef<React.ElementRef<typeof ScrollView> | null>(null);
  const scrollTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (scrollTimeoutRef.current) {
        clearTimeout(scrollTimeoutRef.current);
        scrollTimeoutRef.current = null;
      }
    };
  }, []);

  const scheduleScrollToEnd = () => {
    if (scrollTimeoutRef.current) {
      clearTimeout(scrollTimeoutRef.current);
    }
    scrollTimeoutRef.current = setTimeout(() => {
      scrollRef.current?.scrollToEnd({ animated: true });
    }, 100);
  };

  // Load chat history & genuine on-device Gemini Nano availability when opened
  useEffect(() => {
    if (!visible) return;
    let active = true;

    Promise.all([AiTutorService.getExecutionStatus(), ByokAiService.getConfigs()])
      .then(([status, savedConfigs]) => {
        if (!active) return;
        setByokConfigs(savedConfigs);
        const savedByok = savedConfigs[0] || null;
        const ready = Boolean(status.isAvailable);
        const aiActive = Boolean(savedByok) || ready;
        setIsNanoOfflineReady(aiActive);
        setNanoStatus(
          savedByok
            ? savedConfigs.length > 1
              ? `${savedByok.providerLabel} +${savedConfigs.length - 1}`
              : `${savedByok.providerLabel} • ${savedByok.model}`
            : ready
              ? 'Gemini Nano (On-Device)'
              : isBangla
                ? 'স্টাডি সহায়ক (AI অনুপলব্ধ)'
                : 'Skill Assistant (AI Unavailable)'
        );
        AiTutorService.getSmartReplies('', isBangla)
          .then((replies) => {
            if (active) setSmartReplies(replies);
          })
          .catch(() => {});

        if (context.lessonId) {
          AiTutorService.getStoredHistory(context.lessonId)
            .then((history) => {
              if (!active) return;
              if (history.length > 0) {
                setMessages(history);
              } else {
                const welcomeMsg: TutorMessage = {
                  id: 'welcome',
                  role: 'assistant',
                  content: savedByok
                    ? isBangla
                      ? `স্বাগতম! আপনার নিজস্ব ${savedByok.providerLabel} (${savedByok.model}) সক্রিয় আছে।\n\n"${context.lessonTitle}" লেকচার নিয়ে যেকোনো প্রশ্ন লিখুন।`
                      : `Welcome! Your ${savedByok.providerLabel} (${savedByok.model}) key is active.\n\nAsk anything about "${context.lessonTitle}" below.`
                    : ready
                      ? isBangla
                        ? `স্বাগতম! আপনার ডিভাইসে অন-ডিভাইস Gemini Nano সক্রিয় আছে।\n\n"${context.lessonTitle}" লেকচার নিয়ে যেকোনো প্রশ্ন লিখুন বা দ্রুত বাটন ব্যবহার করুন।`
                        : `Welcome! On-device Gemini Nano is active on your device.\n\nAsk anything about "${context.lessonTitle}" or use the quick study tools below.`
                      : isBangla
                        ? `এই ডিভাইসে অন-ডিভাইস AI চ্যাট (Gemini Nano) সাপোর্ট নেই।\n\nউপরের কী আইকনে ট্যাপ করে আপনার নিজস্ব Gemini, Claude, GPT বা DeepSeek API কী যুক্ত করতে পারেন, অথবা নিচের কুইজ ও ফ্ল্যাশকার্ড ব্যবহার করুন।`
                        : `On-device AI Tutor chat (Gemini Nano) is unavailable on this device.\n\nTap the key icon above to connect your own Gemini, Claude, GPT, or DeepSeek API key, or practice with verified quizzes and flashcards below.`,
                  timestamp: Date.now(),
                };
                setMessages([welcomeMsg]);
              }
            })
            .catch(() => {});
        }
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, [visible, context.lessonId, isBangla, context.lessonTitle]);

  const handleSendMessage = async (textToSend?: string) => {
    const text = (textToSend || inputText).trim();
    if (!text || isThinking || streamingMessageId !== null) return;

    generationCancelledRef.current = false;
    triggerHaptic('light');
    const userMsg: TutorMessage = {
      id: `user-${Date.now()}`,
      role: 'user',
      content: text,
      timestamp: Date.now(),
    };

    const newHistory = [...messages, userMsg];
    setMessages(newHistory);
    setInputText('');
    setIsThinking(true);

    scheduleScrollToEnd();

    try {
      const answer = await AiTutorService.askTutor(text, context, newHistory, isBangla);
      if (generationCancelledRef.current) return;
      const msgId = `assistant-${Date.now()}`;
      const assistantMsg: TutorMessage = {
        id: msgId,
        role: 'assistant',
        content: answer,
        timestamp: Date.now(),
      };
      const finalHistory = [...newHistory, assistantMsg];
      setIsThinking(false);
      streamAssistantReply(answer, msgId);
      AiTutorService.saveHistory(context.lessonId, finalHistory);
      AiTutorService.getSmartReplies(answer, isBangla).then(setSmartReplies);
    } catch {
      const errorMsg: TutorMessage = {
        id: `assistant-${Date.now()}`,
        role: 'assistant',
        content: isBangla
          ? 'দুঃখিত, সংযোগ সমস্যার কারণে উত্তর পেতে ব্যর্থ হয়েছে। অনুগ্রহ করে আবার চেষ্টা করুন।'
          : 'Unable to reach AI tutor service right now. Please try again.',
        timestamp: Date.now(),
      };
      setMessages((prev) => [...prev, errorMsg]);
    } finally {
      setIsThinking(false);
      scheduleScrollToEnd();
    }
  };

  const handleSummarizeLecture = async () => {
    if (isThinking) return;
    triggerHaptic('medium');
    setIsThinking(true);
    const content = context.lessonSummary || '';
    try {
      const res = await AiTutorService.summarizeLectureOnDevice(content, isBangla);
      const summaryText =
        res.summary && res.source !== 'unavailable'
          ? res.summary
          : isBangla
            ? `"${context.lessonTitle}" পাঠের জন্য কোনো লিখিত সারসংক্ষেপ এখনো প্রকাশিত হয়নি এবং অন-ডিভাইস AI উপলব্ধ নয়।`
            : `No published lecture text is available to summarize "${context.lessonTitle}", and on-device AI is unavailable on this device.`;
      const summaryMsg: TutorMessage = {
        id: `summary-${Date.now()}`,
        role: 'assistant',
        content: summaryText,
        timestamp: Date.now(),
      };
      const finalHistory = [...messages, summaryMsg];
      setMessages(finalHistory);
      AiTutorService.saveHistory(context.lessonId, finalHistory);
      AiTutorService.getSmartReplies(summaryText, isBangla).then(setSmartReplies);
    } catch {
    } finally {
      setIsThinking(false);
      scheduleScrollToEnd();
    }
  };

  const handleGenerateCheatSheet = () => {
    if (isThinking) return;
    triggerHaptic('medium');
    const sheet = AiAssessmentService.generateCheatSheet(context, isBangla);
    const content = !sheet.available
      ? isBangla
        ? `"${context.lessonTitle}" পাঠের লিখিত বিবরণ না থাকায় মূল পয়েন্ট বের করা যায়নি। অনুগ্রহ করে লেকচার নোটসে নিজের নোট যোগ করুন।`
        : `No published lesson summary is available for "${context.lessonTitle}" to extract takeaways from yet.`
      : isBangla
        ? `**"${sheet.lessonTitle}" পাঠের মূল পয়েন্ট:**\n\n` +
          `${sheet.takeaways.map((t) => `• ${t}`).join('\n')}\n\n` +
          `**কোর্স:** ${sheet.practicalFormula}\n\n` +
          `**অ্যাকশন স্টেপ:** ${sheet.actionItem}`
        : `**"${sheet.lessonTitle}" Key Takeaways:**\n\n` +
          `${sheet.takeaways.map((t) => `• ${t}`).join('\n')}\n\n` +
          `**Course:** ${sheet.practicalFormula}\n\n` +
          `**Next Step:** ${sheet.actionItem}`;

    const cheatMsg: TutorMessage = {
      id: `cheat-${Date.now()}`,
      role: 'assistant',
      content,
      timestamp: Date.now(),
    };
    const finalHistory = [...messages, cheatMsg];
    setMessages(finalHistory);
    AiTutorService.saveHistory(context.lessonId, finalHistory);
    scheduleScrollToEnd();
  };

  const handleDiagnosticQuiz = async () => {
    if (isThinking) return;
    triggerHaptic('medium');
    setIsThinking(true);
    try {
      const quiz = await AiAssessmentService.generateDiagnosticQuiz(context, isBangla, {
        currentLesson,
        course,
      });
      const quizContent =
        quiz.length === 0
          ? isBangla
            ? `"${context.lessonTitle}" পাঠের জন্য কোনো অনুশীলন কুইজ এখনো যুক্ত করা হয়নি।`
            : `No practice quiz questions are available for "${context.lessonTitle}" yet.`
          : isBangla
            ? `**"${context.lessonTitle}" অনুশীলন কুইজ (${quiz.length}টি প্রশ্ন):**\n\n` +
              quiz
                .map(
                  (q, i) =>
                    `**প্রশ্ন ${i + 1}: ${q.question}**\n` +
                    q.options
                      .map((opt, oi) => `  ${String.fromCharCode(65 + oi)}) ${opt}`)
                      .join('\n') +
                    `\n*সঠিক উত্তর:* ${String.fromCharCode(65 + q.correctIndex)}) ${q.options[q.correctIndex]}\n*ব্যাখ্যা:* ${q.explanation}`
                )
                .join('\n\n')
            : `**"${context.lessonTitle}" Practice Quiz (${quiz.length} Questions):**\n\n` +
              quiz
                .map(
                  (q, i) =>
                    `**Question ${i + 1}: ${q.question}**\n` +
                    q.options
                      .map((opt, oi) => `  ${String.fromCharCode(65 + oi)}) ${opt}`)
                      .join('\n') +
                    `\n*Answer:* ${String.fromCharCode(65 + q.correctIndex)}) ${q.options[q.correctIndex]}\n*Rationale:* ${q.explanation}`
                )
                .join('\n\n');

      const quizMsg: TutorMessage = {
        id: `quiz-${Date.now()}`,
        role: 'assistant',
        content: quizContent,
        timestamp: Date.now(),
      };
      const finalHistory = [...messages, quizMsg];
      setMessages(finalHistory);
      AiTutorService.saveHistory(context.lessonId, finalHistory);
    } catch {
    } finally {
      setIsThinking(false);
      scheduleScrollToEnd();
    }
  };

  const handleClearHistory = () => {
    if (messages.length === 0) return;
    triggerHaptic('warning');
    Alert.alert(
      isBangla ? 'চ্যাট হিস্ট্রি মুছবেন?' : 'Clear Chat History?',
      isBangla
        ? 'এই লেকচারের সকল প্রশ্নোত্তর মুছে যাবে।'
        : 'This will remove all study messages for this lesson.',
      [
        { text: isBangla ? 'বাতিল' : 'Cancel', style: 'cancel' },
        {
          text: isBangla ? 'মুছে ফেলুন' : 'Clear Chat',
          style: 'destructive',
          onPress: () => {
            AiTutorService.clearHistory(context.lessonId);
            setMessages([]);
          },
        },
      ]
    );
  };

  const QUICK_PROMPTS = isBangla
    ? [
        { label: 'সহজ বাংলায় মূল বিষয়', query: 'সহজ বাংলায় এই লেকচারের মূল বিষয় বুঝিয়ে বলুন।' },
        { label: '৩টি পয়েন্টে সামারি', query: '৩টি পয়েন্টে এই লেকচার সামারি করুন।' },
        { label: 'বাস্তব কর্মক্ষেত্রে প্রয়োগ', query: 'বাস্তব কর্মক্ষেত্রে এটি কিভাবে প্রয়োগ করব?' },
        { label: 'অনুশীলন প্রশ্ন', query: 'এই লেকচার থেকে গুরুত্বপূর্ণ কুইজ বা প্রশ্ন কী?' },
      ]
    : [
        {
          label: 'Explain Simply',
          query: 'Explain the core concept of this lecture in simple terms.',
        },
        { label: '3-Point Summary', query: 'Summarize this lesson in 3 actionable bullet points.' },
        {
          label: 'Workplace Application',
          query: 'How do I apply this concept in real executive workplace scenarios?',
        },
        {
          label: 'Practice Quiz',
          query: 'Give me a key self-assessment question based on this lecture.',
        },
      ];

  const { sheetAnimatedStyle, panGesture, handleBackOrDismiss } = useBottomSheetDismiss({
    visible,
    onDismiss: onClose,
    canGoBack: showByokPanel,
    onBack: () => setShowByokPanel(false),
  });

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={() => {
        handleBackOrDismiss();
      }}
    >
      <GestureHandlerRootView style={{ flex: 1 }}>
        <KeyboardAvoidingView
          style={styles.modalOverlay}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 20}
        >
          <BottomDrawerBackdrop onPress={onClose} accessibilityLabel="Minimize study assistant" />
          <Reanimated.View
            style={[
              styles.modalCard,
              {
                backgroundColor: colors.surfaceCard,
                borderColor: colors.border,
                flex: 1,
                height: '100%',
                maxHeight: '100%',
                borderTopLeftRadius: 0,
                borderTopRightRadius: 0,
                paddingTop: Math.max(insets.top, 12),
                paddingBottom: Math.max(insets.bottom, 12),
              },
              sheetAnimatedStyle,
            ]}
          >
            <BottomDrawerGrabHandle
              panGesture={panGesture}
              onPress={onClose}
              accessibilityLabel="Swipe down or tap to minimize study assistant"
            />

            {/* Header */}
            <View style={styles.modalHeader}>
              <View style={styles.headerLeft}>
                {showByokPanel ? (
                  <BottomDrawerLeftAction
                    canGoBack={true}
                    onBack={() => setShowByokPanel(false)}
                    backLabel={isBangla ? 'চ্যাটে ফিরুন' : 'Back to chat'}
                  />
                ) : null}
                <View style={{ paddingRight: 4, alignItems: 'center', justifyContent: 'center' }}>
                  <Ionicons name="sparkles" size={20} color="#E34234" />
                </View>
                <View style={styles.headerTitleWrap}>
                  <View style={styles.headerBadgeRow}>
                    <Text style={[styles.botName, { color: colors.text }]}>
                      {isBangla ? 'স্কিল অ্যাসিস্ট্যান্ট' : 'Skill Assistant'}
                    </Text>
                    <View
                      testID="ai-tutor-status-badge"
                      style={[
                        styles.aiBadge,
                        {
                          backgroundColor: isNanoOfflineReady
                            ? 'rgba(16, 185, 129, 0.16)'
                            : 'rgba(100, 116, 139, 0.16)',
                        },
                      ]}
                    >
                      <Ionicons
                        name={isNanoOfflineReady ? 'flash' : 'information-circle-outline'}
                        size={10}
                        color={isNanoOfflineReady ? '#059669' : colors.textMuted}
                        style={{ marginRight: 3 }}
                      />
                      <Text
                        style={[
                          styles.aiBadgeText,
                          { color: isNanoOfflineReady ? '#059669' : colors.textMuted },
                        ]}
                        numberOfLines={1}
                        ellipsizeMode="tail"
                      >
                        {nanoStatus}
                      </Text>
                    </View>
                  </View>
                  <Text style={[styles.lessonSub, { color: colors.textMuted }]} numberOfLines={1}>
                    {context.lessonTitle}
                  </Text>
                </View>
              </View>

              <View style={styles.headerRight}>
                <TouchableOpacity
                  onPress={() => {
                    triggerHaptic('light');
                    setByokError(null);
                    setShowByokPanel((prev) => !prev);
                  }}
                  style={styles.headerActionBtn}
                  accessibilityRole="button"
                  accessibilityLabel={isBangla ? 'নিজস্ব API কী সেটিংস' : 'Configure own API key'}
                  hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
                >
                  <Ionicons
                    name={byokConfig ? 'key' : 'key-outline'}
                    size={18}
                    color={byokConfig ? '#059669' : colors.textMuted}
                  />
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={handleClearHistory}
                  style={styles.headerActionBtn}
                  accessibilityRole="button"
                  accessibilityLabel="Clear chat"
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                >
                  <Ionicons name="trash-outline" size={18} color={colors.textMuted} />
                </TouchableOpacity>
                <BottomDrawerLeftAction
                  onMinimize={onClose}
                  minimizeLabel={isBangla ? 'মিনিমাইজ করুন' : 'Minimize tutor'}
                />
                <TouchableOpacity
                  onPress={onClose}
                  style={styles.headerActionBtn}
                  accessibilityRole="button"
                  accessibilityLabel="Close tutor"
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                >
                  <Ionicons name="close" size={22} color={colors.text} />
                </TouchableOpacity>
              </View>
            </View>

            {showByokPanel && (
              <View
                style={[
                  styles.byokPanel,
                  { backgroundColor: colors.surfaceSubtle, borderColor: colors.border },
                ]}
              >
                <View style={styles.byokHeaderRow}>
                  <Text style={[styles.byokTitle, { color: colors.text }]}>
                    {isBangla ? 'নিজস্ব AI API কী (BYOK)' : 'Bring Your Own API Key (BYOK)'}
                  </Text>
                  {byokKeyInput.trim().length >= 3 && (
                    <Text style={styles.byokDetectedText}>
                      {(() => {
                        const guessed =
                          selectedProvider !== 'auto'
                            ? selectedProvider
                            : detectProviderFromKey(byokKeyInput);
                        return guessed
                          ? `${isBangla ? 'সনাক্ত:' : 'Detected:'} ${ByokAiService.getProviderLabel(guessed)}`
                          : isBangla
                            ? 'অটো-ডিটেক্ট'
                            : 'Auto-detect';
                      })()}
                    </Text>
                  )}
                </View>

                {byokConfigs.length > 0 && (
                  <View style={{ gap: 6, marginBottom: 8 }}>
                    {byokConfigs.map((cfg, idx) => (
                      <View
                        key={cfg.provider}
                        style={[
                          styles.byokActiveCard,
                          {
                            backgroundColor: colors.surfaceCard,
                            borderColor: colors.border,
                            marginBottom: 0,
                          },
                        ]}
                      >
                        <View style={{ flex: 1 }}>
                          <Text
                            style={[styles.byokActiveLabel, { color: colors.text }]}
                            numberOfLines={1}
                          >
                            {cfg.providerLabel} • {cfg.model}
                            {idx === 0 && byokConfigs.length > 1
                              ? isBangla
                                ? ' (প্রধান)'
                                : ' (Primary)'
                              : ''}
                          </Text>
                          <Text style={[styles.byokMaskedText, { color: colors.textMuted }]}>
                            {cfg.maskedKey}
                            {idx > 0
                              ? isBangla
                                ? ' • ব্যাকআপ অটো-ফলব্যাক'
                                : ' • Auto-fallback backup'
                              : ''}
                          </Text>
                        </View>
                        <TouchableOpacity
                          style={styles.byokRemoveBtn}
                          onPress={async () => {
                            triggerHaptic('light');
                            const remaining = await ByokAiService.removeKey(cfg.provider);
                            setByokConfigs(remaining);
                            const nextPrimary = remaining[0] || null;
                            if (nextPrimary) {
                              setIsNanoOfflineReady(true);
                              setNanoStatus(
                                remaining.length > 1
                                  ? `${nextPrimary.providerLabel} +${remaining.length - 1}`
                                  : `${nextPrimary.providerLabel} • ${nextPrimary.model}`
                              );
                            } else {
                              const status = await AiTutorService.getExecutionStatus();
                              const ready = Boolean(status.isAvailable);
                              setIsNanoOfflineReady(ready);
                              setNanoStatus(
                                ready
                                  ? 'Gemini Nano (On-Device)'
                                  : isBangla
                                    ? 'স্টাডি সহায়ক (AI অনুপলব্ধ)'
                                    : 'Skill Assistant (AI Unavailable)'
                              );
                            }
                          }}
                          accessibilityRole="button"
                          accessibilityLabel={`Remove ${cfg.providerLabel} API key`}
                        >
                          <Text style={styles.byokRemoveText}>{isBangla ? 'মুছুন' : 'Remove'}</Text>
                        </TouchableOpacity>
                      </View>
                    ))}
                  </View>
                )}

                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.byokProviderRow}
                >
                  {[
                    { id: 'auto' as const, label: isBangla ? 'অটো' : 'Auto' },
                    ...BYOK_PROVIDER_OPTIONS.map((p) => ({ id: p.id, label: p.shortLabel })),
                  ].map((item) => {
                    const active = selectedProvider === item.id;
                    return (
                      <TouchableOpacity
                        key={item.id}
                        style={[
                          styles.byokProviderChip,
                          {
                            backgroundColor: active ? '#102F53' : colors.surfaceCard,
                            borderColor: active ? '#102F53' : colors.border,
                          },
                        ]}
                        onPress={() => {
                          triggerHaptic('selection');
                          setSelectedProvider(item.id);
                        }}
                        accessibilityRole="button"
                        accessibilityState={{ selected: active }}
                        accessibilityLabel={`Select ${item.label} AI provider`}
                      >
                        <Text
                          style={[
                            styles.byokProviderChipText,
                            { color: active ? '#FFFFFF' : colors.text },
                          ]}
                        >
                          {item.label}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </ScrollView>

                <View
                  style={[
                    styles.byokInputWrap,
                    { backgroundColor: colors.surfaceCard, borderColor: colors.border },
                  ]}
                >
                  <TextInput
                    accessibilityLabel="AI provider API key"
                    style={[styles.byokInput, { color: colors.text }]}
                    placeholder="AIza..., sk-ant-..., sk-..., gsk_..."
                    placeholderTextColor={colors.textLight}
                    value={byokKeyInput}
                    onChangeText={(t) => {
                      setByokKeyInput(t);
                      if (byokError) setByokError(null);
                    }}
                    secureTextEntry={!showByokKey}
                    autoCapitalize="none"
                    autoCorrect={false}
                  />
                  <TouchableOpacity
                    onPress={() => setShowByokKey((v) => !v)}
                    style={styles.byokEyeBtn}
                    accessibilityRole="button"
                    accessibilityLabel={showByokKey ? 'Hide API key' : 'Show API key'}
                  >
                    <Ionicons
                      name={showByokKey ? 'eye-off-outline' : 'eye-outline'}
                      size={18}
                      color={colors.textMuted}
                    />
                  </TouchableOpacity>
                </View>

                {byokError ? <Text style={styles.byokErrorText}>{byokError}</Text> : null}

                <TouchableOpacity
                  style={[styles.byokSaveBtn, isSavingByok && { opacity: 0.7 }]}
                  disabled={isSavingByok || !byokKeyInput.trim()}
                  onPress={async () => {
                    setIsSavingByok(true);
                    setByokError(null);
                    try {
                      const saved = await ByokAiService.detectAndSaveKey(
                        byokKeyInput,
                        selectedProvider
                      );
                      const updatedConfigs = await ByokAiService.getConfigs();
                      triggerHaptic('success');
                      setByokConfigs(updatedConfigs);
                      setIsNanoOfflineReady(true);
                      setNanoStatus(
                        updatedConfigs.length > 1
                          ? `${saved.providerLabel} +${updatedConfigs.length - 1}`
                          : `${saved.providerLabel} • ${saved.model}`
                      );
                      setByokKeyInput('');
                      setShowByokPanel(false);
                    } catch (err: any) {
                      triggerHaptic('error');
                      setByokError(err?.message || 'Failed to verify API key.');
                    } finally {
                      setIsSavingByok(false);
                    }
                  }}
                  accessibilityRole="button"
                  accessibilityLabel={isBangla ? 'যাচাই ও সংরক্ষণ করুন' : 'Verify and save API key'}
                >
                  {isSavingByok ? (
                    <ActivityIndicator size="small" color="#FFFFFF" />
                  ) : (
                    <Text style={styles.byokSaveBtnText}>
                      {isBangla ? 'মডেল সনাক্ত ও সংরক্ষণ করুন' : 'Auto-Detect Model & Save Key'}
                    </Text>
                  )}
                </TouchableOpacity>
              </View>
            )}

            {/* Quick Prompt Suggestions */}
            <ScrollView
              horizontal
              style={styles.quickPromptBar}
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.quickPromptScroll}
            >
              {/* On-Device Gemini Nano Quick Summarize Button */}
              <TouchableOpacity
                style={[
                  styles.quickPromptPill,
                  {
                    backgroundColor: isDark ? colors.surfaceSubtle : '#F5F7FA',
                    borderColor: isDark ? colors.border : '#E2E8F0',
                  },
                ]}
                onPress={handleSummarizeLecture}
                activeOpacity={0.75}
                accessibilityRole="button"
                accessibilityLabel={
                  isBangla ? 'অন-ডিভাইস লেকচার সামারি' : 'On-Device Lecture Summary'
                }
              >
                <Ionicons name="sparkles" size={12} color="#E34234" />
                <Text
                  style={[
                    styles.quickPromptText,
                    { color: isDark ? colors.text : '#102F53', fontWeight: '700' },
                  ]}
                >
                  {isBangla ? 'লেকচার সামারি' : 'Summarize'}
                </Text>
              </TouchableOpacity>

              {/* AI Executive Cheat-Sheet Button */}
              <TouchableOpacity
                style={[
                  styles.quickPromptPill,
                  {
                    backgroundColor: isDark ? colors.surfaceSubtle : '#F5F7FA',
                    borderColor: isDark ? colors.border : '#E2E8F0',
                  },
                ]}
                onPress={handleGenerateCheatSheet}
                activeOpacity={0.75}
                accessibilityRole="button"
                accessibilityLabel={isBangla ? 'লেকচার চিটশিট' : 'Lecture Cheat-Sheet'}
              >
                <Ionicons name="document-text" size={12} color={isDark ? '#93C5FD' : '#102F53'} />
                <Text
                  style={[
                    styles.quickPromptText,
                    { color: isDark ? colors.text : '#102F53', fontWeight: '700' },
                  ]}
                >
                  {isBangla ? 'চিটশিট' : 'Cheat-Sheet'}
                </Text>
              </TouchableOpacity>

              {/* AI Diagnostic Comprehension Quiz Button */}
              <TouchableOpacity
                style={[
                  styles.quickPromptPill,
                  {
                    backgroundColor: isDark ? colors.surfaceSubtle : '#F5F7FA',
                    borderColor: isDark ? colors.border : '#E2E8F0',
                  },
                ]}
                onPress={handleDiagnosticQuiz}
                activeOpacity={0.75}
                accessibilityRole="button"
                accessibilityLabel={isBangla ? 'ডায়াগনস্টিক কুইজ' : 'Diagnostic Quiz'}
              >
                <Ionicons name="help-circle" size={12} color="#E34234" />
                <Text
                  style={[
                    styles.quickPromptText,
                    { color: isDark ? '#C4B5FD' : '#7C3AED', fontWeight: '700' },
                  ]}
                >
                  {isBangla ? 'টেস্ট কুইজ' : 'Quick Quiz'}
                </Text>
              </TouchableOpacity>

              {/* Practice Coach / Roleplay Button */}
              <TouchableOpacity
                style={[
                  styles.quickPromptPill,
                  {
                    backgroundColor: isDark ? colors.surfaceSubtle : '#FFF7ED',
                    borderColor: isDark ? colors.border : '#FED7AA',
                  },
                ]}
                onPress={() =>
                  handleSendMessage(
                    isBangla
                      ? `"${context.lessonTitle}" লেকচারের ওপর ভিত্তি করে আমাকে ১টি বাস্তবভিত্তিক বা ইন্টারভিউ প্রশ্ন করুন। আমার উত্তর দেওয়ার পর ফিডব্যাক দিন।`
                      : `Act as a practical coach for "${context.lessonTitle}". Ask me 1 realistic scenario or interview question based on this lesson, wait for my answer, and then give concise feedback.`
                  )
                }
                activeOpacity={0.75}
                accessibilityRole="button"
                accessibilityLabel={isBangla ? 'প্র্যাকটিস কোচ' : 'Practice Coach'}
              >
                <Ionicons name="chatbubbles" size={12} color={isDark ? '#FDBA74' : '#EA580C'} />
                <Text
                  style={[
                    styles.quickPromptText,
                    { color: isDark ? '#FDBA74' : '#EA580C', fontWeight: '700' },
                  ]}
                >
                  {isBangla ? 'প্র্যাকটিস কোচ' : 'Practice Coach'}
                </Text>
              </TouchableOpacity>

              {isNanoOfflineReady &&
                QUICK_PROMPTS.map((p, idx) => (
                  <TouchableOpacity
                    key={idx}
                    style={[
                      styles.quickPromptPill,
                      {
                        backgroundColor: isDark ? '#1E293B' : '#EFF6FF',
                        borderColor: isDark ? '#334155' : '#BFDBFE',
                      },
                    ]}
                    onPress={() => handleSendMessage(p.query)}
                    activeOpacity={0.75}
                    accessibilityRole="button"
                    accessibilityLabel={p.label}
                  >
                    <Ionicons name="flash-outline" size={12} color={colors.primary} />
                    <Text style={[styles.quickPromptText, { color: colors.primary }]}>
                      {p.label}
                    </Text>
                  </TouchableOpacity>
                ))}
            </ScrollView>

            {/* Message Thread */}
            <ScrollView
              ref={scrollRef}
              style={styles.messagesScroll}
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={styles.messagesContent}
              showsVerticalScrollIndicator={false}
            >
              {messages.map((m) => {
                const isUser = m.role === 'user';
                return (
                  <View
                    key={m.id}
                    style={[
                      styles.messageRow,
                      isUser ? styles.messageRowUser : styles.messageRowBot,
                    ]}
                  >
                    {!isUser && (
                      <Ionicons
                        name="sparkles"
                        size={16}
                        color="#E34234"
                        style={{ marginTop: 4, marginRight: 2 }}
                      />
                    )}
                    <View
                      style={[
                        styles.bubble,
                        isUser
                          ? [styles.bubbleUser, { backgroundColor: colors.primary }]
                          : [
                              styles.bubbleBot,
                              {
                                backgroundColor: isDark ? '#1E293B' : '#F8FAFC',
                                borderColor: colors.border,
                              },
                            ],
                      ]}
                    >
                      {isUser ? (
                        <Text style={[styles.messageText, { color: colors.onPrimary }]} selectable>
                          {m.content}
                        </Text>
                      ) : (
                        <View style={{ gap: 8 }}>
                          <RichMarkdownText
                            content={m.content}
                            textColor={colors.text}
                            mutedColor={colors.textMuted}
                            isDark={isDark}
                            onCopyCode={handleCopyOrShareReply}
                          />
                          {m.id !== streamingMessageId &&
                            !m.id.startsWith('welcome') &&
                            m.content.length > 0 && (
                              <View
                                style={{
                                  flexDirection: 'row',
                                  alignItems: 'center',
                                  gap: 8,
                                  marginTop: 2,
                                }}
                              >
                                <TouchableOpacity
                                  onPress={() => handleSaveReplyToNotes(m.content)}
                                  style={{
                                    flexDirection: 'row',
                                    alignItems: 'center',
                                    gap: 4,
                                    paddingHorizontal: 8,
                                    paddingVertical: 4,
                                    borderRadius: 8,
                                    backgroundColor: isDark ? 'rgba(255,255,255,0.08)' : '#F1F5F9',
                                  }}
                                  accessibilityRole="button"
                                  accessibilityLabel={
                                    isBangla ? 'নোটসে সেভ করুন' : 'Save reply to notes'
                                  }
                                >
                                  <Ionicons
                                    name="bookmark-outline"
                                    size={12}
                                    color={colors.primary}
                                  />
                                  <Text
                                    style={{ fontSize: 11, fontWeight: '600', color: colors.text }}
                                  >
                                    {isBangla ? 'নোটস' : 'Save Note'}
                                  </Text>
                                </TouchableOpacity>
                                <TouchableOpacity
                                  onPress={() => handleCopyOrShareReply(m.content)}
                                  style={{
                                    flexDirection: 'row',
                                    alignItems: 'center',
                                    gap: 4,
                                    paddingHorizontal: 8,
                                    paddingVertical: 4,
                                    borderRadius: 8,
                                    backgroundColor: isDark ? 'rgba(255,255,255,0.08)' : '#F1F5F9',
                                  }}
                                  accessibilityRole="button"
                                  accessibilityLabel={isBangla ? 'উত্তর কপি করুন' : 'Copy reply'}
                                >
                                  <Ionicons
                                    name="copy-outline"
                                    size={12}
                                    color={colors.textMuted}
                                  />
                                  <Text
                                    style={{
                                      fontSize: 11,
                                      fontWeight: '600',
                                      color: colors.textMuted,
                                    }}
                                  >
                                    {isBangla ? 'কপি' : 'Copy'}
                                  </Text>
                                </TouchableOpacity>
                              </View>
                            )}
                        </View>
                      )}
                    </View>
                  </View>
                );
              })}

              {isThinking && (
                <View style={[styles.messageRow, styles.messageRowBot]}>
                  <Ionicons
                    name="sparkles"
                    size={16}
                    color="#E34234"
                    style={{ marginTop: 4, marginRight: 2 }}
                  />
                  <View
                    style={[
                      styles.bubble,
                      styles.bubbleBot,
                      {
                        backgroundColor: isDark ? '#1E293B' : '#F8FAFC',
                        borderColor: colors.border,
                        flexDirection: 'row',
                        alignItems: 'center',
                        gap: 8,
                      },
                    ]}
                  >
                    <ActivityIndicator size="small" color="#E34234" />
                    <Text style={[styles.thinkingText, { color: colors.textMuted }]}>
                      {isBangla ? 'SkillBot বিশ্লেষণ করছে…' : 'SkillBot is thinking…'}
                    </Text>
                  </View>
                </View>
              )}
            </ScrollView>

            {/* Smart Reply Suggestions (Powered by Gemini Nano) */}
            {smartReplies.length > 0 && !isThinking && (
              <View style={styles.smartRepliesContainer}>
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.smartRepliesScroll}
                >
                  {smartReplies.map((reply, idx) => (
                    <TouchableOpacity
                      key={idx}
                      style={[
                        styles.smartReplyChip,
                        {
                          backgroundColor: isDark ? '#1E293B' : '#F1F5F9',
                          borderColor: isDark ? '#334155' : '#CBD5E1',
                        },
                      ]}
                      onPress={() => handleSendMessage(reply)}
                      activeOpacity={0.75}
                      accessibilityRole="button"
                      accessibilityLabel={reply}
                    >
                      <Ionicons
                        name="chatbubble-ellipses-outline"
                        size={11}
                        color={colors.primary}
                      />
                      <Text style={[styles.smartReplyText, { color: colors.text }]}>{reply}</Text>
                    </TouchableOpacity>
                  ))}
                </ScrollView>
              </View>
            )}

            {/* Input Bar */}
            <View
              style={[
                styles.inputBar,
                { borderTopColor: colors.border, paddingBottom: Math.max(12, insets.bottom) },
              ]}
            >
              <TextInput
                accessibilityLabel="Ask Skill Assistant a question"
                style={[
                  styles.textInput,
                  {
                    backgroundColor: colors.surfaceSubtle,
                    borderColor: colors.border,
                    color: colors.text,
                  },
                ]}
                placeholder={
                  isBangla
                    ? 'এই লেকচার নিয়ে যেকোনো প্রশ্ন লিখুন…'
                    : 'Ask any question about this lecture…'
                }
                placeholderTextColor={colors.textMuted}
                value={inputText}
                onChangeText={setInputText}
                onSubmitEditing={() => handleSendMessage()}
                returnKeyType="send"
                multiline
                maxLength={400}
              />
              {isThinking || streamingMessageId !== null ? (
                <TouchableOpacity
                  style={[styles.sendBtn, { backgroundColor: '#E34234' }]}
                  onPress={stopStreaming}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  accessibilityRole="button"
                  accessibilityLabel={isBangla ? 'উত্তর থামান' : 'Stop generating'}
                >
                  <Ionicons name="stop" size={16} color="#FFFFFF" />
                </TouchableOpacity>
              ) : (
                <TouchableOpacity
                  style={[
                    styles.sendBtn,
                    {
                      backgroundColor: inputText.trim() ? colors.primary : colors.surfaceSubtle,
                      opacity: inputText.trim() ? 1 : 0.6,
                    },
                  ]}
                  onPress={() => handleSendMessage()}
                  disabled={!inputText.trim()}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  accessibilityRole="button"
                  accessibilityLabel="Send question"
                >
                  <Ionicons
                    name="send"
                    size={16}
                    color={inputText.trim() ? colors.onPrimary : colors.textMuted}
                  />
                </TouchableOpacity>
              )}
            </View>
          </Reanimated.View>
        </KeyboardAvoidingView>
      </GestureHandlerRootView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.6)',
    justifyContent: 'flex-end',
  },
  modalCard: {
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    borderTopWidth: 1,
    borderLeftWidth: 1,
    borderRightWidth: 1,
    height: '82%',
    display: 'flex',
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 6,
    paddingBottom: 10,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
    minWidth: 0,
    marginRight: 8,
  },
  botIconCircle: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitleWrap: {
    flex: 1,
    minWidth: 0,
  },
  headerBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
  },
  botName: {
    fontSize: 15,
    fontWeight: '800',
  },
  aiBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#E34234',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
    flexShrink: 1,
    maxWidth: '100%',
  },
  aiBadgeText: {
    color: '#FFFFFF',
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 0.5,
    flexShrink: 1,
  },
  lessonSub: {
    fontSize: 11,
    marginTop: 2,
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  headerActionBtn: {
    minWidth: MIN_TOUCH_TARGET,
    minHeight: MIN_TOUCH_TARGET,
    alignItems: 'center',
    justifyContent: 'center',
  },
  byokPanel: {
    marginHorizontal: 16,
    marginBottom: 8,
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    gap: 8,
  },
  byokHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  byokTitle: {
    fontSize: 13,
    fontWeight: '800',
  },
  byokDetectedText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#059669',
  },
  byokActiveCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 10,
    borderRadius: 10,
    borderWidth: 1,
  },
  byokActiveLabel: {
    fontSize: 12,
    fontWeight: '700',
  },
  byokMaskedText: {
    fontSize: 11,
    marginTop: 2,
  },
  byokRemoveBtn: {
    paddingHorizontal: 10,
    minHeight: MIN_TOUCH_TARGET,
    justifyContent: 'center',
  },
  byokRemoveText: {
    color: '#E34234',
    fontSize: 12,
    fontWeight: '700',
  },
  byokProviderRow: {
    gap: 6,
    paddingVertical: 2,
  },
  byokProviderChip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    minHeight: 34,
    borderRadius: 16,
    borderWidth: 1,
    justifyContent: 'center',
  },
  byokProviderChipText: {
    fontSize: 11,
    fontWeight: '700',
  },
  byokInputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 10,
    paddingLeft: 10,
  },
  byokInput: {
    flex: 1,
    fontSize: 12.5,
    minHeight: MIN_TOUCH_TARGET,
  },
  byokEyeBtn: {
    width: MIN_TOUCH_TARGET,
    height: MIN_TOUCH_TARGET,
    alignItems: 'center',
    justifyContent: 'center',
  },
  byokErrorText: {
    color: '#E34234',
    fontSize: 11.5,
    fontWeight: '600',
  },
  byokSaveBtn: {
    backgroundColor: '#E34234',
    minHeight: MIN_TOUCH_TARGET,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 14,
  },
  byokSaveBtnText: {
    color: '#FFFFFF',
    fontSize: 12.5,
    fontWeight: '800',
  },
  quickPromptBar: {
    flexGrow: 0,
    flexShrink: 0,
  },
  quickPromptScroll: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    gap: 8,
    alignItems: 'center',
  },
  quickPromptPill: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 18,
    borderWidth: 1,
  },
  quickPromptText: {
    fontSize: 11.5,
    fontWeight: '700',
  },
  messagesScroll: {
    flex: 1,
    paddingHorizontal: 16,
  },
  messagesContent: {
    paddingTop: 14,
    paddingBottom: 14,
    gap: 12,
  },
  messageRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
  },
  messageRowUser: {
    justifyContent: 'flex-end',
  },
  messageRowBot: {
    justifyContent: 'flex-start',
  },
  botAvatarCircle: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: '#102F53',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4,
  },
  bubble: {
    maxWidth: '82%',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 14,
  },
  bubbleUser: {
    borderBottomRightRadius: 2,
  },
  bubbleBot: {
    borderBottomLeftRadius: 2,
    borderWidth: 1,
  },
  messageText: {
    fontSize: 13,
    lineHeight: 18,
  },
  thinkingText: {
    fontSize: 12,
    fontStyle: 'italic',
  },
  inputBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderTopWidth: 1,
  },
  textInput: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 20,
    paddingHorizontal: 14,
    paddingVertical: 8,
    fontSize: 13,
    maxHeight: 80,
  },
  sendBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  smartRepliesContainer: {
    paddingVertical: 6,
    paddingHorizontal: 12,
  },
  smartRepliesScroll: {
    gap: 8,
    alignItems: 'center',
  },
  smartReplyChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 14,
    borderWidth: 1,
  },
  smartReplyText: {
    fontSize: 11,
    fontWeight: '600',
  },
});
