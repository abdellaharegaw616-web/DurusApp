import React, { useCallback } from 'react';
import {
  ActivityIndicator,
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';

import { ErrorView } from '@/components/StateViews';
import { MediaDownloadControls } from '@/components/MediaDownloadControls';
import { Palette } from '@/constants/Colors';
import { Typography, Spacing } from '@/constants/Theme';
import { lessonService } from '@/services/lessonService';
import { downloadQueueService } from '@/services/downloadQueueService';
import { telegramLessonService } from '@/services/telegramLessonService';
import { useLanguage } from '@/i18n/LanguageContext';
import { usePlayer } from '@/context/PlayerContext';
import { useBookmarks } from '@/context/BookmarkContext';
import { Lesson } from '@/types';
import { SavedTelegramLesson } from '@/types/telegramLesson';
import { openTelegramPost } from '@/utils/openTelegram';
import { storageService } from '@/services/storageService';

function formatSeconds(secs: number): string {
  const m = Math.floor(secs / 60);
  const s = Math.floor(secs % 60);
  return `${m}:${s < 10 ? '0' : ''}${s}`;
}

export default function AudioPlayerScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t, language } = useLanguage();
  const { isBookmarked, toggleBookmark } = useBookmarks();
  const {
    currentLesson,
    isPlaying,
    isLoading,
    isLocalFile,
    errorMessage,
    position,
    duration,
    playbackSpeed,
    playLesson,
    togglePlayPause,
    seekTo,
    skipForward,
    skipBackward,
    cycleSpeed,
  } = usePlayer();

  const [loadedLesson, setLoadedLesson] = React.useState<Lesson | null>(null);
  const [savedTg, setSavedTg] = React.useState<SavedTelegramLesson | null>(null);
  const [isFetchingLesson, setIsFetchingLesson] = React.useState<boolean>(true);

  const loadAudioLesson = useCallback(async () => {
    const lessonId = id || '';
    try {
      const [fetched, tg] = await Promise.all([
        lessonId ? lessonService.getLessonByIdAsync(lessonId) : Promise.resolve(null),
        lessonId ? telegramLessonService.getLessonById(lessonId) : Promise.resolve(null),
      ]);
      setLoadedLesson(fetched || currentLesson || null);
      setSavedTg(tg);
    } finally {
      setIsFetchingLesson(false);
    }
  }, [id, currentLesson]);

  useFocusEffect(
    useCallback(() => {
      loadAudioLesson();
    }, [loadAudioLesson])
  );

  const activeLesson = loadedLesson || currentLesson || null;
  const audioFilename = `${activeLesson?.id || id || 'unknown'}.mp3`;
  const relativeAudioPath = savedTg?.localAudioRelativePath || activeLesson?.localAudioPath;

  const [isDownloaded, setIsDownloaded] = React.useState<boolean>(false);
  const [isDownloading, setIsDownloading] = React.useState<boolean>(false);
  const [downloadFeedback, setDownloadFeedback] = React.useState<string | null>(null);

  const autoPlayedIdRef = React.useRef<string | null>(null);

  React.useEffect(() => {
    let isMounted = true;
    if (!activeLesson) {
      Promise.resolve().then(() => {
        if (isMounted) setIsDownloaded(false);
      });
      return () => {
        isMounted = false;
      };
    }
    storageService.isDownloaded(audioFilename, relativeAudioPath).then((res) => {
      if (isMounted) setIsDownloaded(res.isDownloaded);
    });
    return () => {
      isMounted = false;
    };
  }, [audioFilename, relativeAudioPath, activeLesson]);

  const runAudioDownload = async (lessonId: string) => {
    if (!savedTg?.mediaUrl) {
      setDownloadFeedback(
        'No direct HTTPS audio URL attached. Use "Import File from Device" inside Telegram Lessons or open the original post.'
      );
      setTimeout(() => setDownloadFeedback(null), 4500);
      return;
    }

    setIsDownloading(true);
    setDownloadFeedback(null);
    try {
      const res = await downloadQueueService.enqueueDownload({
        itemType: 'audio',
        itemId: lessonId,
        title: savedTg.title || activeLesson?.titleEn || 'Audio Lesson',
        author: savedTg.teacherName,
        mediaType: 'audio',
        sourceUrl: savedTg.mediaUrl,
        filename: audioFilename,
      });
      if (res.queued) {
        setDownloadFeedback('Queued for download & local verification in Downloads.');
      } else {
        setDownloadFeedback(res.error || 'Could not queue download.');
      }
    } finally {
      setIsDownloading(false);
      setTimeout(() => setDownloadFeedback(null), 4000);
    }
  };

  const handleDownloadAudio = async () => {
    if (!activeLesson) return;
    await runAudioDownload(activeLesson.id);
  };

  const handleDeleteAudio = async () => {
    await storageService.removeDownloadedMedia(audioFilename, relativeAudioPath);
    if (activeLesson) {
      await telegramLessonService.updateDownloadState(activeLesson.id, {
        downloadStatus: 'none',
        localAudioRelativePath: undefined,
        downloadProgress: 0,
      });
    }
    setIsDownloaded(false);
    setDownloadFeedback(
      language === 'ar'
        ? 'تم حذف الملف الصوتي من التخزين المحلي'
        : language === 'am'
        ? 'የወረደው ድምጽ ከአካባቢያዊ ማከማቻ ተሰርዟል'
        : 'Audio removed from local device storage.'
    );
    setTimeout(() => setDownloadFeedback(null), 3500);
  };

  React.useEffect(() => {
    if (
      activeLesson &&
      currentLesson?.id !== activeLesson.id &&
      autoPlayedIdRef.current !== activeLesson.id
    ) {
      autoPlayedIdRef.current = activeLesson.id;
      playLesson(activeLesson);
    }
  }, [activeLesson, currentLesson?.id, playLesson]);

  if (isFetchingLesson && !activeLesson) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <StatusBar style="light" />
        <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
          <ActivityIndicator size="large" color={Palette.gold} />
        </View>
      </SafeAreaView>
    );
  }

  if (!activeLesson) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <StatusBar style="light" />
        <View style={styles.topBar}>
          <TouchableOpacity
            activeOpacity={0.7}
            onPress={() => router.back()}
            style={styles.circleBtn}
            accessibilityRole="button"
            accessibilityLabel="Dismiss player"
          >
            <Ionicons name="chevron-down" size={24} color={Palette.white} />
          </TouchableOpacity>
        </View>
        <ErrorView
          title="No Audio Loaded"
          message="Save an audio lesson from https://t.me/UstazAbuzarhassenAbutolha to play offline."
          onRetry={() => router.push('/telegram-lessons' as any)}
        />
      </SafeAreaView>
    );
  }

  const bookmarked = isBookmarked(activeLesson.id);

  const title =
    language === 'ar'
      ? activeLesson.titleAr
      : language === 'am'
      ? activeLesson.titleAm
      : activeLesson.titleEn;

  const teacher =
    language === 'ar'
      ? activeLesson.teacher.nameAr
      : language === 'am'
      ? activeLesson.teacher.nameAm
      : activeLesson.teacher.nameEn;

  const progressPercent = duration > 0 ? (position / duration) * 100 : 0;

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar style="light" />
      {/* Top Controls Bar */}
      <View style={styles.topBar}>
        <TouchableOpacity
          activeOpacity={0.7}
          onPress={() => router.back()}
          style={styles.circleBtn}
          accessibilityRole="button"
          accessibilityLabel="Dismiss player"
        >
          <Ionicons name="chevron-down" size={24} color={Palette.white} />
        </TouchableOpacity>

        <View style={styles.topTitleWrap}>
          <Text style={styles.topHeaderTitle}>{t('nowPlaying')}</Text>
          <Text style={styles.topHeaderSub}>{activeLesson.categoryKey.toUpperCase()}</Text>
        </View>

        <TouchableOpacity
          activeOpacity={0.7}
          onPress={() => toggleBookmark(activeLesson.id)}
          style={styles.circleBtn}
          accessibilityRole="button"
          accessibilityLabel="Bookmark this lesson"
        >
          <Ionicons
            name={bookmarked ? 'bookmark' : 'bookmark-outline'}
            size={22}
            color={bookmarked ? Palette.gold : Palette.white}
          />
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* Album / Artwork Illustration */}
        <View style={styles.artworkContainer}>
          <View style={styles.artworkOuter}>
            <View style={styles.artworkInner}>
              <Ionicons name="book" size={80} color={Palette.gold} />
            </View>
          </View>
          <View style={styles.sampleBadge}>
            <Text style={styles.sampleBadgeText}>
              {isLocalFile || isDownloaded ? t('downloadedBadge') : t('notDownloadedBadge')}
            </Text>
          </View>
        </View>

        {/* Download & Offline Sync Feedback */}
        {downloadFeedback && (
          <View style={styles.feedbackBanner}>
            <Ionicons name="information-circle" size={16} color={Palette.gold} />
            <Text style={styles.feedbackText}>{downloadFeedback}</Text>
          </View>
        )}

        {/* Playback Error Alert if any */}
        {errorMessage && (
          <View style={styles.errorBox}>
            <Ionicons name="alert-circle" size={16} color="#DC2626" />
            <Text style={styles.errorBoxText}>{errorMessage}</Text>
          </View>
        )}

        {/* Track Metadata */}
        <View style={styles.metaSection}>
          <Text style={styles.lessonTitle}>{title}</Text>
          <Text style={styles.teacherName}>{teacher}</Text>
          <View style={styles.categoryPill}>
            <Text style={styles.categoryPillText}>{activeLesson.categoryKey.toUpperCase()}</Text>
          </View>
        </View>

        {/* Interactive Scrubbing Slider */}
        <View style={styles.sliderContainer}>
          <TouchableOpacity
            activeOpacity={1}
            style={styles.sliderTouchArea}
            onPress={(e) => {
              const nativeX = e.nativeEvent.locationX;
              // Approximate width calculation
              const totalW = 320;
              const ratio = Math.max(0, Math.min(1, nativeX / totalW));
              seekTo(ratio * duration);
            }}
          >
            <View style={styles.sliderTrack}>
              <View style={[styles.sliderFill, { width: `${progressPercent}%` }]} />
              <View style={[styles.sliderKnob, { left: `${progressPercent}%` }]} />
            </View>
          </TouchableOpacity>
          <View style={styles.timeRow}>
            <Text style={styles.timeLabel}>{formatSeconds(position)}</Text>
            <Text style={styles.timeLabel}>{formatSeconds(duration)}</Text>
          </View>
        </View>

        {/* Main Controls Row */}
        <View style={styles.mainControlsRow}>
          {/* Speed Toggle */}
          <TouchableOpacity
            activeOpacity={0.7}
            onPress={cycleSpeed}
            style={styles.speedBtn}
            accessibilityRole="button"
            accessibilityLabel={`Playback speed: ${playbackSpeed}x`}
          >
            <Text style={styles.speedBtnText}>{playbackSpeed}x</Text>
          </TouchableOpacity>

          {/* 15s Back */}
          <TouchableOpacity
            activeOpacity={0.7}
            onPress={() => skipBackward(15)}
            style={styles.skipBtn}
            accessibilityRole="button"
            accessibilityLabel={t('skipBack')}
          >
            <Ionicons name="refresh" size={26} color={Palette.white} style={styles.mirrorIcon} />
            <Text style={styles.skipLabel}>15</Text>
          </TouchableOpacity>

          {/* Play / Pause Primary Button */}
          <TouchableOpacity
            activeOpacity={0.85}
            onPress={togglePlayPause}
            style={styles.primaryPlayBtn}
            accessibilityRole="button"
            accessibilityLabel={isPlaying ? t('pause') : t('play')}
          >
            {isLoading ? (
              <Ionicons name="hourglass" size={32} color={Palette.forestGreen} />
            ) : (
              <Ionicons
                name={isPlaying ? 'pause' : 'play'}
                size={36}
                color={Palette.forestGreen}
              />
            )}
          </TouchableOpacity>

          {/* 15s Forward */}
          <TouchableOpacity
            activeOpacity={0.7}
            onPress={() => skipForward(15)}
            style={styles.skipBtn}
            accessibilityRole="button"
            accessibilityLabel={t('skipForward')}
          >
            <Ionicons name="refresh" size={26} color={Palette.white} />
            <Text style={styles.skipLabel}>15</Text>
          </TouchableOpacity>

          {/* Telegram shortcut to verified post */}
          <TouchableOpacity
            activeOpacity={0.7}
            onPress={() => openTelegramPost(activeLesson.telegramPostUrl)}
            style={styles.speedBtn}
            accessibilityRole="button"
            accessibilityLabel="Open Telegram post"
          >
            <Ionicons name="paper-plane" size={18} color={Palette.gold} />
          </TouchableOpacity>
        </View>

        {/* Companion Actions */}
        <View style={styles.companionActions}>
          {/* Live Audio Offline Download / Import / Verified Card */}
          {savedTg ? (
            <MediaDownloadControls
              lesson={savedTg}
              mediaType="audio"
              darkSurface={true}
              activePlayingLessonId={isPlaying ? currentLesson?.id : null}
              onStatusChanged={async () => {
                await loadAudioLesson();
                const updated = await lessonService.getLessonByIdAsync(activeLesson.id);
                if (updated?.localAudioPath) {
                  await playLesson(updated, true);
                }
              }}
              onOpenDownloaded={async () => {
                const updated = await lessonService.getLessonByIdAsync(activeLesson.id);
                if (updated) await playLesson(updated, true);
              }}
            />
          ) : (
            <View style={styles.companionCard}>
              <Ionicons
                name={isDownloaded ? 'checkmark-circle' : 'cloud-download-outline'}
                size={22}
                color={isDownloaded ? Palette.gold : Palette.white}
              />
              <View style={styles.companionTextWrap}>
                <Text style={styles.companionTitle}>
                  {isDownloaded ? t('downloadedBadge') : t('notDownloadedBadge')}
                </Text>
                <Text style={styles.companionSub}>
                  {isDownloaded
                    ? 'Saved safely to local device storage'
                    : `${activeLesson.media.audioFileSize} • Open Telegram Lessons to download`}
                </Text>
              </View>
              {isDownloaded ? (
                <TouchableOpacity
                  activeOpacity={0.7}
                  onPress={handleDeleteAudio}
                  style={styles.actionIconBtn}
                  accessibilityLabel="Remove downloaded audio"
                >
                  <Ionicons name="trash-outline" size={18} color="#EF4444" />
                </TouchableOpacity>
              ) : !isDownloading ? (
                <TouchableOpacity
                  activeOpacity={0.7}
                  onPress={handleDownloadAudio}
                  style={styles.actionIconBtn}
                  accessibilityLabel="Download audio"
                >
                  <Ionicons name="arrow-down-circle" size={22} color={Palette.gold} />
                </TouchableOpacity>
              ) : null}
            </View>
          )}

          {activeLesson.media.hasPdf && (
            <TouchableOpacity
              activeOpacity={0.8}
              onPress={() =>
                router.push({
                  pathname: '/pdf/[id]',
                  params: { id: activeLesson.id },
                })
              }
              style={styles.companionCard}
            >
              <Ionicons name="document-text" size={20} color={Palette.gold} />
              <View style={styles.companionTextWrap}>
                <Text style={styles.companionTitle}>{t('openPdfViewer')}</Text>
                <Text style={styles.companionSub}>
                  {activeLesson.media.pdfPageCount} {t('pageOf')}s • {activeLesson.media.pdfFileSize}
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={Palette.gold} />
            </TouchableOpacity>
          )}

          {/* Phase 2 Honest Player Notice */}
          <View style={styles.noticeBox}>
            <Ionicons name="information-circle-outline" size={16} color={Palette.goldLight} />
            <Text style={styles.noticeText}>{t('playerNotice')}</Text>
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: Palette.forestGreen,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
  },
  circleBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255, 255, 255, 0.15)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  topTitleWrap: {
    alignItems: 'center',
  },
  topHeaderTitle: {
    fontSize: Typography.fontSizes.sm,
    fontWeight: Typography.fontWeights.bold,
    color: Palette.white,
    letterSpacing: 0.5,
  },
  topHeaderSub: {
    fontSize: Typography.fontSizes.xs - 1,
    color: Palette.goldLight,
    fontWeight: '700',
    marginTop: 2,
  },
  scrollContent: {
    paddingHorizontal: Spacing.xl,
    paddingTop: Spacing.sm,
    paddingBottom: Spacing.xxxl,
    alignItems: 'center',
  },
  artworkContainer: {
    width: 240,
    height: 240,
    alignItems: 'center',
    justifyContent: 'center',
    marginVertical: Spacing.lg,
    position: 'relative',
  },
  artworkOuter: {
    width: 230,
    height: 230,
    borderRadius: 115,
    backgroundColor: 'rgba(200, 169, 81, 0.15)',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: Palette.gold,
  },
  artworkInner: {
    width: 170,
    height: 170,
    borderRadius: 85,
    backgroundColor: Palette.deepGreen,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: Palette.goldLight,
  },
  sampleBadge: {
    position: 'absolute',
    top: 6,
    right: 6,
    backgroundColor: Palette.badgeSample,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 3,
    borderRadius: 6,
  },
  sampleBadgeText: {
    color: Palette.white,
    fontSize: 9,
    fontWeight: '700',
  },
  metaSection: {
    alignItems: 'center',
    marginVertical: Spacing.md,
    maxWidth: 320,
  },
  lessonTitle: {
    fontSize: Typography.fontSizes.xl,
    fontWeight: Typography.fontWeights.bold,
    color: Palette.white,
    textAlign: 'center',
    lineHeight: 26,
  },
  teacherName: {
    fontSize: Typography.fontSizes.sm + 1,
    color: Palette.goldLight,
    marginTop: 4,
    textAlign: 'center',
  },
  categoryPill: {
    backgroundColor: 'rgba(200, 169, 81, 0.25)',
    paddingHorizontal: Spacing.md,
    paddingVertical: 4,
    borderRadius: 12,
    marginTop: Spacing.sm,
    borderWidth: 1,
    borderColor: Palette.gold,
  },
  categoryPillText: {
    fontSize: Typography.fontSizes.xs,
    fontWeight: '700',
    color: Palette.goldLight,
  },
  sliderContainer: {
    width: '100%',
    marginVertical: Spacing.lg,
  },
  sliderTouchArea: {
    paddingVertical: Spacing.sm,
  },
  sliderTrack: {
    height: 4,
    backgroundColor: 'rgba(255, 255, 255, 0.25)',
    borderRadius: 2,
    position: 'relative',
  },
  sliderFill: {
    height: 4,
    backgroundColor: Palette.gold,
    borderRadius: 2,
  },
  sliderKnob: {
    width: 14,
    height: 14,
    borderRadius: 7,
    backgroundColor: Palette.white,
    position: 'absolute',
    top: -5,
    marginLeft: -7,
    borderWidth: 2,
    borderColor: Palette.gold,
  },
  timeRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: Spacing.xs,
  },
  timeLabel: {
    fontSize: Typography.fontSizes.xs,
    color: 'rgba(255, 255, 255, 0.75)',
  },
  mainControlsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    width: '100%',
    paddingHorizontal: Spacing.sm,
    marginVertical: Spacing.md,
  },
  speedBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(255, 255, 255, 0.15)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  speedBtnText: {
    color: Palette.white,
    fontSize: Typography.fontSizes.xs,
    fontWeight: '700',
  },
  skipBtn: {
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
    width: 48,
    height: 48,
  },
  mirrorIcon: {
    transform: [{ scaleX: -1 }],
  },
  skipLabel: {
    position: 'absolute',
    fontSize: 9,
    color: Palette.white,
    fontWeight: '700',
    top: 18,
  },
  primaryPlayBtn: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: Palette.gold,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 6,
    elevation: 6,
  },
  companionActions: {
    width: '100%',
    marginTop: Spacing.lg,
  },
  companionCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    borderRadius: Spacing.cardRadius,
    padding: Spacing.md,
    borderWidth: 1,
    borderColor: 'rgba(200, 169, 81, 0.4)',
    marginBottom: Spacing.md,
  },
  companionTextWrap: {
    flex: 1,
    marginLeft: Spacing.md,
  },
  companionTitle: {
    fontSize: Typography.fontSizes.sm,
    fontWeight: Typography.fontWeights.bold,
    color: Palette.white,
  },
  companionSub: {
    fontSize: Typography.fontSizes.xs,
    color: Palette.goldLight,
    marginTop: 2,
  },
  noticeBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(0, 0, 0, 0.2)',
    padding: Spacing.md,
    borderRadius: Spacing.buttonRadius,
    gap: 8,
  },
  noticeText: {
    fontSize: Typography.fontSizes.xs - 1,
    color: Palette.goldLight,
    flex: 1,
    fontStyle: 'italic',
  },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: 'rgba(220, 38, 38, 0.25)',
    borderWidth: 1,
    borderColor: '#DC2626',
    borderRadius: Spacing.buttonRadius,
    padding: Spacing.sm + 2,
    marginVertical: Spacing.sm,
    width: '100%',
  },
  errorBoxText: {
    color: Palette.white,
    fontSize: Typography.fontSizes.xs + 1,
    flex: 1,
  },
  feedbackBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: 'rgba(200, 169, 81, 0.2)',
    borderWidth: 1,
    borderColor: Palette.gold,
    borderRadius: Spacing.buttonRadius,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    marginBottom: Spacing.md,
    width: '100%',
  },
  feedbackText: {
    color: Palette.white,
    fontSize: Typography.fontSizes.xs,
    flex: 1,
  },
  actionIconBtn: {
    padding: Spacing.xs,
  },
});
