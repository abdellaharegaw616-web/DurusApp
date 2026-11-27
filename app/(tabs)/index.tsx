import React, { useState } from 'react';
import {
  ScrollView,
  StyleSheet,
  View,
  Text,
  TouchableOpacity,
  SafeAreaView,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

import { BrandLogo } from '@/components/BrandLogo';
import { SearchInput } from '@/components/SearchInput';
import { CategoryChip } from '@/components/CategoryChip';
import { LessonCard } from '@/components/LessonCard';
import { SectionHeader } from '@/components/SectionHeader';
import { TelegramBanner } from '@/components/TelegramBanner';

import { Palette } from '@/constants/Colors';
import { Typography, Spacing } from '@/constants/Theme';
import { SAMPLE_CATEGORIES, SAMPLE_LESSONS } from '@/constants/sampleData';
import { useLanguage } from '@/i18n/LanguageContext';
import { openOfficialTelegram } from '@/utils/openTelegram';

export default function HomeScreen() {
  const router = useRouter();
  const { t } = useLanguage();
  const [searchQuery, setSearchQuery] = useState('');

  const featuredLessons = SAMPLE_LESSONS.slice(0, 3);

  const handleSearchSubmit = () => {
    if (searchQuery.trim().length > 0) {
      router.push({
        pathname: '/(tabs)/browse',
        params: { q: searchQuery.trim() },
      });
    }
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar style="dark" />
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Top Header */}
        <View style={styles.header}>
          <BrandLogo size={42} />
          <View style={styles.headerActions}>
            <TouchableOpacity
              activeOpacity={0.7}
              onPress={openOfficialTelegram}
              style={styles.telegramIconBtn}
              accessibilityLabel="Open Telegram Channel"
              accessibilityRole="button"
            >
              <Ionicons name="paper-plane" size={18} color={Palette.forestGreen} />
            </TouchableOpacity>
            <TouchableOpacity
              activeOpacity={0.7}
              onPress={() => router.push('/modal')}
              style={styles.notificationBtn}
              accessibilityLabel="Notifications and info"
              accessibilityRole="button"
            >
              <Ionicons name="notifications-outline" size={20} color={Palette.darkText} />
            </TouchableOpacity>
          </View>
        </View>

        {/* Hero Mosque & Islamic Wisdom Banner */}
        <View style={styles.heroCard}>
          <View style={styles.heroOverlay}>
            <Ionicons name="moon" size={24} color={Palette.gold} style={styles.heroIcon} />
            <Text style={styles.heroQuote}>{t('heroQuote')}</Text>
            <View style={styles.heroDivider} />
            <Text style={styles.heroSubText}>
              {t('taglineDesc')}
            </Text>
          </View>
        </View>

        {/* Search Bar */}
        <View style={styles.searchSection}>
          <SearchInput
            value={searchQuery}
            onChangeText={setSearchQuery}
            placeholder={t('searchPlaceholder')}
            onClear={() => setSearchQuery('')}
          />
        </View>

        {/* Categories Section */}
        <SectionHeader
          title={t('categoriesTitle')}
          onSeeAll={() => router.push('/(tabs)/browse')}
          showSeeAll={true}
        />
        <View style={styles.categoriesGrid}>
          {SAMPLE_CATEGORIES.map((cat) => (
            <CategoryChip
              key={cat.id}
              category={cat}
              onPress={() =>
                router.push({
                  pathname: '/(tabs)/browse',
                  params: { category: cat.key },
                })
              }
              layout="grid"
            />
          ))}
        </View>

        {/* Featured Lessons */}
        <SectionHeader
          title={t('featuredTitle')}
          onSeeAll={() => router.push('/(tabs)/browse')}
          showSeeAll={true}
        />
        <View style={styles.featuredList}>
          {featuredLessons.map((lesson) => (
            <LessonCard
              key={lesson.id}
              lesson={lesson}
              onPress={() =>
                router.push({
                  pathname: '/lesson/[id]',
                  params: { id: lesson.id },
                })
              }
            />
          ))}
        </View>

        {/* Telegram Community Section */}
        <TelegramBanner compact={false} />

        {/* Phase 1 Sample Notice Footer */}
        <View style={styles.sampleDisclaimer}>
          <Ionicons name="information-circle-outline" size={16} color={Palette.mutedText} />
          <Text style={styles.sampleDisclaimerText}>
            {t('sampleNotice')} • Durus v1.0.0
          </Text>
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
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: Spacing.md,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  telegramIconBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#E8F5E9',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: Palette.forestGreen,
  },
  notificationBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: Palette.white,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  heroCard: {
    backgroundColor: Palette.forestGreen,
    borderRadius: Spacing.cardRadius + 4,
    overflow: 'hidden',
    borderWidth: 1.5,
    borderColor: Palette.gold,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.15,
    shadowRadius: 5,
    elevation: 4,
    marginBottom: Spacing.lg,
  },
  heroOverlay: {
    padding: Spacing.xl,
    alignItems: 'center',
    backgroundColor: 'rgba(10, 48, 26, 0.4)',
  },
  heroIcon: {
    marginBottom: Spacing.sm,
  },
  heroQuote: {
    color: Palette.white,
    fontSize: Typography.fontSizes.lg,
    fontWeight: Typography.fontWeights.bold,
    textAlign: 'center',
    lineHeight: Typography.lineHeights.lg,
  },
  heroDivider: {
    width: 60,
    height: 2,
    backgroundColor: Palette.gold,
    marginVertical: Spacing.sm + 2,
  },
  heroSubText: {
    color: Palette.goldLight,
    fontSize: Typography.fontSizes.xs + 1,
    textAlign: 'center',
  },
  searchSection: {
    marginBottom: Spacing.sm,
  },
  categoriesGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  featuredList: {
    marginBottom: Spacing.md,
  },
  sampleDisclaimer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: Spacing.lg,
    gap: 6,
  },
  sampleDisclaimerText: {
    fontSize: Typography.fontSizes.xs,
    color: Palette.mutedText,
    fontStyle: 'italic',
  },
});
