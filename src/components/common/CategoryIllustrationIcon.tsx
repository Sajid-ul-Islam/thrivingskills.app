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

function resolveDepartmentIcon(category: string): IoniconName {
  const normCat = (category || '').toLowerCase().trim();

  if (
    normCat === 'supply-chain-management' ||
    normCat === 'supply-chain' ||
    normCat.includes('supply') ||
    normCat.includes('logistics') ||
    normCat.includes('procurement')
  ) {
    return 'cube-outline';
  }
  if (
    normCat === 'generative-ai' ||
    normCat.includes('generative') ||
    normCat.includes('agentic') ||
    normCat.includes('prompt') ||
    normCat === 'ai'
  ) {
    return 'sparkles-outline';
  }
  if (
    normCat === 'excel' ||
    normCat.includes('excel') ||
    normCat.includes('spreadsheet') ||
    normCat.includes('power bi')
  ) {
    return 'grid-outline';
  }
  if (
    normCat === 'finance-accounting-legal' ||
    normCat.includes('finance') ||
    normCat.includes('accounting') ||
    normCat.includes('legal') ||
    normCat.includes('tax') ||
    normCat.includes('vat')
  ) {
    return 'calculator-outline';
  }
  if (
    normCat === 'human-resource-management' ||
    normCat.includes('human-resource') ||
    normCat.includes('hr') ||
    normCat.includes('people') ||
    normCat.includes('talent')
  ) {
    return 'people-outline';
  }
  if (
    normCat === 'leadership-management' ||
    normCat.includes('leadership') ||
    normCat.includes('management')
  ) {
    return 'ribbon-outline';
  }
  if (
    normCat === 'personal-development' ||
    normCat.includes('personal') ||
    normCat.includes('soft') ||
    normCat.includes('communication') ||
    normCat.includes('productivity')
  ) {
    return 'bulb-outline';
  }
  if (
    normCat === 'data-science' ||
    normCat.includes('data') ||
    normCat.includes('analytics') ||
    normCat.includes('sql') ||
    normCat.includes('python')
  ) {
    return 'bar-chart-outline';
  }
  if (
    normCat === 'job-seekers-skills' ||
    normCat.includes('job') ||
    normCat.includes('career') ||
    normCat.includes('interview') ||
    normCat.includes('cv')
  ) {
    return 'briefcase-outline';
  }
  if (
    normCat === 'research-courses' ||
    normCat.includes('research') ||
    normCat.includes('academic') ||
    normCat.includes('thesis')
  ) {
    return 'flask-outline';
  }
  if (
    normCat === 'business-strategy' ||
    normCat.includes('strategy') ||
    normCat.includes('entrepreneur')
  ) {
    return 'compass-outline';
  }
  if (normCat === 'design' || normCat.includes('ui') || normCat.includes('graphic')) {
    return 'color-palette-outline';
  }
  if (normCat === 'software' || normCat.includes('app') || normCat.includes('cloud')) {
    return 'laptop-outline';
  }
  if (normCat === 'networking' || normCat.includes('network') || normCat.includes('devops')) {
    return 'globe-outline';
  }
  if (normCat === 'marketing' || normCat.includes('seo') || normCat.includes('sales')) {
    return 'megaphone-outline';
  }
  if (normCat === 'hacking' || normCat.includes('security') || normCat.includes('cyber')) {
    return 'shield-checkmark-outline';
  }
  if (normCat === 'development' || normCat.includes('code') || normCat.includes('web')) {
    return 'code-slash-outline';
  }
  if (normCat === 'fitness' || normCat.includes('health') || normCat.includes('wellness')) {
    return 'fitness-outline';
  }
  if (normCat === 'business') {
    return 'trending-up-outline';
  }

  return 'school-outline';
}

/**
 * Lightweight, theme-aware department icon badge using vector Ionicons.
 * Avoids heavy multi-gradient SVG rasterization on low/mid-range Android devices.
 */
export const CategoryIllustrationIcon: React.FC<CategoryIllustrationIconProps> = React.memo(
  function CategoryIllustrationIcon({ category, size = 52, style }) {
    const { colors } = useTheme();
    const icon = resolveDepartmentIcon(category);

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
            backgroundColor: colors.primaryLight,
            alignItems: 'center',
            justifyContent: 'center',
          },
          style,
        ]}
      >
        <Ionicons name={icon} size={iconSize} color={colors.primary} />
      </View>
    );
  }
);
