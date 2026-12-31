import React from 'react';
import { View, ViewStyle } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useTheme } from '../../context/ThemeContext';

export type CategoryDepartmentId =
  | 'generative-ai'
  | 'excel'
  | 'finance-accounting-legal'
  | 'human-resource-management'
  | 'leadership-management'
  | 'personal-development'
  | 'supply-chain-management'
  | 'data-science'
  | 'job-seekers-skills'
  | 'research-courses'
  | 'business-strategy'
  | 'design'
  | 'software'
  | 'networking'
  | 'marketing'
  | 'hacking'
  | 'development'
  | 'fitness'
  | 'business';

interface CategoryIllustrationIconProps {
  category: CategoryDepartmentId | string;
  size?: number;
  style?: ViewStyle;
}

type IoniconName = React.ComponentProps<typeof Ionicons>['name'];

function resolveDepartmentIcon(category: string): {
  icon: IoniconName;
  useAccent?: boolean;
} {
  const normCat = (category || '').toLowerCase().trim();

  if (
    normCat === 'supply-chain-management' ||
    normCat === 'supply-chain' ||
    normCat.includes('supply') ||
    normCat.includes('logistics') ||
    normCat.includes('procurement')
  ) {
    return { icon: 'cube-outline' };
  }
  if (
    normCat === 'generative-ai' ||
    normCat.includes('generative') ||
    normCat.includes('agentic') ||
    normCat.includes('prompt') ||
    normCat === 'ai'
  ) {
    return { icon: 'sparkles-outline', useAccent: true };
  }
  if (
    normCat === 'excel' ||
    normCat.includes('excel') ||
    normCat.includes('spreadsheet') ||
    normCat.includes('power bi')
  ) {
    return { icon: 'grid-outline' };
  }
  if (
    normCat === 'finance-accounting-legal' ||
    normCat.includes('finance') ||
    normCat.includes('accounting') ||
    normCat.includes('legal') ||
    normCat.includes('tax') ||
    normCat.includes('vat')
  ) {
    return { icon: 'calculator-outline' };
  }
  if (
    normCat === 'human-resource-management' ||
    normCat.includes('human-resource') ||
    normCat.includes('hr') ||
    normCat.includes('people') ||
    normCat.includes('talent')
  ) {
    return { icon: 'people-outline' };
  }
  if (
    normCat === 'leadership-management' ||
    normCat.includes('leadership') ||
    normCat.includes('management')
  ) {
    return { icon: 'ribbon-outline', useAccent: true };
  }
  if (
    normCat === 'personal-development' ||
    normCat.includes('personal') ||
    normCat.includes('soft') ||
    normCat.includes('communication') ||
    normCat.includes('productivity')
  ) {
    return { icon: 'bulb-outline' };
  }
  if (
    normCat === 'data-science' ||
    normCat.includes('data') ||
    normCat.includes('analytics') ||
    normCat.includes('sql') ||
    normCat.includes('python')
  ) {
    return { icon: 'bar-chart-outline' };
  }
  if (
    normCat === 'job-seekers-skills' ||
    normCat.includes('job') ||
    normCat.includes('career') ||
    normCat.includes('interview') ||
    normCat.includes('cv')
  ) {
    return { icon: 'briefcase-outline', useAccent: true };
  }
  if (
    normCat === 'research-courses' ||
    normCat.includes('research') ||
    normCat.includes('academic') ||
    normCat.includes('thesis')
  ) {
    return { icon: 'flask-outline' };
  }
  if (
    normCat === 'business-strategy' ||
    normCat.includes('strategy') ||
    normCat.includes('entrepreneur')
  ) {
    return { icon: 'compass-outline' };
  }
  if (normCat === 'design' || normCat.includes('ui') || normCat.includes('graphic')) {
    return { icon: 'color-palette-outline', useAccent: true };
  }
  if (normCat === 'software' || normCat.includes('app') || normCat.includes('cloud')) {
    return { icon: 'laptop-outline' };
  }
  if (normCat === 'networking' || normCat.includes('network') || normCat.includes('devops')) {
    return { icon: 'globe-outline' };
  }
  if (normCat === 'marketing' || normCat.includes('seo') || normCat.includes('sales')) {
    return { icon: 'megaphone-outline', useAccent: true };
  }
  if (normCat === 'hacking' || normCat.includes('security') || normCat.includes('cyber')) {
    return { icon: 'shield-checkmark-outline' };
  }
  if (normCat === 'development' || normCat.includes('code') || normCat.includes('web')) {
    return { icon: 'code-slash-outline' };
  }
  if (normCat === 'fitness' || normCat.includes('health') || normCat.includes('wellness')) {
    return { icon: 'fitness-outline', useAccent: true };
  }
  if (normCat === 'business') {
    return { icon: 'trending-up-outline' };
  }

  return { icon: 'school-outline' };
}

/**
 * Lightweight, theme-aware department icon badge using vector Ionicons.
 * Avoids heavy multi-gradient SVG rasterization on low/mid-range Android devices.
 */
export const CategoryIllustrationIcon: React.FC<CategoryIllustrationIconProps> = React.memo(
  function CategoryIllustrationIcon({ category, size = 52, style }) {
    const { colors } = useTheme();
    const { icon, useAccent } = resolveDepartmentIcon(category);

    const bgColor = useAccent ? colors.accentLight : colors.primaryLight;
    const fgColor = useAccent ? colors.accent : colors.primary;
    const iconSize = Math.round(size * 0.54);
    const radius = Math.round(size * 0.28);

    return (
      <View
        style={[
          {
            width: size,
            height: size,
            borderRadius: radius,
            borderCurve: 'continuous',
            backgroundColor: bgColor,
            alignItems: 'center',
            justifyContent: 'center',
          },
          style,
        ]}
      >
        <Ionicons name={icon} size={iconSize} color={fgColor} />
      </View>
    );
  }
);
