import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  SafeAreaView,
  ScrollView,
  TouchableOpacity,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';

import { BrandLogo } from '@/components/BrandLogo';
import { Button } from '@/components/Button';
import { Palette } from '@/constants/Colors';
import { Typography, Spacing } from '@/constants/Theme';
import { useLanguage } from '@/i18n/LanguageContext';
import { SupportedLanguage } from '@/types';
import { openOfficialTelegram, OFFICIAL_TELEGRAM_URL } from '@/utils/openTelegram';

export default function SettingsScreen() {
  const { language, setLanguage, t } = useLanguage();

  const languageOptions: { key: SupportedLanguage; label: string; native: string }[] = [
    { key: 'en', label: 'English', native: 'English' },
    { key: 'ar', label: 'Arabic', native: 'العربية' },
    { key: 'am', label: 'Amharic', native: 'አማርኛ' },
  ];

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar style="dark" />
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Header */}
        <View style={styles.header}>
          <Text style={styles.title}>{t('settingsHeader')}</Text>
        </View>

        {/* Brand Card */}
        <View style={styles.brandCard}>
          <BrandLogo size={52} showText={true} />
          <Text style={styles.brandTagline}>{t('tagline')}</Text>
          <Text style={styles.brandDesc}>{t('taglineDesc')}</Text>
        </View>

        {/* Language Selection Section */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>{t('languageSection')}</Text>
          <View style={styles.optionsCard}>
            {languageOptions.map((opt) => {
              const isSelected = language === opt.key;
              return (
                <TouchableOpacity
                  key={opt.key}
                  style={[
                    styles.optionRow,
                    isSelected && styles.optionRowSelected,
                  ]}
                  onPress={() => setLanguage(opt.key)}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: isSelected }}
                >
                  <View style={styles.optionTextWrap}>
                    <Text
                      style={[
                        styles.optionLabel,
                        isSelected && styles.optionLabelSelected,
                      ]}
                    >
                      {opt.label}
                    </Text>
                    <Text style={styles.optionNative}>{opt.native}</Text>
                  </View>
                  <Ionicons
                    name={isSelected ? 'checkmark-circle' : 'ellipse-outline'}
                    size={22}
                    color={isSelected ? Palette.forestGreen : Palette.mutedText}
                  />
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        {/* Official Telegram Channel Section */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>{t('telegramSection')}</Text>
          <View style={styles.telegramCard}>
            <View style={styles.telegramHeaderRow}>
              <View style={styles.telegramIconCircle}>
                <Ionicons name="paper-plane" size={24} color={Palette.white} />
              </View>
              <View style={styles.telegramInfo}>
                <Text style={styles.telegramTitle}>Ustaz Abu Juweyriyaa</Text>
                <Text style={styles.telegramUrl}>{OFFICIAL_TELEGRAM_URL}</Text>
              </View>
            </View>
            <Text style={styles.telegramSub}>{t('telegramSub')}</Text>
            <Button
              title={t('telegramButtonText')}
              variant="telegram"
              icon="open-outline"
              iconPosition="right"
              onPress={openOfficialTelegram}
              style={styles.telegramBtn}
            />
          </View>
        </View>

        {/* Application Information */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>{t('aboutSection')}</Text>
          <View style={styles.infoCard}>
            <View style={styles.infoRow}>
              <Text style={styles.infoKey}>{t('versionLabel')}</Text>
              <Text style={styles.infoVal}>1.0.0 (Phase 1 Foundation)</Text>
            </View>
            <View style={styles.divider} />
            <View style={styles.infoRow}>
              <Text style={styles.infoKey}>{t('packageLabel')}</Text>
              <Text style={styles.infoVal}>com.nooralhuda.durus</Text>
            </View>
            <View style={styles.divider} />
            <View style={styles.infoRow}>
              <Text style={styles.infoKey}>Framework</Text>
              <Text style={styles.infoVal}>Expo SDK 58 • React Native 0.88</Text>
            </View>
            <View style={styles.divider} />
            <View style={styles.infoRow}>
              <Text style={styles.infoKey}>Project Architecture</Text>
              <Text style={styles.infoVal}>Expo Router File-based Navigation</Text>
            </View>
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: Palette.warmCream,
  },
  scrollContent: {
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.md,
    paddingBottom: Spacing.xxxl,
  },
  header: {
    marginBottom: Spacing.lg,
  },
  title: {
    fontSize: Typography.fontSizes.xxl,
    fontWeight: Typography.fontWeights.bold,
    color: Palette.forestGreen,
  },
  brandCard: {
    backgroundColor: Palette.white,
    borderRadius: Spacing.cardRadius,
    padding: Spacing.lg,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E5E7EB',
    marginBottom: Spacing.xl,
  },
  brandTagline: {
    fontSize: Typography.fontSizes.sm,
    fontWeight: Typography.fontWeights.bold,
    color: Palette.gold,
    marginTop: Spacing.md,
    letterSpacing: 0.5,
  },
  brandDesc: {
    fontSize: Typography.fontSizes.xs + 1,
    color: Palette.mutedText,
    textAlign: 'center',
    marginTop: 4,
    maxWidth: 290,
  },
  section: {
    marginBottom: Spacing.xl,
  },
  sectionTitle: {
    fontSize: Typography.fontSizes.base,
    fontWeight: Typography.fontWeights.bold,
    color: Palette.darkText,
    marginBottom: Spacing.sm,
  },
  optionsCard: {
    backgroundColor: Palette.white,
    borderRadius: Spacing.cardRadius,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  optionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
  },
  optionRowSelected: {
    backgroundColor: '#F0FDF4',
  },
  optionTextWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
  optionLabel: {
    fontSize: Typography.fontSizes.base,
    color: Palette.darkText,
    fontWeight: Typography.fontWeights.medium,
  },
  optionLabelSelected: {
    color: Palette.forestGreen,
    fontWeight: Typography.fontWeights.bold,
  },
  optionNative: {
    fontSize: Typography.fontSizes.sm,
    color: Palette.mutedText,
  },
  telegramCard: {
    backgroundColor: Palette.white,
    borderRadius: Spacing.cardRadius,
    padding: Spacing.lg,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  telegramHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: Spacing.sm,
  },
  telegramIconCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#229ED9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  telegramInfo: {
    marginLeft: Spacing.md,
  },
  telegramTitle: {
    fontSize: Typography.fontSizes.base,
    fontWeight: Typography.fontWeights.bold,
    color: Palette.darkText,
  },
  telegramUrl: {
    fontSize: Typography.fontSizes.xs,
    color: '#229ED9',
    marginTop: 2,
  },
  telegramSub: {
    fontSize: Typography.fontSizes.xs + 1,
    color: Palette.mutedText,
    marginBottom: Spacing.md,
    lineHeight: 18,
  },
  telegramBtn: {
    marginTop: Spacing.xs,
  },
  infoCard: {
    backgroundColor: Palette.white,
    borderRadius: Spacing.cardRadius,
    padding: Spacing.lg,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 6,
  },
  infoKey: {
    fontSize: Typography.fontSizes.sm,
    color: Palette.mutedText,
  },
  infoVal: {
    fontSize: Typography.fontSizes.sm,
    fontWeight: Typography.fontWeights.semibold,
    color: Palette.darkText,
  },
  divider: {
    height: 1,
    backgroundColor: '#F3F4F6',
    marginVertical: 4,
  },
});
