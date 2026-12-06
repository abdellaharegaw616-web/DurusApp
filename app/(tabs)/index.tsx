import React, { useState, useCallback, useMemo } from 'react';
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
import { BrandLogo } from '@/components/BrandLogo';
import { SearchInput } from '@/components/SearchInput';
import { CategoryChip } from '@/components/CategoryChip';
import { LessonCard } from '@/components/LessonCard';
import { SectionHeader } from '@/components/SectionHeader';
import { ScholarBannerCard } from '@/components/ScholarBannerCard';
import { TelegramBanner } from '@/components/TelegramBanner';
import { EmptyView } from '@/components/StateViews';

import { Palette } from '@/constants/Colors';
import { SHEIKH_ABU_DHAR_SCHOLAR } from '@/constants/scholar';
import { Typography, Spacing } from '@/constants/Theme';
import { useBookmarks } from '@/context/BookmarkContext';
import { usePlayer } from '@/context/PlayerContext';
import { useLanguage } from '@/i18n/LanguageContext';
import { categoryService } from '@/services/categoryService';
import { lessonService } from '@/services/lessonService';
import { localManifestService } from '@/services/localManifestService';
import { progressService } from '@/services/progressService';
import { telegramLessonService } from '@/services/telegramLessonService';
import { telegramMediaService } from '@/services/telegramMediaService';
import { Category, Lesson } from '@/types';
import { SavedTelegramLesson } from '@/types/telegramLesson';

const KNOWLEDGE_GEMS = [
  {
    arabic: '«مَنْ سَلَكَ طَرِيقًا يَلْتَمِسُ فِيهِ عِلْمًا، سَهَّلَ اللَّهُ لَهُ بِهِ طَرِيقًا إِلَى الْجَنَّةِ»',
    textEn:
      'Whoever follows a path in pursuit of sacred knowledge, Allah will make easy for him a path to Paradise. (Sahih Muslim)',
    textAm:
      'እውቀትን ለመፈለግ መንገድ የሄደ ሰው አላህ ወደ ጀነት የሚወስደውን መንገድ ያገራለታል። (ሶሒሕ ሙስሊም)',
  },
  {
    arabic: '«خَيْرُكُمْ مَنْ تَعَلَّمَ الْقُرْآنَ وَعَلَّمَهُ»',
    textEn:
      'The best among you are those who learn the Quran and teach it. (Sahih al-Bukhari)',
    textAm:
      'ከእናንተ በላጩ ቁርኣንን የተማረና ያስተማረ ነው። (ሶሒሕ አል-ቡኻሪ)',
  },
  {
    arabic: '«مَنْ يُرِدِ اللَّهُ بِهِ خَيْرًا يُفَقِّهْهُ فِي الدِّينِ»',
    textEn:
      'Whomever Allah intends goodness for, He grants him understanding of the religion. (Sahih al-Bukhari & Muslim)',
    textAm:
      'አላህ መልካም የፈለገለትን ሰው የዲንን ግንዛቤ ይሰጠዋል። (ቡኻሪና ሙስሊም)',
  },
];

export default function HomeScreen() {
  const router = useRouter();
  const { t, language } = useLanguage();
  const { currentLesson, isPlaying, togglePlayPause } = usePlayer();
  const { bookmarkedIds } = useBookmarks();

  const [searchQuery, setSearchQuery] = useState('');
  const [gemIndex, setGemIndex] = useState(0);
  const [categories, setCategories] = useState<Category[]>(categoryService.getAllCategories());
  const [featuredLessons, setFeaturedLessons] = useState<Lesson[]>([]);
  const [savedLessons, setSavedLessons] = useState<SavedTelegramLesson[]>([]);
  const [seriesCount, setSeriesCount] = useState(0);
  const [completedCount, setCompletedCount] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    try {
      const manifestSilsilas = await localManifestService.getSilsilas();
      const [catResult, lessonResult, reconciledTg, completedIds] =
        await Promise.all([
          categoryService.fetchCategories(),
          lessonService.fetchPublishedLessons(),
          telegramLessonService.reconcileMissingDownloads((l) =>
            telegramMediaService.hasVerifiedLessonFile(l)
          ),
          progressService.getCompletedLessonIds(),
        ]);

      setLoadError(catResult.error || lessonResult.error || null);

      if (catResult.categories.length > 0) {
        setCategories(catResult.categories);
      }
      setFeaturedLessons(lessonResult.lessons.slice(0, 6));
      setSavedLessons(reconciledTg);

      const silsilaIds = new Set(manifestSilsilas.map((s) => s.id));
      for (const l of reconciledTg) {
        if (l.silsilaId) silsilaIds.add(l.silsilaId);
      }
      setSeriesCount(silsilaIds.size);
      setCompletedCount(completedIds.length);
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

  const stats = useMemo(() => {
    const pdfCount = savedLessons.filter(
      (l) => l.resourceType === 'pdf' || l.resourceType === 'book'
    ).length;
    const fatwaCount = savedLessons.filter(
      (l) => l.category === 'fiqh' || l.resourceType === 'telegram_post'
    ).length;
    const offlineCount = savedLessons.filter(
      (l) => l.downloadStatus === 'downloaded'
    ).length;
    return {
      lessonsCount: savedLessons.length,
      seriesCount,
      fatwaCount,
      pdfCount,
      offlineCount,
    };
  }, [savedLessons, seriesCount]);

  const currentGem = KNOWLEDGE_GEMS[gemIndex % KNOWLEDGE_GEMS.length];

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

  const salamGreeting =
    language === 'ar'
      ? 'السلام عليكم ورحمة الله وبركاته'
      : language === 'am'
      ? 'አሰላሙ ዓለይኩም ወራሕመቱላህ'
      : 'Assalamu Alaikum wa Rahmatullah';

  const welcomeTitle =
    language === 'ar'
      ? 'مرحباً، طالب العلم'
      : language === 'am'
      ? 'እንኳን ደህና መጡ፣ ተማሪ'
      : 'Welcome, ተማሪ (Student)';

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
        {loadError && (
          <View style={styles.errorBanner}>
            <Ionicons name="warning-outline" size={16} color="#DC2626" />
            <Text style={styles.errorBannerText}>{loadError}</Text>
          </View>
        )}

        {/* Main Hero Card matching Abdel Hamid Sample Home Screen */}
        <View style={styles.heroCard}>
          <View style={styles.heroTopRow}>
            <View style={styles.heroTextCol}>
              <Text style={styles.heroSalam}>{salamGreeting}</Text>
              <Text style={styles.heroWelcome}>{welcomeTitle}</Text>
              <Text style={styles.heroScholarLine} numberOfLines={2}>
                {SHEIKH_ABU_DHAR_SCHOLAR.dualHeaderTitle}
              </Text>
              <Text style={styles.heroSubDesc}>
                Authentic Islamic Lectures, Classical Kitab Series & Audio Fatwas
              </Text>
            </View>
            <View style={styles.heroLogoBox}>
              <BrandLogo size={54} />
            </View>
          </View>

          {/* 4 Real Catalog Stats Tiles */}
          <View style={styles.heroStatsRow}>
            <TouchableOpacity
              onPress={() => router.push('/scholar' as any)}
              style={styles.heroStatTile}
              activeOpacity={0.8}
            >
              <Text style={styles.heroStatNum}>{stats.lessonsCount}</Text>
              <Text style={styles.heroStatLabel}>Lessons</Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => router.push('/(tabs)/browse')}
              style={styles.heroStatTile}
              activeOpacity={0.8}
            >
              <Text style={styles.heroStatNum}>{stats.seriesCount}</Text>
              <Text style={styles.heroStatLabel}>Series</Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => router.push('/(tabs)/fatwa' as any)}
              style={styles.heroStatTile}
              activeOpacity={0.8}
            >
              <Text style={styles.heroStatNum}>{stats.fatwaCount}</Text>
              <Text style={styles.heroStatLabel}>Fatwas</Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => router.push('/(tabs)/browse')}
              style={styles.heroStatTile}
              activeOpacity={0.8}
            >
              <Text style={styles.heroStatNum}>{stats.pdfCount}</Text>
              <Text style={styles.heroStatLabel}>PDF</Text>
            </TouchableOpacity>
          </View>

          {/* Primary Actions inside Hero */}
          <View style={styles.heroButtonsRow}>
            <TouchableOpacity
              activeOpacity={0.85}
              onPress={() => router.push('/(tabs)/browse')}
              style={styles.startLearningBtn}
            >
              <Ionicons name="play-circle" size={18} color={Palette.deepGreen} />
              <Text style={styles.startLearningText}>Start Learning</Text>
            </TouchableOpacity>

            <TouchableOpacity
              activeOpacity={0.85}
              onPress={() => router.push('/(tabs)/downloads')}
              style={styles.offlineHeroBtn}
            >
              <Ionicons name="cloud-offline-outline" size={17} color={Palette.white} />
              <Text style={styles.offlineHeroText}>Offline ({stats.offlineCount})</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Search Input matching Sample Home Screen */}
        <View style={styles.searchSection}>
          <SearchInput
            value={searchQuery}
            onChangeText={setSearchQuery}
            placeholder="Search lessons, series, or fatwas..."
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

        {/* Official Telegram Channel Sync Strip */}
        <TouchableOpacity
          activeOpacity={0.8}
          onPress={() => router.push('/telegram-sync' as any)}
          style={styles.envBanner}
          accessibilityRole="button"
          accessibilityLabel={t('telegramSyncTitle')}
        >
          <View style={[styles.envDot, { backgroundColor: '#F59E0B' }]} />
          <Text style={styles.envBannerText} numberOfLines={1}>
            {SHEIKH_ABU_DHAR_SCHOLAR.channelHandle} • {t('localOnlyStatus')}
          </Text>
          <View style={styles.syncChipPill}>
            <Ionicons name="sync-outline" size={13} color={Palette.forestGreen} />
            <Text style={styles.syncChipText}>{t('syncNowBtn')}</Text>
          </View>
        </TouchableOpacity>

        {/* Student Dashboard & Goals Card matching Sample Home Screen */}
        <TouchableOpacity
          activeOpacity={0.82}
          onPress={() => router.push('/(tabs)/library')}
          style={styles.dashboardCard}
          accessibilityRole="button"
        >
          <View style={styles.dashboardIconBox}>
            <Ionicons name="stats-chart" size={20} color={Palette.forestGreen} />
          </View>
          <View style={styles.dashboardTextWrap}>
            <Text style={styles.dashboardTitle}>Student Dashboard & Goals</Text>
            <Text style={styles.dashboardSub} numberOfLines={1}>
              {completedCount} completed • {bookmarkedIds.length} bookmarked • Saved Library
            </Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color={Palette.mutedText} />
        </TouchableOpacity>

        {/* Daily Knowledge Gem Card matching Sample Home Screen */}
        <View style={styles.gemCard}>
          <View style={styles.gemTopRow}>
            <View style={styles.gemBadge}>
              <Ionicons name="sparkles" size={12} color="#B45309" />
              <Text style={styles.gemBadgeText}>Daily Knowledge Gem</Text>
            </View>
            <TouchableOpacity
              onPress={() => setGemIndex((idx) => (idx + 1) % KNOWLEDGE_GEMS.length)}
              style={styles.gemNextBtn}
              accessibilityRole="button"
            >
              <Text style={styles.gemNextText}>Next</Text>
              <Ionicons name="chevron-forward" size={14} color={Palette.forestGreen} />
            </TouchableOpacity>
          </View>

          <Text style={styles.gemArabic}>{currentGem.arabic}</Text>
          <Text style={styles.gemTranslation}>
            {language === 'am' ? currentGem.textAm : currentGem.textEn}
          </Text>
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

        {/* Dedicated Scholar Entry Card */}
        <ScholarBannerCard lessonCount={savedLessons.length} />

        {/* Categories Grid */}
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

        {isLoading && featuredLessons.length === 0 ? (
          <View style={styles.loadingWrap}>
            <ActivityIndicator size="small" color={Palette.forestGreen} />
            <Text style={styles.loadingText}>{t('loading')}</Text>
          </View>
        ) : featuredLessons.length === 0 ? (
          <EmptyView
            icon="paper-plane-outline"
            title={t('telegramLessonsTitle')}
            subtitle={t('telegramLessonsCardSub')}
            onAction={() => router.push('/scholar' as any)}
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
    paddingTop: Spacing.xs,
    paddingBottom: Spacing.xxxl + 30,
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
    borderRadius: 20,
    padding: Spacing.lg,
    borderWidth: 1.5,
    borderColor: Palette.gold,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.14,
    shadowRadius: 6,
    elevation: 4,
    marginBottom: Spacing.md,
  },
  heroTopRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
  },
  heroTextCol: {
    flex: 1,
  },
  heroSalam: {
    fontSize: Typography.fontSizes.xs + 1,
    fontWeight: '700',
    color: Palette.goldLight,
  },
  heroWelcome: {
    fontSize: Typography.fontSizes.xl,
    fontWeight: '800',
    color: Palette.white,
    marginTop: 4,
  },
  heroScholarLine: {
    fontSize: Typography.fontSizes.xs,
    fontWeight: '600',
    color: Palette.gold,
    marginTop: 4,
  },
  heroSubDesc: {
    fontSize: Typography.fontSizes.xs,
    color: 'rgba(255,255,255,0.84)',
    marginTop: 4,
    lineHeight: 17,
  },
  heroLogoBox: {
    padding: 4,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: Palette.gold,
    backgroundColor: 'rgba(0,0,0,0.2)',
  },
  heroStatsRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: Spacing.md,
  },
  heroStatTile: {
    flex: 1,
    backgroundColor: 'rgba(255,255,255,0.1)',
    borderRadius: 12,
    paddingVertical: 10,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
  },
  heroStatNum: {
    fontSize: Typography.fontSizes.base + 2,
    fontWeight: '800',
    color: Palette.white,
  },
  heroStatLabel: {
    fontSize: 11,
    color: 'rgba(255,255,255,0.82)',
    marginTop: 2,
  },
  heroButtonsRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: Spacing.md,
  },
  startLearningBtn: {
    flex: 1.2,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    backgroundColor: Palette.goldLight,
    paddingVertical: 11,
    borderRadius: 12,
  },
  startLearningText: {
    fontSize: Typography.fontSizes.sm,
    fontWeight: '800',
    color: Palette.deepGreen,
  },
  offlineHeroBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: 'rgba(255,255,255,0.14)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.25)',
    paddingVertical: 11,
    borderRadius: 12,
  },
  offlineHeroText: {
    fontSize: Typography.fontSizes.sm,
    fontWeight: '700',
    color: Palette.white,
  },
  searchSection: {
    marginBottom: Spacing.sm + 2,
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
  envBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: Palette.lightGreen,
    paddingVertical: 9,
    paddingHorizontal: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#C8E6C9',
    marginBottom: Spacing.sm + 2,
  },
  envDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  envBannerText: {
    fontSize: Typography.fontSizes.xs,
    color: Palette.forestGreen,
    fontWeight: '600',
    flex: 1,
  },
  syncChipPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: Palette.white,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#C8E6C9',
  },
  syncChipText: {
    fontSize: 11,
    fontWeight: '700',
    color: Palette.forestGreen,
  },
  dashboardCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: Palette.white,
    borderRadius: 16,
    padding: Spacing.md,
    borderWidth: 1,
    borderColor: Palette.border,
    marginBottom: Spacing.sm + 4,
  },
  dashboardIconBox: {
    width: 42,
    height: 42,
    borderRadius: 12,
    backgroundColor: Palette.lightGreen,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dashboardTextWrap: {
    flex: 1,
  },
  dashboardTitle: {
    fontSize: Typography.fontSizes.sm + 1,
    fontWeight: '700',
    color: Palette.darkText,
  },
  dashboardSub: {
    fontSize: Typography.fontSizes.xs,
    color: Palette.mutedText,
    marginTop: 2,
  },
  gemCard: {
    backgroundColor: '#FFFBEB',
    borderRadius: 16,
    padding: Spacing.md,
    borderWidth: 1,
    borderColor: Palette.goldLight,
    marginBottom: Spacing.lg,
  },
  gemTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  gemBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: Palette.goldMuted,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  gemBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#92400E',
  },
  gemNextBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  gemNextText: {
    fontSize: 12,
    fontWeight: '700',
    color: Palette.forestGreen,
  },
  gemArabic: {
    fontSize: Typography.fontSizes.lg,
    fontWeight: '700',
    color: Palette.forestGreen,
    textAlign: 'center',
    lineHeight: 30,
    marginBottom: 8,
  },
  gemTranslation: {
    fontSize: Typography.fontSizes.sm,
    color: Palette.darkText,
    lineHeight: 20,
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
});
