import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Palette } from '@/constants/Colors';
import { Typography, Spacing } from '@/constants/Theme';
import { useLanguage } from '@/i18n/LanguageContext';
import { openOfficialTelegram, OFFICIAL_TELEGRAM_URL } from '@/utils/openTelegram';

interface TelegramBannerProps {
  compact?: boolean;
}

export const TelegramBanner: React.FC<TelegramBannerProps> = ({ compact = false }) => {
  const { t } = useLanguage();

  if (compact) {
    return (
      <TouchableOpacity
        activeOpacity={0.8}
        onPress={openOfficialTelegram}
        style={styles.compactContainer}
        accessibilityRole="link"
        accessibilityLabel={`${t('joinTelegram')}: ${OFFICIAL_TELEGRAM_URL}`}
      >
        <Ionicons name="paper-plane" size={16} color={Palette.white} />
        <Text style={styles.compactText} numberOfLines={1}>
          {t('joinTelegram')}
        </Text>
        <Ionicons name="open-outline" size={14} color={Palette.white} />
      </TouchableOpacity>
    );
  }

  return (
    <View style={styles.bannerContainer}>
      <View style={styles.innerContent}>
        <View style={styles.iconCircle}>
          <Ionicons name="paper-plane" size={24} color={Palette.white} />
        </View>
        <View style={styles.textWrap}>
          <Text style={styles.title}>{t('joinTelegram')}</Text>
          <Text style={styles.handle}>https://t.me/ABUJUWEYRIYAA</Text>
        </View>
      </View>
      <TouchableOpacity
        activeOpacity={0.85}
        onPress={openOfficialTelegram}
        style={styles.actionButton}
        accessibilityRole="button"
        accessibilityLabel={t('openTelegram')}
      >
        <Text style={styles.actionButtonText}>{t('openTelegram')}</Text>
        <Ionicons name="chevron-forward" size={16} color={Palette.forestGreen} />
      </TouchableOpacity>
    </View>
  );
};

const styles = StyleSheet.create({
  bannerContainer: {
    backgroundColor: Palette.forestGreen,
    borderRadius: Spacing.cardRadius,
    padding: Spacing.lg,
    borderWidth: 1.5,
    borderColor: Palette.gold,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
    marginVertical: Spacing.md,
  },
  innerContent: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: Spacing.md,
  },
  iconCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(200, 169, 81, 0.25)',
    borderWidth: 1,
    borderColor: Palette.gold,
    alignItems: 'center',
    justifyContent: 'center',
  },
  textWrap: {
    flex: 1,
    marginLeft: Spacing.md,
  },
  title: {
    fontSize: Typography.fontSizes.base,
    fontWeight: Typography.fontWeights.bold,
    color: Palette.white,
  },
  handle: {
    fontSize: Typography.fontSizes.xs,
    color: Palette.goldLight,
    marginTop: 2,
  },
  actionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Palette.warmCream,
    paddingVertical: 10,
    paddingHorizontal: Spacing.lg,
    borderRadius: Spacing.buttonRadius,
    gap: 6,
  },
  actionButtonText: {
    color: Palette.forestGreen,
    fontSize: Typography.fontSizes.sm,
    fontWeight: Typography.fontWeights.bold,
  },
  compactContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Palette.forestGreen,
    paddingVertical: Spacing.sm,
    paddingHorizontal: Spacing.md,
    borderRadius: Spacing.chipRadius,
    gap: 8,
    borderWidth: 1,
    borderColor: Palette.gold,
  },
  compactText: {
    flex: 1,
    fontSize: Typography.fontSizes.xs,
    color: Palette.white,
    fontWeight: Typography.fontWeights.semibold,
  },
});
