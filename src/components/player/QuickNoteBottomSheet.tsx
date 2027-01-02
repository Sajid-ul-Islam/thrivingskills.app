import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  Pressable,
  Keyboard,
} from 'react-native';
import { Host, BottomSheet } from '@expo/ui';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../../context/ThemeContext';
import { triggerHaptic } from '../../utils/haptics';
import { MIN_TOUCH_TARGET } from '../../theme/typography';
import { shape } from '../../theme/shapes';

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
  const insets = useSafeAreaInsets();
  const [noteText, setNoteText] = useState<string>('');

  const handleMinimize = () => {
    Keyboard.dismiss();
    onClose();
  };

  const handleDiscardAndClose = () => {
    Keyboard.dismiss();
    setNoteText('');
    onClose();
  };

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
    <Host
      colorScheme={isDark ? 'dark' : 'light'}
      seedColor={isDark ? colors.accent : colors.primary}
    >
      <BottomSheet
        isPresented={visible}
        onDismiss={handleMinimize}
        showDragIndicator
        contentPadding={0}
        containerColor={isDark ? colors.surfaceCard : '#FFFFFF'}
      >
        <View
          style={[
            styles.container,
            {
              backgroundColor: isDark ? colors.surfaceCard : '#FFFFFF',
              paddingBottom: Math.max(insets.bottom, 16),
            },
          ]}
        >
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
                    <Ionicons name="time" size={12} color={colors.accent} />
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
              <Pressable
                style={({ pressed }) => [styles.closeBtn, { opacity: pressed ? 0.65 : 1 }]}
                onPress={() => {
                  triggerHaptic('light');
                  handleDiscardAndClose();
                }}
                accessibilityRole="button"
                accessibilityLabel="Close note editor"
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              >
                <Ionicons name="close" size={20} color={colors.textMuted} />
              </Pressable>
            </View>
          </View>

          {/* Quick Tags Strip */}
          <View style={styles.tagsStrip}>
            {quickTags.map((tag, idx) => (
              <Pressable
                key={idx}
                style={({ pressed }) => [
                  styles.tagChip,
                  {
                    backgroundColor: colors.surfaceSubtle,
                    borderColor: colors.border,
                    opacity: pressed ? 0.75 : 1,
                  },
                ]}
                onPress={() => addTag(tag.insert)}
                accessibilityRole="button"
                accessibilityLabel={`Add tag: ${tag.label}`}
              >
                <Ionicons name={tag.icon} size={12} color={colors.primary} />
                <Text style={[styles.tagText, { color: colors.text }]}>{tag.label}</Text>
              </Pressable>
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
            <Pressable
              style={({ pressed }) => [
                styles.cancelBtn,
                { borderColor: colors.border, opacity: pressed ? 0.75 : 1 },
              ]}
              onPress={handleDiscardAndClose}
              accessibilityRole="button"
              accessibilityLabel="Discard note"
            >
              <Text style={[styles.cancelText, { color: colors.textMuted }]}>Cancel</Text>
            </Pressable>

            <Pressable
              style={({ pressed }) => [
                styles.saveBtn,
                {
                  backgroundColor: noteText.trim().length > 0 ? colors.primary : colors.surfaceSubtle,
                  opacity: noteText.trim().length > 0 ? (pressed ? 0.85 : 1) : 0.6,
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
            </Pressable>
          </View>
        </View>
      </BottomSheet>
    </Host>
  );
};

const styles = StyleSheet.create({
  container: {
    width: '100%',
    paddingHorizontal: 16,
    paddingTop: 4,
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
