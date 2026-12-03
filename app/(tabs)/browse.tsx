import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useMemo, useState } from 'react';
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
import { SearchInput } from '@/components/SearchInput';
import { EmptyView } from '@/components/StateViews';
import { TelegramBanner } from '@/components/TelegramBanner';
import { Palette } from '@/constants/Colors';
import { Spacing, Typography } from '@/constants/Theme';
import { useLanguage } from '@/i18n/LanguageContext';
import { categoryService } from '@/services/categoryService';
import { downloadQueueService } from '@/services/downloadQueueService';
import { localManifestService } from '@/services/localManifestService';
import { progressService } from '@/services/progressService';
import { telegramLessonService } from '@/services/telegramLessonService';
import { telegramMediaService } from '@/services/telegramMediaService';
import { CategoryKey, Silsila } from '@/types';
import { SavedTelegramLesson } from '@/types/telegramLesson';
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
  const [telegramLessons, setTelegramLessons] = useState<SavedTelegramLesson[]>([]);
  const [manifestSilsilas, setManifestSilsilas] = useState<Silsila[]>([]);
  const [completedIds, setCompletedIds] = useState<Set<string>>(new Set());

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

  useFocusEffect(
    useCallback(() => {
      loadLocalCatalog();
    }, [loadLocalCatalog])
  );

  const allCategories = useMemo(
    () =>
      categoryService.getAllCategories().map((cat) => ({
        ...cat,
        lessonCount: telegramLessons.filter((l) => l.category === cat.key).length,
      })),
    [telegramLessons]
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
        lessons: SavedTelegramLesson[];
      }
    >();

    for (const s of manifestSilsilas) {
      const title =
        language === 'ar' ? s.titleAr : language === 'am' ? s.titleAm : s.titleEn;
      map.set(s.id, {
        id: s.id,
        title,
        teacherName: s.teacherName || '@Mehabetu_aselefyah',
        lessons: [],
      });
    }

    for (const l of telegramLessons) {
      if (!l.silsilaId) continue;
      const existing = map.get(l.silsilaId);
      if (existing) {
        existing.lessons.push(l);
      } else {
        map.set(l.silsilaId, {
          id: l.silsilaId,
          title: l.silsilaId,
          teacherName: l.teacherName || '@Mehabetu_aselefyah',
          lessons: [l],
        });
      }
    }

    const q = filterQuery.toLowerCase().trim();
    return Array.from(map.values()).filter(
      (s) =>
        !q ||
        s.title.toLowerCase().includes(q) ||
        s.teacherName.toLowerCase().includes(q)
    );
  }, [manifestSilsilas, telegramLessons, filterQuery, language]);

  const pdfLessons = useMemo(() => {
    const q = filterQuery.toLowerCase().trim();
    return telegramLessons.filter((l) => {
      const isPdf = l.resourceType === 'pdf' || l.resourceType === 'book';
      if (!isPdf) return false;
      if (!q) return true;
      return (
        l.title.toLowerCase().includes(q) ||
        l.teacherName.toLowerCase().includes(q) ||
        l.description.toLowerCase().includes(q)
      );
    });
  }, [telegramLessons, filterQuery]);

  const handleOpenPdf = async (item: SavedTelegramLesson) => {
    if (item.downloadStatus !== 'downloaded') {
      Alert.alert(
        t('notDownloadedBadge'),
        'This Kitab PDF is not downloaded locally yet. Download or import the PDF file first, or view the original Telegram post.',
        [
          { text: t('cancelBtn'), style: 'cancel' },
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

  const handleDownloadPdf = async (item: SavedTelegramLesson) => {
    if (!item.mediaUrl) {
      router.push('/telegram-lessons' as any);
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

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar style="dark" />
      <View style={styles.container}>
        <AppHeader onAddPress={() => router.push('/telegram-lessons' as any)} />

        {/* 3-Tab Segmented Switcher matching Screenshots 2 & 4 */}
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
              {t('kitabPdfTab')} ({pdfLessons.length})
            </Text>
          </TouchableOpacity>
        </View>

        {/* Search Input */}
        <View style={styles.searchWrap}>
          <SearchInput
            value={filterQuery}
            onChangeText={setFilterQuery}
            placeholder={t('searchPlaceholder')}
            onClear={() => setFilterQuery('')}
          />
        </View>

        <ScrollView contentContainerStyle={styles.listContent} showsVerticalScrollIndicator={false}>
          {activeTab === 'categories' ? (
            filteredCategories.length === 0 ? (
              <EmptyView
                title={t('noLessonsFound')}
                subtitle={t('tryAdjustingSearch')}
                actionTitle={t('allCategories')}
                onAction={() => setFilterQuery('')}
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
                      onPress={() =>
                        router.push({
                          pathname: '/category/[id]',
                          params: { id: cat.key },
                        })
                      }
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
                      <Text style={styles.gridCardCount}>
                        {cat.lessonCount} {t('silsilaLessonsCount')}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            )
          ) : activeTab === 'silsilas' ? (
            seriesCards.length === 0 ? (
              <EmptyView
                icon="albums-outline"
                title={t('silsilasTab')}
                subtitle="Import lesson series from https://t.me/Mehabetu_aselefyah in Telegram Lessons to browse ordered silsilas here."
                actionTitle={t('addTelegramLesson')}
                onAction={() => router.push('/telegram-lessons' as any)}
              />
            ) : (
              seriesCards.map((series) => {
                const done = series.lessons.filter((l) => completedIds.has(l.id)).length;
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
                    <View style={styles.silsilaIcon}>
                      <Ionicons name="book" size={24} color={Palette.gold} />
                    </View>
                    <View style={styles.silsilaMeta}>
                      <Text style={styles.silsilaTitle}>{series.title}</Text>
                      <Text style={styles.silsilaTeacher}>{series.teacherName}</Text>
                      <Text style={styles.silsilaCount}>
                        {done} / {series.lessons.length} {t('silsilaLessonsCount')}
                      </Text>
                    </View>
                    <Ionicons name="chevron-forward" size={18} color={Palette.forestGreen} />
                  </TouchableOpacity>
                );
              })
            )
          ) : pdfLessons.length === 0 ? (
            <EmptyView
              icon="document-text-outline"
              title={t('pdfEmptyTitle')}
              subtitle={t('pdfEmptySub')}
              actionTitle={t('addTelegramLesson')}
              onAction={() => router.push('/telegram-lessons' as any)}
            />
          ) : (
            pdfLessons.map((item) => {
              const isDownloaded = item.downloadStatus === 'downloaded';
              return (
                <View key={item.id} style={styles.pdfCard}>
                  <View style={styles.pdfTopRow}>
                    <View style={styles.pdfIconBox}>
                      <Ionicons name="document-text" size={24} color="#DC2626" />
                    </View>
                    <View style={styles.pdfMeta}>
                      <Text style={styles.pdfTitle}>{item.title}</Text>
                      {Boolean(item.teacherName) && (
                        <Text style={styles.pdfTeacher}>{item.teacherName}</Text>
                      )}
                      <Text style={styles.pdfSub}>
                        {isDownloaded
                          ? `${t('downloadedBadge')}${
                              item.fileSizeBytes
                                ? ` • ${formatBytes(item.fileSizeBytes)}`
                                : ''
                            }`
                          : t('notDownloadedBadge')}{' '}
                        • {item.savedAt.split('T')[0]}
                      </Text>
                    </View>
                  </View>

                  <View style={styles.pdfActionsRow}>
                    <TouchableOpacity
                      onPress={() => handleOpenPdf(item)}
                      style={[
                        styles.pdfOpenBtn,
                        !isDownloaded && styles.pdfOpenBtnDisabled,
                      ]}
                    >
                      <Ionicons name="open-outline" size={16} color={Palette.white} />
                      <Text style={styles.pdfOpenBtnText}>
                        {isDownloaded ? t('openOfflinePdfBtn') : t('notDownloadedBadge')}
                      </Text>
                    </TouchableOpacity>

                    {!isDownloaded && (
                      <TouchableOpacity
                        onPress={() => handleDownloadPdf(item)}
                        style={styles.pdfDownloadBtn}
                      >
                        <Ionicons
                          name="cloud-download-outline"
                          size={16}
                          color={Palette.forestGreen}
                        />
                        <Text style={styles.pdfDownloadBtnText}>
                          {item.mediaUrl ? t('downloadOfflineBtn') : t('pickDeviceFileBtn')}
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

          <TelegramBanner compact={true} />
        </ScrollView>
      </View>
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
    marginBottom: Spacing.md,
  },
  listContent: {
    paddingHorizontal: Spacing.lg,
    paddingBottom: Spacing.xxxl + 40,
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
    width: 48,
    height: 48,
    borderRadius: 12,
    backgroundColor: Palette.forestGreen,
    borderWidth: 1,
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
  silsilaCount: {
    fontSize: Typography.fontSizes.xs,
    color: Palette.mutedText,
    marginTop: 3,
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
  pdfTeacher: {
    fontSize: Typography.fontSizes.xs + 1,
    color: Palette.forestGreen,
    marginTop: 2,
  },
  pdfSub: {
    fontSize: Typography.fontSizes.xs,
    color: Palette.mutedText,
    marginTop: 3,
  },
  pdfActionsRow: {
    flexDirection: 'row',
    gap: Spacing.sm,
    marginTop: Spacing.md,
  },
  pdfOpenBtn: {
    flex: 1,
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
    borderRadius: Spacing.buttonRadius,
    borderWidth: 1,
    borderColor: '#C8E6C9',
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
