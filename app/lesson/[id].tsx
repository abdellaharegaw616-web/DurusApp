import React, { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Share,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';

import { Button } from '@/components/Button';
import { LessonCard } from '@/components/LessonCard';
import { MediaDownloadControls } from '@/components/MediaDownloadControls';
import { ErrorView } from '@/components/StateViews';

import { Palette } from '@/constants/Colors';
import { Typography, Spacing } from '@/constants/Theme';
import { lessonService } from '@/services/lessonService';
import { progressService, ListeningProgress, ReadingProgress } from '@/services/progressService';
import { storageService } from '@/services/storageService';
import { telegramLessonService } from '@/services/telegramLessonService';
import { useLanguage } from '@/i18n/LanguageContext';
import { useBookmarks } from '@/context/BookmarkContext';
import { usePlayer } from '@/context/PlayerContext';
import { Lesson } from '@/types';
import { SavedTelegramLesson } from '@/types/telegramLesson';
import { openTelegramPost, OFFICIAL_TELEGRAM_URL } from '@/utils/openTelegram';

export default function LessonDetailsScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t, language } = useLanguage();
  const { isBookmarked, toggleBookmark } = useBookmarks();
  const { playLesson, currentLesson, isPlaying } = usePlayer();
  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);
  const [listeningProgress, setListeningProgress] = useState<ListeningProgress | null>(null);
  const [readingProgress, setReadingProgress] = useState<ReadingProgress | null>(null);
  const [lesson, setLesson] = useState<Lesson | null>(null);
  const [savedTg, setSavedTg] = useState<SavedTelegramLesson | null>(null);
  const [relatedLessons, setRelatedLessons] = useState<Lesson[]>([]);
  const [isLoaded, setIsLoaded] = useState(false);

  const loadLessonData = useCallback(async () => {
    const lessonId = id || '';
    try {
      const [loadedLesson, tg, allLessons] = await Promise.all([
        lessonService.getLessonByIdAsync(lessonId),
        telegramLessonService.getLessonById(lessonId),
        lessonService.getAllLessonsAsync(),
      ]);
      setLesson(loadedLesson);
      setSavedTg(tg);
      if (loadedLesson) {
        const related = allLessons
          .filter(
            (item) =>
              item.id !== loadedLesson.id &&
              (item.categoryKey === loadedLesson.categoryKey ||
                (loadedLesson.silsilaId && item.silsilaId === loadedLesson.silsilaId))
          )
          .slice(0, 2);
        setRelatedLessons(related);
        const [lp, rp] = await Promise.all([
          progressService.getListeningProgress(loadedLesson.id),
          progressService.getReadingProgress(loadedLesson.id),
        ]);
        setListeningProgress(lp);
        setReadingProgress(rp);
      }
    } finally {
      setIsLoaded(true);
    }
  }, [id]);

  useFocusEffect(
    useCallback(() => {
      loadLessonData();
    }, [loadLessonData])
  );

  if (!isLoaded) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <StatusBar style="dark" />
        <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
          <ActivityIndicator size="large" color={Palette.forestGreen} />
        </View>
      </SafeAreaView>
    );
  }

  if (!lesson) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <StatusBar style="dark" />
        <View style={styles.navBar}>
          <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
            <Ionicons name="arrow-back" size={24} color={Palette.darkText} />
          </TouchableOpacity>
        </View>
        <ErrorView
          title="Lesson Not Found"
          message="The requested lesson does not exist in your local catalog."
          onRetry={() => router.push('/(tabs)/browse')}
        />
      </SafeAreaView>
    );
  }

  const bookmarked = isBookmarked(lesson.id);
  const isCurrentlyPlaying = currentLesson?.id === lesson.id && isPlaying;
  const isDownloadedOffline = Boolean(
    lesson.localAudioPath ||
      lesson.localPdfPath ||
      savedTg?.localAudioRelativePath ||
      savedTg?.localPdfRelativePath ||
      savedTg?.downloadStatus === 'downloaded'
  );

  const title =
    language === 'ar'
      ? lesson.titleAr
      : language === 'am'
      ? lesson.titleAm
      : lesson.titleEn;

  const teacher =
    language === 'ar'
      ? lesson.teacher.nameAr
      : language === 'am'
      ? lesson.teacher.nameAm
      : lesson.teacher.nameEn;

  const teacherRole =
    language === 'ar'
      ? lesson.teacher.roleAr
      : language === 'am'
      ? lesson.teacher.roleAm
      : lesson.teacher.roleEn;

  const description =
    language === 'ar'
      ? lesson.descriptionAr
      : language === 'am'
      ? lesson.descriptionAm
      : lesson.descriptionEn;

  const handleShare = async () => {
    try {
      await Share.share({
        message: `${title}\nTeacher: ${teacher}\nListen & Read on Durus — Noor Al-Huda: ${OFFICIAL_TELEGRAM_URL}`,
        title: title,
      });
    } catch {
      // Ignored
    }
  };

  const handleBookmark = async () => {
    const isNowBookmarked = await toggleBookmark(lesson.id);
    setFeedbackMsg(
      isNowBookmarked ? t('bookmarkedNotice') : t('unbookmarkedNotice')
    );
    setTimeout(() => setFeedbackMsg(null), 2500);
  };

  const handleStartAudio = () => {
    playLesson(lesson);
    router.push({
      pathname: '/player/[id]',
      params: { id: lesson.id },
    });
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar style="dark" />
      {/* Top Navigation Bar */}
      <View style={styles.navBar}>
        <TouchableOpacity
          activeOpacity={0.7}
          onPress={() => router.back()}
          style={styles.backButton}
          accessibilityRole="button"
          accessibilityLabel="Back"
        >
          <Ionicons name="arrow-back" size={24} color={Palette.darkText} />
        </TouchableOpacity>
        <Text style={styles.navTitle} numberOfLines={1}>
          {t('lessonDetails')}
        </Text>
        <View style={styles.navActions}>
          <TouchableOpacity
            activeOpacity={0.7}
            onPress={handleBookmark}
            style={styles.actionIconBtn}
            accessibilityRole="button"
            accessibilityLabel={bookmarked ? 'Remove bookmark' : 'Bookmark lesson'}
          >
            <Ionicons
              name={bookmarked ? 'bookmark' : 'bookmark-outline'}
              size={22}
              color={bookmarked ? Palette.gold : Palette.darkText}
            />
          </TouchableOpacity>
          <TouchableOpacity
            activeOpacity={0.7}
            onPress={handleShare}
            style={styles.actionIconBtn}
            accessibilityRole="button"
            accessibilityLabel={t('shareLesson')}
          >
            <Ionicons name="share-social-outline" size={22} color={Palette.darkText} />
          </TouchableOpacity>
        </View>
      </View>

      {/* Temporary Toast feedback banner */}
      {feedbackMsg && (
        <View style={styles.toastWrap}>
          <Ionicons name="checkmark-circle" size={16} color={Palette.white} />
          <Text style={styles.toastText}>{feedbackMsg}</Text>
        </View>
      )}

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* Hero Card / Book Illustration */}
        <View style={styles.heroCard}>
          <View style={styles.heroCircle}>
            <Ionicons name="book" size={54} color={Palette.gold} />
          </View>
          <View style={styles.sampleBadge}>
            <Text style={styles.sampleBadgeText}>
              {isDownloadedOffline ? t('downloadedBadge') : t('notDownloadedBadge')}
            </Text>
          </View>
          <View style={styles.durationBadge}>
            <Ionicons name="time-outline" size={12} color={Palette.white} />
            <Text style={styles.durationBadgeText}>{lesson.duration}</Text>
          </View>
        </View>

        {/* Title & Metadata */}
        <View style={styles.headerSection}>
          <Text style={styles.title}>{title}</Text>
          <Text style={styles.teacherSub}>
            {t('teacherLabel')}: <Text style={styles.teacherName}>{teacher}</Text>
          </Text>

          {/* Badges */}
          <View style={styles.chipsRow}>
            <TouchableOpacity
              onPress={() =>
                router.push({
                  pathname: '/category/[id]',
                  params: { id: lesson.categoryKey },
                })
              }
              style={styles.chipGold}
            >
              <Text style={styles.chipGoldText}>{lesson.categoryKey.toUpperCase()}</Text>
            </TouchableOpacity>
            <View style={styles.chipCream}>
              <Text style={styles.chipCreamText}>{lesson.media.audioFileSize}</Text>
            </View>
            {lesson.media.hasPdf && (
              <View style={styles.chipCream}>
                <Text style={styles.chipCreamText}>{lesson.media.pdfPageCount} {t('pageOf')}s</Text>
              </View>
            )}
          </View>
        </View>

        {/* Saved Progress Card (Cloud / Local) */}
        {(listeningProgress || readingProgress) && (
          <View style={styles.progressBanner}>
            <Ionicons name="bookmark" size={16} color={Palette.gold} />
            <View style={styles.progressBannerTexts}>
              {listeningProgress && (
                <Text style={styles.progressBannerText}>
                  Audio progress: {Math.floor(listeningProgress.positionSeconds / 60)}m / {Math.floor(listeningProgress.durationSeconds / 60)}m
                  {listeningProgress.isCompleted ? ' (Completed)' : ''}
                </Text>
              )}
              {readingProgress && (
                <Text style={styles.progressBannerText}>
                  Reading progress: Page {readingProgress.lastPage} of {readingProgress.totalPages}
                  {readingProgress.isCompleted ? ' (Completed)' : ''}
                </Text>
              )}
            </View>
          </View>
        )}

        {/* Media Interaction Buttons */}
        <View style={styles.actionsWrap}>
          {lesson.media.hasAudio && (
            <Button
              title={isCurrentlyPlaying ? t('nowPlaying') : t('openAudioPlayer')}
              variant="primary"
              icon={isCurrentlyPlaying ? 'volume-high' : 'headset'}
              onPress={handleStartAudio}
              style={styles.primaryMediaBtn}
            />
          )}

          {lesson.media.hasPdf && (
            <Button
              title={
                lesson.localPdfPath || savedTg?.localPdfRelativePath
                  ? t('openOfflinePdfBtn')
                  : t('openPdfViewer')
              }
              variant="secondary"
              icon="document-text-outline"
              onPress={async () => {
                const rel = lesson.localPdfPath || savedTg?.localPdfRelativePath;
                if (rel) {
                  const res = await storageService.openLocalPdfFile(rel, undefined, title);
                  if (res.success) return;
                }
                router.push({
                  pathname: '/pdf/[id]',
                  params: { id: lesson.id },
                });
              }}
              style={styles.secondaryMediaBtn}
            />
          )}

          <Button
            title={t('viewOriginalTelegramPost')}
            variant="telegram"
            icon="paper-plane"
            onPress={() => openTelegramPost(lesson.telegramPostUrl)}
            style={styles.secondaryMediaBtn}
          />

          {savedTg && (savedTg.resourceType === 'audio' || lesson.media.hasAudio) && (
            <MediaDownloadControls
              lesson={savedTg}
              mediaType="audio"
              activePlayingLessonId={isPlaying ? currentLesson?.id : null}
              onStatusChanged={loadLessonData}
              onOpenDownloaded={handleStartAudio}
            />
          )}

          {savedTg &&
            (savedTg.resourceType === 'pdf' ||
              savedTg.resourceType === 'book' ||
              lesson.media.hasPdf) && (
              <MediaDownloadControls
                lesson={savedTg}
                mediaType="pdf"
                onStatusChanged={loadLessonData}
                onOpenDownloaded={async () => {
                  const rel = savedTg.localPdfRelativePath || lesson.localPdfPath;
                  if (rel) {
                    await storageService.openLocalPdfFile(rel, undefined, title);
                  }
                }}
              />
            )}
        </View>

        {/* Teacher Card */}
        <View style={styles.teacherCard}>
          <View style={styles.teacherAvatar}>
            <Ionicons name="person" size={24} color={Palette.forestGreen} />
          </View>
          <View style={styles.teacherInfo}>
            <Text style={styles.teacherCardName}>{teacher}</Text>
            <Text style={styles.teacherCardRole}>{teacherRole}</Text>
          </View>
        </View>

        {/* About This Lesson Section */}
        <View style={styles.aboutCard}>
          <Text style={styles.aboutTitle}>{t('aboutLesson')}</Text>
          <Text style={styles.aboutDescription}>
            {description || 'Saved from @UstazAbuzarhassenAbutolha for offline study.'}
          </Text>

          {/* Scriptural Excerpt Quote Box */}
          {Boolean(lesson.transcriptAr?.trim()) && (
            <View style={styles.scriptureBox}>
              <Text style={styles.scriptureTitle}>{t('originalArabicText')}</Text>
              <Text style={styles.scriptureText}>{lesson.transcriptAr.slice(0, 180)}</Text>
            </View>
          )}

          <View style={styles.aboutDivider} />
          <Text style={styles.telegramHint}>
            {t('viewOriginalTelegramPost')}:
          </Text>
          <TouchableOpacity onPress={() => openTelegramPost(lesson.telegramPostUrl)} style={styles.telegramLinkWrap}>
            <Ionicons name="paper-plane" size={16} color="#229ED9" />
            <Text style={styles.telegramLink}>{lesson.telegramPostUrl || OFFICIAL_TELEGRAM_URL}</Text>
          </TouchableOpacity>
        </View>

        {/* Related Lessons */}
        {relatedLessons.length > 0 && (
          <View style={styles.relatedSection}>
            <Text style={styles.relatedTitle}>{t('relatedLessons')}</Text>
            {relatedLessons.map((rel) => (
              <LessonCard
                key={rel.id}
                lesson={rel}
                onPress={() =>
                  router.push({
                    pathname: '/lesson/[id]',
                    params: { id: rel.id },
                  })
                }
              />
            ))}
          </View>
        )}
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
    backgroundColor: Palette.warmCream,
  },
  backButton: {
    padding: 4,
  },
  navTitle: {
    fontSize: Typography.fontSizes.lg,
    fontWeight: Typography.fontWeights.bold,
    color: Palette.darkText,
    maxWidth: 220,
  },
  navActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  actionIconBtn: {
    padding: 4,
  },
  toastWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Palette.forestGreen,
    paddingVertical: 8,
    paddingHorizontal: Spacing.md,
    gap: 6,
  },
  toastText: {
    color: Palette.white,
    fontSize: Typography.fontSizes.xs + 1,
    fontWeight: '600',
  },
  scrollContent: {
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.md,
    paddingBottom: Spacing.xxxl + 40,
  },
  heroCard: {
    backgroundColor: Palette.forestGreen,
    borderRadius: Spacing.cardRadius,
    height: 180,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.lg,
    borderWidth: 1.5,
    borderColor: Palette.gold,
    position: 'relative',
  },
  heroCircle: {
    width: 90,
    height: 90,
    borderRadius: 45,
    backgroundColor: 'rgba(200, 169, 81, 0.2)',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: Palette.gold,
  },
  sampleBadge: {
    position: 'absolute',
    top: Spacing.md,
    right: Spacing.md,
    backgroundColor: Palette.badgeSample,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 3,
    borderRadius: 6,
  },
  sampleBadgeText: {
    color: Palette.white,
    fontSize: Typography.fontSizes.xs,
    fontWeight: '700',
  },
  durationBadge: {
    position: 'absolute',
    bottom: Spacing.md,
    left: Spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(0, 0, 0, 0.45)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 12,
  },
  durationBadgeText: {
    color: Palette.white,
    fontSize: Typography.fontSizes.xs,
    fontWeight: '600',
  },
  headerSection: {
    marginBottom: Spacing.lg,
  },
  title: {
    fontSize: Typography.fontSizes.xl + 2,
    fontWeight: Typography.fontWeights.bold,
    color: Palette.darkText,
    lineHeight: 28,
  },
  teacherSub: {
    fontSize: Typography.fontSizes.sm,
    color: Palette.mutedText,
    marginTop: 4,
  },
  teacherName: {
    fontWeight: Typography.fontWeights.bold,
    color: Palette.forestGreen,
  },
  chipsRow: {
    flexDirection: 'row',
    gap: Spacing.sm,
    marginTop: Spacing.sm,
  },
  chipGold: {
    backgroundColor: Palette.goldMuted,
    paddingHorizontal: Spacing.md,
    paddingVertical: 4,
    borderRadius: Spacing.chipRadius,
    borderWidth: 1,
    borderColor: Palette.goldLight,
  },
  chipGoldText: {
    fontSize: Typography.fontSizes.xs,
    fontWeight: Typography.fontWeights.bold,
    color: Palette.forestGreen,
  },
  chipCream: {
    backgroundColor: Palette.white,
    paddingHorizontal: Spacing.md,
    paddingVertical: 4,
    borderRadius: Spacing.chipRadius,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  chipCreamText: {
    fontSize: Typography.fontSizes.xs,
    fontWeight: Typography.fontWeights.medium,
    color: Palette.darkText,
  },
  actionsWrap: {
    gap: Spacing.sm,
    marginBottom: Spacing.lg,
  },
  primaryMediaBtn: {
    width: '100%',
  },
  secondaryMediaBtn: {
    width: '100%',
  },
  teacherCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Palette.white,
    borderRadius: Spacing.cardRadius,
    padding: Spacing.md,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    marginBottom: Spacing.lg,
  },
  teacherAvatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#E8F5E9',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: Palette.forestGreen,
  },
  teacherInfo: {
    marginLeft: Spacing.md,
    flex: 1,
  },
  teacherCardName: {
    fontSize: Typography.fontSizes.base,
    fontWeight: Typography.fontWeights.bold,
    color: Palette.darkText,
  },
  teacherCardRole: {
    fontSize: Typography.fontSizes.xs,
    color: Palette.mutedText,
    marginTop: 2,
  },
  aboutCard: {
    backgroundColor: Palette.white,
    borderRadius: Spacing.cardRadius,
    padding: Spacing.lg,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    marginBottom: Spacing.xl,
  },
  aboutTitle: {
    fontSize: Typography.fontSizes.base,
    fontWeight: Typography.fontWeights.bold,
    color: Palette.darkText,
    marginBottom: Spacing.xs,
  },
  aboutDescription: {
    fontSize: Typography.fontSizes.sm,
    color: Palette.darkText,
    lineHeight: 22,
  },
  scriptureBox: {
    backgroundColor: '#F8F5EC',
    borderRadius: Spacing.buttonRadius,
    padding: Spacing.md,
    marginVertical: Spacing.md,
    borderLeftWidth: 3,
    borderLeftColor: Palette.gold,
  },
  scriptureTitle: {
    fontSize: Typography.fontSizes.xs,
    fontWeight: '700',
    color: Palette.forestGreen,
    marginBottom: 4,
  },
  scriptureText: {
    fontSize: Typography.fontSizes.sm,
    color: Palette.darkText,
    lineHeight: 22,
    fontFamily: 'serif',
  },
  aboutDivider: {
    height: 1,
    backgroundColor: '#F3F4F6',
    marginVertical: Spacing.md,
  },
  telegramHint: {
    fontSize: Typography.fontSizes.xs + 1,
    color: Palette.mutedText,
    lineHeight: 18,
  },
  telegramLinkWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 6,
  },
  telegramLink: {
    fontSize: Typography.fontSizes.xs + 1,
    color: '#229ED9',
    fontWeight: Typography.fontWeights.bold,
  },
  relatedSection: {
    marginBottom: Spacing.xl,
  },
  relatedTitle: {
    fontSize: Typography.fontSizes.lg,
    fontWeight: Typography.fontWeights.bold,
    color: Palette.darkText,
    marginBottom: Spacing.sm,
  },
  progressBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    backgroundColor: '#FEF9C3',
    borderWidth: 1,
    borderColor: '#FEF08A',
    borderRadius: Spacing.buttonRadius,
    padding: Spacing.sm + 2,
    marginBottom: Spacing.md,
  },
  progressBannerTexts: {
    flex: 1,
  },
  progressBannerText: {
    fontSize: Typography.fontSizes.xs + 1,
    color: '#854D0E',
    fontWeight: '600',
  },
});
