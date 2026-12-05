import React, { useCallback, useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

import { BrandLogo } from '@/components/BrandLogo';
import { Palette } from '@/constants/Colors';
import { SHEIKH_ABU_DHAR_SCHOLAR } from '@/constants/scholar';
import { Spacing, Typography } from '@/constants/Theme';
import { useLanguage } from '@/i18n/LanguageContext';
import { progressService } from '@/services/progressService';

interface AppHeaderProps {
  onAddPress?: () => void;
}

export const AppHeader: React.FC<AppHeaderProps> = ({ onAddPress }) => {
  const router = useRouter();
  const { language, cycleLanguage, t } = useLanguage();
  const [completedCount, setCompletedCount] = useState<number>(0);

  useFocusEffect(
    useCallback(() => {
      progressService
        .getCompletedLessonIds()
        .then((ids) => setCompletedCount(ids.length))
        .catch(() => {});
    }, [])
  );

  const langBadge = language === 'ar' ? 'AR' : language === 'am' ? 'አማ' : 'EN';

  return (
    <View style={styles.headerRow}>
      <TouchableOpacity
        activeOpacity={0.8}
        onPress={() => router.push('/scholar' as any)}
        style={styles.brandLeft}
        accessibilityRole="button"
        accessibilityLabel={SHEIKH_ABU_DHAR_SCHOLAR.displayName}
      >
        <BrandLogo size={36} />
        <View style={styles.brandTextWrap}>
          <Text style={styles.brandTitle} numberOfLines={1}>
            {SHEIKH_ABU_DHAR_SCHOLAR.nameAm}
          </Text>
          <Text style={styles.channelSub} numberOfLines={1}>
            {SHEIKH_ABU_DHAR_SCHOLAR.channelHandle}
          </Text>
        </View>
      </TouchableOpacity>

      <View style={styles.actionsRight}>
        <View style={styles.streakPill} accessibilityLabel={`${completedCount} completed`}>
          <Ionicons name="flame" size={14} color="#D97706" />
          <Text style={styles.streakText}>{completedCount}</Text>
        </View>

        <TouchableOpacity
          onPress={() => router.push('/scholar' as any)}
          style={styles.scholarPill}
          accessibilityRole="button"
          accessibilityLabel={SHEIKH_ABU_DHAR_SCHOLAR.displayName}
        >
          <Ionicons name="person-outline" size={14} color={Palette.forestGreen} />
        </TouchableOpacity>

        <TouchableOpacity
          onPress={cycleLanguage}
          style={styles.langPill}
          accessibilityRole="button"
          accessibilityLabel="Switch language"
        >
          <Ionicons name="globe-outline" size={14} color={Palette.forestGreen} />
          <Text style={styles.langText}>{langBadge}</Text>
        </TouchableOpacity>

        <TouchableOpacity
          onPress={onAddPress || (() => router.push('/telegram-lessons' as any))}
          style={styles.addBtn}
          accessibilityRole="button"
          accessibilityLabel={t('addTelegramLesson')}
        >
          <Ionicons name="add" size={18} color={Palette.white} />
        </TouchableOpacity>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.sm,
    paddingBottom: Spacing.sm,
    gap: Spacing.sm,
  },
  brandLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  brandTextWrap: {
    flex: 1,
  },
  brandTitle: {
    fontSize: Typography.fontSizes.base,
    fontWeight: Typography.fontWeights.bold,
    color: Palette.forestGreen,
  },
  channelSub: {
    fontSize: Typography.fontSizes.xs,
    color: Palette.mutedText,
    marginTop: 1,
  },
  actionsRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  streakPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: Palette.goldMuted,
    paddingHorizontal: 8,
    paddingVertical: 6,
    borderRadius: Spacing.chipRadius,
  },
  streakText: {
    fontSize: Typography.fontSizes.xs,
    fontWeight: Typography.fontWeights.bold,
    color: '#92400E',
  },
  langPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: Palette.lightGreen,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: Spacing.chipRadius,
    borderWidth: 1,
    borderColor: '#C8E6C9',
  },
  scholarPill: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: Palette.lightGreen,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#C8E6C9',
  },
  langText: {
    fontSize: Typography.fontSizes.xs,
    fontWeight: Typography.fontWeights.bold,
    color: Palette.forestGreen,
  },
  addBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: Palette.forestGreen,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
