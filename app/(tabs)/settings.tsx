import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  SafeAreaView,
  ScrollView,
  TouchableOpacity,
  Alert,
} from 'react-native';
import { useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';

import { BrandLogo } from '@/components/BrandLogo';
import { Button } from '@/components/Button';
import { Palette } from '@/constants/Colors';
import { Typography, Spacing } from '@/constants/Theme';
import { useLanguage } from '@/i18n/LanguageContext';
import { useBookmarks } from '@/context/BookmarkContext';
import { SupportedLanguage } from '@/types';
import { openOfficialTelegram, OFFICIAL_TELEGRAM_URL } from '@/utils/openTelegram';

type AudioQuality = 'high' | 'standard' | 'saver';

export default function SettingsScreen() {
  const router = useRouter();
  const { language, setLanguage, t } = useLanguage();
  const { clearAllBookmarks } = useBookmarks();
  const [audioQuality, setAudioQuality] = useState<AudioQuality>('high');
  const [cacheNotice, setCacheNotice] = useState<string | null>(null);

  const languageOptions: { key: SupportedLanguage; label: string; native: string }[] = [
    { key: 'en', label: 'English', native: 'English' },
    { key: 'ar', label: 'Arabic', native: 'العربية' },
    { key: 'am', label: 'Amharic', native: 'አማርኛ' },
  ];

  const handleClearCache = () => {
    setCacheNotice(t('cacheCleared'));
    setTimeout(() => setCacheNotice(null), 3000);
  };

  const handleResetBookmarks = () => {
    Alert.alert(
      t('clearAll'),
      t('clearConfirm'),
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: t('clearAll'),
          style: 'destructive',
          onPress: async () => {
            await clearAllBookmarks();
            setCacheNotice(t('bookmarksCleared'));
            setTimeout(() => setCacheNotice(null), 3000);
          },
        },
      ]
    );
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar style="dark" />
      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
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

        {/* Temporary Feedback Notification */}
        {cacheNotice && (
          <View style={styles.toastWrap}>
            <Ionicons name="checkmark-circle" size={16} color={Palette.white} />
            <Text style={styles.toastText}>{cacheNotice}</Text>
          </View>
        )}

        {/* Language Selection */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>{t('languageSection')}</Text>
          <View style={styles.optionsCard}>
            {languageOptions.map((opt) => {
              const isSelected = language === opt.key;
              return (
                <TouchableOpacity
                  key={opt.key}
                  style={[styles.optionRow, isSelected && styles.optionRowSelected]}
                  onPress={() => setLanguage(opt.key)}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: isSelected }}
                >
                  <View style={styles.optionTextWrap}>
                    <Text style={[styles.optionLabel, isSelected && styles.optionLabelSelected]}>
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

        {/* Audio Streaming Quality */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>{t('audioQualitySection')}</Text>
          <View style={styles.optionsCard}>
            {[
              { key: 'high' as AudioQuality, label: t('qualityHigh'), desc: 'Best fidelity' },
              { key: 'standard' as AudioQuality, label: t('qualityStandard'), desc: 'Balanced bandwidth' },
              { key: 'saver' as AudioQuality, label: t('qualitySaver'), desc: 'Saves mobile data' },
            ].map((q) => {
              const isSelected = audioQuality === q.key;
              return (
                <TouchableOpacity
                  key={q.key}
                  style={[styles.optionRow, isSelected && styles.optionRowSelected]}
                  onPress={() => setAudioQuality(q.key)}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: isSelected }}
                >
                  <View>
                    <Text style={[styles.optionLabel, isSelected && styles.optionLabelSelected]}>
                      {q.label}
                    </Text>
                    <Text style={styles.optionNative}>{q.desc}</Text>
                  </View>
                  <Ionicons
                    name={isSelected ? 'radio-button-on' : 'radio-button-off'}
                    size={20}
                    color={isSelected ? Palette.forestGreen : Palette.mutedText}
                  />
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        {/* Storage & Cache Management */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>{t('cacheSection')}</Text>
          <View style={styles.actionCard}>
            <TouchableOpacity
              onPress={handleClearCache}
              style={styles.actionCardRow}
              accessibilityRole="button"
              accessibilityLabel={t('clearCacheBtn')}
            >
              <View style={styles.actionIconTitle}>
                <Ionicons name="trash-bin-outline" size={20} color={Palette.forestGreen} />
                <Text style={styles.actionCardText}>{t('clearCacheBtn')}</Text>
              </View>
              <Ionicons name="chevron-forward" size={16} color={Palette.mutedText} />
            </TouchableOpacity>

            <View style={styles.innerDivider} />

            <TouchableOpacity
              onPress={handleResetBookmarks}
              style={styles.actionCardRow}
              accessibilityRole="button"
              accessibilityLabel={t('clearAll')}
            >
              <View style={styles.actionIconTitle}>
                <Ionicons name="bookmark-outline" size={20} color="#DC2626" />
                <Text style={[styles.actionCardText, { color: '#DC2626' }]}>
                  {t('clearAll')} ({t('tabSaved')})
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={16} color={Palette.mutedText} />
            </TouchableOpacity>
          </View>
        </View>

        {/* Official Telegram Channel */}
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
            />
          </View>
        </View>

        {/* About App Screen Navigation */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>{t('aboutSection')}</Text>
          <TouchableOpacity
            style={styles.aboutNavCard}
            onPress={() => router.push('/about')}
            accessibilityRole="button"
            accessibilityLabel={t('aboutDurusBtn')}
          >
            <View style={styles.aboutNavLeft}>
              <Ionicons name="information-circle" size={24} color={Palette.forestGreen} />
              <View style={styles.aboutNavTexts}>
                <Text style={styles.aboutNavTitle}>{t('aboutDurusBtn')}</Text>
                <Text style={styles.aboutNavSub}>Mission, scholarly attributions, and app info</Text>
              </View>
            </View>
            <Ionicons name="chevron-forward" size={18} color={Palette.mutedText} />
          </TouchableOpacity>
        </View>

        {/* App Info Box */}
        <View style={styles.infoCard}>
          <View style={styles.infoRow}>
            <Text style={styles.infoKey}>{t('versionLabel')}</Text>
            <Text style={styles.infoVal}>2.0.0 (Phase 2 UI)</Text>
          </View>
          <View style={styles.innerDivider} />
          <View style={styles.infoRow}>
            <Text style={styles.infoKey}>{t('packageLabel')}</Text>
            <Text style={styles.infoVal}>com.nooralhuda.durus</Text>
          </View>
          <View style={styles.innerDivider} />
          <View style={styles.infoRow}>
            <Text style={styles.infoKey}>Framework</Text>
            <Text style={styles.infoVal}>Expo SDK 58 • React Native 0.88</Text>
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
    paddingBottom: Spacing.xxxl + 40,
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
    marginBottom: Spacing.lg,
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
  toastWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Palette.forestGreen,
    paddingVertical: 8,
    paddingHorizontal: Spacing.md,
    borderRadius: Spacing.buttonRadius,
    gap: 6,
    marginBottom: Spacing.md,
  },
  toastText: {
    color: Palette.white,
    fontSize: Typography.fontSizes.xs + 1,
    fontWeight: '600',
  },
  section: {
    marginBottom: Spacing.lg,
  },
  sectionTitle: {
    fontSize: Typography.fontSizes.sm + 1,
    fontWeight: Typography.fontWeights.bold,
    color: Palette.darkText,
    marginBottom: Spacing.xs + 2,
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
    fontSize: Typography.fontSizes.sm + 1,
    color: Palette.darkText,
    fontWeight: Typography.fontWeights.medium,
  },
  optionLabelSelected: {
    color: Palette.forestGreen,
    fontWeight: Typography.fontWeights.bold,
  },
  optionNative: {
    fontSize: Typography.fontSizes.xs,
    color: Palette.mutedText,
    marginTop: 1,
  },
  actionCard: {
    backgroundColor: Palette.white,
    borderRadius: Spacing.cardRadius,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  actionCardRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
  },
  actionIconTitle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm + 2,
  },
  actionCardText: {
    fontSize: Typography.fontSizes.sm,
    fontWeight: Typography.fontWeights.medium,
    color: Palette.darkText,
  },
  innerDivider: {
    height: 1,
    backgroundColor: '#F3F4F6',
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
  aboutNavCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: Palette.white,
    borderRadius: Spacing.cardRadius,
    padding: Spacing.md,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  aboutNavLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    flex: 1,
  },
  aboutNavTexts: {
    flex: 1,
  },
  aboutNavTitle: {
    fontSize: Typography.fontSizes.sm + 1,
    fontWeight: Typography.fontWeights.bold,
    color: Palette.darkText,
  },
  aboutNavSub: {
    fontSize: Typography.fontSizes.xs,
    color: Palette.mutedText,
    marginTop: 2,
  },
  infoCard: {
    backgroundColor: Palette.white,
    borderRadius: Spacing.cardRadius,
    padding: Spacing.lg,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    marginTop: Spacing.sm,
  },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 6,
  },
  infoKey: {
    fontSize: Typography.fontSizes.xs + 1,
    color: Palette.mutedText,
  },
  infoVal: {
    fontSize: Typography.fontSizes.xs + 1,
    fontWeight: Typography.fontWeights.semibold,
    color: Palette.darkText,
  },
});
