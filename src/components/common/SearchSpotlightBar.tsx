import { View, Text, StyleSheet, TouchableOpacity, ScrollView } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useTheme } from '../../context/ThemeContext';
import { useLanguage } from '../../context/LanguageContext';
import { useResponsive } from '../../theme/responsive';
import { shape } from '../../theme/shapes';

interface SearchSpotlightBarProps {
  onPress: () => void;
  onSelectTag?: (tag: string) => void;
  hideSearchBox?: boolean;
}

const TRENDING_TAGS: {
  label: string;
  query: string;
  icon: React.ComponentProps<typeof Ionicons>['name'];
}[] = [
  { label: 'Agentic AI', query: 'agentic', icon: 'hardware-chip-outline' },
  { label: 'AI for Business', query: 'ai', icon: 'briefcase-outline' },
  { label: 'Power BI Data', query: 'power bi', icon: 'bar-chart-outline' },
  { label: 'Financial Modeling', query: 'finance', icon: 'trending-up-outline' },
  { label: 'ESG Strategy', query: 'esg', icon: 'leaf-outline' },
  { label: 'Growth Marketing', query: 'marketing', icon: 'rocket-outline' },
];

export const SearchSpotlightBar: React.FC<SearchSpotlightBarProps> = ({
  onPress,
  onSelectTag,
  hideSearchBox = false,
}) => {
  const { colors, isDark } = useTheme();
  const { isBangla } = useLanguage();
  const { isTablet } = useResponsive();

  return (
    <View style={styles.container}>
      {/* Primary Search Launcher Bar */}
      {!hideSearchBox && (
        <TouchableOpacity
          style={[
            styles.searchBox,
            isTablet && { minHeight: 52, paddingHorizontal: 16 },
            {
              backgroundColor: isDark ? colors.surfaceCard : '#FFFFFF',
              borderColor: colors.border,
            },
          ]}
          onPress={onPress}
          activeOpacity={0.85}
          accessibilityRole="button"
          accessibilityLabel={isBangla ? 'কোর্স ও টপিক সার্চ করুন' : 'Search courses and topics'}
        >
          <Ionicons name="search" size={isTablet ? 20 : 18} color={colors.primary} />
          <Text
            style={[
              styles.placeholderText,
              isTablet && { fontSize: 14 },
              { color: colors.textMuted },
            ]}
            numberOfLines={1}
          >
            {isBangla ? 'কোর্স ও স্কিল সার্চ করুন...' : 'Search courses and skills...'}
          </Text>
          <View style={[styles.cmdKChip, { backgroundColor: colors.surfaceSubtle }]}>
            <Ionicons name="search" size={12} color={colors.primary} />
            <Text style={[styles.cmdKText, { color: colors.primary }]}>Quick Search</Text>
          </View>
        </TouchableOpacity>
      )}

      {/* Trending Tag Chips */}
      <View style={styles.tagsRow}>
        <Text style={[styles.trendingLabel, { color: colors.textMuted }]}>TRENDING:</Text>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.tagsScrollContent}
        >
          {TRENDING_TAGS.map((tag, idx) => (
            <TouchableOpacity
              key={idx}
              style={[
                styles.tagPill,
                {
                  backgroundColor: isDark ? colors.surfaceSubtle : '#F1F5F9',
                  borderColor: colors.border,
                },
              ]}
              onPress={() => (onSelectTag ? onSelectTag(tag.query) : onPress())}
              activeOpacity={0.7}
              hitSlop={{ top: 12, bottom: 12, left: 6, right: 6 }}
              accessibilityRole="button"
              accessibilityLabel={tag.label}
            >
              <Ionicons name={tag.icon} size={12} color={colors.primary} />
              <Text style={[styles.tagText, { color: colors.text }]}>{tag.label}</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: 16,
    marginVertical: 4,
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: shape.large,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 8,
    minHeight: 44,
    gap: 10,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 3,
    elevation: 1,
  },
  placeholderText: {
    flex: 1,
    minWidth: 0,
    fontSize: 13,
  },
  cmdKChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: shape.medium,
    flexShrink: 0,
  },
  cmdKText: {
    fontSize: 10,
    fontWeight: '800',
  },
  tagsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 6,
  },
  tagsScrollContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingRight: 16,
  },
  trendingLabel: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.5,
    marginRight: 2,
  },
  tagPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: shape.full,
    borderWidth: 1,
  },
  tagText: {
    fontSize: 11,
    fontWeight: '600',
  },
});
