import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { ThemeColors } from '../../theme/colors';
import { LearnPressCourseFilter } from '../../types';
import { triggerHaptic } from '../../utils/haptics';
import { MIN_TOUCH_TARGET } from '../../theme/typography';

export interface LearnPressCourseStats {
  enrolledCount: number;
  inProgressCount: number;
  finishedCount: number;
  passedCount: number;
  failedCount: number;
}

interface LearnPressStatsGridProps {
  stats: LearnPressCourseStats;
  activeFilter: LearnPressCourseFilter;
  onSelectFilter: (filter: LearnPressCourseFilter) => void;
  colors: ThemeColors;
  isBangla: boolean;
  isDark: boolean;
  showSubTabs?: boolean;
  compactTabs?: boolean;
}

interface StatCardConfig {
  id: string;
  filter: LearnPressCourseFilter;
  titleEn: string;
  titleBn: string;
  count: number;
  iconName: keyof typeof Ionicons.glyphMap;
  color: string;
  lightBg: string;
  darkBg: string;
}

export const LearnPressStatsGrid: React.FC<LearnPressStatsGridProps> = ({
  stats,
  activeFilter,
  onSelectFilter,
  colors,
  isBangla,
  isDark,
  showSubTabs = false,
  compactTabs = false,
}) => {
  const filterPills: {
    id: LearnPressCourseFilter;
    labelEn: string;
    labelBn: string;
    count: number;
    icon: keyof typeof Ionicons.glyphMap;
    color: string;
  }[] = [
    {
      id: 'all',
      labelEn: 'All',
      labelBn: 'সকল',
      count: stats.enrolledCount,
      icon: 'layers-outline',
      color: '#0D9488',
    },
    {
      id: 'in-progress',
      labelEn: 'In Progress',
      labelBn: 'চলমান',
      count: stats.inProgressCount,
      icon: 'time-outline',
      color: '#9333EA',
    },
    {
      id: 'finished',
      labelEn: 'Finished',
      labelBn: 'সম্পন্ন',
      count: stats.finishedCount,
      icon: 'ribbon-outline',
      color: '#E34234',
    },
    {
      id: 'passed',
      labelEn: 'Passed',
      labelBn: 'উত্তীর্ণ',
      count: stats.passedCount,
      icon: 'checkmark-circle-outline',
      color: '#16A34A',
    },
  ];
  if (stats.failedCount > 0) {
    filterPills.push({
      id: 'failed',
      labelEn: 'Failed',
      labelBn: 'অনুত্তীর্ণ',
      count: stats.failedCount,
      icon: 'close-circle-outline',
      color: '#EF4444',
    });
  }

  if (compactTabs) {
    return (
      <View style={styles.compactContainer}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.compactScroll}
          accessibilityRole="tablist"
        >
          {filterPills.map((pill) => {
            const isSelected = activeFilter === pill.id;
            return (
              <TouchableOpacity
                key={pill.id}
                style={[
                  styles.compactPill,
                  {
                    backgroundColor: isSelected
                      ? isDark
                        ? 'rgba(227, 66, 52, 0.16)'
                        : colors.primary
                      : isDark
                        ? colors.surfaceSubtle
                        : '#F1F5F9',
                    borderColor: isSelected ? (isDark ? '#E34234' : colors.primary) : colors.border,
                  },
                ]}
                onPress={() => {
                  triggerHaptic('selection');
                  onSelectFilter(pill.id);
                }}
                activeOpacity={0.75}
                accessibilityRole="tab"
                accessibilityState={{ selected: isSelected }}
                accessibilityLabel={`${isBangla ? pill.labelBn : pill.labelEn} (${pill.count})`}
              >
                <Ionicons
                  name={pill.icon}
                  size={14}
                  color={isSelected ? (isDark ? '#E34234' : colors.onPrimary) : colors.textMuted}
                />
                <Text
                  style={[
                    styles.compactPillLabel,
                    {
                      color: isSelected ? (isDark ? '#E34234' : colors.onPrimary) : colors.text,
                      fontWeight: isSelected ? '700' : '500',
                    },
                  ]}
                >
                  {isBangla ? pill.labelBn : pill.labelEn}
                </Text>
                <View
                  style={[
                    styles.compactCountBadge,
                    {
                      backgroundColor: isSelected
                        ? isDark
                          ? '#E34234'
                          : 'rgba(255, 255, 255, 0.25)'
                        : isDark
                          ? 'rgba(255, 255, 255, 0.08)'
                          : 'rgba(0, 0, 0, 0.06)',
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.compactCountText,
                      {
                        color: isSelected
                          ? isDark
                            ? '#FFFFFF'
                            : colors.onPrimary
                          : colors.textMuted,
                        fontWeight: '700',
                      },
                    ]}
                  >
                    {pill.count}
                  </Text>
                </View>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>
    );
  }

  const cards: StatCardConfig[] = [
    {
      id: 'enrolled',
      filter: 'all',
      titleEn: 'Enrolled Course',
      titleBn: 'এনরোল্ড কোর্স',
      count: stats.enrolledCount,
      iconName: 'book-outline',
      color: isDark ? '#F1F5F9' : '#102F53',
      lightBg: 'rgba(16, 47, 83, 0.08)',
      darkBg: colors.surfaceSubtle,
    },
    {
      id: 'inprogress',
      filter: 'in-progress',
      titleEn: 'In Progress Course',
      titleBn: 'চলমান কোর্স',
      count: stats.inProgressCount,
      iconName: 'time-outline',
      color: isDark ? '#93C5FD' : '#1D4476',
      lightBg: 'rgba(29, 68, 118, 0.1)',
      darkBg: colors.surfaceSubtle,
    },
    {
      id: 'finished',
      filter: 'finished',
      titleEn: 'Finished Course',
      titleBn: 'সম্পন্ন কোর্স',
      count: stats.finishedCount,
      iconName: 'ribbon-outline',
      color: '#E34234',
      lightBg: 'rgba(227, 66, 52, 0.1)',
      darkBg: colors.surfaceSubtle,
    },
    {
      id: 'passed',
      filter: 'passed',
      titleEn: 'Passed Course',
      titleBn: 'উত্তীর্ণ কোর্স',
      count: stats.passedCount,
      iconName: 'checkmark-circle-outline',
      color: isDark ? '#34D399' : '#047857',
      lightBg: 'rgba(4, 120, 87, 0.1)',
      darkBg: colors.surfaceSubtle,
    },
    {
      id: 'failed',
      filter: 'failed',
      titleEn: 'Failed Course',
      titleBn: 'অনুত্তীর্ণ কোর্স',
      count: stats.failedCount,
      iconName: 'close-circle-outline',
      color: isDark ? '#F87171' : '#DC2626',
      lightBg: 'rgba(220, 38, 38, 0.1)',
      darkBg: colors.surfaceSubtle,
    },
  ];

  const tabs: { id: LearnPressCourseFilter; labelEn: string; labelBn: string }[] = [
    { id: 'all', labelEn: 'All', labelBn: 'সকল' },
    { id: 'in-progress', labelEn: 'In Progress', labelBn: 'চলমান' },
    { id: 'finished', labelEn: 'Finished', labelBn: 'সম্পন্ন' },
    { id: 'passed', labelEn: 'Passed', labelBn: 'উত্তীর্ণ' },
    { id: 'failed', labelEn: 'Failed', labelBn: 'অনুত্তীর্ণ' },
  ];

  const handleCardPress = (filter: LearnPressCourseFilter) => {
    triggerHaptic('selection');
    onSelectFilter(filter);
  };

  return (
    <View style={styles.container}>
      {/* 5 Authentic LearnPress KPI Stat Cards */}
      <View style={styles.grid}>
        {cards.map((card) => {
          const isCardSelected = activeFilter === card.filter;
          const bgIconColor = isDark ? card.darkBg : card.lightBg;

          return (
            <TouchableOpacity
              key={card.id}
              style={[
                styles.card,
                {
                  backgroundColor: colors.surfaceCard,
                  borderColor: isCardSelected ? card.color : colors.border,
                  borderWidth: isCardSelected ? 2 : 1,
                },
              ]}
              onPress={() => handleCardPress(card.filter)}
              activeOpacity={0.7}
              accessibilityRole="button"
              accessibilityLabel={`${isBangla ? card.titleBn : card.titleEn}: ${card.count}`}
              accessibilityState={{ selected: isCardSelected }}
            >
              <View style={[styles.iconCircle, { backgroundColor: bgIconColor }]}>
                <Ionicons name={card.iconName} size={22} color={card.color} />
              </View>
              <View style={styles.textContainer}>
                <Text
                  style={[
                    styles.cardTitle,
                    { color: colors.text },
                    isCardSelected && { fontWeight: '700' },
                  ]}
                  numberOfLines={2}
                >
                  {isBangla ? card.titleBn : card.titleEn}
                </Text>
                <Text style={[styles.cardCount, { color: colors.text }]}>{card.count}</Text>
              </View>
            </TouchableOpacity>
          );
        })}
      </View>

      {/* Optional Sub-Filter Tabs Underneath (disabled by default to prevent stacked redundancy) */}
      {showSubTabs && (
        <View style={[styles.tabBarWrapper, { borderBottomColor: colors.borderSubtle }]}>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.tabBarScroll}
            accessibilityRole="tablist"
          >
            {tabs.map((tab) => {
              const isActive = activeFilter === tab.id;
              const activeColor = colors.primary;

              return (
                <TouchableOpacity
                  key={tab.id}
                  style={[
                    styles.tabItem,
                    isActive && {
                      borderBottomColor: activeColor,
                      borderBottomWidth: 3,
                    },
                  ]}
                  onPress={() => {
                    triggerHaptic('selection');
                    onSelectFilter(tab.id);
                  }}
                  accessibilityRole="tab"
                  accessibilityState={{ selected: isActive }}
                  accessibilityLabel={`${isBangla ? tab.labelBn : tab.labelEn} tab`}
                >
                  <Text
                    style={[
                      styles.tabLabel,
                      {
                        color: isActive ? (isDark ? '#FFFFFF' : colors.primary) : colors.textMuted,
                        fontWeight: isActive ? '700' : '500',
                      },
                    ]}
                  >
                    {isBangla ? tab.labelBn : tab.labelEn}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    marginBottom: 16,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    marginBottom: 20,
  },
  card: {
    flex: 1,
    minWidth: 150,
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
    paddingHorizontal: 14,
    borderRadius: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 3,
    elevation: 2,
    minHeight: MIN_TOUCH_TARGET,
  },
  iconCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
    flexShrink: 0,
  },
  textContainer: {
    flex: 1,
    justifyContent: 'center',
  },
  cardTitle: {
    fontSize: 13,
    fontWeight: '600',
    lineHeight: 18,
  },
  cardCount: {
    fontSize: 18,
    fontWeight: '800',
    marginTop: 2,
  },
  tabBarWrapper: {
    borderBottomWidth: 1,
  },
  tabBarScroll: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 4,
  },
  tabItem: {
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderBottomWidth: 3,
    borderBottomColor: 'transparent',
    minHeight: MIN_TOUCH_TARGET,
    justifyContent: 'center',
    alignItems: 'center',
  },
  tabLabel: {
    fontSize: 15,
  },
  compactContainer: {
    marginBottom: 12,
  },
  compactScroll: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 4,
    paddingHorizontal: 2,
  },
  compactPill: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 7,
    paddingHorizontal: 12,
    borderRadius: 20,
    borderWidth: 1,
    minHeight: 38,
    gap: 6,
  },
  compactPillLabel: {
    fontSize: 12.5,
  },
  compactCountBadge: {
    paddingHorizontal: 6,
    paddingVertical: 1.5,
    borderRadius: 10,
    minWidth: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  compactCountText: {
    fontSize: 11,
  },
});
