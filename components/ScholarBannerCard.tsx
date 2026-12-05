import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

import { Palette } from '@/constants/Colors';
import { SHEIKH_ABU_DHAR_SCHOLAR } from '@/constants/scholar';
import { Spacing, Typography } from '@/constants/Theme';
import { useLanguage } from '@/i18n/LanguageContext';

interface ScholarBannerCardProps {
  compact?: boolean;
  lessonCount?: number;
}

export const ScholarBannerCard: React.FC<ScholarBannerCardProps> = ({
  compact = false,
  lessonCount,
}) => {
  const router = useRouter();
  const { t, language } = useLanguage();

  const subtitle =
    language === 'ar'
      ? SHEIKH_ABU_DHAR_SCHOLAR.nameAr
      : SHEIKH_ABU_DHAR_SCHOLAR.nameEn;

  return (
    <TouchableOpacity
      activeOpacity={0.85}
      onPress={() => router.push('/scholar' as any)}
      style={[styles.card, compact && styles.cardCompact]}
      accessibilityRole="button"
      accessibilityLabel={SHEIKH_ABU_DHAR_SCHOLAR.displayName}
    >
      <View style={styles.iconCircle}>
        <Ionicons name="mic-outline" size={compact ? 18 : 22} color={Palette.gold} />
      </View>

      <View style={styles.textWrap}>
        <View style={styles.topRow}>
          <Text style={styles.eyebrow}>{t('scholarPageBadge')}</Text>
          {typeof lessonCount === 'number' && (
            <View style={styles.countPill}>
              <Text style={styles.countText}>{lessonCount}</Text>
            </View>
          )}
        </View>
        <Text style={styles.title} numberOfLines={1}>
          {SHEIKH_ABU_DHAR_SCHOLAR.displayName}
        </Text>
        <Text style={styles.subtitle} numberOfLines={1}>
          {subtitle} • {SHEIKH_ABU_DHAR_SCHOLAR.channelHandle}
        </Text>
      </View>

      <Ionicons name="chevron-forward" size={18} color={Palette.goldLight} />
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Palette.forestGreen,
    borderRadius: 14,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.md,
    borderWidth: 1,
    borderColor: Palette.gold,
    gap: 12,
    marginBottom: Spacing.md,
  },
  cardCompact: {
    marginHorizontal: Spacing.lg,
    paddingVertical: Spacing.sm + 2,
    marginBottom: Spacing.sm,
  },
  iconCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(200, 169, 81, 0.16)',
    borderWidth: 1,
    borderColor: Palette.gold,
    alignItems: 'center',
    justifyContent: 'center',
  },
  textWrap: {
    flex: 1,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  eyebrow: {
    fontSize: 10,
    fontWeight: '700',
    color: Palette.gold,
    letterSpacing: 0.7,
  },
  countPill: {
    backgroundColor: 'rgba(255,255,255,0.18)',
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 999,
  },
  countText: {
    fontSize: 10,
    fontWeight: '700',
    color: Palette.white,
  },
  title: {
    fontSize: Typography.fontSizes.sm + 1,
    fontWeight: '800',
    color: Palette.white,
    marginTop: 2,
  },
  subtitle: {
    fontSize: Typography.fontSizes.xs,
    color: Palette.goldLight,
    marginTop: 2,
  },
});
