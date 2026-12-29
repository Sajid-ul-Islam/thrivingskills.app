import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  Animated,
  KeyboardAvoidingView,
  Platform,
  Keyboard,
} from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useTheme } from '../../context/ThemeContext';
import { triggerHaptic } from '../../utils/haptics';
import { MIN_TOUCH_TARGET } from '../../theme/typography';
import { shape } from '../../theme/shapes';
import { useBottomSheetDismiss } from '../../hooks/useBottomSheetDismiss';
import { useReducedMotion } from '../../hooks/useReducedMotion';
import { MOTION_DURATION, MOTION_EASING, MOTION_SPRING } from '../../theme/motion';
import {
  BottomDrawerBackdrop,
  BottomDrawerGrabHandle,
  BottomDrawerLeftAction,
} from '../common/BottomDrawerControls';

import Reanimated from 'react-native-reanimated';
interface QuickNoteBottomSheetProps {
  visible: boolean;
  timestamp: string;
  lessonTitle: string;
  onSaveNote: (text: string, timestamp: string) => void;
  onClose: () => void;
}

export const QuickNoteBottomSheet: React.FC<QuickNoteBottomSheetProps> = ({
  visible,
  timestamp,
  lessonTitle,
  onSaveNote,
  onClose,
}) => {
  const { colors, isDark } = useTheme();
  const reduceMotion = useReducedMotion();
  const [noteText, setNoteText] = useState<string>('');
  const [modalRendered, setModalRendered] = useState(visible);
  const slideAnim = useRef(new Animated.Value(340)).current;
  const fadeAnim = useRef(new Animated.Value(0)).current;

  const handleMinimize = () => {
    Keyboard.dismiss();
    onClose();
  };

  const handleDiscardAndClose = () => {
    Keyboard.dismiss();
    setNoteText('');
    onClose();
  };

  const { sheetAnimatedStyle, panGesture } = useBottomSheetDismiss({
    visible,
    onDismiss: handleMinimize,
    registerBackHandler: true,
  });

  useEffect(() => {
    if (visible) {
      setModalRendered(true);
      if (reduceMotion) {
        slideAnim.setValue(0);
        Animated.timing(fadeAnim, {
          toValue: 1,
          duration: MOTION_DURATION.micro,
          easing: MOTION_EASING.out,
          useNativeDriver: true,
        }).start();
      } else {
        Animated.parallel([
          Animated.spring(slideAnim, {
            toValue: 0,
            ...MOTION_SPRING.sheet,
          }),
          Animated.timing(fadeAnim, {
            toValue: 1,
            duration: MOTION_DURATION.sheetExit,
            easing: MOTION_EASING.out,
            useNativeDriver: true,
          }),
        ]).start();
      }
    } else if (reduceMotion) {
      Animated.timing(fadeAnim, {
        toValue: 0,
        duration: MOTION_DURATION.micro,
        easing: MOTION_EASING.out,
        useNativeDriver: true,
      }).start(() => {
        setModalRendered(false);
      });
    } else {
      Animated.parallel([
        Animated.timing(slideAnim, {
          toValue: 340,
          duration: MOTION_DURATION.sheetExit,
          easing: MOTION_EASING.out,
          useNativeDriver: true,
        }),
        Animated.timing(fadeAnim, {
          toValue: 0,
          duration: MOTION_DURATION.sheetExit,
          easing: MOTION_EASING.out,
          useNativeDriver: true,
        }),
      ]).start(() => {
        setModalRendered(false);
      });
    }
  }, [visible, reduceMotion, slideAnim, fadeAnim]);

  if (!modalRendered) return null;

  const handleSave = () => {
    if (!noteText.trim()) return;
    triggerHaptic('medium');
    onSaveNote(noteText.trim(), timestamp);
    setNoteText('');
    onClose();
  };

  const quickTags: {
    label: string;
    insert: string;
    icon: React.ComponentProps<typeof Ionicons>['name'];
  }[] = [
    { label: 'Key Concept', insert: '[Key Concept]', icon: 'bookmark-outline' },
    { label: 'Insight', insert: '[Insight]', icon: 'bulb-outline' },
    { label: 'Review Later', insert: '[Review Later]', icon: 'help-circle-outline' },
    { label: 'Workflow', insert: '[Workflow]', icon: 'git-branch-outline' },
  ];

  const addTag = (tagInsert: string) => {
    triggerHaptic('light');
    setNoteText((prev) => (prev ? `${prev} ${tagInsert}` : tagInsert));
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      keyboardVerticalOffset={0}
      style={styles.sheetOverlay}
      pointerEvents="box-none"
    >
      <BottomDrawerBackdrop onPress={handleMinimize} accessibilityLabel="Minimize quick note" />

      <Reanimated.View style={sheetAnimatedStyle}>
        <Animated.View
          style={[
            styles.container,
            {
              backgroundColor: isDark ? colors.surfaceCard : '#FFFFFF',
              borderColor: colors.border,
              opacity: fadeAnim,
              transform: [{ translateY: slideAnim }],
            },
          ]}
        >
          <BottomDrawerGrabHandle
            panGesture={panGesture}
            onPress={handleMinimize}
            accessibilityLabel="Swipe down or tap to minimize note editor"
          />

          {/* Top Header */}
          <View style={[styles.headerRow, { borderBottomColor: colors.border }]}>
            <View style={styles.headerLeft}>
              <View style={styles.iconCircle}>
                <Ionicons name="create-outline" size={18} color="#FFFFFF" />
              </View>
              <View style={styles.titleCol}>
                <View style={styles.titleTagRow}>
                  <Text style={[styles.headerTitle, { color: colors.text }]}>Add Study Note</Text>
                  <View style={styles.timestampBadge}>
                    <Ionicons name="time" size={12} color="#E34234" />
                    <Text style={styles.timestampText}>{timestamp}</Text>
                  </View>
                </View>
                <Text
                  style={[styles.lessonSubtitle, { color: colors.textMuted }]}
                  numberOfLines={1}
                >
                  {lessonTitle}
                </Text>
              </View>
            </View>

            <View style={styles.headerRight}>
              <BottomDrawerLeftAction
                onMinimize={handleMinimize}
                minimizeLabel="Minimize note editor"
              />
              <TouchableOpacity
                style={styles.closeBtn}
                onPress={() => {
                  triggerHaptic('light');
                  handleDiscardAndClose();
                }}
                accessibilityRole="button"
                accessibilityLabel="Close note editor"
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              >
                <Ionicons name="close" size={20} color={colors.textMuted} />
              </TouchableOpacity>
            </View>
          </View>

          {/* Quick Tags Strip */}
          <View style={styles.tagsStrip}>
            {quickTags.map((tag, idx) => (
              <TouchableOpacity
                key={idx}
                style={[
                  styles.tagChip,
                  { backgroundColor: colors.surfaceSubtle, borderColor: colors.border },
                ]}
                onPress={() => addTag(tag.insert)}
                accessibilityRole="button"
                accessibilityLabel={`Add tag: ${tag.label}`}
              >
                <Ionicons name={tag.icon} size={12} color={colors.primary} />
                <Text style={[styles.tagText, { color: colors.text }]}>{tag.label}</Text>
              </TouchableOpacity>
            ))}
          </View>

          {/* Note Input */}
          <TextInput
            accessibilityLabel="Lesson note"
            style={[
              styles.textInput,
              {
                backgroundColor: colors.surfaceSubtle,
                borderColor: colors.border,
                color: colors.text,
              },
            ]}
            placeholder="Type your notes, timestamped bookmark, or insight..."
            placeholderTextColor={colors.textLight}
            value={noteText}
            onChangeText={setNoteText}
            multiline
            numberOfLines={3}
            autoFocus
          />

          {/* Actions Row */}
          <View style={styles.actionsRow}>
            <TouchableOpacity
              style={[styles.cancelBtn, { borderColor: colors.border }]}
              onPress={handleDiscardAndClose}
              accessibilityRole="button"
              accessibilityLabel="Discard note"
            >
              <Text style={[styles.cancelText, { color: colors.textMuted }]}>Cancel</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.saveBtn,
                {
                  backgroundColor: noteText.trim().length > 0 ? '#102F53' : colors.surfaceSubtle,
                  opacity: noteText.trim().length > 0 ? 1 : 0.6,
                },
              ]}
              onPress={handleSave}
              disabled={!noteText.trim()}
              accessibilityRole="button"
              accessibilityLabel="Save study note"
            >
              <Ionicons
                name="checkmark"
                size={16}
                color={noteText.trim().length > 0 ? '#FFFFFF' : colors.textMuted}
              />
              <Text
                style={[
                  styles.saveText,
                  { color: noteText.trim().length > 0 ? '#FFFFFF' : colors.textMuted },
                ]}
              >
                Save Note
              </Text>
            </TouchableOpacity>
          </View>
        </Animated.View>
      </Reanimated.View>
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  sheetOverlay: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: 'rgba(15, 23, 42, 0.45)',
    justifyContent: 'flex-end',
    zIndex: 90,
  },
  container: {
    borderTopLeftRadius: shape.large,
    borderTopRightRadius: shape.large,
    borderTopWidth: 1.5,
    borderLeftWidth: 1,
    borderRightWidth: 1,
    paddingHorizontal: 16,
    paddingBottom: 16,
    paddingTop: 4,
    elevation: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -3 },
    shadowOpacity: 0.18,
    shadowRadius: 8,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: 10,
    borderBottomWidth: 1,
    gap: 8,
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    flexShrink: 0,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    minWidth: 0,
    gap: 10,
  },
  iconCircle: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#102F53',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  titleCol: {
    flex: 1,
    minWidth: 0,
  },
  titleTagRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  headerTitle: {
    fontSize: 14,
    fontWeight: '700',
  },
  timestampBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(227, 66, 52, 0.12)',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
    gap: 3,
  },
  timestampText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#E34234',
  },
  lessonSubtitle: {
    fontSize: 11,
    marginTop: 2,
  },
  closeBtn: {
    minWidth: MIN_TOUCH_TARGET,
    minHeight: MIN_TOUCH_TARGET,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  tagsStrip: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginVertical: 10,
  },
  tagChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderWidth: 1,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
  },
  tagText: {
    fontSize: 11,
    fontWeight: '600',
  },
  textInput: {
    borderWidth: 1,
    borderRadius: shape.medium,
    padding: 10,
    fontSize: 13,
    minHeight: 70,
    textAlignVertical: 'top',
    marginBottom: 12,
  },
  actionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 10,
  },
  cancelBtn: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: shape.medium,
    borderWidth: 1,
    minHeight: MIN_TOUCH_TARGET,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelText: {
    fontSize: 13,
    fontWeight: '600',
  },
  saveBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: shape.medium,
    minHeight: MIN_TOUCH_TARGET,
    justifyContent: 'center',
    gap: 6,
  },
  saveText: {
    fontSize: 13,
    fontWeight: '700',
  },
});
