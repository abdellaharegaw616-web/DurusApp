import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';

import { BrandLogo } from '@/components/BrandLogo';
import { Button } from '@/components/Button';
import { Palette } from '@/constants/Colors';
import { Typography, Spacing } from '@/constants/Theme';
import { useLanguage } from '@/i18n/LanguageContext';
import { openOfficialTelegram, OFFICIAL_TELEGRAM_URL } from '@/utils/openTelegram';

export default function AboutScreen() {
  const router = useRouter();
  const { t } = useLanguage();

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar style="dark" />
      {/* Navigation Header */}
      <View style={styles.navBar}>
        <TouchableOpacity
          activeOpacity={0.7}
          onPress={() => router.back()}
          style={styles.backBtn}
          accessibilityRole="button"
          accessibilityLabel="Back"
        >
          <Ionicons name="arrow-back" size={24} color={Palette.darkText} />
        </TouchableOpacity>
        <Text style={styles.navTitle}>{t('aboutTitle')}</Text>
        <View style={{ width: 24 }} />
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* Brand Banner Card */}
        <View style={styles.brandHero}>
          <BrandLogo size={60} showText={true} />
          <Text style={styles.heroTagline}>{t('tagline')}</Text>
          <Text style={styles.heroDesc}>{t('aboutDescription')}</Text>
        </View>

        {/* Mission Statement */}
        <View style={styles.sectionCard}>
          <View style={styles.sectionHeaderRow}>
            <View style={styles.iconCircle}>
              <Ionicons name="compass" size={20} color={Palette.forestGreen} />
            </View>
            <Text style={styles.sectionTitle}>{t('missionTitle')}</Text>
          </View>
          <Text style={styles.sectionBody}>{t('missionText')}</Text>
        </View>

        {/* Verified Scholarly Attribution Notice */}
        <View style={styles.sectionCard}>
          <View style={styles.sectionHeaderRow}>
            <View style={styles.iconCircle}>
              <Ionicons name="shield-checkmark" size={20} color={Palette.forestGreen} />
            </View>
            <Text style={styles.sectionTitle}>{t('teachersTitle')}</Text>
          </View>
          <Text style={styles.sectionBody}>{t('teachersText')}</Text>
        </View>

        {/* Official Telegram Community */}
        <View style={styles.telegramCard}>
          <View style={styles.sectionHeaderRow}>
            <View style={[styles.iconCircle, { backgroundColor: '#229ED9' }]}>
              <Ionicons name="paper-plane" size={20} color={Palette.white} />
            </View>
            <Text style={styles.sectionTitle}>{t('channelTitle')}</Text>
          </View>
          <Text style={styles.sectionBody}>{t('channelText')}</Text>
          <Text style={styles.telegramUrl}>{OFFICIAL_TELEGRAM_URL}</Text>
          <Button
            title={t('telegramButtonText')}
            variant="telegram"
            icon="open-outline"
            iconPosition="right"
            onPress={openOfficialTelegram}
            style={styles.telegramActionBtn}
          />
        </View>

        {/* Technical & Build Specifications */}
        <View style={styles.specsCard}>
          <Text style={styles.specsTitle}>Technical Foundation</Text>
          <View style={styles.specRow}>
            <Text style={styles.specLabel}>Application</Text>
            <Text style={styles.specValue}>Durus — Noor Al-Huda</Text>
          </View>
          <View style={styles.specDivider} />
          <View style={styles.specRow}>
            <Text style={styles.specLabel}>Version</Text>
            <Text style={styles.specValue}>4.0.0 (Local-Only Offline)</Text>
          </View>
          <View style={styles.specDivider} />
          <View style={styles.specRow}>
            <Text style={styles.specLabel}>Package Identifier</Text>
            <Text style={styles.specValue}>com.nooralhuda.durus</Text>
          </View>
          <View style={styles.specDivider} />
          <View style={styles.specRow}>
            <Text style={styles.specLabel}>Engine</Text>
            <Text style={styles.specValue}>Expo SDK 58 • Local Manifest • FileSystem</Text>
          </View>
          <View style={styles.specDivider} />
          <View style={styles.specRow}>
            <Text style={styles.specLabel}>Privacy</Text>
            <Text style={styles.specValue}>No tracking • No commercial ads</Text>
          </View>
        </View>

        {/* Copyright */}
        <Text style={styles.copyrightText}>
          Durus — Noor Al-Huda © 2026. Dedicated to spreading authentic knowledge for Allah&apos;s sake.
        </Text>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: Palette.warmCream,
  },
  navBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
  },
  backBtn: {
    padding: 4,
  },
  navTitle: {
    fontSize: Typography.fontSizes.lg,
    fontWeight: Typography.fontWeights.bold,
    color: Palette.darkText,
  },
  scrollContent: {
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.md,
    paddingBottom: Spacing.xxxl + 40,
  },
  brandHero: {
    backgroundColor: Palette.white,
    borderRadius: Spacing.cardRadius,
    padding: Spacing.xl,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E5E7EB',
    marginBottom: Spacing.lg,
  },
  heroTagline: {
    fontSize: Typography.fontSizes.sm + 1,
    fontWeight: Typography.fontWeights.bold,
    color: Palette.gold,
    marginTop: Spacing.md,
    letterSpacing: 0.5,
  },
  heroDesc: {
    fontSize: Typography.fontSizes.sm,
    color: Palette.mutedText,
    textAlign: 'center',
    marginTop: Spacing.xs,
    lineHeight: 21,
    maxWidth: 320,
  },
  sectionCard: {
    backgroundColor: Palette.white,
    borderRadius: Spacing.cardRadius,
    padding: Spacing.lg,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    marginBottom: Spacing.md,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm + 2,
    marginBottom: Spacing.xs + 2,
  },
  iconCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#E8F5E9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  sectionTitle: {
    fontSize: Typography.fontSizes.base,
    fontWeight: Typography.fontWeights.bold,
    color: Palette.darkText,
  },
  sectionBody: {
    fontSize: Typography.fontSizes.sm,
    color: Palette.darkText,
    lineHeight: 22,
  },
  telegramCard: {
    backgroundColor: Palette.white,
    borderRadius: Spacing.cardRadius,
    padding: Spacing.lg,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    marginBottom: Spacing.md,
  },
  telegramUrl: {
    fontSize: Typography.fontSizes.xs + 1,
    color: '#229ED9',
    fontWeight: 'bold',
    marginTop: 6,
    marginBottom: Spacing.md,
  },
  telegramActionBtn: {
    marginTop: Spacing.xs,
  },
  specsCard: {
    backgroundColor: Palette.white,
    borderRadius: Spacing.cardRadius,
    padding: Spacing.lg,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    marginBottom: Spacing.lg,
  },
  specsTitle: {
    fontSize: Typography.fontSizes.sm + 1,
    fontWeight: Typography.fontWeights.bold,
    color: Palette.forestGreen,
    marginBottom: Spacing.sm,
  },
  specRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 5,
  },
  specLabel: {
    fontSize: Typography.fontSizes.xs + 1,
    color: Palette.mutedText,
  },
  specValue: {
    fontSize: Typography.fontSizes.xs + 1,
    fontWeight: '600',
    color: Palette.darkText,
  },
  specDivider: {
    height: 1,
    backgroundColor: '#F3F4F6',
    marginVertical: 2,
  },
  copyrightText: {
    fontSize: Typography.fontSizes.xs,
    color: Palette.mutedText,
    textAlign: 'center',
    lineHeight: 18,
    marginTop: Spacing.xs,
  },
});
