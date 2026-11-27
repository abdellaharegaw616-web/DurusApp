import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  SafeAreaView,
  ScrollView,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';

import { TelegramBanner } from '@/components/TelegramBanner';
import { Palette } from '@/constants/Colors';
import { Typography, Spacing } from '@/constants/Theme';
import { useLanguage } from '@/i18n/LanguageContext';

export default function DownloadsScreen() {
  const { t } = useLanguage();

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar style="dark" />
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Header */}
        <View style={styles.header}>
          <Text style={styles.title}>{t('downloadsHeader')}</Text>
          <Text style={styles.subtitle}>{t('downloadsSub')}</Text>
        </View>

        {/* Phase 1 Scope & Architecture Notice */}
        <View style={styles.noticeCard}>
          <View style={styles.noticeIconWrap}>
            <Ionicons name="cloud-download-outline" size={24} color={Palette.forestGreen} />
          </View>
          <View style={styles.noticeTextWrap}>
            <Text style={styles.noticeTitle}>Phase 1 Foundation</Text>
            <Text style={styles.noticeBody}>{t('downloadsPhaseNotice')}</Text>
          </View>
        </View>

        {/* Empty State Display */}
        <View style={styles.emptyContainer}>
          <View style={styles.emptyCircle}>
            <Ionicons name="arrow-down-circle" size={56} color={Palette.forestGreen} />
          </View>
          <Text style={styles.emptyTitle}>{t('downloadsEmpty')}</Text>
          <Text style={styles.emptySub}>
            Audio recordings and PDF books will be downloadable for offline listening in Phase 2.
          </Text>
        </View>

        {/* Official Telegram Shortcut */}
        <TelegramBanner compact={false} />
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
  subtitle: {
    fontSize: Typography.fontSizes.sm,
    color: Palette.mutedText,
    marginTop: 2,
  },
  noticeCard: {
    flexDirection: 'row',
    backgroundColor: Palette.white,
    borderRadius: Spacing.cardRadius,
    padding: Spacing.md,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    marginBottom: Spacing.xl,
    alignItems: 'center',
  },
  noticeIconWrap: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#E8F5E9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  noticeTextWrap: {
    flex: 1,
    marginLeft: Spacing.md,
  },
  noticeTitle: {
    fontSize: Typography.fontSizes.base,
    fontWeight: Typography.fontWeights.bold,
    color: Palette.forestGreen,
  },
  noticeBody: {
    fontSize: Typography.fontSizes.xs + 1,
    color: Palette.darkText,
    marginTop: 2,
    lineHeight: 18,
  },
  emptyContainer: {
    backgroundColor: Palette.white,
    borderRadius: Spacing.cardRadius,
    padding: Spacing.xxl,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E5E7EB',
    marginBottom: Spacing.xl,
  },
  emptyCircle: {
    marginBottom: Spacing.md,
  },
  emptyTitle: {
    fontSize: Typography.fontSizes.lg,
    fontWeight: Typography.fontWeights.bold,
    color: Palette.darkText,
    marginBottom: Spacing.xs,
  },
  emptySub: {
    fontSize: Typography.fontSizes.sm,
    color: Palette.mutedText,
    textAlign: 'center',
    lineHeight: 20,
    maxWidth: 280,
  },
});
