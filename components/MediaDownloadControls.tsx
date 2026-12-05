import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { Button } from '@/components/Button';
import { Palette } from '@/constants/Colors';
import { Spacing, Typography } from '@/constants/Theme';
import { useLanguage } from '@/i18n/LanguageContext';
import { isLargeDownloadSize } from '@/services/downloadQueueCore';
import { DownloadJobRecord, downloadQueueService } from '@/services/downloadQueueService';
import { localManifestService } from '@/services/localManifestService';
import { localMediaStorage } from '@/services/localMediaStorage';
import { preferencesService } from '@/services/preferencesService';
import { storageService } from '@/services/storageService';
import { telegramLessonService } from '@/services/telegramLessonService';
import { SavedTelegramLesson } from '@/types/telegramLesson';
import { validateDownloadMediaUrl } from '@/utils/telegramUrl';

function formatBytes(bytes?: number): string {
  if (!bytes || bytes <= 0) return '0 B';
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

interface MediaDownloadControlsProps {
  lesson: SavedTelegramLesson;
  mediaType: 'audio' | 'pdf';
  darkSurface?: boolean;
  activePlayingLessonId?: string | null;
  onStatusChanged: () => void | Promise<void>;
  onOpenDownloaded?: () => void | Promise<void>;
}

export const MediaDownloadControls: React.FC<MediaDownloadControlsProps> = ({
  lesson,
  mediaType,
  darkSurface = false,
  activePlayingLessonId,
  onStatusChanged,
  onOpenDownloaded,
}) => {
  const { t } = useLanguage();
  const [activeJob, setActiveJob] = useState<DownloadJobRecord | null>(null);
  const [urlModalVisible, setUrlModalVisible] = useState(false);
  const [urlInput, setUrlInput] = useState(lesson.mediaUrl || '');
  const [urlError, setUrlError] = useState<string | null>(null);
  const [isBusy, setIsBusy] = useState(false);

  const relativePath =
    mediaType === 'audio' ? lesson.localAudioRelativePath : lesson.localPdfRelativePath;
  const legacyFilename =
    mediaType === 'audio' ? `${lesson.id}.mp3` : `${lesson.id}_notes.pdf`;
  const isDownloaded =
    lesson.downloadStatus === 'downloaded' && Boolean(relativePath);

  useEffect(() => {
    const syncJob = (jobs: DownloadJobRecord[]) => {
      const match =
        jobs.find((j) => j.itemId === lesson.id && j.mediaType === mediaType) || null;
      setActiveJob(match);
    };
    const unsub = downloadQueueService.subscribe(syncJob);
    return unsub;
  }, [lesson.id, mediaType]);

  useEffect(() => {
    if (activeJob?.status === 'completed' && !isDownloaded) {
      Promise.resolve(onStatusChanged()).catch(() => {});
    }
  }, [activeJob?.status, isDownloaded, onStatusChanged]);

  const startQueuedDownload = async (sourceUrl: string) => {
    const prefs = await preferencesService.getPreferences();
    const expectedBytes = lesson.fileSizeBytes || 0;
    const enqueueNow = async () => {
      setIsBusy(true);
      try {
        const res = await downloadQueueService.enqueueDownload({
          itemType:
            mediaType === 'audio'
              ? 'audio'
              : lesson.resourceType === 'book'
              ? 'book'
              : 'pdf',
          itemId: lesson.id,
          bookId: lesson.silsilaId,
          title: lesson.title,
          author: lesson.teacherName,
          mediaType,
          sourceUrl,
          filename: legacyFilename,
          expectedBytes,
        });
        if (!res.queued && res.error) {
          Alert.alert(t('errorTitle'), res.error);
        } else if (res.job?.status === 'paused' && res.job.errorMessage) {
          Alert.alert(t('queueTitle'), res.job.errorMessage);
        }
        await onStatusChanged();
      } finally {
        setIsBusy(false);
      }
    };

    if (
      prefs.warnLargeDownloads &&
      isLargeDownloadSize(expectedBytes, prefs.largeDownloadThresholdMb)
    ) {
      Alert.alert(
        t('largeDownloadTitle'),
        `This ${mediaType.toUpperCase()} file is ${formatBytes(expectedBytes)}. Proceed with offline download?`,
        [
          { text: t('cancelBtn'), style: 'cancel' },
          { text: t('largeDownloadConfirm'), onPress: enqueueNow },
        ]
      );
      return;
    }

    await enqueueNow();
  };

  const handleImportLocalFile = async () => {
    setIsBusy(true);
    try {
      const kind =
        mediaType === 'audio'
          ? 'audio'
          : lesson.resourceType === 'book'
          ? 'book'
          : 'pdf';
      const picked = await localMediaStorage.pickAndCopyAuthorizedFile(kind, lesson.id);
      if (picked.canceled) return;
      if (!picked.success || !picked.relativePath) {
        Alert.alert(t('errorTitle'), picked.error || 'Could not import selected file.');
        return;
      }

      await telegramLessonService.updateDownloadState(lesson.id, {
        downloadStatus: 'downloaded',
        downloadProgress: 1,
        localAudioRelativePath: mediaType === 'audio' ? picked.relativePath : undefined,
        localPdfRelativePath: mediaType === 'pdf' ? picked.relativePath : undefined,
        localFilename: picked.originalName || legacyFilename,
        fileSizeBytes: picked.sizeBytes,
        downloadError: undefined,
        downloadedAt: new Date().toISOString(),
      });
      const all = await telegramLessonService.loadLessons();
      await localManifestService.syncManifestWithSavedLessons(all);
      await onStatusChanged();
    } finally {
      setIsBusy(false);
    }
  };

  const handleSaveAndDownloadUrl = async () => {
    setUrlError(null);
    const check = validateDownloadMediaUrl(urlInput);
    if (!check.isValid || !check.cleanUrl) {
      setUrlError(
        check.errorMessage || 'Enter a direct HTTPS .mp3 or .pdf file URL.'
      );
      return;
    }

    await telegramLessonService.updateLesson(lesson.id, { mediaUrl: check.cleanUrl });
    const all = await telegramLessonService.loadLessons();
    await localManifestService.syncManifestWithSavedLessons(all);
    setUrlModalVisible(false);
    await startQueuedDownload(check.cleanUrl);
  };

  const handlePrimaryDownloadPress = async () => {
    if (lesson.mediaUrl) {
      await startQueuedDownload(lesson.mediaUrl);
      return;
    }
    setUrlError(null);
    setUrlInput('');
    setUrlModalVisible(true);
  };

  const handleRemoveFile = () => {
    if (
      mediaType === 'audio' &&
      activePlayingLessonId &&
      activePlayingLessonId === lesson.id
    ) {
      Alert.alert(
        t('errorTitle'),
        'Pause or close the active audio player before removing this file.'
      );
      return;
    }

    Alert.alert(
      t('removeDownloadConfirmTitle'),
      t('removeDownloadConfirmMsg'),
      [
        { text: t('cancelBtn'), style: 'cancel' },
        {
          text: t('removeDownloadBtn'),
          style: 'destructive',
          onPress: async () => {
            if (relativePath) {
              await downloadQueueService.removeCompletedDownload(
                relativePath,
                activePlayingLessonId,
                lesson.id
              );
            }
            await storageService.removeDownloadedMedia(legacyFilename, relativePath);
            await telegramLessonService.updateDownloadState(lesson.id, {
              downloadStatus: 'none',
              downloadProgress: 0,
              localAudioRelativePath:
                mediaType === 'audio' ? undefined : lesson.localAudioRelativePath,
              localPdfRelativePath:
                mediaType === 'pdf' ? undefined : lesson.localPdfRelativePath,
              localFilename: undefined,
              fileSizeBytes: undefined,
              downloadedAt: undefined,
            });
            const all = await telegramLessonService.loadLessons();
            await localManifestService.syncManifestWithSavedLessons(all);
            await onStatusChanged();
          },
        },
      ]
    );
  };

  const textColor = darkSurface ? Palette.white : Palette.darkText;
  const subColor = darkSurface ? Palette.goldLight : Palette.mutedText;
  const cardBg = darkSurface ? 'rgba(255,255,255,0.08)' : Palette.white;
  const cardBorder = darkSurface ? 'rgba(200,169,81,0.3)' : Palette.border;

  const pct =
    activeJob && activeJob.totalBytes > 0
      ? Math.round((activeJob.downloadedBytes / activeJob.totalBytes) * 100)
      : 0;

  return (
    <View style={[styles.card, { backgroundColor: cardBg, borderColor: cardBorder }]}>
      <View style={styles.headerRow}>
        <Ionicons
          name={
            isDownloaded
              ? 'checkmark-circle'
              : mediaType === 'audio'
              ? 'headset-outline'
              : 'document-text-outline'
          }
          size={20}
          color={isDownloaded ? (darkSurface ? Palette.gold : '#16A34A') : textColor}
        />
        <View style={styles.metaCol}>
          <Text style={[styles.title, { color: textColor }]}>
            {mediaType === 'audio' ? t('resourceAudio') : t('resourcePdf')} •{' '}
            {isDownloaded ? t('downloadedBadge') : t('notDownloadedBadge')}
          </Text>
          <Text style={[styles.subtitle, { color: subColor }]}>
            {isDownloaded
              ? `${relativePath}${lesson.fileSizeBytes ? ` (${formatBytes(lesson.fileSizeBytes)})` : ''}`
              : activeJob && activeJob.status !== 'completed'
              ? `${activeJob.status.toUpperCase()} • ${formatBytes(activeJob.downloadedBytes)}${
                  activeJob.totalBytes > 0 ? ` / ${formatBytes(activeJob.totalBytes)} (${pct}%)` : ''
                }`
              : lesson.mediaUrl
              ? 'Ready to download for offline study'
              : 'Import file from device or attach direct HTTPS URL'}
          </Text>
        </View>
      </View>

      {activeJob && activeJob.status === 'downloading' && (
        <View style={styles.progressTrack}>
          <View style={[styles.progressFill, { width: `${Math.max(8, pct)}%` }]} />
        </View>
      )}

      {activeJob?.errorMessage && !isDownloaded && (
        <Text style={styles.warnText}>{activeJob.errorMessage}</Text>
      )}

      {isDownloaded ? (
        <View style={styles.actionsRow}>
          {onOpenDownloaded && (
            <TouchableOpacity onPress={onOpenDownloaded} style={styles.primaryBtn}>
              <Ionicons
                name={mediaType === 'audio' ? 'play' : 'open-outline'}
                size={15}
                color={Palette.white}
              />
              <Text style={styles.primaryBtnText}>
                {mediaType === 'audio' ? t('playOfflineAudioBtn') : t('openOfflinePdfBtn')}
              </Text>
            </TouchableOpacity>
          )}
          <TouchableOpacity onPress={handleRemoveFile} style={styles.dangerBtn}>
            <Ionicons name="trash-outline" size={15} color="#DC2626" />
            <Text style={styles.dangerBtnText}>{t('removeDownloadBtn')}</Text>
          </TouchableOpacity>
        </View>
      ) : activeJob && activeJob.status !== 'completed' ? (
        <View style={styles.actionsRow}>
          {activeJob.status === 'downloading' ? (
            <TouchableOpacity
              onPress={() => downloadQueueService.pauseJob(activeJob.id, 'user')}
              style={styles.secondaryBtn}
            >
              <Ionicons name="pause" size={15} color={Palette.forestGreen} />
              <Text style={styles.secondaryBtnText}>{t('pauseDownload')}</Text>
            </TouchableOpacity>
          ) : (
            <TouchableOpacity
              onPress={() => downloadQueueService.resumeOrRetryJob(activeJob.id)}
              style={styles.primaryBtn}
            >
              <Ionicons name="refresh" size={15} color={Palette.white} />
              <Text style={styles.primaryBtnText}>
                {activeJob.status === 'failed'
                  ? t('retryDownloadBtn')
                  : t('resumeDownload')}
              </Text>
            </TouchableOpacity>
          )}
          <TouchableOpacity
            onPress={() => downloadQueueService.cancelJob(activeJob.id)}
            style={styles.dangerBtn}
          >
            <Ionicons name="close" size={15} color="#DC2626" />
            <Text style={styles.dangerBtnText}>{t('cancelDownloadBtn')}</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <View style={styles.actionsRow}>
          <TouchableOpacity
            onPress={handlePrimaryDownloadPress}
            disabled={isBusy}
            style={styles.primaryBtn}
          >
            {isBusy ? (
              <ActivityIndicator size="small" color={Palette.white} />
            ) : (
              <>
                <Ionicons name="cloud-download-outline" size={15} color={Palette.white} />
                <Text style={styles.primaryBtnText}>
                  {lesson.mediaUrl ? t('downloadOfflineBtn') : t('attachUrlDownloadBtn')}
                </Text>
              </>
            )}
          </TouchableOpacity>

          <TouchableOpacity
            onPress={handleImportLocalFile}
            disabled={isBusy}
            style={styles.secondaryBtn}
          >
            <Ionicons name="folder-open-outline" size={15} color={Palette.forestGreen} />
            <Text style={styles.secondaryBtnText}>{t('pickDeviceFileBtn')}</Text>
          </TouchableOpacity>
        </View>
      )}

      {/* Attach Direct HTTPS Download URL Modal */}
      <Modal
        visible={urlModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setUrlModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>
              {mediaType === 'audio' ? t('resourceAudio') : t('resourcePdf')} —{' '}
              {t('downloadOfflineBtn')}
            </Text>
            <Text style={styles.modalSub}>
              Enter an authorized direct HTTPS file URL (.mp3, .m4a, .pdf) for this
              @UstazAbuzarhassenAbutolha item, or pick a file saved from Telegram on your phone.
            </Text>
            <TextInput
              style={styles.modalInput}
              value={urlInput}
              onChangeText={(txt) => {
                setUrlInput(txt);
                setUrlError(null);
              }}
              placeholder={
                mediaType === 'audio'
                  ? 'https://example.com/lesson.mp3'
                  : 'https://example.com/kitab.pdf'
              }
              placeholderTextColor="#9CA3AF"
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType="url"
            />
            {urlError && <Text style={styles.modalError}>{urlError}</Text>}
            <View style={styles.modalBtnRow}>
              <Button
                title={t('cancelBtn')}
                variant="secondary"
                onPress={() => setUrlModalVisible(false)}
                style={styles.modalBtn}
              />
              <Button
                title={t('downloadOfflineBtn')}
                variant="primary"
                onPress={handleSaveAndDownloadUrl}
                style={styles.modalBtn}
              />
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    borderRadius: 14,
    padding: Spacing.md,
    borderWidth: 1,
    marginTop: Spacing.sm,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  metaCol: {
    flex: 1,
  },
  title: {
    fontSize: Typography.fontSizes.sm,
    fontWeight: Typography.fontWeights.bold,
  },
  subtitle: {
    fontSize: Typography.fontSizes.xs,
    marginTop: 2,
  },
  progressTrack: {
    width: '100%',
    height: 5,
    backgroundColor: '#E5E7EB',
    borderRadius: 3,
    marginTop: Spacing.sm,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    backgroundColor: Palette.forestGreen,
  },
  warnText: {
    fontSize: 11,
    color: '#D97706',
    marginTop: 5,
  },
  actionsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: Spacing.sm + 2,
  },
  primaryBtn: {
    flex: 1,
    minWidth: 130,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: Palette.forestGreen,
    paddingVertical: 10,
    paddingHorizontal: 10,
    borderRadius: 10,
  },
  primaryBtnText: {
    color: Palette.white,
    fontSize: Typography.fontSizes.xs,
    fontWeight: Typography.fontWeights.bold,
  },
  secondaryBtn: {
    flex: 1,
    minWidth: 120,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: Palette.lightGreen,
    borderWidth: 1,
    borderColor: '#C8E6C9',
    paddingVertical: 10,
    paddingHorizontal: 10,
    borderRadius: 10,
  },
  secondaryBtnText: {
    color: Palette.forestGreen,
    fontSize: Typography.fontSizes.xs,
    fontWeight: Typography.fontWeights.bold,
  },
  dangerBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    backgroundColor: '#FEE2E2',
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 10,
  },
  dangerBtnText: {
    color: '#DC2626',
    fontSize: Typography.fontSizes.xs,
    fontWeight: Typography.fontWeights.bold,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'center',
    padding: Spacing.lg,
  },
  modalCard: {
    backgroundColor: Palette.white,
    borderRadius: Spacing.cardRadius,
    padding: Spacing.lg,
  },
  modalTitle: {
    fontSize: Typography.fontSizes.base,
    fontWeight: Typography.fontWeights.bold,
    color: Palette.forestGreen,
    marginBottom: 6,
  },
  modalSub: {
    fontSize: Typography.fontSizes.xs,
    color: Palette.mutedText,
    lineHeight: 17,
    marginBottom: Spacing.md,
  },
  modalInput: {
    borderWidth: 1,
    borderColor: Palette.border,
    borderRadius: Spacing.buttonRadius,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm + 2,
    fontSize: Typography.fontSizes.sm,
    color: Palette.darkText,
    marginBottom: Spacing.sm,
  },
  modalError: {
    color: '#DC2626',
    fontSize: Typography.fontSizes.xs,
    marginBottom: Spacing.sm,
  },
  modalBtnRow: {
    flexDirection: 'row',
    gap: Spacing.sm,
    marginTop: Spacing.xs,
  },
  modalBtn: {
    flex: 1,
  },
});
