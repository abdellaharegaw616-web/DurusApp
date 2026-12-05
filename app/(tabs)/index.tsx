import React, { useState, useCallback } from 'react';
import {
  ScrollView,
  StyleSheet,
  View,
  Text,
  TouchableOpacity,
  RefreshControl,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';

import { AppHeader } from '@/components/AppHeader';
import { SearchInput } from '@/components/SearchInput';
import { CategoryChip } from '@/components/CategoryChip';
import { LessonCard } from '@/components/LessonCard';
import { SectionHeader } from '@/components/SectionHeader';
import { ScholarBannerCard } from '@/components/ScholarBannerCard';
import { TelegramBanner } from '@/components/TelegramBanner';
import { EmptyView } from '@/components/StateViews';

import { Palette } from '@/constants/Colors';
import { Typography, Spacing } from '@/constants/Theme';
import { categoryService } from '@/services/categoryService';
import { lessonService } from '@/services/lessonService';
import { useLanguage } from '@/i18n/LanguageContext';
import { usePlayer } from '@/context/PlayerContext';
import { Category, Lesson } from '@/types';

export default function HomeScreen() {
  const router = useRouter();
  const { t, language } = useLanguage();
  const { currentLesson, isPlaying, togglePlayPause } = usePlayer();
  const [searchQuery, setSearchQuery] = useState('');

  const [categories, setCategories] = useState<Category[]>(categoryService.getAllCategories());
  const [featuredLessons, setFeaturedLessons] = useState<Lesson[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    try {
      const [catResult, lessonResult] = await Promise.all([
        categoryService.fetchCategories(),
        lessonService.fetchPublishedLessons(),
      ]);

      setLoadError(
        catResult.error || lessonResult.error || null
      );

      if (catResult.categories.length > 0) {
        setCategories(catResult.categories);
      }

      setFeaturedLessons(lessonResult.lessons.slice(0, 6));
    } catch (err: any) {
      setLoadError(err?.message || 'Failed to load local catalog');
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      let mounted = true;
      loadData().finally(() => {
        if (mounted) setIsLoading(false);
      });
      return () => {
        mounted = false;
      };
    }, [loadData])
  );

  const handleRefresh = async () => {
    setIsRefreshing(true);
    await loadData();
    setIsRefreshing(false);
  };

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
      <AppHeader />
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={isRefreshing}
            onRefresh={handleRefresh}
            tintColor={Palette.forestGreen}
            colors={[Palette.forestGreen]}
          />
        }
      >
        {/* Local-Only Telegram Source & Wi-Fi Sync Banner */}
        <TouchableOpacity
          activeOpacity={0.8}
          onPress={() => router.push('/telegram-sync' as any)}
          style={styles.envBanner}
          accessibilityRole="button"
          accessibilityLabel={t('telegramSyncTitle')}
        >
          <View style={[styles.envDot, { backgroundColor: '#16A34A' }]} />
          <Text style={styles.envBannerText}>{t('localOnlyStatus')}</Text>
          <Text style={{ fontSize: Typography.fontSizes.xs, fontWeight: '700', color: Palette.forestGreen }}>
            {t('syncNowBtn')}
          </Text>
        </TouchableOpacity>

        {/* Local Storage Warning if Error */}
        {loadError && (
          <View style={styles.errorBanner}>
            <Ionicons name="warning-outline" size={16} color="#DC2626" />
            <Text style={styles.errorBannerText}>{loadError}</Text>
          </View>
        )}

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

        <ScholarBannerCard />

        <TouchableOpacity
          activeOpacity={0.8}
          onPress={() => router.push('/fatwa' as any)}
          style={styles.envBanner}
          accessibilityRole="button"
          accessibilityLabel={t('fatwaArchiveTitle')}
        >
          <Ionicons name="help-circle-outline" size={16} color={Palette.forestGreen} />
          <Text style={styles.envBannerText}>{t('fatwaArchiveTitle')} & {t('weeklyScheduleBtn')}</Text>
          <Ionicons name="chevron-forward" size={16} color={Palette.forestGreen} />
        </TouchableOpacity>

        {isLoading && featuredLessons.length === 0 ? (
          <View style={styles.loadingWrap}>
            <ActivityIndicator size="small" color={Palette.forestGreen} />
            <Text style={styles.loadingText}>Fetching published lessons...</Text>
          </View>
        ) : featuredLessons.length === 0 ? (
          <EmptyView
            icon="paper-plane-outline"
            title={t('telegramLessonsTitle')}
            subtitle={t('telegramLessonsCardSub')}
            onAction={() => router.push('/telegram-lessons' as any)}
            actionTitle={t('addTelegramLesson')}
          />
        ) : (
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
        )}

        {/* Telegram Community Banner */}
        <TelegramBanner compact={false} />

        {/* Local Storage Notice Footer */}
        <View style={styles.sampleDisclaimer}>
          <Ionicons name="information-circle-outline" size={16} color={Palette.mutedText} />
          <Text style={styles.sampleDisclaimerText}>
            {t('localOnlyStatus')} • https://t.me/UstazAbuzarhassenAbutolha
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
    marginBottom: Spacing.xs,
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
  envBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: Palette.white,
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    marginBottom: Spacing.md,
  },
  envDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  envBannerText: {
    fontSize: Typography.fontSizes.xs,
    color: Palette.darkText,
    fontWeight: '600',
    flex: 1,
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#FEF2F2',
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#FECACA',
    marginBottom: Spacing.md,
  },
  errorBannerText: {
    fontSize: Typography.fontSizes.xs + 1,
    color: '#991B1B',
    flex: 1,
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
    marginVertical: Spacing.md,
  },
  heroSubText: {
    color: '#E0E7FF',
    fontSize: Typography.fontSizes.sm,
    textAlign: 'center',
    opacity: 0.9,
    lineHeight: 18,
  },
  searchSection: {
    marginBottom: Spacing.lg,
  },
  searchSubmitBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Palette.forestGreen,
    paddingVertical: 10,
    paddingHorizontal: Spacing.lg,
    borderRadius: Spacing.buttonRadius,
    marginTop: Spacing.xs + 2,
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
    color: Palette.mutedText,
    marginBottom: Spacing.xs + 2,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  continueCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Palette.white,
    borderRadius: Spacing.cardRadius,
    padding: Spacing.md,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 3,
    elevation: 1,
  },
  continueIconWrap: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: Palette.forestGreen,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: Spacing.md,
  },
  continueMeta: {
    flex: 1,
  },
  continueTitle: {
    fontSize: Typography.fontSizes.base,
    fontWeight: Typography.fontWeights.bold,
    color: Palette.darkText,
  },
  continueTeacher: {
    fontSize: Typography.fontSizes.xs + 1,
    color: Palette.mutedText,
    marginTop: 2,
  },
  continuePlayBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: Palette.forestGreen,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: Spacing.sm,
  },
  categoriesGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
    marginBottom: Spacing.xl,
  },
  featuredList: {
    gap: Spacing.md,
    marginBottom: Spacing.xl,
  },
  loadingWrap: {
    paddingVertical: Spacing.xl,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  loadingText: {
    fontSize: Typography.fontSizes.sm,
    color: Palette.mutedText,
  },
  sampleDisclaimer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: Spacing.md,
    opacity: 0.7,
  },
  sampleDisclaimerText: {
    fontSize: Typography.fontSizes.xs,
    color: Palette.mutedText,
  },
});
