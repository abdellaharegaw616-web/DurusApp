import React, { useCallback, useMemo, useState } from 'react';
import {
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';

import { KitabCover } from '@/components/KitabCover';
import { LessonCard } from '@/components/LessonCard';
import { SearchInput } from '@/components/SearchInput';
import { SilsilaModal } from '@/components/SilsilaModal';
import { EmptyView, ErrorView } from '@/components/StateViews';
import { TelegramBanner } from '@/components/TelegramBanner';
import { TelegramLessonModal } from '@/components/TelegramLessonModal';

import { Palette } from '@/constants/Colors';
import { Spacing, Typography } from '@/constants/Theme';
import { useLanguage } from '@/i18n/LanguageContext';
import { categoryService } from '@/services/categoryService';
import { lessonService, mapTelegramLessonToLesson } from '@/services/lessonService';
import { localManifestService } from '@/services/localManifestService';
import { progressService } from '@/services/progressService';
import { telegramLessonService } from '@/services/telegramLessonService';
import { telegramMediaService } from '@/services/telegramMediaService';
import { telegramSyncService } from '@/services/telegramSyncService';
import { CategoryKey, Silsila, SortOption, Teacher } from '@/types';
import {
  CreateTelegramLessonInput,
  SavedTelegramLesson,
  TelegramLessonCategory,
} from '@/types/telegramLesson';

type CategoryResourceFilter = 'all' | 'audio' | 'pdf' | 'series';

export default function CategoryDetailsScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t, language } = useLanguage();

  const [sortOption, setSortOption] = useState<SortOption>('order_asc');
  const [selectedTeacher, setSelectedTeacher] = useState<string>('all');
  const [resourceFilter, setResourceFilter] = useState<CategoryResourceFilter>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');

  const [savedTgLessons, setSavedTgLessons] = useState<SavedTelegramLesson[]>([]);
  const [manifestSilsilas, setManifestSilsilas] = useState<Silsila[]>([]);
  const [completedIds, setCompletedIds] = useState<Set<string>>(new Set());

  const [lessonModalVisible, setLessonModalVisible] = useState(false);
  const [silsilaModalVisible, setSilsilaModalVisible] = useState(false);

  const loadCategoryData = useCallback(async () => {
    const [reconciled, silsilas, completed] = await Promise.all([
      telegramLessonService.reconcileMissingDownloads((l) =>
        telegramMediaService.hasVerifiedLessonFile(l)
      ),
      localManifestService.getSilsilas(),
      progressService.getCompletedLessonIds(),
    ]);
    setSavedTgLessons(reconciled);
    setManifestSilsilas(silsilas);
    setCompletedIds(new Set(completed));
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadCategoryData();
    }, [loadCategoryData])
  );

  const category = useMemo(() => {
    return categoryService.getCategoryByKey(id || '');
  }, [id]);

  const categorySavedRaw = useMemo(() => {
    if (!category) return [];
    return savedTgLessons.filter((l) => l.category === category.key);
  }, [savedTgLessons, category]);

  const categoryLessonsRaw = useMemo(
    () => categorySavedRaw.map(mapTelegramLessonToLesson),
    [categorySavedRaw]
  );

  const teachers = useMemo<Teacher[]>(() => {
    const map = new Map<string, Teacher>();
    for (const l of categoryLessonsRaw) {
      if (!map.has(l.teacherId)) {
        map.set(l.teacherId, l.teacher);
      }
    }
    return Array.from(map.values());
  }, [categoryLessonsRaw]);

  const allKnownTeacherNames = useMemo(() => {
    const set = new Set<string>();
    for (const l of savedTgLessons) {
      if (l.teacherName?.trim()) set.add(l.teacherName.trim());
    }
    for (const s of manifestSilsilas) {
      if (s.teacherName?.trim()) set.add(s.teacherName.trim());
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [savedTgLessons, manifestSilsilas]);

  const categorySeries = useMemo(() => {
    if (!category) return [];
    const map = new Map<
      string,
      {
        id: string;
        title: string;
        teacherName: string;
        totalExpected: number;
        lessons: SavedTelegramLesson[];
      }
    >();

    for (const s of manifestSilsilas) {
      if (s.categoryKey !== category.key) continue;
      const sTitle =
        language === 'ar' ? s.titleAr : language === 'am' ? s.titleAm : s.titleEn;
      map.set(s.id, {
        id: s.id,
        title: sTitle,
        teacherName: s.teacherName || '@UstazAbuzarhassenAbutolha',
        totalExpected: s.totalLessons || 0,
        lessons: [],
      });
    }

    for (const l of categorySavedRaw) {
      if (!l.silsilaId) continue;
      const existing = map.get(l.silsilaId);
      if (existing) {
        existing.lessons.push(l);
      } else {
        map.set(l.silsilaId, {
          id: l.silsilaId,
          title: l.silsilaId,
          teacherName: l.teacherName || '@UstazAbuzarhassenAbutolha',
          totalExpected: 0,
          lessons: [l],
        });
      }
    }

    const q = searchQuery.toLowerCase().trim();
    return Array.from(map.values()).filter((s) => {
      if (selectedTeacher !== 'all') {
        const selectedTch = teachers.find((tItem) => tItem.id === selectedTeacher);
        if (selectedTch && s.teacherName !== selectedTch.nameEn) return false;
      }
      if (!q) return true;
      return (
        s.title.toLowerCase().includes(q) ||
        s.teacherName.toLowerCase().includes(q)
      );
    });
  }, [category, manifestSilsilas, categorySavedRaw, language, searchQuery, selectedTeacher, teachers]);

  const lessons = useMemo(() => {
    if (resourceFilter === 'series') return [];
    let filtered = [...categoryLessonsRaw];
    if (selectedTeacher !== 'all') {
      filtered = filtered.filter((l) => l.teacherId === selectedTeacher);
    }
    if (resourceFilter === 'audio') {
      filtered = filtered.filter((l) => l.media.hasAudio);
    } else if (resourceFilter === 'pdf') {
      filtered = filtered.filter((l) => l.media.hasPdf);
    }
    if (searchQuery.trim().length > 0) {
      const q = searchQuery.trim().toLowerCase();
      filtered = filtered.filter(
        (l) =>
          l.titleEn.toLowerCase().includes(q) ||
          l.teacher.nameEn.toLowerCase().includes(q) ||
          l.descriptionEn.toLowerCase().includes(q)
      );
    }
    return lessonService.sortLessons(filtered, sortOption);
  }, [categoryLessonsRaw, sortOption, selectedTeacher, resourceFilter, searchQuery]);

  const audioCount = useMemo(
    () => categorySavedRaw.filter((l) => l.resourceType === 'audio').length,
    [categorySavedRaw]
  );
  const pdfCount = useMemo(
    () =>
      categorySavedRaw.filter(
        (l) => l.resourceType === 'pdf' || l.resourceType === 'book'
      ).length,
    [categorySavedRaw]
  );
  const downloadableCount = useMemo(
    () =>
      categorySavedRaw.filter(
        (l) => l.downloadStatus !== 'downloaded' && Boolean(l.mediaUrl)
      ).length,
    [categorySavedRaw]
  );

  const handleSaveNewLesson = async (payload: CreateTelegramLessonInput) => {
    const created = await telegramLessonService.saveLesson(payload);
    const all = [created, ...savedTgLessons];
    await localManifestService.syncManifestWithSavedLessons(all);
    await loadCategoryData();
  };

  const handleDownloadCategoryQueue = async () => {
    const targets = categorySavedRaw.filter(
      (l) => l.downloadStatus !== 'downloaded' && Boolean(l.mediaUrl)
    );
    if (targets.length === 0) {
      Alert.alert(
        t('downloadsHeader'),
        'No pending downloadable links in this category yet. Use "+ Add Lesson" to pick files from device or attach direct HTTPS links.'
      );
      return;
    }
    const summary = await telegramSyncService.downloadBatch(targets);
    await loadCategoryData();
    Alert.alert(
      t('queueTitle'),
      `Queued: ${summary.queuedCount} • Paused for Wi-Fi: ${summary.pausedForWifiCount}`
    );
  };

  if (!category) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <StatusBar style="dark" />
        <View style={styles.navBar}>
          <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
            <Ionicons name="arrow-back" size={24} color={Palette.darkText} />
          </TouchableOpacity>
        </View>
        <ErrorView
          title={t('errorTitle')}
          message="Category not found."
          onRetry={() => router.push('/(tabs)/browse')}
        />
      </SafeAreaView>
    );
  }

  const title =
    language === 'ar'
      ? category.titleAr
      : language === 'am'
      ? category.titleAm
      : category.titleEn;

  const description =
    language === 'ar'
      ? category.descriptionAr
      : language === 'am'
      ? category.descriptionAm
      : category.descriptionEn;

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
        <Text style={styles.navTitle} numberOfLines={1}>
          {title}
        </Text>
        <View style={styles.navRightRow}>
          <TouchableOpacity
            activeOpacity={0.7}
            onPress={() => setLessonModalVisible(true)}
            style={styles.addBtn}
            accessibilityRole="button"
            accessibilityLabel={t('addTelegramLesson')}
          >
            <Ionicons name="add" size={20} color={Palette.white} />
          </TouchableOpacity>
          <TouchableOpacity
            activeOpacity={0.7}
            onPress={() => router.push('/telegram-sync' as any)}
            style={styles.searchBtn}
            accessibilityRole="button"
            accessibilityLabel={t('telegramSyncTitle')}
          >
            <Ionicons name="sync-outline" size={18} color={Palette.forestGreen} />
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* Category Hero Banner */}
        <View style={styles.categoryHero}>
          <View style={styles.heroHeaderRow}>
            <View style={styles.iconCircle}>
              <Ionicons name={category.icon as any} size={30} color={Palette.gold} />
            </View>
            <View style={styles.badgeWrap}>
              <Text style={styles.badgeText}>
                {categorySeries.length} {t('silsilasTab')} • {audioCount} {t('audioTag')} • {pdfCount} {t('pdfTag')}
              </Text>
            </View>
          </View>

          <Text style={styles.heroTitle}>{title}</Text>
          <Text style={styles.heroDesc}>{description}</Text>

          <View style={styles.heroQuickActions}>
            <TouchableOpacity
              onPress={() => setLessonModalVisible(true)}
              style={styles.heroActionBtn}
            >
              <Ionicons name="add-circle-outline" size={16} color={Palette.forestGreen} />
              <Text style={styles.heroActionText}>{t('addLessonPartBtn')}</Text>
            </TouchableOpacity>

            <TouchableOpacity
              onPress={() => setSilsilaModalVisible(true)}
              style={styles.heroActionBtn}
            >
              <Ionicons name="albums-outline" size={16} color={Palette.forestGreen} />
              <Text style={styles.heroActionText}>{t('newSeriesBtn')}</Text>
            </TouchableOpacity>

            {downloadableCount > 0 && (
              <TouchableOpacity
                onPress={handleDownloadCategoryQueue}
                style={styles.heroActionBtnGold}
              >
                <Ionicons name="cloud-download-outline" size={16} color={Palette.forestGreen} />
                <Text style={styles.heroActionText}>
                  {t('downloadAllBtn')} ({downloadableCount})
                </Text>
              </TouchableOpacity>
            )}
          </View>
        </View>

        {/* Inline Category Search */}
        <View style={styles.searchWrap}>
          <SearchInput
            value={searchQuery}
            onChangeText={setSearchQuery}
            placeholder={`${t('searchPlaceholder')}`}
            onClear={() => setSearchQuery('')}
          />
        </View>

        {/* Resource Type Filter Pills */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.sortScroll}
          style={styles.filterPillsScroll}
        >
          {(
            [
              { key: 'all', label: `${t('filterAll')} (${categorySavedRaw.length})` },
              { key: 'series', label: `${t('silsilasTab')} (${categorySeries.length})` },
              { key: 'audio', label: `${t('audioTag')} (${audioCount})` },
              { key: 'pdf', label: `${t('kitabPdfTab')} (${pdfCount})` },
            ] as { key: CategoryResourceFilter; label: string }[]
          ).map((tab) => {
            const active = resourceFilter === tab.key;
            return (
              <TouchableOpacity
                key={tab.key}
                onPress={() => setResourceFilter(tab.key)}
                style={[styles.sortChip, active && styles.sortChipActive]}
              >
                <Text style={[styles.sortChipText, active && styles.sortChipTextActive]}>
                  {tab.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        {/* Sort Bar */}
        {resourceFilter !== 'series' && (
          <View style={styles.sortBar}>
            <Text style={styles.sortBarLabel}>{t('sortBy')}:</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.sortScroll}>
              {[
                { key: 'order_asc' as SortOption, label: t('sortOrderAsc') },
                { key: 'newest' as SortOption, label: t('sortNewest') },
                { key: 'duration' as SortOption, label: t('sortDuration') },
                { key: 'title_asc' as SortOption, label: t('sortTitleAsc') },
              ].map((opt) => (
                <TouchableOpacity
                  key={opt.key}
                  onPress={() => setSortOption(opt.key)}
                  style={[
                    styles.sortChip,
                    sortOption === opt.key && styles.sortChipActive,
                  ]}
                >
                  <Text
                    style={[
                      styles.sortChipText,
                      sortOption === opt.key && styles.sortChipTextActive,
                    ]}
                  >
                    {opt.label}
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>
        )}

        {/* Teacher Filter Bar */}
        {teachers.length > 0 && (
          <View style={styles.sortBar}>
            <Text style={styles.sortBarLabel}>{t('filterByTeacher')}:</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.sortScroll}>
              <TouchableOpacity
                style={[
                  styles.sortChip,
                  selectedTeacher === 'all' && styles.sortChipActive,
                ]}
                onPress={() => setSelectedTeacher('all')}
              >
                <Text
                  style={[
                    styles.sortChipText,
                    selectedTeacher === 'all' && styles.sortChipTextActive,
                  ]}
                >
                  {t('allTeachers')}
                </Text>
              </TouchableOpacity>
              {teachers.map((tch) => {
                const isSelected = selectedTeacher === tch.id;
                const name =
                  language === 'ar'
                    ? tch.nameAr
                    : language === 'am'
                    ? tch.nameAm
                    : tch.nameEn;
                return (
                  <TouchableOpacity
                    key={tch.id}
                    style={[
                      styles.sortChip,
                      isSelected && styles.sortChipActive,
                    ]}
                    onPress={() => setSelectedTeacher(tch.id)}
                  >
                    <Text
                      style={[
                        styles.sortChipText,
                        isSelected && styles.sortChipTextActive,
                      ]}
                    >
                      {name}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </View>
        )}

        {/* Series in Category */}
        {(resourceFilter === 'all' || resourceFilter === 'series') &&
          categorySeries.length > 0 && (
            <View style={styles.seriesSection}>
              <Text style={styles.subSectionTitle}>
                {t('silsilasTab')} ({categorySeries.length})
              </Text>
              {categorySeries.map((series) => {
                const done = series.lessons.filter((l) => completedIds.has(l.id)).length;
                const total = Math.max(series.lessons.length, series.totalExpected);
                return (
                  <TouchableOpacity
                    key={series.id}
                    activeOpacity={0.85}
                    onPress={() =>
                      router.push({
                        pathname: '/silsila/[id]',
                        params: { id: encodeURIComponent(series.id) },
                      })
                    }
                    style={styles.seriesCard}
                  >
                    <KitabCover
                      title={series.title}
                      categoryKey={category.key as CategoryKey}
                      size="compact"
                    />
                    <View style={styles.seriesMeta}>
                      <Text style={styles.seriesTitle} numberOfLines={2}>
                        {series.title}
                      </Text>
                      <Text style={styles.seriesTeacher} numberOfLines={1}>
                        {series.teacherName}
                      </Text>
                      <Text style={styles.seriesCount}>
                        {done} / {total} {t('silsilaLessonsCount')}
                      </Text>
                    </View>
                    <Ionicons name="chevron-forward" size={18} color={Palette.mutedText} />
                  </TouchableOpacity>
                );
              })}
            </View>
          )}

        {/* Lessons List */}
        {resourceFilter !== 'series' && (
          <View style={styles.lessonsContainer}>
            {lessons.length === 0 && categorySeries.length === 0 ? (
              <EmptyView
                icon="paper-plane-outline"
                title={t('noLessonsFound')}
                subtitle={`Import lessons, Kitab PDFs, and audio from https://t.me/UstazAbuzarhassenAbutolha into ${title}, or sync your Telegram result.json export.`}
                actionTitle={t('addLessonPartBtn')}
                onAction={() => setLessonModalVisible(true)}
              />
            ) : lessons.length === 0 ? (
              <EmptyView
                icon="albums-outline"
                title={t('noLessonsFound')}
                subtitle={t('tryAdjustingSearch')}
                actionTitle={t('addLessonPartBtn')}
                onAction={() => setLessonModalVisible(true)}
              />
            ) : (
              lessons.map((lesson) => (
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
              ))
            )}
          </View>
        )}

        {resourceFilter === 'series' && categorySeries.length === 0 && (
          <EmptyView
            icon="albums-outline"
            title={t('silsilasTab')}
            subtitle={`Create a series under ${title} or import a Telegram Desktop result.json export.`}
            actionTitle={t('newSeriesBtn')}
            onAction={() => setSilsilaModalVisible(true)}
          />
        )}

        {/* Official Telegram Shortcut */}
        <TelegramBanner compact={false} />
      </ScrollView>

      <TelegramLessonModal
        visible={lessonModalVisible}
        editingLesson={null}
        initialCategory={category.key as TelegramLessonCategory}
        initialResourceType={resourceFilter === 'pdf' ? 'pdf' : 'audio'}
        existingSilsilas={manifestSilsilas}
        existingTeachers={allKnownTeacherNames}
        onClose={() => setLessonModalVisible(false)}
        onSubmit={handleSaveNewLesson}
      />

      <SilsilaModal
        visible={silsilaModalVisible}
        initialCategory={category.key as CategoryKey}
        existingTeachers={allKnownTeacherNames}
        onClose={() => setSilsilaModalVisible(false)}
        onSaved={() => {
          loadCategoryData();
        }}
      />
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
    flex: 1,
    fontSize: Typography.fontSizes.lg,
    fontWeight: Typography.fontWeights.bold,
    color: Palette.darkText,
    marginHorizontal: Spacing.sm,
  },
  navRightRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs + 2,
  },
  addBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: Palette.forestGreen,
    alignItems: 'center',
    justifyContent: 'center',
  },
  searchBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#E8F5E9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  scrollContent: {
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.md,
    paddingBottom: Spacing.xxxl + 40,
  },
  categoryHero: {
    backgroundColor: Palette.forestGreen,
    borderRadius: Spacing.cardRadius,
    padding: Spacing.lg,
    borderWidth: 1.5,
    borderColor: Palette.gold,
    marginBottom: Spacing.md,
  },
  heroHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: Spacing.sm,
    gap: Spacing.sm,
  },
  iconCircle: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: 'rgba(200, 169, 81, 0.25)',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: Palette.gold,
  },
  badgeWrap: {
    backgroundColor: Palette.gold,
    paddingHorizontal: Spacing.sm + 2,
    paddingVertical: 4,
    borderRadius: 12,
  },
  badgeText: {
    color: Palette.forestGreen,
    fontSize: 11,
    fontWeight: '700',
  },
  heroTitle: {
    fontSize: Typography.fontSizes.xl,
    fontWeight: Typography.fontWeights.bold,
    color: Palette.white,
    marginBottom: 4,
  },
  heroDesc: {
    fontSize: Typography.fontSizes.sm,
    color: Palette.goldLight,
    lineHeight: 19,
  },
  heroQuickActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.xs + 2,
    marginTop: Spacing.md,
  },
  heroActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: Palette.white,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 16,
  },
  heroActionBtnGold: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: Palette.gold,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 16,
  },
  heroActionText: {
    fontSize: Typography.fontSizes.xs,
    fontWeight: '700',
    color: Palette.forestGreen,
  },
  searchWrap: {
    marginBottom: Spacing.sm,
  },
  filterPillsScroll: {
    marginBottom: Spacing.sm,
    flexGrow: 0,
  },
  sortBar: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: Spacing.sm,
  },
  sortBarLabel: {
    fontSize: Typography.fontSizes.xs + 1,
    color: Palette.mutedText,
    fontWeight: '600',
    marginRight: Spacing.sm,
  },
  sortScroll: {
    gap: Spacing.xs,
  },
  sortChip: {
    backgroundColor: Palette.white,
    paddingHorizontal: Spacing.md,
    paddingVertical: 6,
    borderRadius: Spacing.chipRadius,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  sortChipActive: {
    backgroundColor: Palette.forestGreen,
    borderColor: Palette.forestGreen,
  },
  sortChipText: {
    fontSize: Typography.fontSizes.xs + 1,
    color: Palette.darkText,
    fontWeight: '600',
  },
  sortChipTextActive: {
    color: Palette.white,
  },
  seriesSection: {
    marginTop: Spacing.xs,
    marginBottom: Spacing.md,
  },
  subSectionTitle: {
    fontSize: Typography.fontSizes.base,
    fontWeight: Typography.fontWeights.bold,
    color: Palette.darkText,
    marginBottom: Spacing.sm,
  },
  seriesCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Palette.white,
    borderRadius: 14,
    padding: Spacing.md,
    marginBottom: Spacing.sm,
    borderWidth: 1,
    borderColor: Palette.border,
    gap: Spacing.md,
  },
  seriesMeta: {
    flex: 1,
  },
  seriesTitle: {
    fontSize: Typography.fontSizes.base,
    fontWeight: Typography.fontWeights.bold,
    color: Palette.darkText,
  },
  seriesTeacher: {
    fontSize: Typography.fontSizes.xs + 1,
    color: Palette.forestGreen,
    fontWeight: '600',
    marginTop: 2,
  },
  seriesCount: {
    fontSize: Typography.fontSizes.xs,
    color: Palette.mutedText,
    marginTop: 3,
  },
  lessonsContainer: {
    marginTop: Spacing.xs,
    marginBottom: Spacing.md,
  },
});
