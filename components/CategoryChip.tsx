import React from 'react';
import { TouchableOpacity, Text, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Palette } from '@/constants/Colors';
import { Typography, Spacing } from '@/constants/Theme';
import { Category } from '@/types';
import { useLanguage } from '@/i18n/LanguageContext';

interface CategoryChipProps {
  category: Category;
  selected?: boolean;
  onPress: () => void;
  layout?: 'grid' | 'chip';
}

export const CategoryChip: React.FC<CategoryChipProps> = ({
  category,
  selected = false,
  onPress,
  layout = 'grid',
}) => {
  const { language } = useLanguage();

  const title =
    language === 'ar'
      ? category.titleAr
      : language === 'am'
      ? category.titleAm
      : category.titleEn;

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
        size={26}
        color={selected ? Palette.white : Palette.forestGreen}
      />
      <Text style={[styles.gridText, selected && styles.gridTextSelected]}>
        {title}
      </Text>
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  gridCard: {
    width: '30%',
    aspectRatio: 1,
    backgroundColor: '#FFFFFF',
    borderRadius: Spacing.cardRadius,
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.sm,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 2,
    marginBottom: Spacing.md,
  },
  gridCardSelected: {
    backgroundColor: Palette.forestGreen,
    borderColor: Palette.forestGreen,
  },
  gridText: {
    fontSize: Typography.fontSizes.xs + 1,
    fontWeight: Typography.fontWeights.semibold,
    color: Palette.darkText,
    marginTop: Spacing.xs + 2,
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
});
