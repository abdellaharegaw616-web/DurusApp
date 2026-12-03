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

import { Button } from '@/components/Button';
import { EmptyView, LoadingView } from '@/components/StateViews';
import { Palette } from '@/constants/Colors';
import { Spacing, Typography } from '@/constants/Theme';
import { usePlayer } from '@/context/PlayerContext';
import { useLanguage } from '@/i18n/LanguageContext';
import { downloadQueueService } from '@/services/downloadQueueService';
import { localManifestService } from '@/services/localManifestService';
import { localMediaStorage } from '@/services/localMediaStorage';
import { progressService } from '@/services/progressService';
import { telegramLessonService } from '@/services/telegramLessonService';
import { telegramMediaService } from '@/services/telegramMediaService';
import { Silsila } from '@/types';
import { SavedTelegramLesson } from '@/types/telegramLesson';
import { OFFICIAL_TELEGRAM_URL, openTelegramPost } from '@/utils/openTelegram';

function formatBytes(bytes?: number): string {
  if (!bytes || bytes <= 0) return '';
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export default function SilsilaDetailScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t, language } = useLanguage();
  const { playLocalAudioLesson } = usePlayer();

  const [silsilaMeta, setSilsilaMeta] = useState<Silsila | null>(null);
  const [lessons, setLessons] = useState<SavedTelegramLesson[]>([]);
  const [completedIds, setCompletedIds] = useState<Set<string>>(new Set());
  const [sortAsc, setSortAsc] = useState<boolean>(true);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  const loadSilsila = useCallback(async () => {
    setIsLoading(true);
    try {
      const targetId = decodeURIComponent(id || '');
      const [meta, allLessons, completed] = await Promise.all([
        localManifestService.getSilsilaById(targetId),
        telegramLessonService.reconcileMissingDownloads((l) =>
          telegramMediaService.hasVerifiedLessonFile(l)
        ),
        progressService.getCompletedLessonIds(),
      ]);

      setSilsilaMeta(meta);
      setLessons(allLessons.filter((l) => l.silsilaId === targetId));
      setCompletedIds(new Set(completed));
    } finally {
      setIsLoading(false);
    }
  }, [id]);

  useFocusEffect(
    useCallback(() => {
      loadSilsila();
    }, [loadSilsila])
  );

  const sortedLessons = useMemo(() => {
    const copy = [...lessons];
    copy.sort((a, b) => {
      const partA = a.partNumber ?? 9999;
      const partB = b.partNumber ?? 9999;
      if (partA !== partB) return sortAsc ? partA - partB : partB - partA;
      return sortAsc
        ? new Date(a.savedAt).getTime() - new Date(b.savedAt).getTime()
        : new Date(b.savedAt).getTime() - new Date(a.savedAt).getTime();
    });
    return copy;
  }, [lessons, sortAsc]);

  const silsilaTitle = silsilaMeta
    ? language === 'ar'
      ? silsilaMeta.titleAr
      : language === 'am'
      ? silsilaMeta.titleAm
      : silsilaMeta.titleEn
    : decodeURIComponent(id || '');

  const teacherName =
    silsilaMeta?.teacherName ||
    lessons.find((l) => Boolean(l.teacherName))?.teacherName ||
    '@Mehabetu_aselefyah';

  const completedInSeries = lessons.filter((l) => completedIds.has(l.id)).length;
  const totalInSeries = Math.max(lessons.length, silsilaMeta?.totalLessons || 0);
  const progressRatio = totalInSeries > 0 ? completedInSeries / totalInSeries : 0;
  const pdfLesson = lessons.find(
    (l) =>
      (l.resourceType === 'pdf' || l.resourceType === 'book') &&
      l.downloadStatus === 'downloaded'
  );

  const handleOpenLesson = async (lesson: SavedTelegramLesson) => {
    if (lesson.downloadStatus === 'downloaded') {
      const verified = await telegramMediaService.verifyLessonMedia(lesson);
      if (!verified.exists || !verified.uri) {
        await loadSilsila();
        Alert.alert(t('errorTitle'), 'Local file is missing. Please re-import or re-download.');
        return;
      }
      if (lesson.resourceType === 'audio') {
        await playLocalAudioLesson(lesson, verified.uri);
        return;
      }
      if (lesson.resourceType === 'pdf' || lesson.resourceType === 'book') {
        const res = await telegramMediaService.openLocalPdf(lesson);
        if (!res.success) {
          Alert.alert(t('errorTitle'), res.error || 'Could not open PDF.');
        }
        return;
      }
    }

    await openTelegramPost(lesson.telegramUrl);
  };

  const handleDownloadAll = async () => {
    const downloadable = lessons.filter(
      (l) => l.downloadStatus !== 'downloaded' && Boolean(l.mediaUrl)
    );
    if (downloadable.length === 0) {
      Alert.alert(
        t('silsilasTab'),
        'No pending items with direct HTTPS download URLs in this series. Open Telegram Lessons to import local device files or attach direct links.'
      );
      return;
    }

    let queued = 0;
    for (const item of downloadable) {
      const ext = item.resourceType === 'audio' ? 'mp3' : 'pdf';
      const res = await downloadQueueService.enqueueDownload({
        itemType: item.resourceType === 'pdf' || item.resourceType === 'book' ? 'pdf' : 'audio',
        itemId: item.id,
        bookId: item.silsilaId,
        title: item.title,
        author: item.teacherName,
        mediaType: item.resourceType === 'audio' ? 'audio' : 'pdf',
        sourceUrl: item.mediaUrl!,
        filename: `${item.id}.${ext}`,
      });
      if (res.queued) queued++;
    }
    Alert.alert(t('queueTitle'), `Queued ${queued} item(s) for offline download.`);
  };

  const handleOpenKitabPdf = async () => {
    if (silsilaMeta?.kitabPdfRelativePath) {
      const res = await localMediaStorage.openLocalPdf(
        silsilaMeta.kitabPdfRelativePath,
        silsilaTitle
      );
      if (!res.success) Alert.alert(t('errorTitle'), res.error || 'PDF not available.');
      return;
    }
    if (pdfLesson) {
      const res = await telegramMediaService.openLocalPdf(pdfLesson);
      if (!res.success) Alert.alert(t('errorTitle'), res.error || 'PDF not available.');
      return;
    }
    Alert.alert(
      t('notDownloadedBadge'),
      'No local Kitab PDF is attached to this series yet.'
    );
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar style="dark" />
      <View style={styles.navBar}>
        <TouchableOpacity
          onPress={() => router.back()}
          style={styles.backBtn}
          accessibilityRole="button"
          accessibilityLabel="Back"
        >
          <Ionicons name="arrow-back" size={22} color={Palette.forestGreen} />
        </TouchableOpacity>
        <Text style={styles.navTitle}>{t('silsilasTab')}</Text>
      </View>

      {isLoading ? (
        <LoadingView />
      ) : (
        <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
          {/* Hero Summary Card (matching Screenshots 1 & 3) */}
          <View style={styles.heroCard}>
            <View style={styles.coverBox}>
              <Ionicons name="book" size={44} color={Palette.gold} />
            </View>
            <Text style={styles.seriesTitle}>{silsilaTitle}</Text>
            <Text style={styles.seriesTeacher}>{teacherName}</Text>
            {Boolean(silsilaMeta?.descriptionEn) && (
              <Text style={styles.seriesDesc}>{silsilaMeta?.descriptionEn}</Text>
            )}

            <View style={styles.progressPill}>
              <Text style={styles.progressPillText}>
                {completedInSeries} / {totalInSeries} {t('silsilaLessonsCount')}
              </Text>
            </View>
            <View style={styles.progressTrack}>
              <View
                style={[
                  styles.progressFill,
                  { width: `${Math.round(progressRatio * 100)}%` },
                ]}
              />
            </View>

            <View style={styles.heroBtnRow}>
              <Button
                title={t('downloadAllBtn')}
                icon="cloud-download-outline"
                variant="primary"
                onPress={handleDownloadAll}
                style={styles.heroBtn}
              />
              <Button
                title={t('kitabPdfBtn')}
                icon="document-text-outline"
                variant="gold"
                onPress={handleOpenKitabPdf}
                style={styles.heroBtn}
              />
            </View>

            <TouchableOpacity
              onPress={() =>
                openTelegramPost(
                  silsilaMeta?.telegramPostUrl ||
                    lessons[0]?.telegramUrl ||
                    OFFICIAL_TELEGRAM_URL
                )
              }
              style={styles.telegramSourceBtn}
            >
              <Ionicons name="paper-plane-outline" size={15} color="#0369A1" />
              <Text style={styles.telegramSourceText}>{t('viewOriginalTelegramPost')}</Text>
            </TouchableOpacity>
          </View>

          {/* Lessons Header + Sort Pill */}
          <View style={styles.listHeaderRow}>
            <Text style={styles.listHeaderTitle}>
              {t('silsilaLessonsCount')} ({sortedLessons.length})
            </Text>
            <TouchableOpacity
              onPress={() => setSortAsc((prev) => !prev)}
              style={styles.sortPill}
            >
              <Ionicons
                name={sortAsc ? 'arrow-up' : 'arrow-down'}
                size={14}
                color={Palette.forestGreen}
              />
              <Text style={styles.sortPillText}>
                {sortAsc ? t('sortOrderAsc') : t('sortNewest')}
              </Text>
            </TouchableOpacity>
          </View>

          {sortedLessons.length === 0 ? (
            <EmptyView
              icon="albums-outline"
              title={t('noLessonsFound')}
              subtitle="Import lessons for this series in Telegram Lessons."
              actionTitle={t('addTelegramLesson')}
              onAction={() => router.push('/telegram-lessons' as any)}
            />
          ) : (
            sortedLessons.map((lesson, idx) => {
              const isDownloaded = lesson.downloadStatus === 'downloaded';
              const isCompleted = completedIds.has(lesson.id);
              const badgeLabel =
                lesson.resourceType === 'audio'
                  ? t('audioTag')
                  : lesson.resourceType === 'pdf' || lesson.resourceType === 'book'
                  ? t('kitabPdfBtn')
                  : t('linkTag');

              return (
                <TouchableOpacity
                  key={lesson.id}
                  activeOpacity={0.85}
                  onPress={() => handleOpenLesson(lesson)}
                  style={styles.lessonRowCard}
                >
                  <View
                    style={[
                      styles.indexCircle,
                      isCompleted && styles.indexCircleCompleted,
                    ]}
                  >
                    <Text
                      style={[
                        styles.indexText,
                        isCompleted && styles.indexTextCompleted,
                      ]}
                    >
                      {lesson.partNumber ?? idx + 1}
                    </Text>
                  </View>

                  <View style={styles.rowMeta}>
                    <Text style={styles.rowTitle} numberOfLines={2}>
                      {lesson.title}
                    </Text>
                    <View style={styles.rowSubMeta}>
                      <View style={styles.typeBadge}>
                        <Text style={styles.typeBadgeText}>{badgeLabel}</Text>
                      </View>
                      <Text
                        style={[
                          styles.statusMetaText,
                          isDownloaded ? styles.statusMetaGreen : styles.statusMetaMuted,
                        ]}
                      >
                        {isDownloaded
                          ? `${t('downloadedBadge')}${
                              lesson.fileSizeBytes
                                ? ` • ${formatBytes(lesson.fileSizeBytes)}`
                                : ''
                            }`
                          : t('notDownloadedBadge')}
                      </Text>
                    </View>
                  </View>

                  <View style={styles.rowActionIcon}>
                    <Ionicons
                      name={
                        isDownloaded
                          ? lesson.resourceType === 'audio'
                            ? 'play-circle'
                            : 'document-text'
                          : 'open-outline'
                      }
                      size={22}
                      color={Palette.forestGreen}
                    />
                  </View>
                </TouchableOpacity>
              );
            })
          )}
        </ScrollView>
      )}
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
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.sm,
    gap: Spacing.sm,
  },
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: Palette.white,
    borderWidth: 1,
    borderColor: Palette.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  navTitle: {
    fontSize: Typography.fontSizes.lg,
    fontWeight: Typography.fontWeights.bold,
    color: Palette.forestGreen,
  },
  scrollContent: {
    paddingHorizontal: Spacing.lg,
    paddingBottom: Spacing.xxxl + 40,
  },
  heroCard: {
    backgroundColor: Palette.white,
    borderRadius: 18,
    padding: Spacing.lg,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: Palette.border,
    marginBottom: Spacing.lg,
  },
  coverBox: {
    width: 96,
    height: 112,
    borderRadius: 14,
    backgroundColor: Palette.forestGreen,
    borderWidth: 2,
    borderColor: Palette.gold,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.md,
  },
  seriesTitle: {
    fontSize: Typography.fontSizes.xl,
    fontWeight: Typography.fontWeights.bold,
    color: Palette.darkText,
    textAlign: 'center',
  },
  seriesTeacher: {
    fontSize: Typography.fontSizes.sm,
    fontWeight: Typography.fontWeights.semibold,
    color: Palette.forestGreen,
    marginTop: 4,
    textAlign: 'center',
  },
  seriesDesc: {
    fontSize: Typography.fontSizes.xs + 1,
    color: Palette.mutedText,
    textAlign: 'center',
    marginTop: 6,
    lineHeight: 18,
  },
  progressPill: {
    marginTop: Spacing.md,
    backgroundColor: Palette.creamMuted,
    paddingHorizontal: Spacing.md,
    paddingVertical: 5,
    borderRadius: Spacing.chipRadius,
  },
  progressPillText: {
    fontSize: Typography.fontSizes.xs,
    fontWeight: Typography.fontWeights.bold,
    color: Palette.darkText,
  },
  progressTrack: {
    width: '100%',
    height: 6,
    backgroundColor: '#E5E7EB',
    borderRadius: 3,
    marginTop: Spacing.sm,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    backgroundColor: Palette.forestGreen,
  },
  heroBtnRow: {
    flexDirection: 'row',
    gap: Spacing.sm,
    marginTop: Spacing.lg,
    width: '100%',
  },
  heroBtn: {
    flex: 1,
  },
  telegramSourceBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: Spacing.md,
    paddingVertical: 6,
  },
  telegramSourceText: {
    fontSize: Typography.fontSizes.xs + 1,
    fontWeight: Typography.fontWeights.semibold,
    color: '#0369A1',
  },
  listHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: Spacing.md,
  },
  listHeaderTitle: {
    fontSize: Typography.fontSizes.lg,
    fontWeight: Typography.fontWeights.bold,
    color: Palette.darkText,
  },
  sortPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: Palette.lightGreen,
    paddingHorizontal: Spacing.md,
    paddingVertical: 6,
    borderRadius: Spacing.chipRadius,
  },
  sortPillText: {
    fontSize: Typography.fontSizes.xs,
    fontWeight: Typography.fontWeights.bold,
    color: Palette.forestGreen,
  },
  lessonRowCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Palette.white,
    borderRadius: Spacing.cardRadius,
    padding: Spacing.md,
    marginBottom: Spacing.sm,
    borderWidth: 1,
    borderColor: Palette.border,
    gap: Spacing.md,
  },
  indexCircle: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: Palette.lightGreen,
    alignItems: 'center',
    justifyContent: 'center',
  },
  indexCircleCompleted: {
    backgroundColor: Palette.forestGreen,
  },
  indexText: {
    fontSize: Typography.fontSizes.sm,
    fontWeight: Typography.fontWeights.bold,
    color: Palette.forestGreen,
  },
  indexTextCompleted: {
    color: Palette.white,
  },
  rowMeta: {
    flex: 1,
  },
  rowTitle: {
    fontSize: Typography.fontSizes.base,
    fontWeight: Typography.fontWeights.bold,
    color: Palette.darkText,
  },
  rowSubMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 5,
  },
  typeBadge: {
    backgroundColor: Palette.lightGreen,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
  },
  typeBadgeText: {
    fontSize: 11,
    fontWeight: Typography.fontWeights.semibold,
    color: Palette.forestGreen,
  },
  statusMetaText: {
    fontSize: Typography.fontSizes.xs,
    fontWeight: Typography.fontWeights.medium,
  },
  statusMetaGreen: {
    color: Palette.forestGreen,
  },
  statusMetaMuted: {
    color: Palette.mutedText,
  },
  rowActionIcon: {
    padding: 4,
  },
});
