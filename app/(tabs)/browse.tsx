import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppHeader } from '@/components/AppHeader';
import { KitabCover } from '@/components/KitabCover';
import { SearchInput } from '@/components/SearchInput';
import { ScholarBannerCard } from '@/components/ScholarBannerCard';
import { SilsilaModal } from '@/components/SilsilaModal';
import { EmptyView } from '@/components/StateViews';
import { TelegramBanner } from '@/components/TelegramBanner';
import { TelegramLessonModal } from '@/components/TelegramLessonModal';
import { Palette } from '@/constants/Colors';
import { Spacing, Typography } from '@/constants/Theme';
import { useLanguage } from '@/i18n/LanguageContext';
import { categoryService } from '@/services/categoryService';
import { DownloadJobRecord, downloadQueueService } from '@/services/downloadQueueService';
import { localManifestService } from '@/services/localManifestService';
import { localMediaStorage } from '@/services/localMediaStorage';
import { progressService } from '@/services/progressService';
import { telegramLessonService } from '@/services/telegramLessonService';
import { telegramMediaService } from '@/services/telegramMediaService';
import { CategoryKey, Silsila } from '@/types';
import {
  CreateTelegramLessonInput,
  SavedTelegramLesson,
  TelegramLessonResourceType,
} from '@/types/telegramLesson';
import { openTelegramPost } from '@/utils/openTelegram';

type BrowseTab = 'categories' | 'silsilas' | 'pdfs';

const CATEGORY_TINTS: Record<CategoryKey, { bg: string; fg: string }> = {
  aqeedah: { bg: '#E8F5E9', fg: '#14532D' },
  manhaj: { bg: '#EDE9FE', fg: '#5B21B6' },
  tafsir: { bg: '#DCFCE7', fg: '#15803D' },
  hadith: { bg: '#FEF3C7', fg: '#B45309' },
  fiqh: { bg: '#DBEAFE', fg: '#1D4ED8' },
  seerah: { bg: '#FFE4E6', fg: '#BE123C' },
  tazkiyah: { bg: '#FCE7F3', fg: '#BE185D' },
  quran_tajweed: { bg: '#CCFBF1', fg: '#0F766E' },
  arabic: { bg: '#E0E7FF', fg: '#4338CA' },
  islamic_history: { bg: '#F3F4F6', fg: '#374151' },
};

function formatBytes(bytes?: number): string {
  if (!bytes || bytes <= 0) return '';
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export default function BrowseScreen() {
  const router = useRouter();
  const { t, language } = useLanguage();
  const [activeTab, setActiveTab] = useState<BrowseTab>('categories');
  const [filterQuery, setFilterQuery] = useState('');
  const [selectedTeacher, setSelectedTeacher] = useState<string>('all');
  const [selectedCategoryFilter, setSelectedCategoryFilter] =
    useState<CategoryKey | null>(null);
  const [telegramLessons, setTelegramLessons] = useState<SavedTelegramLesson[]>([]);
  const [manifestSilsilas, setManifestSilsilas] = useState<Silsila[]>([]);
  const [completedIds, setCompletedIds] = useState<Set<string>>(new Set());
  const [queueJobs, setQueueJobs] = useState<DownloadJobRecord[]>([]);

  const [lessonModalVisible, setLessonModalVisible] = useState(false);
  const [modalInitialType, setModalInitialType] =
    useState<TelegramLessonResourceType>('telegram_post');
  const [silsilaModalVisible, setSilsilaModalVisible] = useState(false);

  const loadLocalCatalog = useCallback(async () => {
    const [lessons, silsilas, completed] = await Promise.all([
      telegramLessonService.reconcileMissingDownloads((l) =>
        telegramMediaService.hasVerifiedLessonFile(l)
      ),
      localManifestService.getSilsilas(),
      progressService.getCompletedLessonIds(),
    ]);
    setTelegramLessons(lessons);
    setManifestSilsilas(silsilas);
    setCompletedIds(new Set(completed));
  }, []);

  useEffect(() => {
    const unsub = downloadQueueService.subscribe((jobs) => {
      setQueueJobs(jobs);
      if (jobs.some((j) => j.status === 'completed')) {
        loadLocalCatalog().catch(() => {});
      }
    });
    return unsub;
  }, [loadLocalCatalog]);

  useFocusEffect(
    useCallback(() => {
      loadLocalCatalog();
    }, [loadLocalCatalog])
  );

  const discoveredTeachers = useMemo(() => {
    const set = new Set<string>();
    for (const l of telegramLessons) {
      if (l.teacherName?.trim()) set.add(l.teacherName.trim());
    }
    for (const s of manifestSilsilas) {
      if (s.teacherName?.trim()) set.add(s.teacherName.trim());
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [telegramLessons, manifestSilsilas]);

  const teacherFilteredLessons = useMemo(() => {
    if (selectedTeacher === 'all') return telegramLessons;
    return telegramLessons.filter(
      (l) => l.teacherName.trim() === selectedTeacher
    );
  }, [telegramLessons, selectedTeacher]);

  const allCategories = useMemo(
    () =>
      categoryService.getAllCategories().map((cat) => ({
        ...cat,
        lessonCount: teacherFilteredLessons.filter((l) => l.category === cat.key)
          .length,
      })),
    [teacherFilteredLessons]
  );

  const filteredCategories = useMemo(() => {
    const q = filterQuery.toLowerCase().trim();
    if (!q) return allCategories;
    return allCategories.filter((cat) => {
      const title =
        language === 'ar'
          ? cat.titleAr
          : language === 'am'
          ? cat.titleAm
          : cat.titleEn;
      return (
        title.toLowerCase().includes(q) ||
        cat.titleEn.toLowerCase().includes(q) ||
        cat.descriptionEn.toLowerCase().includes(q)
      );
    });
  }, [allCategories, filterQuery, language]);

  const seriesCards = useMemo(() => {
    const map = new Map<
      string,
      {
        id: string;
        title: string;
        teacherName: string;
        description: string;
        categoryKey: CategoryKey;
        totalExpected: number;
        hasKitabPdf: boolean;
        lessons: SavedTelegramLesson[];
      }
    >();

    for (const s of manifestSilsilas) {
      const title =
        language === 'ar' ? s.titleAr : language === 'am' ? s.titleAm : s.titleEn;
      const desc =
        language === 'ar'
          ? s.descriptionAr
          : language === 'am'
          ? s.descriptionAm
          : s.descriptionEn;
      map.set(s.id, {
        id: s.id,
        title,
        teacherName: s.teacherName || '@UstazAbuzarhassenAbutolha',
        description:
          desc ||
          (s.teacherName
            ? `Series by ${s.teacherName} • @UstazAbuzarhassenAbutolha`
            : 'Series from @UstazAbuzarhassenAbutolha'),
        categoryKey: s.categoryKey,
        totalExpected: s.totalLessons || 0,
        hasKitabPdf: Boolean(s.kitabPdfRelativePath || s.kitabPdfUrl),
        lessons: [],
      });
    }

    for (const l of telegramLessons) {
      if (!l.silsilaId) continue;
      const existing = map.get(l.silsilaId);
      if (existing) {
        existing.lessons.push(l);
        if (l.resourceType === 'pdf' || l.resourceType === 'book') {
          existing.hasKitabPdf = true;
        }
      } else {
        const catKey: CategoryKey =
          l.category && l.category !== 'other'
            ? (l.category as CategoryKey)
            : 'aqeedah';
        map.set(l.silsilaId, {
          id: l.silsilaId,
          title: l.silsilaId,
          teacherName: l.teacherName || '@UstazAbuzarhassenAbutolha',
          description:
            l.description ||
            (l.teacherName
              ? `Series by ${l.teacherName} • @UstazAbuzarhassenAbutolha`
              : 'Series from @UstazAbuzarhassenAbutolha'),
          categoryKey: catKey,
          totalExpected: 0,
          hasKitabPdf: l.resourceType === 'pdf' || l.resourceType === 'book',
          lessons: [l],
        });
      }
    }

    const q = filterQuery.toLowerCase().trim();
    return Array.from(map.values()).filter((s) => {
      if (selectedTeacher !== 'all' && s.teacherName !== selectedTeacher) {
        return false;
      }
      if (
        activeTab === 'categories' &&
        selectedCategoryFilter &&
        s.categoryKey !== selectedCategoryFilter
      ) {
        return false;
      }
      if (!q) return true;
      return (
        s.title.toLowerCase().includes(q) ||
        s.teacherName.toLowerCase().includes(q)
      );
    });
  }, [
    manifestSilsilas,
    telegramLessons,
    filterQuery,
    selectedTeacher,
    selectedCategoryFilter,
    activeTab,
    language,
  ]);

  const pdfLessons = useMemo(() => {
    const q = filterQuery.toLowerCase().trim();
    return teacherFilteredLessons.filter((l) => {
      const isPdf = l.resourceType === 'pdf' || l.resourceType === 'book';
      if (!isPdf) return false;
      if (!q) return true;
      return (
        l.title.toLowerCase().includes(q) ||
        l.teacherName.toLowerCase().includes(q) ||
        l.description.toLowerCase().includes(q)
      );
    });
  }, [teacherFilteredLessons, filterQuery]);

  const handleSaveTelegramLesson = async (payload: CreateTelegramLessonInput) => {
    const created = await telegramLessonService.saveLesson(payload);
    const nextList = [created, ...telegramLessons];
    await localManifestService.syncManifestWithSavedLessons(nextList);
    await loadLocalCatalog();
  };

  const handleOpenPdf = async (item: SavedTelegramLesson) => {
    if (item.downloadStatus !== 'downloaded') {
      Alert.alert(
        t('notDownloadedBadge'),
        'This Kitab PDF is not downloaded locally yet. Import the PDF file from your device or view the original Telegram post.',
        [
          { text: t('cancelBtn'), style: 'cancel' },
          {
            text: t('pickDeviceFileBtn'),
            onPress: () => handleAttachLocalPdf(item),
          },
          {
            text: t('viewOriginalTelegramPost'),
            onPress: () => openTelegramPost(item.telegramUrl),
          },
        ]
      );
      return;
    }

    const res = await telegramMediaService.openLocalPdf(item);
    if (!res.success) {
      await loadLocalCatalog();
      Alert.alert(t('errorTitle'), res.error || 'Could not open PDF.');
    }
  };

  const handleAttachLocalPdf = async (item: SavedTelegramLesson) => {
    const kind = item.resourceType === 'book' ? 'book' : 'pdf';
    const picked = await localMediaStorage.pickAndCopyAuthorizedFile(kind, item.id);
    if (picked.canceled) return;
    if (!picked.success || !picked.relativePath) {
      Alert.alert(t('errorTitle'), picked.error || 'Could not import PDF file.');
      return;
    }
    await telegramLessonService.updateDownloadState(item.id, {
      downloadStatus: 'downloaded',
      downloadProgress: 1,
      localPdfRelativePath: picked.relativePath,
      localFilename: picked.originalName || `${item.id}.pdf`,
      fileSizeBytes: picked.sizeBytes,
      downloadedAt: new Date().toISOString(),
    });
    const refreshed = await telegramLessonService.loadLessons();
    await localManifestService.syncManifestWithSavedLessons(refreshed);
    await loadLocalCatalog();
  };

  const handleDownloadOrImportPdf = async (item: SavedTelegramLesson) => {
    if (!item.mediaUrl) {
      await handleAttachLocalPdf(item);
      return;
    }

    const res = await downloadQueueService.enqueueDownload({
      itemType: item.resourceType === 'book' ? 'book' : 'pdf',
      itemId: item.id,
      bookId: item.silsilaId,
      title: item.title,
      author: item.teacherName,
      mediaType: 'pdf',
      sourceUrl: item.mediaUrl,
      filename: `${item.id}.pdf`,
    });
    if (!res.queued && res.error) {
      Alert.alert(t('errorTitle'), res.error);
    } else {
      Alert.alert(t('queueTitle'), 'Added to local download queue.');
    }
  };

  const handleImportTelegramExport = async () => {
    try {
      const picked = await localMediaStorage.pickJsonFileText();
      if (picked.canceled) return;
      if (!picked.success || !picked.text) {
        Alert.alert(t('errorTitle'), picked.error || 'Could not read Telegram export file.');
        return;
      }
      const res = await localManifestService.importTelegramChannelExport(picked.text);
      await loadLocalCatalog();
      Alert.alert(
        res.channelName || 'Telegram Export',
        `Imported ${res.importedSilsilas} series and ${res.importedLessons} items from @UstazAbuzarhassenAbutolha.`
      );
    } catch (err: any) {
      Alert.alert(t('errorTitle'), err?.message || 'Invalid Telegram export JSON.');
    }
  };

  const openContextualAddModal = () => {
    if (activeTab === 'silsilas') {
      setSilsilaModalVisible(true);
      return;
    }
    setModalInitialType(activeTab === 'pdfs' ? 'pdf' : 'telegram_post');
    setLessonModalVisible(true);
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar style="dark" />
      <View style={styles.container}>
        <AppHeader onAddPress={openContextualAddModal} />

        {/* 3-Tab Segmented Switcher matching Screenshots 2, 4 & 5 */}
        <View style={styles.segmentContainer}>
          <TouchableOpacity
            style={[
              styles.segmentBtn,
              activeTab === 'categories' && styles.segmentBtnActive,
            ]}
            onPress={() => setActiveTab('categories')}
            accessibilityRole="tab"
            accessibilityState={{ selected: activeTab === 'categories' }}
          >
            <Text
              style={[
                styles.segmentText,
                activeTab === 'categories' && styles.segmentTextActive,
              ]}
              numberOfLines={1}
            >
              {t('categoriesTitle')}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.segmentBtn,
              activeTab === 'silsilas' && styles.segmentBtnActive,
            ]}
            onPress={() => setActiveTab('silsilas')}
            accessibilityRole="tab"
            accessibilityState={{ selected: activeTab === 'silsilas' }}
          >
            <Text
              style={[
                styles.segmentText,
                activeTab === 'silsilas' && styles.segmentTextActive,
              ]}
              numberOfLines={1}
            >
              {t('silsilasTab')}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.segmentBtn, activeTab === 'pdfs' && styles.segmentBtnActive]}
            onPress={() => setActiveTab('pdfs')}
            accessibilityRole="tab"
            accessibilityState={{ selected: activeTab === 'pdfs' }}
          >
            <Text
              style={[
                styles.segmentText,
                activeTab === 'pdfs' && styles.segmentTextActive,
              ]}
              numberOfLines={1}
            >
              PDF ({pdfLessons.length})
            </Text>
          </TouchableOpacity>
        </View>

        {/* Search Input */}
        <View style={styles.searchWrap}>
          <SearchInput
            value={filterQuery}
            onChangeText={setFilterQuery}
            placeholder={
              activeTab === 'pdfs' ? t('kitabPdfTab') + '...' : t('searchPlaceholder')
            }
            onClear={() => setFilterQuery('')}
          />
        </View>

        {/* Discovered Ustaz Filter Strip (@UstazAbuzarhassenAbutolha only) */}
        {discoveredTeachers.length > 0 && (
          <View style={styles.ustazStripWrap}>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.ustazStripContent}
            >
              <TouchableOpacity
                onPress={() => setSelectedTeacher('all')}
                style={[
                  styles.ustazChip,
                  selectedTeacher === 'all' && styles.ustazChipActive,
                ]}
              >
                <Text
                  style={[
                    styles.ustazChipText,
                    selectedTeacher === 'all' && styles.ustazChipTextActive,
                  ]}
                >
                  {t('allUstazChip')}
                </Text>
              </TouchableOpacity>

              {discoveredTeachers.map((teacher) => {
                const active = selectedTeacher === teacher;
                return (
                  <TouchableOpacity
                    key={teacher}
                    onPress={() => setSelectedTeacher(teacher)}
                    style={[styles.ustazChip, active && styles.ustazChipActive]}
                  >
                    <Ionicons
                      name="person-outline"
                      size={12}
                      color={active ? Palette.white : Palette.forestGreen}
                    />
                    <Text
                      style={[styles.ustazChipText, active && styles.ustazChipTextActive]}
                    >
                      {teacher}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </View>
        )}

        <ScrollView contentContainerStyle={styles.listContent} showsVerticalScrollIndicator={false}>
          <ScholarBannerCard lessonCount={telegramLessons.length} />

          {activeTab === 'categories' ? (
            selectedCategoryFilter ? (
              <>
                {/* Screenshot 1 & 3 exact "Filtered by: Category [X]" bar */}
                {(() => {
                  const activeCat = allCategories.find(
                    (c) => c.key === selectedCategoryFilter
                  );
                  const activeCatTitle = activeCat
                    ? language === 'ar'
                      ? activeCat.titleAr
                      : language === 'am'
                      ? activeCat.titleAm
                      : activeCat.titleEn
                    : selectedCategoryFilter;
                  return (
                    <View style={styles.filteredBanner}>
                      <Text style={styles.filteredBannerText} numberOfLines={1}>
                        Filtered by:{' '}
                        <Text style={styles.filteredBannerBold}>{activeCatTitle}</Text>
                      </Text>
                      <TouchableOpacity
                        onPress={() => setSelectedCategoryFilter(null)}
                        style={styles.filteredCloseBtn}
                        accessibilityRole="button"
                        accessibilityLabel="Clear category filter"
                      >
                        <Ionicons name="close-circle" size={20} color={Palette.forestGreen} />
                      </TouchableOpacity>
                    </View>
                  );
                })()}

                <View style={styles.tabActionBar}>
                  <TouchableOpacity
                    onPress={() =>
                      router.push({
                        pathname: '/category/[id]',
                        params: { id: selectedCategoryFilter },
                      })
                    }
                    style={styles.tabSecondaryPill}
                  >
                    <Ionicons name="folder-open-outline" size={14} color={Palette.forestGreen} />
                    <Text style={styles.tabSecondaryPillText}>Open Category Page</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={() => setSilsilaModalVisible(true)}
                    style={styles.tabActionPill}
                  >
                    <Text style={styles.tabActionPillText}>{t('newSeriesBtn')}</Text>
                  </TouchableOpacity>
                </View>

                {seriesCards.length === 0 ? (
                  <EmptyView
                    icon="albums-outline"
                    title={t('silsilasTab')}
                    subtitle="No series in this category yet. Create a Series or open the Category page to add audio and PDF lessons from @UstazAbuzarhassenAbutolha."
                    actionTitle={t('newSeriesBtn')}
                    onAction={() => setSilsilaModalVisible(true)}
                  />
                ) : (
                  seriesCards.map((series) => {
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
                        style={styles.silsilaCard}
                      >
                        <KitabCover
                          title={series.title}
                          categoryKey={series.categoryKey}
                          size="compact"
                        />
                        <View style={styles.silsilaMeta}>
                          <Text style={styles.silsilaTitle} numberOfLines={1}>
                            {series.title}
                          </Text>
                          <Text style={styles.silsilaTeacher} numberOfLines={1}>
                            {series.teacherName}
                          </Text>
                          <Text style={styles.silsilaDesc} numberOfLines={2}>
                            {series.description}
                          </Text>
                          <View style={styles.silsilaFooterRow}>
                            <Text style={styles.silsilaCount}>
                              {done} / {total} {t('silsilaLessonsCount')}
                            </Text>
                            {series.hasKitabPdf && (
                              <View style={styles.kitabMiniPill}>
                                <Text style={styles.kitabMiniPillText}>{t('kitabPdfBtn')}</Text>
                              </View>
                            )}
                          </View>
                        </View>
                        <Ionicons name="chevron-forward" size={18} color={Palette.mutedText} />
                      </TouchableOpacity>
                    );
                  })
                )}
              </>
            ) : filteredCategories.length === 0 ? (
              <EmptyView
                title={t('noLessonsFound')}
                subtitle={t('tryAdjustingSearch')}
                actionTitle={t('allCategories')}
                onAction={() => {
                  setFilterQuery('');
                  setSelectedTeacher('all');
                }}
              />
            ) : (
              <View style={styles.gridWrap}>
                {filteredCategories.map((cat) => {
                  const tint = CATEGORY_TINTS[cat.key];
                  const title =
                    language === 'ar'
                      ? cat.titleAr
                      : language === 'am'
                      ? cat.titleAm
                      : cat.titleEn;

                  return (
                    <TouchableOpacity
                      key={cat.id}
                      activeOpacity={0.85}
                      onPress={() => setSelectedCategoryFilter(cat.key)}
                      style={styles.gridCard}
                      accessibilityRole="button"
                      accessibilityLabel={title}
                    >
                      <View style={[styles.gridIconCircle, { backgroundColor: tint.bg }]}>
                        <Ionicons name={cat.icon as any} size={24} color={tint.fg} />
                      </View>
                      <Text style={styles.gridCardTitle} numberOfLines={2}>
                        {title}
                      </Text>
                      {language !== 'en' && (
                        <Text style={styles.gridCardSubTitle} numberOfLines={1}>
                          ({cat.titleEn})
                        </Text>
                      )}
                      <Text style={styles.gridCardCount}>
                        {cat.lessonCount} {t('silsilaLessonsCount')}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            )
          ) : activeTab === 'silsilas' ? (
            <>
              <View style={styles.tabActionBar}>
                <Text style={styles.tabSectionLabel}>
                  {t('silsilasTab')} ({seriesCards.length})
                </Text>
                <View style={styles.tabActionRow}>
                  <TouchableOpacity
                    onPress={handleImportTelegramExport}
                    style={styles.tabSecondaryPill}
                    accessibilityRole="button"
                  >
                    <Ionicons name="paper-plane-outline" size={13} color={Palette.forestGreen} />
                    <Text style={styles.tabSecondaryPillText}>result.json</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={() => setSilsilaModalVisible(true)}
                    style={styles.tabActionPill}
                    accessibilityRole="button"
                  >
                    <Text style={styles.tabActionPillText}>{t('newSeriesBtn')}</Text>
                  </TouchableOpacity>
                </View>
              </View>

              {seriesCards.length === 0 ? (
                <EmptyView
                  icon="albums-outline"
                  title={t('silsilasTab')}
                  subtitle="Create a series or import a Telegram Desktop result.json export from https://t.me/UstazAbuzarhassenAbutolha."
                  actionTitle={t('newSeriesBtn')}
                  onAction={() => setSilsilaModalVisible(true)}
                />
              ) : (
                seriesCards.map((series) => {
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
                      style={styles.silsilaCard}
                    >
                      <KitabCover
                        title={series.title}
                        categoryKey={series.categoryKey}
                        size="compact"
                      />
                      <View style={styles.silsilaMeta}>
                        <Text style={styles.silsilaTitle} numberOfLines={1}>
                          {series.title}
                        </Text>
                        <Text style={styles.silsilaTeacher} numberOfLines={1}>
                          {series.teacherName}
                        </Text>
                        <Text style={styles.silsilaDesc} numberOfLines={2}>
                          {series.description}
                        </Text>
                        <View style={styles.silsilaFooterRow}>
                          <Text style={styles.silsilaCount}>
                            {done} / {total} {t('silsilaLessonsCount')}
                          </Text>
                          {series.hasKitabPdf && (
                            <View style={styles.kitabMiniPill}>
                              <Text style={styles.kitabMiniPillText}>{t('kitabPdfBtn')}</Text>
                            </View>
                          )}
                        </View>
                      </View>
                      <Ionicons name="chevron-forward" size={18} color={Palette.mutedText} />
                    </TouchableOpacity>
                  );
                })
              )}
            </>
          ) : (
            <>
                <View style={styles.tabActionBar}>
                <Text style={styles.tabSectionLabel}>
                  {t('authenticKitabsHeader')} ({pdfLessons.length})
                </Text>
                <View style={styles.tabActionRow}>
                  <TouchableOpacity
                    onPress={handleImportTelegramExport}
                    style={styles.tabSecondaryPill}
                    accessibilityRole="button"
                  >
                    <Ionicons name="paper-plane-outline" size={13} color={Palette.forestGreen} />
                    <Text style={styles.tabSecondaryPillText}>result.json</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={() => {
                      setModalInitialType('pdf');
                      setLessonModalVisible(true);
                    }}
                    style={styles.tabActionPill}
                    accessibilityRole="button"
                  >
                    <Text style={styles.tabActionPillText}>+ {t('resourcePdf')}</Text>
                  </TouchableOpacity>
                </View>
              </View>

              {pdfLessons.length === 0 ? (
                <EmptyView
                  icon="document-text-outline"
                  title={t('pdfEmptyTitle')}
                  subtitle={t('pdfEmptySub')}
                  actionTitle={`+ ${t('resourcePdf')}`}
                  onAction={() => {
                    setModalInitialType('pdf');
                    setLessonModalVisible(true);
                  }}
                />
              ) : (
                pdfLessons.map((item) => {
                  const isDownloaded = item.downloadStatus === 'downloaded';
                  const activeJob = queueJobs.find(
                    (j) => j.itemId === item.id && j.status !== 'completed'
                  );
                  const pct =
                    activeJob && activeJob.totalBytes > 0
                      ? Math.round((activeJob.downloadedBytes / activeJob.totalBytes) * 100)
                      : 0;
                  return (
                    <View key={item.id} style={styles.pdfCard}>
                      <View style={styles.pdfTopRow}>
                        <View style={styles.pdfIconBox}>
                          <Ionicons name="document-text" size={24} color="#DC2626" />
                        </View>
                        <View style={styles.pdfMeta}>
                          <Text style={styles.pdfTitle} numberOfLines={2}>
                            {item.title}
                          </Text>
                          {Boolean(item.description?.trim()) && (
                            <Text style={styles.pdfDesc} numberOfLines={2}>
                              {item.description}
                            </Text>
                          )}
                          <View style={styles.pdfMetaLine}>
                            <Ionicons name="document-outline" size={12} color={Palette.mutedText} />
                            <Text style={styles.pdfSub}>
                              {isDownloaded
                                ? item.fileSizeBytes
                                  ? formatBytes(item.fileSizeBytes)
                                  : t('downloadedBadge')
                                : activeJob
                                ? `${activeJob.status.toUpperCase()}${pct > 0 ? ` ${pct}%` : ''}`
                                : t('notDownloadedBadge')}
                            </Text>
                            <Text style={styles.pdfMetaDot}>•</Text>
                            <Ionicons name="calendar-outline" size={12} color="#DC2626" />
                            <Text style={styles.pdfSub}>{item.savedAt.split('T')[0]}</Text>
                            {Boolean(item.teacherName) && (
                              <>
                                <Text style={styles.pdfMetaDot}>•</Text>
                                <Text style={styles.pdfSubTeacher} numberOfLines={1}>
                                  {item.teacherName}
                                </Text>
                              </>
                            )}
                          </View>
                        </View>
                      </View>

                      <View style={styles.pdfActionsRow}>
                        <TouchableOpacity
                          onPress={() => handleOpenPdf(item)}
                          style={styles.pdfOpenBtn}
                        >
                          <Ionicons name="open-outline" size={16} color={Palette.white} />
                          <Text style={styles.pdfOpenBtnText}>
                            {t('openPdfBtn')}
                          </Text>
                        </TouchableOpacity>

                        {isDownloaded ? (
                          <View style={styles.pdfDownloadedPill}>
                            <Ionicons
                              name="checkmark-circle"
                              size={16}
                              color={Palette.forestGreen}
                            />
                            <Text style={styles.pdfDownloadBtnText}>
                              {t('downloadedBadge')}
                            </Text>
                          </View>
                        ) : activeJob ? (
                          <TouchableOpacity
                            onPress={() =>
                              activeJob.status === 'downloading'
                                ? downloadQueueService.pauseJob(activeJob.id, 'user')
                                : downloadQueueService.resumeOrRetryJob(activeJob.id)
                            }
                            style={styles.pdfDownloadBtn}
                          >
                            <Ionicons
                              name={
                                activeJob.status === 'downloading' ? 'pause' : 'refresh'
                              }
                              size={16}
                              color={Palette.forestGreen}
                            />
                            <Text style={styles.pdfDownloadBtnText}>
                              {activeJob.status === 'downloading'
                                ? `${pct}%`
                                : t('resumeDownload')}
                            </Text>
                          </TouchableOpacity>
                        ) : (
                          <TouchableOpacity
                            onPress={() => handleDownloadOrImportPdf(item)}
                            style={styles.pdfDownloadBtn}
                          >
                            <Ionicons
                              name={
                                item.mediaUrl
                                  ? 'cloud-download-outline'
                                  : 'folder-open-outline'
                              }
                              size={16}
                              color={Palette.forestGreen}
                            />
                            <Text style={styles.pdfDownloadBtnText}>
                              {item.mediaUrl
                                ? t('saveOfflineBtn')
                                : t('pickDeviceFileBtn')}
                            </Text>
                          </TouchableOpacity>
                        )}
                      </View>

                      <TouchableOpacity
                        onPress={() => openTelegramPost(item.telegramUrl)}
                        style={styles.telegramPostLink}
                      >
                        <Ionicons name="paper-plane-outline" size={14} color="#0369A1" />
                        <Text style={styles.telegramPostLinkText}>
                          {t('viewOriginalTelegramPost')}
                        </Text>
                      </TouchableOpacity>
                    </View>
                  );
                })
              )}
            </>
          )}

          <TelegramBanner compact={true} />
        </ScrollView>
      </View>

      <TelegramLessonModal
        visible={lessonModalVisible}
        editingLesson={null}
        initialResourceType={modalInitialType}
        existingSilsilas={manifestSilsilas}
        existingTeachers={discoveredTeachers}
        onClose={() => setLessonModalVisible(false)}
        onSubmit={handleSaveTelegramLesson}
      />

      <SilsilaModal
        visible={silsilaModalVisible}
        initialCategory={selectedCategoryFilter ?? undefined}
        existingTeachers={discoveredTeachers}
        onClose={() => setSilsilaModalVisible(false)}
        onSaved={() => {
          loadLocalCatalog();
          if (!selectedCategoryFilter) {
            setActiveTab('silsilas');
          }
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
  container: {
    flex: 1,
  },
  segmentContainer: {
    flexDirection: 'row',
    marginHorizontal: Spacing.lg,
    marginBottom: Spacing.md,
    backgroundColor: '#E5E7EB',
    borderRadius: 12,
    padding: 4,
    gap: 4,
  },
  segmentBtn: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    paddingHorizontal: 6,
    borderRadius: 9,
  },
  segmentBtnActive: {
    backgroundColor: Palette.white,
  },
  segmentText: {
    fontSize: Typography.fontSizes.xs + 1,
    fontWeight: Typography.fontWeights.semibold,
    color: Palette.mutedText,
  },
  segmentTextActive: {
    color: Palette.forestGreen,
    fontWeight: Typography.fontWeights.bold,
  },
  searchWrap: {
    paddingHorizontal: Spacing.lg,
    marginBottom: Spacing.sm,
  },
  ustazStripWrap: {
    marginBottom: Spacing.sm,
  },
  ustazStripContent: {
    paddingHorizontal: Spacing.lg,
    gap: Spacing.xs + 2,
  },
  ustazChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: Palette.white,
    borderWidth: 1,
    borderColor: Palette.border,
    borderRadius: 18,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  ustazChipActive: {
    backgroundColor: Palette.forestGreen,
    borderColor: Palette.forestGreen,
  },
  ustazChipText: {
    fontSize: Typography.fontSizes.xs,
    fontWeight: Typography.fontWeights.semibold,
    color: Palette.darkText,
  },
  ustazChipTextActive: {
    color: Palette.white,
  },
  listContent: {
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.xs,
    paddingBottom: Spacing.xxxl + 40,
  },
  filteredBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: Palette.lightGreen,
    borderWidth: 1,
    borderColor: '#C8E6C9',
    borderRadius: 12,
    paddingHorizontal: Spacing.md,
    paddingVertical: 10,
    marginBottom: Spacing.md,
    gap: Spacing.sm,
  },
  filteredBannerText: {
    flex: 1,
    fontSize: Typography.fontSizes.sm,
    color: Palette.darkText,
  },
  filteredBannerBold: {
    fontWeight: Typography.fontWeights.bold,
    color: Palette.forestGreen,
  },
  filteredCloseBtn: {
    padding: 2,
  },
  tabActionBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: Spacing.md,
  },
  tabSectionLabel: {
    flex: 1,
    fontSize: Typography.fontSizes.base,
    fontWeight: Typography.fontWeights.bold,
    color: Palette.darkText,
    paddingRight: Spacing.sm,
  },
  tabActionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  tabSecondaryPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: Palette.lightGreen,
    borderWidth: 1,
    borderColor: '#C8E6C9',
    paddingHorizontal: Spacing.sm + 2,
    paddingVertical: 7,
    borderRadius: 18,
  },
  tabSecondaryPillText: {
    color: Palette.forestGreen,
    fontSize: Typography.fontSizes.xs,
    fontWeight: Typography.fontWeights.bold,
  },
  tabActionPill: {
    backgroundColor: Palette.forestGreen,
    paddingHorizontal: Spacing.md,
    paddingVertical: 7,
    borderRadius: 18,
  },
  tabActionPillText: {
    color: Palette.white,
    fontSize: Typography.fontSizes.xs,
    fontWeight: Typography.fontWeights.bold,
  },
  gridWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: Spacing.md,
    marginBottom: Spacing.lg,
  },
  gridCard: {
    width: '47.5%',
    backgroundColor: Palette.white,
    borderRadius: 16,
    padding: Spacing.lg,
    borderWidth: 1,
    borderColor: Palette.border,
  },
  gridIconCircle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.md,
  },
  gridCardTitle: {
    fontSize: Typography.fontSizes.base,
    fontWeight: Typography.fontWeights.bold,
    color: Palette.darkText,
    lineHeight: 20,
  },
  gridCardSubTitle: {
    fontSize: Typography.fontSizes.xs,
    color: Palette.forestGreen,
    fontWeight: Typography.fontWeights.semibold,
    marginTop: 2,
  },
  gridCardCount: {
    fontSize: Typography.fontSizes.xs,
    color: Palette.mutedText,
    marginTop: 6,
  },
  silsilaCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Palette.white,
    borderRadius: 16,
    padding: Spacing.md,
    marginBottom: Spacing.md,
    borderWidth: 1,
    borderColor: Palette.border,
    gap: Spacing.md,
  },
  silsilaIcon: {
    width: 52,
    height: 58,
    borderRadius: 12,
    backgroundColor: Palette.forestGreen,
    borderWidth: 1.5,
    borderColor: Palette.gold,
    alignItems: 'center',
    justifyContent: 'center',
  },
  silsilaMeta: {
    flex: 1,
  },
  silsilaTitle: {
    fontSize: Typography.fontSizes.base,
    fontWeight: Typography.fontWeights.bold,
    color: Palette.darkText,
  },
  silsilaTeacher: {
    fontSize: Typography.fontSizes.xs + 1,
    color: Palette.forestGreen,
    fontWeight: Typography.fontWeights.semibold,
    marginTop: 2,
  },
  silsilaDesc: {
    fontSize: Typography.fontSizes.xs,
    color: Palette.mutedText,
    marginTop: 3,
    lineHeight: 16,
  },
  silsilaFooterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 4,
  },
  silsilaCount: {
    fontSize: Typography.fontSizes.xs,
    fontWeight: Typography.fontWeights.bold,
    color: Palette.darkText,
  },
  kitabMiniPill: {
    backgroundColor: '#FEF3C7',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
  },
  kitabMiniPillText: {
    fontSize: 10,
    fontWeight: Typography.fontWeights.bold,
    color: '#92400E',
  },
  seriesProgressTrack: {
    width: '100%',
    height: 4,
    backgroundColor: '#E5E7EB',
    borderRadius: 2,
    marginTop: 6,
    overflow: 'hidden',
  },
  seriesProgressFill: {
    height: '100%',
    backgroundColor: Palette.forestGreen,
  },
  pdfCard: {
    backgroundColor: Palette.white,
    borderRadius: 16,
    padding: Spacing.md,
    marginBottom: Spacing.md,
    borderWidth: 1,
    borderColor: Palette.border,
  },
  pdfTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
  pdfIconBox: {
    width: 48,
    height: 48,
    borderRadius: 12,
    backgroundColor: '#FEE2E2',
    alignItems: 'center',
    justifyContent: 'center',
  },
  pdfMeta: {
    flex: 1,
  },
  pdfTitle: {
    fontSize: Typography.fontSizes.base,
    fontWeight: Typography.fontWeights.bold,
    color: Palette.darkText,
  },
  pdfDesc: {
    fontSize: Typography.fontSizes.xs,
    color: Palette.mutedText,
    marginTop: 2,
    lineHeight: 16,
  },
  pdfMetaLine: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 4,
    marginTop: 5,
  },
  pdfMetaDot: {
    fontSize: Typography.fontSizes.xs,
    color: Palette.mutedText,
  },
  pdfSub: {
    fontSize: Typography.fontSizes.xs,
    color: Palette.mutedText,
  },
  pdfSubTeacher: {
    fontSize: Typography.fontSizes.xs,
    color: Palette.forestGreen,
    fontWeight: Typography.fontWeights.semibold,
    flexShrink: 1,
  },
  pdfActionsRow: {
    flexDirection: 'row',
    gap: Spacing.sm,
    marginTop: Spacing.md,
  },
  pdfOpenBtn: {
    flex: 1.2,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: Palette.forestGreen,
    paddingVertical: 11,
    borderRadius: Spacing.buttonRadius,
  },
  pdfOpenBtnDisabled: {
    backgroundColor: '#6B7280',
  },
  pdfOpenBtnText: {
    color: Palette.white,
    fontSize: Typography.fontSizes.xs + 1,
    fontWeight: Typography.fontWeights.bold,
  },
  pdfDownloadBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: Palette.lightGreen,
    paddingVertical: 11,
    paddingHorizontal: 8,
    borderRadius: Spacing.buttonRadius,
    borderWidth: 1,
    borderColor: '#C8E6C9',
  },
  pdfDownloadedPill: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    backgroundColor: '#F0FDF4',
    paddingVertical: 11,
    paddingHorizontal: 8,
    borderRadius: Spacing.buttonRadius,
    borderWidth: 1,
    borderColor: '#BBF7D0',
  },
  pdfDownloadBtnText: {
    color: Palette.forestGreen,
    fontSize: Typography.fontSizes.xs + 1,
    fontWeight: Typography.fontWeights.bold,
  },
  telegramPostLink: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginTop: Spacing.sm,
    paddingTop: Spacing.xs,
  },
  telegramPostLinkText: {
    fontSize: Typography.fontSizes.xs,
    color: '#0369A1',
    fontWeight: Typography.fontWeights.semibold,
  },
});
