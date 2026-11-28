import React, { useState } from 'react';
import {
  ScrollView,
  StyleSheet,
  View,
  Text,
  TouchableOpacity,
  SafeAreaView,
} from 'react-native';
import { useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';

import { BrandLogo } from '@/components/BrandLogo';
import { SearchInput } from '@/components/SearchInput';
import { CategoryChip } from '@/components/CategoryChip';
import { LessonCard } from '@/components/LessonCard';
import { SectionHeader } from '@/components/SectionHeader';
import { TelegramBanner } from '@/components/TelegramBanner';

import { Palette } from '@/constants/Colors';
import { Typography, Spacing } from '@/constants/Theme';
import { categoryService } from '@/services/categoryService';
import { lessonService } from '@/services/lessonService';
import { useLanguage } from '@/i18n/LanguageContext';
import { usePlayer } from '@/context/PlayerContext';
import { openOfficialTelegram } from '@/utils/openTelegram';

export default function HomeScreen() {
  const router = useRouter();
  const { t, language } = useLanguage();
  const { currentLesson, isPlaying, togglePlayPause } = usePlayer();
  const [searchQuery, setSearchQuery] = useState('');

  const categories = categoryService.getAllCategories();
  const featuredLessons = lessonService.getFeaturedLessons();

  const handleSearchSubmit = () => {
    router.push({
      pathname: '/search',
      params: { q: searchQuery.trim() },
    });
  };

  const continueTitle = currentLesson
    ? language === 'ar'
      ? currentLesson.titleAr
      : language === 'am'
      ? currentLesson.titleAm
      : currentLesson.titleEn
    : '';

  const continueTeacher = currentLesson
    ? language === 'ar'
      ? currentLesson.teacher.nameAr
      : language === 'am'
      ? currentLesson.teacher.nameAm
      : currentLesson.teacher.nameEn
    : '';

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
              accessibilityLabel="Information modal"
              accessibilityRole="button"
            >
              <Ionicons name="information-circle-outline" size={20} color={Palette.darkText} />
            </TouchableOpacity>
          </View>
        </View>

        {/* Hero Islamic Wisdom Banner */}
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

        {/* Search Bar - Tap or type to navigate to dedicated search */}
        <View style={styles.searchSection}>
          <SearchInput
            value={searchQuery}
            onChangeText={setSearchQuery}
            placeholder={t('searchPlaceholder')}
            onClear={() => setSearchQuery('')}
          />
          {searchQuery.trim().length > 0 && (
            <TouchableOpacity
              style={styles.searchSubmitBtn}
              onPress={handleSearchSubmit}
              accessibilityRole="button"
              accessibilityLabel={t('searchButton')}
            >
              <Text style={styles.searchSubmitText}>{t('searchButton')}</Text>
              <Ionicons name="arrow-forward" size={16} color={Palette.white} />
            </TouchableOpacity>
          )}
        </View>

        {/* Continue Learning Card if track active */}
        {currentLesson && (
          <View style={styles.continueSection}>
            <Text style={styles.sectionTitleSmall}>{t('recentLessons')}</Text>
            <TouchableOpacity
              activeOpacity={0.85}
              onPress={() =>
                router.push({
                  pathname: '/player/[id]',
                  params: { id: currentLesson.id },
                })
              }
              style={styles.continueCard}
            >
              <View style={styles.continueIconWrap}>
                <Ionicons name="headset" size={22} color={Palette.gold} />
              </View>
              <View style={styles.continueMeta}>
                <Text style={styles.continueTitle} numberOfLines={1}>
                  {continueTitle}
                </Text>
                <Text style={styles.continueTeacher} numberOfLines={1}>
                  {continueTeacher} • {currentLesson.duration}
                </Text>
              </View>
              <TouchableOpacity
                onPress={(e) => {
                  e.stopPropagation();
                  togglePlayPause();
                }}
                style={styles.continuePlayBtn}
                accessibilityRole="button"
                accessibilityLabel={isPlaying ? 'Pause' : 'Play'}
              >
                <Ionicons
                  name={isPlaying ? 'pause' : 'play'}
                  size={18}
                  color={Palette.white}
                />
              </TouchableOpacity>
            </TouchableOpacity>
          </View>
        )}

        {/* Categories Grid (All 7 categories) */}
        <SectionHeader
          title={t('categoriesTitle')}
          onSeeAll={() => router.push('/(tabs)/browse')}
          showSeeAll={true}
        />
        <View style={styles.categoriesGrid}>
          {categories.map((cat) => (
            <CategoryChip
              key={cat.id}
              category={cat}
              onPress={() =>
                router.push({
                  pathname: '/category/[id]',
                  params: { id: cat.key },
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

        {/* Telegram Community Banner */}
        <TelegramBanner compact={false} />

        {/* Sample Disclaimer Footer */}
        <View style={styles.sampleDisclaimer}>
          <Ionicons name="information-circle-outline" size={16} color={Palette.mutedText} />
          <Text style={styles.sampleDisclaimerText}>
            {t('sampleNotice')} • Durus v2.0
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
    paddingBottom: Spacing.xxxl + 30,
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
    marginBottom: Spacing.md,
  },
  searchSubmitBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Palette.forestGreen,
    paddingVertical: 10,
    borderRadius: Spacing.buttonRadius,
    marginTop: Spacing.sm,
    gap: 6,
  },
  searchSubmitText: {
    color: Palette.white,
    fontSize: Typography.fontSizes.sm,
    fontWeight: Typography.fontWeights.bold,
  },
  continueSection: {
    marginBottom: Spacing.lg,
  },
  sectionTitleSmall: {
    fontSize: Typography.fontSizes.sm,
    fontWeight: Typography.fontWeights.bold,
    color: Palette.forestGreen,
    marginBottom: Spacing.xs,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  continueCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Palette.forestGreen,
    borderRadius: Spacing.cardRadius,
    padding: Spacing.md,
    borderWidth: 1,
    borderColor: Palette.gold,
  },
  continueIconWrap: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(200, 169, 81, 0.25)',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: Spacing.md,
  },
  continueMeta: {
    flex: 1,
    marginRight: Spacing.sm,
  },
  continueTitle: {
    fontSize: Typography.fontSizes.sm + 1,
    fontWeight: Typography.fontWeights.bold,
    color: Palette.white,
  },
  continueTeacher: {
    fontSize: Typography.fontSizes.xs,
    color: Palette.goldLight,
    marginTop: 2,
  },
  continuePlayBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: Palette.gold,
    alignItems: 'center',
    justifyContent: 'center',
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
