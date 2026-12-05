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

import { ErrorView } from '@/components/StateViews';
import { MediaDownloadControls } from '@/components/MediaDownloadControls';
import { Palette } from '@/constants/Colors';
import { Typography, Spacing } from '@/constants/Theme';
import { downloadQueueService } from '@/services/downloadQueueService';
import { lessonService } from '@/services/lessonService';
import { progressService } from '@/services/progressService';
import { telegramLessonService } from '@/services/telegramLessonService';
import { useLanguage } from '@/i18n/LanguageContext';
import { Lesson } from '@/types';
import { SavedTelegramLesson } from '@/types/telegramLesson';
import { openTelegramPost, OFFICIAL_TELEGRAM_URL } from '@/utils/openTelegram';
import { storageService } from '@/services/storageService';

type ReaderTheme = 'day' | 'night' | 'sepia';

export default function PdfViewerScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t, language } = useLanguage();

  const [readerTheme, setReaderTheme] = useState<ReaderTheme>('day');
  const [fontSizeOffset, setFontSizeOffset] = useState<number>(0);
  const [downloadFeedback, setDownloadFeedback] = useState<string | null>(null);
  const [isDownloading, setIsDownloading] = useState<boolean>(false);
  const [isDownloaded, setIsDownloaded] = useState<boolean>(false);
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [lesson, setLesson] = useState<Lesson | null>(null);
  const [savedTg, setSavedTg] = useState<SavedTelegramLesson | null>(null);
  const [isLoaded, setIsLoaded] = useState<boolean>(false);

  const pdfFilename = `${lesson?.id || id}_notes.pdf`;
  const relativePdfPath = savedTg?.localPdfRelativePath || lesson?.localPdfPath;

  const loadPdfLesson = useCallback(async () => {
    const lessonId = id || '';
    try {
      const [fetched, tg] = await Promise.all([
        lessonService.getLessonByIdAsync(lessonId),
        telegramLessonService.getLessonById(lessonId),
      ]);
      setLesson(fetched);
      setSavedTg(tg);
      if (fetched?.id) {
        const [dlCheck, rp] = await Promise.all([
          storageService.isDownloaded(`${fetched.id}_notes.pdf`, tg?.localPdfRelativePath || fetched.localPdfPath),
          progressService.getReadingProgress(fetched.id),
        ]);
        setIsDownloaded(dlCheck.isDownloaded);
        if (rp) setCurrentPage(rp.lastPage);
      }
    } finally {
      setIsLoaded(true);
    }
  }, [id]);

  useFocusEffect(
    useCallback(() => {
      loadPdfLesson();
    }, [loadPdfLesson])
  );

  React.useEffect(() => {
    if (lesson?.id) {
      const totalPages = lesson.media.pdfPageCount || 10;
      progressService.saveReadingProgress(lesson.id, currentPage, totalPages, currentPage >= totalPages);
    }
  }, [currentPage, lesson?.id, lesson?.media?.pdfPageCount]);

  const handleDownload = async () => {
    if (!savedTg?.mediaUrl) {
      setDownloadFeedback(
        'No direct HTTPS PDF URL attached. Use "Import File from Device" inside Telegram Lessons or open the Telegram post.'
      );
      setTimeout(() => setDownloadFeedback(null), 4500);
      return;
    }

    setIsDownloading(true);
    setDownloadFeedback(null);
    try {
      const res = await downloadQueueService.enqueueDownload({
        itemType: savedTg.resourceType === 'book' ? 'book' : 'pdf',
        itemId: lesson?.id || savedTg.id,
        title: savedTg.title,
        author: savedTg.teacherName,
        mediaType: 'pdf',
        sourceUrl: savedTg.mediaUrl,
        filename: pdfFilename,
      });
      if (res.queued) {
        setDownloadFeedback('PDF queued for download & verification in Downloads.');
      } else {
        setDownloadFeedback(res.error || 'Could not queue PDF download.');
      }
    } finally {
      setIsDownloading(false);
      setTimeout(() => setDownloadFeedback(null), 4000);
    }
  };

  const handleOpenNativePdf = async () => {
    const res = await storageService.openLocalPdfFile(
      relativePdfPath,
      pdfFilename,
      lesson?.titleEn || 'Kitab PDF'
    );
    if (!res.success) {
      setDownloadFeedback(res.error || 'Could not open PDF document.');
      setTimeout(() => setDownloadFeedback(null), 3500);
    }
  };

  const handleDeletePdf = async () => {
    await storageService.removeDownloadedMedia(pdfFilename, relativePdfPath);
    if (lesson) {
      await telegramLessonService.updateDownloadState(lesson.id, {
        downloadStatus: 'none',
        localPdfRelativePath: undefined,
        downloadProgress: 0,
      });
    }
    setIsDownloaded(false);
    setDownloadFeedback('Downloaded PDF removed from local device storage.');
    setTimeout(() => setDownloadFeedback(null), 3000);
  };

  if (!isLoaded) {
    return (
      <SafeAreaView style={[styles.safeArea, { backgroundColor: Palette.warmCream, justifyContent: 'center', alignItems: 'center' }]}>
        <ActivityIndicator size="large" color={Palette.forestGreen} />
      </SafeAreaView>
    );
  }

  if (!lesson) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <StatusBar style="dark" />
        <View style={styles.navBar}>
          <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
            <Ionicons name="arrow-back" size={24} color={Palette.darkText} />
          </TouchableOpacity>
        </View>
        <ErrorView
          title="Document Not Found"
          message="Could not load the requested study transcript."
          onRetry={() => router.push('/(tabs)/browse')}
        />
      </SafeAreaView>
    );
  }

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

  const transcript =
    language === 'ar'
      ? lesson.transcriptAr
      : language === 'am'
      ? lesson.transcriptAm
      : lesson.transcriptEn;

  // Reader theme colors
  const getThemeColors = () => {
    switch (readerTheme) {
      case 'night':
        return {
          bg: '#0F172A',
          card: '#1E293B',
          text: '#F1F5F9',
          muted: '#94A3B8',
          border: '#334155',
          scriptureBg: '#243248',
          navBg: '#1E293B',
        };
      case 'sepia':
        return {
          bg: '#FBF0D9',
          card: '#F4E5C3',
          text: '#5F4B32',
          muted: '#8D7B68',
          border: '#E8D7B5',
          scriptureBg: '#EDE0C5',
          navBg: '#F4E5C3',
        };
      case 'day':
      default:
        return {
          bg: Palette.warmCream,
          card: Palette.white,
          text: Palette.darkText,
          muted: Palette.mutedText,
          border: '#E5E7EB',
          scriptureBg: '#F8F5EC',
          navBg: Palette.white,
        };
    }
  };

  const themeColors = getThemeColors();

  const handleShare = async () => {
    try {
      await Share.share({
        message: `${title} - Study PDF Transcript\nTeacher: ${teacher}\nAccess via Durus: ${OFFICIAL_TELEGRAM_URL}`,
        title: title,
      });
    } catch {
      // Ignored
    }
  };

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: themeColors.bg }]}>
      <StatusBar style={readerTheme === 'night' ? 'light' : 'dark'} />
      {/* Top Controls Toolbar */}
      <View style={[styles.navBar, { backgroundColor: themeColors.navBg, borderBottomColor: themeColors.border }]}>
        <TouchableOpacity
          activeOpacity={0.7}
          onPress={() => router.back()}
          style={styles.backBtn}
          accessibilityRole="button"
          accessibilityLabel="Back"
        >
          <Ionicons name="arrow-back" size={24} color={themeColors.text} />
        </TouchableOpacity>

        <View style={styles.titleWrap}>
          <Text style={[styles.navTitle, { color: themeColors.text }]} numberOfLines={1}>
            {title}
          </Text>
          <Text style={[styles.navSub, { color: themeColors.muted }]}>
            {t('pageOf')} 1 of {lesson.media.pdfPageCount} • {lesson.media.pdfFileSize}
          </Text>
        </View>

        <View style={styles.navActions}>
          <TouchableOpacity
            onPress={() =>
              setReaderTheme((prev) =>
                prev === 'day' ? 'sepia' : prev === 'sepia' ? 'night' : 'day'
              )
            }
            style={styles.actionIconBtn}
            accessibilityRole="button"
            accessibilityLabel="Toggle reading mode"
          >
            <Ionicons
              name={readerTheme === 'night' ? 'sunny' : 'moon'}
              size={20}
              color={themeColors.text}
            />
          </TouchableOpacity>

          <TouchableOpacity
            onPress={handleShare}
            style={styles.actionIconBtn}
            accessibilityRole="button"
            accessibilityLabel="Share PDF"
          >
            <Ionicons name="share-social-outline" size={20} color={themeColors.text} />
          </TouchableOpacity>
        </View>
      </View>

      {/* Font Size & Mode Quick Switch Bar */}
      <View style={[styles.quickBar, { backgroundColor: themeColors.card, borderBottomColor: themeColors.border }]}>
        <View style={styles.themeSelectorRow}>
          {(['day', 'sepia', 'night'] as ReaderTheme[]).map((m) => (
            <TouchableOpacity
              key={m}
              onPress={() => setReaderTheme(m)}
              style={[
                styles.themeChip,
                readerTheme === m && styles.themeChipActive,
              ]}
            >
              <Text
                style={[
                  styles.themeChipText,
                  readerTheme === m && styles.themeChipTextActive,
                ]}
              >
                {m === 'day' ? t('dayMode') : m === 'sepia' ? t('sepiaMode') : t('nightMode')}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        <View style={styles.fontSizeControls}>
          <TouchableOpacity
            onPress={() => setFontSizeOffset((prev) => Math.max(-4, prev - 2))}
            style={styles.fontBtn}
            accessibilityRole="button"
            accessibilityLabel="Decrease font size"
          >
            <Text style={[styles.fontBtnText, { color: themeColors.text }]}>A-</Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => setFontSizeOffset((prev) => Math.min(8, prev + 2))}
            style={styles.fontBtn}
            accessibilityRole="button"
            accessibilityLabel="Increase font size"
          >
            <Text style={[styles.fontBtnText, { color: themeColors.text }]}>A+</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Download confirmation feedback banner */}
      {downloadFeedback && (
        <View style={styles.feedbackBanner}>
          <Ionicons name="information-circle" size={16} color={Palette.white} />
          <Text style={styles.feedbackText}>{downloadFeedback}</Text>
        </View>
      )}

      {/* Reader Content Document Body */}
      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        <View style={[styles.documentCard, { backgroundColor: themeColors.card, borderColor: themeColors.border }]}>
          {/* Document Cover Header */}
          <View style={styles.docHeader}>
            <View style={styles.docBadge}>
              <Text style={styles.docBadgeText}>
                {t('kitabPdfTab').toUpperCase()} • {isDownloaded ? t('downloadedBadge').toUpperCase() : t('notDownloadedBadge').toUpperCase()}
              </Text>
            </View>
            <Text style={[styles.docMainTitle, { color: themeColors.text }]}>{title}</Text>
            <Text style={[styles.docAuthor, { color: themeColors.muted }]}>
              {t('teacherLabel')}: {teacher}
            </Text>
            <View style={styles.divider} />
          </View>

          {/* Scriptural Excerpt in Arabic */}
          {Boolean(lesson.transcriptAr?.trim()) && (
            <View style={[styles.scriptureContainer, { backgroundColor: themeColors.scriptureBg }]}>
              <Text style={styles.scriptureTag}>{t('originalArabicText')}</Text>
              <Text
                style={[
                  styles.arabicScripture,
                  { fontSize: Typography.fontSizes.base + fontSizeOffset + 2 },
                ]}
              >
                {lesson.transcriptAr}
              </Text>
            </View>
          )}

          {/* Commentary & Translation */}
          <View style={styles.commentarySection}>
            <Text style={[styles.commentaryHeader, { color: Palette.forestGreen }]}>
              {t('scholarlyCommentary')}
            </Text>
            <Text
              style={[
                styles.commentaryBody,
                { color: themeColors.text, fontSize: Typography.fontSizes.base + fontSizeOffset },
              ]}
            >
              {transcript}
            </Text>
          </View>

          {/* Lesson Metadata Footer */}
          <View style={[styles.docFooter, { borderTopColor: themeColors.border }]}>
            <Text style={[styles.docFooterText, { color: themeColors.muted }]}>
              Durus Official Publication • Verified Ahlus-Sunnah Curricula
            </Text>
          </View>
        </View>

        {/* Action Buttons Toolbar */}
        {savedTg && (
          <MediaDownloadControls
            lesson={savedTg}
            mediaType="pdf"
            onStatusChanged={loadPdfLesson}
            onOpenDownloaded={handleOpenNativePdf}
          />
        )}

        <View style={styles.bottomActions}>
          {isDownloaded ? (
            <>
              <TouchableOpacity
                style={styles.downloadBtn}
                onPress={handleOpenNativePdf}
                accessibilityRole="button"
                accessibilityLabel="Open in Native PDF Viewer"
              >
                <Ionicons name="open-outline" size={18} color={Palette.white} />
                <Text style={styles.downloadBtnText}>Open Native Viewer</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.downloadBtn, { backgroundColor: '#DC2626' }]}
                onPress={handleDeletePdf}
                accessibilityRole="button"
                accessibilityLabel="Remove offline file"
              >
                <Ionicons name="trash-outline" size={18} color={Palette.white} />
                <Text style={styles.downloadBtnText}>Remove Local File</Text>
              </TouchableOpacity>
            </>
          ) : !savedTg ? (
            <TouchableOpacity
              style={styles.downloadBtn}
              onPress={handleDownload}
              disabled={isDownloading}
              accessibilityRole="button"
              accessibilityLabel={t('downloadPdf')}
            >
              <Ionicons
                name={isDownloading ? 'hourglass-outline' : 'download-outline'}
                size={18}
                color={Palette.white}
              />
              <Text style={styles.downloadBtnText}>
                {isDownloading ? 'Downloading...' : t('downloadPdf')}
              </Text>
            </TouchableOpacity>
          ) : null}

          <TouchableOpacity
            style={styles.telegramBtn}
            onPress={() => openTelegramPost(lesson.telegramPostUrl)}
            accessibilityRole="button"
            accessibilityLabel={t('viewOriginalTelegramPost')}
          >
            <Ionicons name="paper-plane" size={18} color={Palette.white} />
            <Text style={styles.telegramBtnText}>{t('viewOriginalTelegramPost')}</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  navBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    borderBottomWidth: 1,
  },
  backBtn: {
    padding: 4,
  },
  titleWrap: {
    flex: 1,
    marginHorizontal: Spacing.md,
  },
  navTitle: {
    fontSize: Typography.fontSizes.sm + 1,
    fontWeight: Typography.fontWeights.bold,
  },
  navSub: {
    fontSize: Typography.fontSizes.xs,
    marginTop: 1,
  },
  navActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  actionIconBtn: {
    padding: 4,
  },
  quickBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.lg,
    paddingVertical: 8,
    borderBottomWidth: 1,
  },
  themeSelectorRow: {
    flexDirection: 'row',
    gap: 6,
  },
  themeChip: {
    paddingHorizontal: Spacing.sm + 2,
    paddingVertical: 4,
    borderRadius: 6,
    backgroundColor: 'rgba(0, 0, 0, 0.05)',
  },
  themeChipActive: {
    backgroundColor: Palette.forestGreen,
  },
  themeChipText: {
    fontSize: Typography.fontSizes.xs - 1,
    color: Palette.darkText,
    fontWeight: '600',
  },
  themeChipTextActive: {
    color: Palette.white,
  },
  fontSizeControls: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  fontBtn: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 4,
    backgroundColor: 'rgba(0, 0, 0, 0.05)',
  },
  fontBtnText: {
    fontSize: Typography.fontSizes.xs,
    fontWeight: 'bold',
  },
  feedbackBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Palette.forestGreen,
    paddingVertical: 8,
    paddingHorizontal: Spacing.md,
    gap: 6,
  },
  feedbackText: {
    color: Palette.white,
    fontSize: Typography.fontSizes.xs,
    fontWeight: '600',
  },
  scrollContent: {
    paddingHorizontal: Spacing.md,
    paddingTop: Spacing.md,
    paddingBottom: Spacing.xxxl + 40,
  },
  documentCard: {
    borderRadius: Spacing.cardRadius,
    padding: Spacing.lg,
    borderWidth: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 3,
    elevation: 2,
    marginBottom: Spacing.lg,
  },
  docHeader: {
    marginBottom: Spacing.md,
  },
  docBadge: {
    alignSelf: 'flex-start',
    backgroundColor: Palette.goldMuted,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 4,
    marginBottom: 6,
  },
  docBadgeText: {
    fontSize: 9,
    fontWeight: '700',
    color: Palette.forestGreen,
  },
  docMainTitle: {
    fontSize: Typography.fontSizes.xl,
    fontWeight: Typography.fontWeights.bold,
    lineHeight: 26,
  },
  docAuthor: {
    fontSize: Typography.fontSizes.xs + 1,
    marginTop: 4,
  },
  divider: {
    height: 1,
    backgroundColor: '#E5E7EB',
    marginTop: Spacing.md,
  },
  scriptureContainer: {
    padding: Spacing.md,
    borderRadius: Spacing.buttonRadius,
    borderLeftWidth: 3,
    borderLeftColor: Palette.gold,
    marginBottom: Spacing.lg,
  },
  scriptureTag: {
    fontSize: Typography.fontSizes.xs,
    fontWeight: 'bold',
    color: Palette.forestGreen,
    marginBottom: 6,
  },
  arabicScripture: {
    lineHeight: 28,
    color: Palette.darkText,
    fontFamily: 'serif',
  },
  commentarySection: {
    marginBottom: Spacing.lg,
  },
  commentaryHeader: {
    fontSize: Typography.fontSizes.base,
    fontWeight: Typography.fontWeights.bold,
    marginBottom: Spacing.sm,
  },
  commentaryBody: {
    lineHeight: 24,
  },
  docFooter: {
    paddingTop: Spacing.md,
    borderTopWidth: 1,
    alignItems: 'center',
  },
  docFooterText: {
    fontSize: Typography.fontSizes.xs - 1,
    fontStyle: 'italic',
  },
  bottomActions: {
    flexDirection: 'row',
    gap: Spacing.sm,
  },
  downloadBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Palette.forestGreen,
    paddingVertical: Spacing.md,
    borderRadius: Spacing.buttonRadius,
    gap: 6,
  },
  downloadBtnText: {
    color: Palette.white,
    fontSize: Typography.fontSizes.sm,
    fontWeight: 'bold',
  },
  telegramBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#229ED9',
    paddingVertical: Spacing.md,
    borderRadius: Spacing.buttonRadius,
    gap: 6,
  },
  telegramBtnText: {
    color: Palette.white,
    fontSize: Typography.fontSizes.sm,
    fontWeight: 'bold',
  },
});
