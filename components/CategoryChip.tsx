import React from 'react';
import { TouchableOpacity, Text, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Palette } from '@/constants/Colors';
import { Typography, Spacing } from '@/constants/Theme';
import { Category } from '@/types';
import { useLanguage } from '@/i18n/LanguageContext';

interface CategoryChipProps {
  category: Category;
  selected?: boolean;
  onPress: () => void;
  layout?: 'grid' | 'chip' | 'card';
}

export const CategoryChip: React.FC<CategoryChipProps> = ({
  category,
  selected = false,
  onPress,
  layout = 'grid',
}) => {
  const { language, t } = useLanguage();

  const title =
    language === 'ar'
      ? category.titleAr
      : language === 'am'
      ? category.titleAm
      : category.titleEn;

  const description =
    language === 'ar'
      ? category.descriptionAr
      : language === 'am'
      ? category.descriptionAm
      : category.descriptionEn;

  if (layout === 'card') {
    return (
      <TouchableOpacity
        activeOpacity={0.8}
        onPress={onPress}
        style={styles.fullCard}
        accessibilityRole="button"
        accessibilityLabel={`${title}, ${category.lessonCount} lessons`}
      >
        <View style={styles.cardHeader}>
          <View style={styles.cardIconWrap}>
            <Ionicons name={category.icon as any} size={24} color={Palette.forestGreen} />
          </View>
          <View style={styles.countBadge}>
            <Text style={styles.countBadgeText}>
              {category.lessonCount} {t('audioTag')}
            </Text>
          </View>
        </View>
        <Text style={styles.cardTitle}>{title}</Text>
        <Text style={styles.cardDesc} numberOfLines={2}>
          {description}
        </Text>
        <View style={styles.cardFooter}>
          <Text style={styles.cardFooterText}>{t('categoryLessons')}</Text>
          <Ionicons name="arrow-forward" size={14} color={Palette.forestGreen} />
        </View>
      </TouchableOpacity>
    );
  }

  if (layout === 'chip') {
    return (
      <TouchableOpacity
        activeOpacity={0.7}
        onPress={onPress}
        style={[styles.chip, selected && styles.chipSelected]}
        accessibilityRole="button"
        accessibilityLabel={title}
      >
        <Ionicons
          name={category.icon as any}
          size={16}
          color={selected ? Palette.white : Palette.forestGreen}
          style={styles.chipIcon}
        />
        <Text style={[styles.chipText, selected && styles.chipTextSelected]}>
          {title}
        </Text>
      </TouchableOpacity>
    );
  }

  return (
    <TouchableOpacity
      activeOpacity={0.7}
      onPress={onPress}
      style={[styles.gridCard, selected && styles.gridCardSelected]}
      accessibilityRole="button"
      accessibilityLabel={title}
    >
      <Ionicons
        name={category.icon as any}
        size={24}
        color={selected ? Palette.white : Palette.forestGreen}
      />
      <Text style={[styles.gridText, selected && styles.gridTextSelected]} numberOfLines={1}>
        {title}
      </Text>
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  gridCard: {
    width: '31%',
    aspectRatio: 1.05,
    backgroundColor: '#FFFFFF',
    borderRadius: Spacing.cardRadius,
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.xs + 2,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 2,
    marginBottom: Spacing.sm + 2,
  },
  gridCardSelected: {
    backgroundColor: Palette.forestGreen,
    borderColor: Palette.forestGreen,
  },
  gridText: {
    fontSize: Typography.fontSizes.xs,
    fontWeight: Typography.fontWeights.semibold,
    color: Palette.darkText,
    marginTop: 4,
    textAlign: 'center',
  },
  gridTextSelected: {
    color: Palette.white,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderRadius: Spacing.chipRadius,
    backgroundColor: Palette.white,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    marginRight: Spacing.sm,
  },
  chipSelected: {
    backgroundColor: Palette.forestGreen,
    borderColor: Palette.forestGreen,
  },
  chipIcon: {
    marginRight: 6,
  },
  chipText: {
    fontSize: Typography.fontSizes.sm,
    fontWeight: Typography.fontWeights.medium,
    color: Palette.darkText,
  },
  chipTextSelected: {
    color: Palette.white,
    fontWeight: Typography.fontWeights.semibold,
  },
  fullCard: {
    backgroundColor: Palette.white,
    borderRadius: Spacing.cardRadius,
    padding: Spacing.lg,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    marginBottom: Spacing.md,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 3,
    elevation: 2,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: Spacing.sm,
  },
  cardIconWrap: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#E8F5E9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  countBadge: {
    backgroundColor: Palette.goldMuted,
    paddingHorizontal: Spacing.sm + 2,
    paddingVertical: 3,
    borderRadius: 12,
  },
  countBadgeText: {
    fontSize: Typography.fontSizes.xs,
    fontWeight: '700',
    color: Palette.forestGreen,
  },
  cardTitle: {
    fontSize: Typography.fontSizes.lg,
    fontWeight: Typography.fontWeights.bold,
    color: Palette.darkText,
    marginBottom: 4,
  },
  cardDesc: {
    fontSize: Typography.fontSizes.sm,
    color: Palette.mutedText,
    lineHeight: 19,
    marginBottom: Spacing.md,
  },
  cardFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: Spacing.sm,
    borderTopWidth: 1,
    borderTopColor: '#F3F4F6',
  },
  cardFooterText: {
    fontSize: Typography.fontSizes.xs + 1,
    fontWeight: Typography.fontWeights.bold,
    color: Palette.forestGreen,
  },
});
