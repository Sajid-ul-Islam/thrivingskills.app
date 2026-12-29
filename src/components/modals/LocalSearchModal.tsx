import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  Modal,
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  Animated,
} from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../../context/ThemeContext';
import { useLanguage } from '../../context/LanguageContext';
import { useLearning } from '../../context/LearningContext';
import { triggerHaptic } from '../../utils/haptics';
import {
  LocalSearchEngine,
  SearchDocType,
  SearchResult,
} from '../../services/search/localSearchEngine';
import { GeminiNanoService } from '../../services/ai/geminiNanoService';
import { SpacedRepetitionService } from '../../services/study/spacedRepetitionService';
import { MIN_TOUCH_TARGET } from '../../theme/typography';
import { shape } from '../../theme/shapes';
import { useBottomSheetDismiss } from '../../hooks/useBottomSheetDismiss';
import { BottomDrawerBackdrop, BottomDrawerGrabHandle } from '../common/BottomDrawerControls';

import Reanimated from 'react-native-reanimated';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
const LOCAL_RECENT_SEARCHES_KEY = '@thrivingskill_local_recent_searches';

interface LocalSearchModalProps {
  visible: boolean;
  onClose: () => void;
  onSelectCourse?: (courseId: string) => void;
  onSelectLesson?: (courseId: string, lessonId: string) => void;
}

type FilterOption = 'all' | SearchDocType;

export const LocalSearchModal: React.FC<LocalSearchModalProps> = ({
  visible,
  onClose,
  onSelectCourse,
  onSelectLesson,
}) => {
  const { colors, isDark } = useTheme();
  const { isBangla } = useLanguage();
  const insets = useSafeAreaInsets();
  const { courses, notes } = useLearning();

  const [query, setQuery] = useState('');
  const [filterType, setFilterType] = useState<FilterOption>('all');
  const [results, setResults] = useState<SearchResult[]>([]);
  const [matchAllTerms, setMatchAllTerms] = useState<boolean>(false);
  const [suggestedEnhancement, setSuggestedEnhancement] = useState<string | null>(null);
  const [autoSuggestions, setAutoSuggestions] = useState<string[]>([]);
  const [recentSearches, setRecentSearches] = useState<string[]>([]);
  const inputRef = useRef<React.ElementRef<typeof TextInput>>(null);

  const handleToggleMatchAll = () => {
    triggerHaptic('selection');
    const next = !matchAllTerms;
    setMatchAllTerms(next);
    if (query.trim()) {
      const res = LocalSearchEngine.search(
        query.trim(),
        filterType === 'all' ? undefined : filterType,
        { matchAllTerms: next }
      );
      setResults(res);
    }
  };

  const handleApplyEnhancement = () => {
    if (!suggestedEnhancement) return;
    triggerHaptic('light');
    const next = suggestedEnhancement;
    setQuery(next);
    setSuggestedEnhancement(null);
    handleSearch(next, filterType);
  };

  const queryRef = useRef(query);
  queryRef.current = query;
  const filterTypeRef = useRef(filterType);
  filterTypeRef.current = filterType;
  const matchAllTermsRef = useRef(matchAllTerms);
  matchAllTermsRef.current = matchAllTerms;
  const enhanceReqIdRef = useRef(0);

  // Rebuild the local index on modal open or when courses/notes change
  useEffect(() => {
    if (!visible) return;
    let mounted = true;
    (async () => {
      try {
        const storedRecent = await AsyncStorage.getItem(LOCAL_RECENT_SEARCHES_KEY);
        if (mounted && storedRecent) {
          const parsed = JSON.parse(storedRecent);
          if (Array.isArray(parsed)) {
            setRecentSearches(parsed.filter((item) => typeof item === 'string').slice(0, 5));
          }
        }
      } catch {}
      try {
        const flashcards = await SpacedRepetitionService.getAllCards();
        if (!mounted) return;
        LocalSearchEngine.rebuildIndex(courses, notes, flashcards);
        const latestQuery = queryRef.current.trim();
        if (latestQuery) {
          const latestFilter = filterTypeRef.current;
          const res = LocalSearchEngine.search(
            latestQuery,
            latestFilter === 'all' ? undefined : latestFilter,
            { matchAllTerms: matchAllTermsRef.current }
          );
          if (mounted) setResults(res);
        }
      } catch {}
    })();
    return () => {
      mounted = false;
    };
  }, [visible, courses, notes]);

  const persistRecentQuery = useCallback((term: string) => {
    const clean = term.trim();
    if (!clean) return;
    setRecentSearches((prev) => {
      const next = [
        clean,
        ...prev.filter((item) => item.toLowerCase() !== clean.toLowerCase()),
      ].slice(0, 5);
      AsyncStorage.setItem(LOCAL_RECENT_SEARCHES_KEY, JSON.stringify(next)).catch(() => {});
      return next;
    });
  }, []);

  const handleClearRecentSearches = () => {
    triggerHaptic('light');
    setRecentSearches([]);
    AsyncStorage.removeItem(LOCAL_RECENT_SEARCHES_KEY).catch(() => {});
  };

  const handleSearch = useCallback(
    (text: string, filter: FilterOption) => {
      setQuery(text);
      const clean = text.trim();
      const reqId = ++enhanceReqIdRef.current;
      if (!clean) {
        setResults([]);
        setSuggestedEnhancement(null);
        setAutoSuggestions([]);
        return;
      }

      // Fast In-Memory Prefix Trie suggestions (<1ms)
      const suggestions = LocalSearchEngine.getAutoSuggestions(clean, 5);
      setAutoSuggestions(suggestions.filter((s) => s.toLowerCase() !== clean.toLowerCase()));

      // Check on-device Gemini Nano query proofreading if available on device
      if (clean.length >= 2) {
        GeminiNanoService.enhanceSearchQuery(clean)
          .then((res) => {
            if (enhanceReqIdRef.current !== reqId) return;
            if (res.isExpanded && res.enhanced.toLowerCase() !== clean.toLowerCase()) {
              setSuggestedEnhancement(res.enhanced);
            } else {
              setSuggestedEnhancement(null);
            }
          })
          .catch(() => {});
      } else {
        setSuggestedEnhancement(null);
      }

      const res = LocalSearchEngine.search(clean, filter === 'all' ? undefined : filter, {
        matchAllTerms,
      });
      setResults(res);
    },
    [matchAllTerms]
  );

  const handleFilterChange = (filter: FilterOption) => {
    triggerHaptic('selection');
    setFilterType(filter);
    if (query.trim()) {
      const res = LocalSearchEngine.search(query.trim(), filter === 'all' ? undefined : filter, {
        matchAllTerms,
      });
      setResults(res);
    }
  };

  const handleSelectResult = (item: SearchResult) => {
    triggerHaptic('light');
    persistRecentQuery(query);
    const { doc } = item;
    if (doc.type === 'course' && doc.courseId && onSelectCourse) {
      onSelectCourse(doc.courseId);
      onClose();
    } else if (doc.type === 'lesson' && doc.courseId && doc.lessonId && onSelectLesson) {
      onSelectLesson(doc.courseId, doc.lessonId);
      onClose();
    } else if (doc.type === 'note' && doc.courseId && doc.lessonId && onSelectLesson) {
      onSelectLesson(doc.courseId, doc.lessonId);
      onClose();
    } else if (doc.courseId && onSelectCourse) {
      onSelectCourse(doc.courseId);
      onClose();
    }
  };

  const getTypeColor = (type: SearchDocType) => {
    switch (type) {
      case 'course':
        return '#102F53';
      case 'lesson':
        return '#059669';
      case 'note':
        return '#E34234';
      case 'flashcard':
        return '#7C3AED';
    }
  };

  const getTypeIcon = (type: SearchDocType): any => {
    switch (type) {
      case 'course':
        return 'school-outline';
      case 'lesson':
        return 'play-circle-outline';
      case 'note':
        return 'document-text-outline';
      case 'flashcard':
        return 'layers-outline';
    }
  };

  const { sheetAnimatedStyle, panGesture } = useBottomSheetDismiss({
    visible,
    onDismiss: onClose,
  });

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      statusBarTranslucent={true}
      onRequestClose={onClose}
    >
      <GestureHandlerRootView style={{ flex: 1 }}>
        <KeyboardAvoidingView
          style={styles.overlay}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 20}
        >
          <BottomDrawerBackdrop onPress={onClose} accessibilityLabel="Close search" />
          <Reanimated.View
            style={[
              styles.container,
              {
                backgroundColor: colors.surface,
                borderColor: colors.border,
                paddingTop: Math.max(insets.top, 12),
                paddingBottom: Math.max(insets.bottom, 20),
              },
              ,
              sheetAnimatedStyle,
            ]}
          >
            <BottomDrawerGrabHandle
              panGesture={panGesture}
              onPress={onClose}
              accessibilityLabel="Swipe down or tap to close search"
            />
            {/* Top Bar with Search Input */}
            <View style={[styles.searchBarRow, { borderBottomColor: colors.border }]}>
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
                  name="search"
                  size={20}
                  color={colors.textMuted}
                  style={{ marginRight: 8 }}
                />
                <TextInput
                  accessibilityLabel="Search courses, lessons, or topics"
                  ref={inputRef}
                  style={[styles.searchInput, { color: colors.text }]}
                  placeholder={
                    isBangla
                      ? 'কোর্স, লেসন, নোটস ও ফ্ল্যাশকার্ড খুঁজুন...'
                      : 'Search courses, lessons, notes & flashcards...'
                  }
                  placeholderTextColor={colors.textMuted}
                  value={query}
                  onChangeText={(text) => handleSearch(text, filterType)}
                  autoFocus
                  returnKeyType="search"
                />
                {query.length > 0 && (
                  <TouchableOpacity
                    onPress={() => handleSearch('', filterType)}
                    style={styles.clearBtn}
                    hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                    accessibilityRole="button"
                    accessibilityLabel={isBangla ? 'সার্চ মুছুন' : 'Clear search input'}
                  >
                    <Ionicons name="close-circle" size={18} color={colors.textMuted} />
                  </TouchableOpacity>
                )}
              </View>

              <TouchableOpacity
                onPress={onClose}
                style={[styles.cancelBtn, { minHeight: MIN_TOUCH_TARGET }]}
                accessibilityRole="button"
                accessibilityLabel={isBangla ? 'সার্চ বাতিল করুন' : 'Cancel search'}
              >
                <Text style={[styles.cancelBtnText, { color: colors.primary }]}>
                  {isBangla ? 'বাতিল' : 'Cancel'}
                </Text>
              </TouchableOpacity>
            </View>

            {/* Deterministic Query Enhancement / Proofreading */}
            {suggestedEnhancement && (
              <TouchableOpacity
                style={[
                  styles.nanoEnhanceBanner,
                  {
                    backgroundColor: isDark ? '#1E293B' : '#F0FDF4',
                    borderColor: isDark ? '#059669' : '#BBF7D0',
                  },
                ]}
                onPress={handleApplyEnhancement}
                activeOpacity={0.8}
                accessibilityRole="button"
                accessibilityLabel={`Suggested query: ${suggestedEnhancement}`}
              >
                <Ionicons name="sparkles" size={14} color="#059669" />
                <Text style={[styles.nanoEnhanceText, { color: colors.text }]}>
                  {isBangla ? 'সংশোধিত সার্চ:' : 'Search instead for:'}{' '}
                  <Text style={{ fontWeight: '800', color: '#059669' }}>
                    {suggestedEnhancement}
                  </Text>
                </Text>
                <View style={styles.nanoBadgeTag}>
                  <Text style={styles.nanoBadgeText}>
                    {isBangla ? 'স্মার্ট ম্যাচ' : 'Smart Match'}
                  </Text>
                </View>
              </TouchableOpacity>
            )}

            {/* Prefix Trie Predictive Autocomplete Bar */}
            {autoSuggestions.length > 0 && (
              <View style={styles.suggestionsBar}>
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  keyboardShouldPersistTaps="handled"
                  contentContainerStyle={styles.suggestionsScroll}
                >
                  <Text style={[styles.suggestionHeader, { color: colors.textMuted }]}>
                    {isBangla ? 'সাজেশন:' : 'Predictions:'}
                  </Text>
                  {autoSuggestions.map((suggestion) => (
                    <TouchableOpacity
                      key={suggestion}
                      style={[
                        styles.suggestionPill,
                        {
                          backgroundColor: isDark
                            ? 'rgba(255, 255, 255, 0.12)'
                            : 'rgba(16, 47, 83, 0.08)',
                          borderColor: isDark
                            ? 'rgba(255, 255, 255, 0.25)'
                            : 'rgba(16, 47, 83, 0.15)',
                        },
                      ]}
                      onPress={() => {
                        triggerHaptic('light');
                        handleSearch(suggestion, filterType);
                      }}
                      hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
                      accessibilityRole="button"
                      accessibilityLabel={`Auto-complete query: ${suggestion}`}
                    >
                      <Ionicons
                        name="sparkles-outline"
                        size={11}
                        color={isDark ? colors.primary : '#102F53'}
                      />
                      <Text
                        style={[
                          styles.suggestionPillText,
                          { color: isDark ? colors.primary : '#102F53' },
                        ]}
                      >
                        {suggestion}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </ScrollView>
              </View>
            )}

            {/* Filter Chips Bar */}
            <View style={styles.filterBar}>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                keyboardShouldPersistTaps="handled"
                contentContainerStyle={styles.filterScroll}
              >
                <TouchableOpacity
                  onPress={handleToggleMatchAll}
                  style={[
                    styles.filterChip,
                    {
                      backgroundColor: matchAllTerms ? colors.primaryLight : colors.surfaceSubtle,
                      borderColor: matchAllTerms ? colors.primary : colors.border,
                      flexDirection: 'row',
                      alignItems: 'center',
                    },
                  ]}
                  accessibilityRole="button"
                  accessibilityLabel="Toggle Match All Keywords"
                >
                  <Ionicons
                    name="funnel-outline"
                    size={13}
                    color={matchAllTerms ? colors.primary : colors.textMuted}
                    style={{ marginRight: 4 }}
                  />
                  <Text
                    style={[
                      styles.filterChipText,
                      { color: matchAllTerms ? colors.primary : colors.textMuted },
                      matchAllTerms && { fontWeight: '700' },
                    ]}
                  >
                    {matchAllTerms ? 'All Words: ON' : 'BM25 Ranked'}
                  </Text>
                </TouchableOpacity>

                {[
                  { id: 'all', label: 'All Results' },
                  { id: 'course', label: 'Courses' },
                  { id: 'lesson', label: 'Lessons' },
                  { id: 'note', label: 'My Notes' },
                  { id: 'flashcard', label: 'Flashcards' },
                ].map((f) => {
                  const isSelected = filterType === f.id;
                  return (
                    <TouchableOpacity
                      key={f.id}
                      onPress={() => handleFilterChange(f.id as FilterOption)}
                      style={[
                        styles.filterChip,
                        {
                          backgroundColor: isSelected ? colors.primary : colors.surfaceSubtle,
                          borderColor: isSelected ? colors.primary : colors.border,
                        },
                      ]}
                      accessibilityRole="button"
                      accessibilityState={{ selected: isSelected }}
                      accessibilityLabel={`Filter by ${f.label}`}
                    >
                      <Text
                        style={[
                          styles.filterChipText,
                          { color: isSelected ? colors.onPrimary : colors.textMuted },
                          isSelected && { fontWeight: '700' },
                        ]}
                      >
                        {f.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
            </View>

            {/* Results List or Empty State */}
            <ScrollView
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              keyboardDismissMode="on-drag"
              contentContainerStyle={styles.resultsContent}
            >
              {query.trim().length === 0 ? (
                <View>
                  {recentSearches.length > 0 && (
                    <View style={styles.recentSection}>
                      <View style={styles.recentHeaderRow}>
                        <Text style={[styles.recentSectionTitle, { color: colors.textMuted }]}>
                          {isBangla ? 'সাম্প্রতিক সার্চ' : 'RECENT SEARCHES'}
                        </Text>
                        <TouchableOpacity
                          onPress={handleClearRecentSearches}
                          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                          accessibilityRole="button"
                          accessibilityLabel="Clear recent searches"
                        >
                          <Text style={[styles.recentClearText, { color: colors.primary }]}>
                            {isBangla ? 'মুছুন' : 'Clear'}
                          </Text>
                        </TouchableOpacity>
                      </View>
                      <View style={styles.recentChipsWrap}>
                        {recentSearches.map((term) => (
                          <TouchableOpacity
                            key={term}
                            style={[
                              styles.recentChip,
                              { backgroundColor: colors.surfaceSubtle, borderColor: colors.border },
                            ]}
                            onPress={() => {
                              triggerHaptic('selection');
                              handleSearch(term, filterType);
                            }}
                            accessibilityRole="button"
                            accessibilityLabel={`Search recent term ${term}`}
                          >
                            <Ionicons name="time-outline" size={14} color={colors.textMuted} />
                            <Text style={[styles.recentChipText, { color: colors.text }]}>
                              {term}
                            </Text>
                          </TouchableOpacity>
                        ))}
                      </View>
                    </View>
                  )}

                  <View style={styles.emptyStateContainer}>
                    <Ionicons name="search-outline" size={48} color={colors.primary} />
                    <Text style={[styles.emptyStateTitle, { color: colors.text, marginTop: 12 }]}>
                      On-Device Keyword Search (BM25)
                    </Text>
                    <Text style={[styles.emptyStateDesc, { color: colors.textMuted }]}>
                      Instant offline BM25 keyword search across all courses, downloaded lessons,
                      study summaries, and personal notes.
                    </Text>
                  </View>
                </View>
              ) : results.length === 0 ? (
                <View style={styles.emptyStateContainer}>
                  <Ionicons name="search-outline" size={44} color={colors.textMuted} />
                  <Text style={[styles.emptyStateTitle, { color: colors.text, marginTop: 12 }]}>
                    No Local Results Found
                  </Text>
                  <Text style={[styles.emptyStateDesc, { color: colors.textMuted }]}>
                    Try checking your spelling or selecting "All Results" to broaden your local
                    search.
                  </Text>
                </View>
              ) : (
                results.map((res) => {
                  const color = getTypeColor(res.doc.type);
                  const icon = getTypeIcon(res.doc.type);
                  return (
                    <TouchableOpacity
                      key={res.doc.id}
                      style={[
                        styles.resultCard,
                        { backgroundColor: colors.surfaceCard, borderColor: colors.border },
                      ]}
                      onPress={() => handleSelectResult(res)}
                      accessibilityRole="button"
                      accessibilityLabel={`Open ${res.doc.type}: ${res.doc.title}`}
                    >
                      <View style={styles.resultHeader}>
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                          <View style={[styles.typeBadge, { backgroundColor: color + '20' }]}>
                            <Ionicons
                              name={icon}
                              size={14}
                              color={color}
                              style={{ marginRight: 4 }}
                            />
                            <Text style={[styles.typeBadgeText, { color }]}>
                              {res.doc.type.toUpperCase()}
                            </Text>
                          </View>
                        </View>
                        {res.doc.badge ? (
                          <Text
                            style={[styles.badgeText, { color: colors.textMuted }]}
                            numberOfLines={1}
                          >
                            {res.doc.badge}
                          </Text>
                        ) : null}
                      </View>

                      <Text style={[styles.resultTitle, { color: colors.text }]} numberOfLines={2}>
                        {res.doc.title}
                      </Text>

                      <Text
                        style={[styles.resultSnippet, { color: colors.textMuted }]}
                        numberOfLines={2}
                      >
                        {res.snippet}
                      </Text>
                    </TouchableOpacity>
                  );
                })
              )}
            </ScrollView>
          </Reanimated.View>
        </KeyboardAvoidingView>
      </GestureHandlerRootView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.55)',
  },
  container: {
    flex: 1,
  },
  searchBarRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingBottom: 12,
    borderBottomWidth: 1,
    gap: 10,
  },
  inputWrapper: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: shape.medium,
    borderWidth: 1,
    paddingHorizontal: 12,
    height: 44,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    paddingVertical: 0,
  },
  clearBtn: {
    padding: 4,
  },
  cancelBtn: {
    justifyContent: 'center',
    paddingHorizontal: 8,
  },
  cancelBtnText: {
    fontSize: 15,
    fontWeight: '700',
  },
  nanoEnhanceBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginHorizontal: 16,
    marginTop: 8,
    marginBottom: 2,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: shape.medium,
    borderWidth: 1,
  },
  nanoEnhanceText: {
    fontSize: 12,
    flex: 1,
  },
  nanoBadgeTag: {
    backgroundColor: '#059669',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  nanoBadgeText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '800',
  },
  suggestionsBar: {
    paddingVertical: 6,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: 'rgba(0,0,0,0.06)',
  },
  suggestionsScroll: {
    paddingHorizontal: 16,
    alignItems: 'center',
    gap: 8,
  },
  suggestionHeader: {
    fontSize: 11,
    fontWeight: '700',
    marginRight: 4,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  suggestionPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: shape.full,
    borderWidth: 1,
  },
  suggestionPillText: {
    fontSize: 12,
    fontWeight: '600',
  },
  filterBar: {
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: 'rgba(0,0,0,0.06)',
  },
  filterScroll: {
    paddingHorizontal: 16,
    gap: 8,
  },
  filterChip: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: shape.full,
    borderWidth: 1,
    minHeight: 44,
    justifyContent: 'center',
    alignItems: 'center',
  },
  filterChipText: {
    fontSize: 12,
    fontWeight: '500',
  },
  resultsContent: {
    padding: 16,
    gap: 12,
  },
  emptyStateContainer: {
    paddingTop: 60,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 30,
  },
  emptyStateTitle: {
    fontSize: 17,
    fontWeight: '800',
    textAlign: 'center',
  },
  emptyStateDesc: {
    fontSize: 13,
    lineHeight: 19,
    textAlign: 'center',
    marginTop: 8,
  },
  resultCard: {
    borderRadius: shape.large,
    borderWidth: 1,
    padding: 14,
    gap: 6,
  },
  resultHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  typeBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: shape.extraSmall,
  },
  typeBadgeText: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  badgeText: {
    fontSize: 11,
    maxWidth: 160,
  },
  resultTitle: {
    fontSize: 15,
    fontWeight: '700',
    lineHeight: 20,
  },
  resultSnippet: {
    fontSize: 12,
    lineHeight: 17,
  },
  recentSection: {
    marginBottom: 18,
  },
  recentHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  recentSectionTitle: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.7,
  },
  recentClearText: {
    fontSize: 12,
    fontWeight: '700',
  },
  recentChipsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  recentChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    minHeight: MIN_TOUCH_TARGET,
    borderRadius: shape.full,
    borderWidth: 1,
  },
  recentChipText: {
    fontSize: 13,
    fontWeight: '600',
  },
});
