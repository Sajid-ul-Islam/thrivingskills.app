import React, { useState, useMemo, useEffect } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TouchableOpacity,
  TextInput,
  FlatList,
  Platform,
} from 'react-native';
import { Image } from 'expo-image';
import { SafeAreaView } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useTheme } from '../../context/ThemeContext';
import { useLanguage } from '../../context/LanguageContext';
import { useLearning } from '../../context/LearningContext';
import { useYouTube } from '../../context/YouTubeContext';
import { Course } from '../../types';
import { YouTubeVideo } from '../../data/youtubeVideos';
import { GeminiNanoService } from '../../services/ai/geminiNanoService';
import { computeBm25Scores, tokenizeSearchText } from '../../services/search/bm25';
import { triggerHaptic } from '../../utils/haptics';
import { configureLayoutAnimationIfAllowed } from '../../hooks/useReducedMotion';
import { shape } from '../../theme/shapes';
import { typography, MIN_TOUCH_TARGET } from '../../theme/typography';
import { getSafeImageSource } from '../../utils/imageUtils';

interface UniversalSearchModalProps {
  visible: boolean;
  onClose: () => void;
  onSelectCourse: (courseId: string) => void;
  onSelectYouTubeVideo: (video: YouTubeVideo) => void;
  onSelectWorkshop: () => void;
}

type SearchFilterType = 'all' | 'courses' | 'youtube' | 'workshops';

type UnifiedSearchResult =
  | {
      type: 'course';
      data: Course;
      id: string;
      title: string;
      subtitle: string;
      thumbnail?: string;
    }
  | {
      type: 'youtube';
      data: YouTubeVideo;
      id: string;
      title: string;
      subtitle: string;
      thumbnail?: string;
    }
  | {
      type: 'workshop';
      data: any;
      id: string;
      title: string;
      subtitle: string;
      thumbnail?: string;
    };

export const UniversalSearchModal: React.FC<UniversalSearchModalProps> = ({
  visible,
  onClose,
  onSelectCourse,
  onSelectYouTubeVideo,
  onSelectWorkshop,
}) => {
  const { colors, isDark } = useTheme();
  const { isBangla } = useLanguage();
  const { courses, workshops, recordCategoryInteraction, recordSearchKeyword } = useLearning();
  const { videos } = useYouTube();

  const [query, setQuery] = useState('');
  const [activeFilter, setActiveFilter] = useState<SearchFilterType>('all');
  const [suggestedEnhancement, setSuggestedEnhancement] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const clean = query.trim();
    if (clean.length >= 2) {
      GeminiNanoService.enhanceSearchQuery(clean)
        .then((res) => {
          if (!active) return;
          if (res.isExpanded && res.enhanced.toLowerCase() !== clean.toLowerCase()) {
            setSuggestedEnhancement(res.enhanced);
          } else {
            setSuggestedEnhancement(null);
          }
        })
        .catch(() => {
          if (active) setSuggestedEnhancement(null);
        });
    } else {
      setSuggestedEnhancement(null);
    }
    return () => {
      active = false;
    };
  }, [query]);

  const handleApplyEnhancement = () => {
    if (!suggestedEnhancement) return;
    triggerHaptic('light');
    setQuery(suggestedEnhancement);
    setSuggestedEnhancement(null);
  };

  const RECENT_SEARCHES_KEY = '@ts_recent_searches';
  const [recentSearches, setRecentSearches] = useState<string[]>([]);

  useEffect(() => {
    let active = true;
    if (visible) {
      AsyncStorage.getItem(RECENT_SEARCHES_KEY)
        .then((val) => {
          if (!active || !val) return;
          try {
            const parsed = JSON.parse(val);
            if (Array.isArray(parsed)) setRecentSearches(parsed);
          } catch {}
        })
        .catch(() => {});
    }
    return () => {
      active = false;
    };
  }, [visible]);

  const saveRecentSearch = async (term: string) => {
    const clean = term.trim();
    if (!clean || clean.length < 2) return;
    try {
      const updated = [
        clean,
        ...recentSearches.filter((s) => s.toLowerCase() !== clean.toLowerCase()),
      ].slice(0, 6);
      setRecentSearches(updated);
      await AsyncStorage.setItem(RECENT_SEARCHES_KEY, JSON.stringify(updated));
    } catch {}
  };

  const clearRecentSearches = async () => {
    try {
      setRecentSearches([]);
      await AsyncStorage.removeItem(RECENT_SEARCHES_KEY);
      triggerHaptic('light');
    } catch {}
  };

  const removeRecentSearch = async (term: string) => {
    try {
      const updated = recentSearches.filter((s) => s !== term);
      setRecentSearches(updated);
      await AsyncStorage.setItem(RECENT_SEARCHES_KEY, JSON.stringify(updated));
      triggerHaptic('selection');
    } catch {}
  };

  const filterTabs: { id: SearchFilterType; label: string; icon: string }[] = [
    { id: 'all', label: isBangla ? 'সব' : 'All', icon: 'apps-outline' },
    { id: 'courses', label: isBangla ? 'কোর্সসমূহ' : 'Courses', icon: 'school-outline' },
    { id: 'youtube', label: isBangla ? 'ইউটিউব' : 'YouTube', icon: 'logo-youtube' },
    { id: 'workshops', label: isBangla ? 'লাইভ ক্লাস' : 'Live Class', icon: 'videocam-outline' },
  ];

  const searchResults = useMemo(() => {
    const trimmed = query.trim().toLowerCase();
    if (!trimmed) return [];

    const queryTokens = tokenizeSearchText(trimmed, true);
    const candidates: { item: UnifiedSearchResult; searchableText: string }[] = [];

    if (activeFilter === 'all' || activeFilter === 'courses') {
      courses.forEach((c) => {
        candidates.push({
          item: {
            type: 'course',
            id: `course-${c.id}`,
            data: c,
            title: c.title,
            subtitle: `${c.instructor.name} • ${c.durationHours}h • ${c.level}`,
            thumbnail: c.thumbnail,
          },
          searchableText: `${c.title} ${c.subtitle} ${c.instructor.name} ${c.category || ''}`,
        });
      });
    }

    if (activeFilter === 'all' || activeFilter === 'youtube') {
      videos.forEach((v) => {
        candidates.push({
          item: {
            type: 'youtube',
            id: `yt-${v.id}`,
            data: v,
            title: v.title,
            subtitle: `@ThrivingSkills • Masterclass Video`,
            thumbnail: v.thumbnail,
          },
          searchableText: v.title,
        });
      });
    }

    if (activeFilter === 'all' || activeFilter === 'workshops') {
      workshops.forEach((w) => {
        candidates.push({
          item: {
            type: 'workshop',
            id: `workshop-${w.id}`,
            data: w,
            title: w.title,
            subtitle: `${w.speaker.name} • ${w.duration} • ${w.date}`,
            thumbnail: w.thumbnail,
          },
          searchableText: `${w.title} ${w.description} ${w.speaker.name}`,
        });
      });
    }

    if (queryTokens.length === 0) {
      return candidates
        .filter((c) => c.searchableText.toLowerCase().includes(trimmed))
        .map((c) => c.item);
    }

    const docs = candidates.map((c) => ({
      id: c.item.id,
      tokens: tokenizeSearchText(c.searchableText, true),
    }));
    const bm25Scores = computeBm25Scores(queryTokens, docs, { allowPrefixMatch: true });

    const scored: { item: UnifiedSearchResult; score: number }[] = [];
    for (const c of candidates) {
      const lower = c.searchableText.toLowerCase();
      const exactMatch = lower.includes(trimmed);
      const bm25 = bm25Scores.get(c.item.id);
      if (!exactMatch && !bm25) continue;
      const rankScore = (exactMatch ? 10 : 0) + (bm25?.score || 0);
      scored.push({ item: c.item, score: rankScore });
    }

    scored.sort((a, b) => b.score - a.score);
    return scored.map((s) => s.item);
  }, [query, activeFilter, courses, workshops, videos]);

  const handleSelectItem = (item: UnifiedSearchResult) => {
    onClose();
    if (query.trim()) {
      recordSearchKeyword(query);
      saveRecentSearch(query);
    }
    if (item.type === 'course') {
      if (item.data.category) {
        recordCategoryInteraction(item.data.category);
      }
      onSelectCourse(item.data.id);
    } else if (item.type === 'youtube') {
      onSelectYouTubeVideo(item.data);
    } else if (item.type === 'workshop') {
      onSelectWorkshop();
    }
  };

  const handleClear = () => {
    setQuery('');
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="fullScreen"
      statusBarTranslucent={true}
      onRequestClose={onClose}
    >
      <SafeAreaView style={[styles.safeArea, { backgroundColor: colors.background }]}>
        {/* Search Header */}
        <View
          style={[
            styles.header,
            { backgroundColor: colors.surface, borderBottomColor: colors.border },
          ]}
        >
          <View style={[styles.searchBar, { backgroundColor: isDark ? '#2C2C2E' : '#F3F4F6' }]}>
            <Ionicons name="search" size={18} color={colors.textMuted} />
            <TextInput
              accessibilityLabel="Search Thriving Skills"
              style={[styles.searchInput, { color: colors.text }]}
              placeholder={
                isBangla ? 'আজকে আপনি কি শিখতে চান?' : 'What do you want to learn today?'
              }
              placeholderTextColor={colors.textMuted}
              value={query}
              onChangeText={setQuery}
              onSubmitEditing={() => {
                if (query.trim()) {
                  recordSearchKeyword(query);
                  saveRecentSearch(query);
                }
              }}
              autoFocus
              clearButtonMode="while-editing"
            />
            {query.length > 0 && (
              <TouchableOpacity
                onPress={() => {
                  triggerHaptic('selection');
                  handleClear();
                }}
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                accessibilityRole="button"
                accessibilityLabel={isBangla ? 'সার্চ মুছুন' : 'Clear search query'}
              >
                <Ionicons name="close-circle" size={18} color={colors.textMuted} />
              </TouchableOpacity>
            )}
          </View>

          <TouchableOpacity
            onPress={() => {
              triggerHaptic('light');
              onClose();
            }}
            style={styles.cancelBtn}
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
              <Text style={{ fontWeight: '800', color: '#059669' }}>{suggestedEnhancement}</Text>
            </Text>
            <View style={styles.nanoBadgeTag}>
              <Text style={styles.nanoBadgeText}>Smart Match</Text>
            </View>
          </TouchableOpacity>
        )}

        {/* Filter Pills */}
        <View
          style={[styles.filterBar, { borderBottomColor: colors.border }]}
          accessibilityRole="tablist"
        >
          {filterTabs.map((tab) => {
            const isSelected = activeFilter === tab.id;
            return (
              <TouchableOpacity
                key={tab.id}
                style={[
                  styles.filterPill,
                  {
                    backgroundColor: isSelected ? colors.primary : colors.surfaceSubtle,
                    borderColor: isSelected ? colors.primary : colors.border,
                  },
                ]}
                accessibilityRole="tab"
                accessibilityState={{ selected: isSelected }}
                accessibilityLabel={
                  isBangla ? `${tab.label} ফিল্টার` : `Filter results by ${tab.label}`
                }
                onPress={() => {
                  triggerHaptic('selection');
                  configureLayoutAnimationIfAllowed();
                  setActiveFilter(tab.id);
                }}
              >
                <Ionicons
                  name={tab.icon as any}
                  size={13}
                  color={
                    isSelected
                      ? colors.onPrimary
                      : tab.id === 'youtube'
                        ? '#FF0000'
                        : colors.textMuted
                  }
                />
                <Text
                  style={[
                    styles.filterPillText,
                    {
                      color: isSelected ? colors.onPrimary : colors.text,
                      fontWeight: isSelected ? '700' : '500',
                    },
                  ]}
                >
                  {tab.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {/* Results List */}
        <FlatList
          data={searchResults}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          ListHeaderComponent={
            query.trim().length > 0 ? (
              <Text style={[styles.resultsCountText, { color: colors.textMuted }]}>
                {isBangla
                  ? `${searchResults.length} টি ফলাফল পাওয়া গেছে`
                  : `${searchResults.length} ${searchResults.length === 1 ? 'match' : 'matches'} found`}
              </Text>
            ) : undefined
          }
          renderItem={({ item }) => (
            <TouchableOpacity
              style={[
                styles.resultItem,
                { backgroundColor: colors.surfaceCard, borderColor: colors.border },
              ]}
              onPress={() => {
                triggerHaptic('light');
                handleSelectItem(item);
              }}
              activeOpacity={0.8}
              accessibilityRole="button"
              accessibilityLabel={`${item.title}, ${item.type}`}
            >
              {item.thumbnail ? (
                <View style={styles.thumbWrapper}>
                  <Image
                    accessible={false}
                    source={getSafeImageSource(item.thumbnail)}
                    style={styles.thumb}
                    {...(Platform.OS === 'web' ? { referrerPolicy: 'no-referrer' } : {})}
                  />
                  {item.type === 'youtube' && (
                    <View style={styles.ytBadge}>
                      <Ionicons name="play" size={10} color="#FFFFFF" />
                    </View>
                  )}
                </View>
              ) : (
                <View style={[styles.fallbackThumb, { backgroundColor: colors.primaryLight }]}>
                  <Ionicons name="school" size={20} color={colors.primary} />
                </View>
              )}

              <View style={styles.resultInfo}>
                <View style={styles.typeBadgeRow}>
                  <View
                    style={[
                      styles.typeBadge,
                      {
                        backgroundColor:
                          item.type === 'course'
                            ? 'rgba(5, 150, 105, 0.12)'
                            : item.type === 'youtube'
                              ? 'rgba(255, 0, 0, 0.1)'
                              : 'rgba(59, 130, 246, 0.12)',
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.typeBadgeText,
                        {
                          color:
                            item.type === 'course'
                              ? '#059669'
                              : item.type === 'youtube'
                                ? '#FF0000'
                                : '#3B82F6',
                        },
                      ]}
                    >
                      {item.type === 'course'
                        ? isBangla
                          ? 'অ্যাক্রেডিটেড কোর্স'
                          : 'ACCREDITED COURSE'
                        : item.type === 'youtube'
                          ? isBangla
                            ? 'ইউটিউব মাস্টারক্লাস'
                            : 'YOUTUBE MASTERCLASS'
                          : isBangla
                            ? 'লাইভ সামিট'
                            : 'LIVE SUMMIT'}
                    </Text>
                  </View>
                </View>

                <Text style={[styles.resultTitle, { color: colors.text }]} numberOfLines={1}>
                  {item.title}
                </Text>
                <Text
                  style={[styles.resultSubtitle, { color: colors.textMuted }]}
                  numberOfLines={1}
                >
                  {item.subtitle}
                </Text>
              </View>

              <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
            </TouchableOpacity>
          )}
          ListEmptyComponent={
            <View style={styles.emptyContainer}>
              <View style={[styles.emptyIconCircle, { backgroundColor: colors.primaryLight }]}>
                <Ionicons
                  name={query.trim() ? 'search-outline' : 'trending-up'}
                  size={26}
                  color={colors.primary}
                />
              </View>
              <Text style={[styles.emptyTitle, { color: colors.text }]}>
                {query.trim()
                  ? isBangla
                    ? 'কোনো ফলাফল পাওয়া যায়নি'
                    : 'No results found'
                  : isBangla
                    ? 'জনপ্রিয় বিজনেস ও এআই স্কিলস'
                    : 'Trending Business & AI Skills'}
              </Text>
              <Text style={[styles.emptySub, { color: colors.textMuted }]}>
                {query.trim()
                  ? isBangla
                    ? `"${query}" এর সাথে মিলে এমন কিছু পাওয়া যায়নি। Agentic AI, Power BI বা Finance লিখে সার্চ করুন।`
                    : `No content matching "${query}". Try searching for Agentic AI, Power BI, or Finance.`
                  : isBangla
                    ? 'জনপ্রিয় মাস্টারক্লাসগুলো দেখতে নিচের স্কিলে ট্যাপ করুন:'
                    : 'Tap any high-demand skill below to discover accredited masterclasses:'}
              </Text>

              {!query.trim() && recentSearches.length > 0 && (
                <View style={styles.recentSearchesSection}>
                  <View style={styles.recentHeaderRow}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                      <Ionicons name="time-outline" size={14} color={colors.primary} />
                      <Text style={[styles.recentSectionTitle, { color: colors.text }]}>
                        {isBangla ? 'সাম্প্রতিক অনুসন্ধান' : 'Recent Searches'}
                      </Text>
                    </View>
                    <TouchableOpacity
                      onPress={clearRecentSearches}
                      hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                      accessibilityRole="button"
                      accessibilityLabel="Clear recent searches"
                    >
                      <Text style={[styles.clearRecentText, { color: colors.textMuted }]}>
                        {isBangla ? 'সব মুছুন' : 'Clear All'}
                      </Text>
                    </TouchableOpacity>
                  </View>
                  <View style={styles.recentChipsWrap}>
                    {recentSearches.map((term, idx) => (
                      <View
                        key={idx}
                        style={[
                          styles.recentChip,
                          { backgroundColor: colors.surfaceCard, borderColor: colors.border },
                        ]}
                      >
                        <TouchableOpacity
                          style={{
                            flexDirection: 'row',
                            alignItems: 'center',
                            gap: 6,
                            flexShrink: 1,
                          }}
                          onPress={() => {
                            triggerHaptic('light');
                            setQuery(term);
                          }}
                          accessibilityRole="button"
                          accessibilityLabel={`Search for ${term}`}
                        >
                          <Ionicons name="search" size={11} color={colors.textMuted} />
                          <Text
                            style={[styles.recentChipText, { color: colors.text }]}
                            numberOfLines={1}
                          >
                            {term}
                          </Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                          onPress={() => removeRecentSearch(term)}
                          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                          style={styles.recentRemoveBtn}
                          accessibilityRole="button"
                          accessibilityLabel={`Remove ${term} from recent searches`}
                        >
                          <Ionicons name="close" size={12} color={colors.textMuted} />
                        </TouchableOpacity>
                      </View>
                    ))}
                  </View>
                </View>
              )}

              {!query.trim() && (
                <View style={styles.trendingPillsGrid}>
                  {(isBangla
                    ? [
                        {
                          label: 'এজেন্টিক এআই ও অটোমেশন',
                          q: 'agentic',
                          icon: 'hardware-chip-outline' as const,
                        },
                        {
                          label: 'বিজনেস লিডারদের জন্য এআই',
                          q: 'ai',
                          icon: 'briefcase-outline' as const,
                        },
                        {
                          label: 'পাওয়ার বিআই ও ডেটা স্টোরিটেলিং',
                          q: 'power bi',
                          icon: 'bar-chart-outline' as const,
                        },
                        {
                          label: 'ফাইন্যান্সিয়াল মডেলিং ও ডিসিএফ',
                          q: 'financial',
                          icon: 'trending-up-outline' as const,
                        },
                        {
                          label: 'ইএসজি ও সাসটেইনেবল স্ট্র্যাটেজি',
                          q: 'esg',
                          icon: 'leaf-outline' as const,
                        },
                        {
                          label: 'গ্রোথ ও পারফরম্যান্স মার্কেটিং',
                          q: 'marketing',
                          icon: 'rocket-outline' as const,
                        },
                      ]
                    : [
                        {
                          label: 'Agentic AI & Workflows',
                          q: 'agentic',
                          icon: 'hardware-chip-outline' as const,
                        },
                        {
                          label: 'AI for Business Leaders',
                          q: 'ai',
                          icon: 'briefcase-outline' as const,
                        },
                        {
                          label: 'Power BI & Storytelling',
                          q: 'power bi',
                          icon: 'bar-chart-outline' as const,
                        },
                        {
                          label: 'Financial Modeling & DCF',
                          q: 'financial',
                          icon: 'trending-up-outline' as const,
                        },
                        {
                          label: 'ESG & Sustainable Strategy',
                          q: 'esg',
                          icon: 'leaf-outline' as const,
                        },
                        {
                          label: 'Growth & Performance',
                          q: 'marketing',
                          icon: 'rocket-outline' as const,
                        },
                      ]
                  ).map((item, idx) => (
                    <TouchableOpacity
                      key={idx}
                      style={[
                        styles.trendingModalPill,
                        {
                          backgroundColor: colors.surfaceCard,
                          borderColor: colors.border,
                        },
                      ]}
                      onPress={() => setQuery(item.q)}
                      accessibilityRole="button"
                      accessibilityLabel={
                        isBangla ? `${item.label} টপিক সার্চ করুন` : `Search for ${item.label}`
                      }
                    >
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 }}>
                        <Ionicons name={item.icon} size={15} color={colors.primary} />
                        <Text style={[styles.trendingModalPillText, { color: colors.text }]}>
                          {item.label}
                        </Text>
                      </View>
                      <Ionicons name="arrow-forward" size={13} color={colors.primary} />
                    </TouchableOpacity>
                  ))}
                </View>
              )}
            </View>
          }
        />
      </SafeAreaView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderBottomWidth: 1,
    gap: 12,
  },
  searchBar: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    height: 44,
    borderRadius: 10,
    gap: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    height: '100%',
  },
  cancelBtn: {
    minWidth: 44,
    minHeight: 44,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 6,
  },
  cancelBtnText: {
    ...typography.button,
    fontWeight: '600',
  },
  nanoEnhanceBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginHorizontal: 16,
    marginTop: 8,
    marginBottom: 4,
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
  filterBar: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderBottomWidth: 1,
    gap: 8,
    rowGap: 6,
  },
  filterPill: {
    minHeight: MIN_TOUCH_TARGET,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    borderRadius: shape.medium,
    borderWidth: 1,
  },
  filterPillText: {
    ...typography.caption,
  },
  listContent: {
    padding: 16,
    gap: 10,
  },
  resultsCountText: {
    ...typography.caption,
    fontWeight: '600',
    marginBottom: 6,
  },
  resultItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 10,
    borderRadius: shape.medium,
    borderWidth: 1,
    gap: 12,
  },
  thumbWrapper: {
    width: 64,
    height: 48,
    borderRadius: 8,
    overflow: 'hidden',
    position: 'relative',
    backgroundColor: '#0F192C',
  },
  thumb: {
    width: '100%',
    height: '100%',
    resizeMode: 'cover',
  },
  ytBadge: {
    position: 'absolute',
    bottom: 3,
    right: 3,
    backgroundColor: '#FF0000',
    width: 16,
    height: 16,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fallbackThumb: {
    width: 64,
    height: 48,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  resultInfo: {
    flex: 1,
  },
  typeBadgeRow: {
    marginBottom: 3,
  },
  typeBadge: {
    alignSelf: 'flex-start',
    paddingHorizontal: 5,
    paddingVertical: 1.5,
    borderRadius: 4,
  },
  typeBadgeText: {
    fontSize: 9,
    fontWeight: '800',
  },
  resultTitle: {
    fontSize: 13,
    fontWeight: '700',
    lineHeight: 18,
    marginBottom: 2,
  },
  resultSubtitle: {
    fontSize: 11,
  },
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 60,
    paddingHorizontal: 32,
    gap: 8,
  },
  emptyTitle: {
    fontSize: 17,
    fontWeight: '700',
    marginTop: 8,
  },
  emptySub: {
    fontSize: 13,
    textAlign: 'center',
    lineHeight: 18,
    marginBottom: 8,
  },
  emptyIconCircle: {
    width: 52,
    height: 52,
    borderRadius: 26,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  recentSearchesSection: {
    width: '100%',
    marginBottom: 16,
    paddingBottom: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: 'rgba(150, 150, 150, 0.2)',
  },
  recentHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  recentSectionTitle: {
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.2,
  },
  clearRecentText: {
    fontSize: 11,
    fontWeight: '600',
  },
  recentChipsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  recentChip: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
    gap: 6,
    maxWidth: '100%',
  },
  recentChipText: {
    fontSize: 12,
    fontWeight: '600',
  },
  recentRemoveBtn: {
    padding: 2,
    justifyContent: 'center',
    alignItems: 'center',
  },
  trendingPillsGrid: {
    width: '100%',
    gap: 8,
    marginTop: 8,
  },
  trendingModalPill: {
    minHeight: MIN_TOUCH_TARGET,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderRadius: 12,
    borderWidth: 1,
  },
  trendingModalPillText: {
    fontSize: 13,
    fontWeight: '600',
  },
});
