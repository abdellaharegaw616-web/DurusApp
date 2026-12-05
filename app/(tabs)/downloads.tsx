import React, { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  Modal,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';
import { Paths } from 'expo-file-system';

import { AppHeader } from '@/components/AppHeader';
import { Button } from '@/components/Button';
import { EmptyView } from '@/components/StateViews';
import { TelegramBanner } from '@/components/TelegramBanner';
import { SAMPLE_CATEGORIES } from '@/constants/sampleData';
import { Palette } from '@/constants/Colors';
import { Spacing, Typography } from '@/constants/Theme';
import { usePlayer } from '@/context/PlayerContext';
import { useLanguage } from '@/i18n/LanguageContext';
import { DownloadJobRecord, downloadQueueService } from '@/services/downloadQueueService';
import { localManifestService } from '@/services/localManifestService';
import { localMediaStorage } from '@/services/localMediaStorage';
import { preferencesService } from '@/services/preferencesService';
import { telegramLessonService } from '@/services/telegramLessonService';
import { telegramMediaService } from '@/services/telegramMediaService';
import { SavedTelegramLesson } from '@/types/telegramLesson';
import { openTelegramPost } from '@/utils/openTelegram';

type DownloadFilter = 'all' | 'audio' | 'pdf' | 'queue';

function formatBytes(bytes?: number): string {
  if (!bytes || bytes <= 0) return '0.0 MB';
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export default function DownloadsScreen() {
  const router = useRouter();
  const { t } = useLanguage();
  const { currentLesson, isPlaying, playLocalAudioLesson } = usePlayer();

  const [lessons, setLessons] = useState<SavedTelegramLesson[]>([]);
  const [queueJobs, setQueueJobs] = useState<DownloadJobRecord[]>([]);
  const [totalUsedLabel, setTotalUsedLabel] = useState<string>('0.0 MB');
  const [wifiOnly, setWifiOnly] = useState<boolean>(true);
  const [filterType, setFilterType] = useState<DownloadFilter>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');

  const [manifestModalVisible, setManifestModalVisible] = useState(false);
  const [manifestJsonInput, setManifestJsonInput] = useState('');
  const [manifestFeedback, setManifestFeedback] = useState<string | null>(null);

  const loadAll = useCallback(async () => {
    const [tgLessons, jobs, prefs] = await Promise.all([
      telegramLessonService.reconcileMissingDownloads((l) =>
        telegramMediaService.hasVerifiedLessonFile(l)
      ),
      downloadQueueService.loadJobs(),
      preferencesService.getPreferences(),
    ]);
    setLessons(tgLessons);
    setQueueJobs(jobs);
    setWifiOnly(prefs.wifiOnly);
    const totalBytes = localMediaStorage.getTotalLocalMediaBytes();
    setTotalUsedLabel(formatBytes(totalBytes));
  }, []);

  useEffect(() => {
    const unsub = downloadQueueService.subscribe((jobs) => {
      setQueueJobs(jobs);
    });
    return unsub;
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadAll();
    }, [loadAll])
  );

  const availableGb = Paths.availableDiskSpace
    ? (Paths.availableDiskSpace / (1024 * 1024 * 1024)).toFixed(1)
    : 'N/A';

  const downloadedItems = lessons.filter((l) => l.downloadStatus === 'downloaded');
  const downloadedAudioCount = downloadedItems.filter((l) => l.resourceType === 'audio').length;
  const downloadedPdfCount = downloadedItems.filter(
    (l) => l.resourceType === 'pdf' || l.resourceType === 'book'
  ).length;
  const pendingTelegramDownloads = lessons.filter((l) => {
    if (l.downloadStatus === 'downloaded') return false;
    if (categoryFilter !== 'all' && l.category !== categoryFilter) return false;
    if (filterType === 'audio') return l.resourceType === 'audio';
    if (filterType === 'pdf') return l.resourceType === 'pdf' || l.resourceType === 'book';
    return (
      l.resourceType === 'audio' ||
      l.resourceType === 'pdf' ||
      l.resourceType === 'book' ||
      Boolean(l.mediaUrl) ||
      l.downloadStatus === 'failed'
    );
  });
  const activeQueueJobs = queueJobs.filter((j) => j.status !== 'completed');

  const filteredDownloaded = downloadedItems.filter((item) => {
    if (categoryFilter !== 'all' && item.category !== categoryFilter) return false;
    if (filterType === 'all') return true;
    if (filterType === 'audio') return item.resourceType === 'audio';
    if (filterType === 'pdf') return item.resourceType === 'pdf' || item.resourceType === 'book';
    return false;
  });

  const handleDeleteDownloaded = (item: SavedTelegramLesson) => {
    if (isPlaying && currentLesson?.id === item.id) {
      Alert.alert(
        t('errorTitle'),
        'This audio file is currently playing. Pause or close the player before removing it.'
      );
      return;
    }

    const isBook = item.resourceType === 'book';
    Alert.alert(
      isBook ? t('removeBookTitle') : t('removeDownloadConfirmTitle'),
      isBook ? t('removeBookConfirm') : t('removeDownloadConfirmMsg'),
      [
        { text: t('cancelBtn'), style: 'cancel' },
        {
          text: t('deleteFile'),
          style: 'destructive',
          onPress: async () => {
            await telegramMediaService.deleteLessonFile(item);
            await telegramLessonService.updateDownloadState(item.id, {
              downloadStatus: 'none',
              downloadProgress: 0,
              localAudioRelativePath: undefined,
              localPdfRelativePath: undefined,
              localFilename: undefined,
              fileSizeBytes: undefined,
              downloadedAt: undefined,
            });
            const all = await telegramLessonService.loadLessons();
            await localManifestService.syncManifestWithSavedLessons(all);
            await loadAll();
          },
        },
      ]
    );
  };

  const handleOpenDownloaded = async (item: SavedTelegramLesson) => {
    if (item.resourceType === 'audio') {
      const verified = await telegramMediaService.verifyLessonMedia(item);
      if (!verified.exists || !verified.uri) {
        await loadAll();
        Alert.alert(t('notDownloadedBadge'), 'Audio file is missing from persistent storage.');
        return;
      }
      await playLocalAudioLesson(item, verified.uri);
      return;
    }

    const res = await telegramMediaService.openLocalPdf(item);
    if (!res.success) {
      await loadAll();
      Alert.alert(t('notDownloadedBadge'), res.error || 'Could not open PDF.');
    }
  };

  const handleImportPendingFile = async (item: SavedTelegramLesson) => {
    const isPdf = item.resourceType === 'pdf' || item.resourceType === 'book';
    const kind = isPdf ? (item.resourceType === 'book' ? 'book' : 'pdf') : 'audio';
    const picked = await localMediaStorage.pickAndCopyAuthorizedFile(kind, item.id);
    if (picked.canceled) return;
    if (!picked.success || !picked.relativePath) {
      Alert.alert(t('errorTitle'), picked.error || 'Could not import local file.');
      return;
    }
    await telegramLessonService.updateDownloadState(item.id, {
      downloadStatus: 'downloaded',
      downloadProgress: 1,
      localAudioRelativePath: !isPdf ? picked.relativePath : undefined,
      localPdfRelativePath: isPdf ? picked.relativePath : undefined,
      localFilename: picked.originalName || `${item.id}.${isPdf ? 'pdf' : 'mp3'}`,
      fileSizeBytes: picked.sizeBytes,
      downloadError: undefined,
      downloadedAt: new Date().toISOString(),
    });
    const all = await telegramLessonService.loadLessons();
    await localManifestService.syncManifestWithSavedLessons(all);
    await loadAll();
  };

  const handleDownloadTelegramItem = async (item: SavedTelegramLesson) => {
    if (!item.mediaUrl) return;
    const ext = item.resourceType === 'audio' ? 'mp3' : 'pdf';
    const res = await downloadQueueService.enqueueDownload({
      itemType: item.resourceType === 'book' ? 'book' : item.resourceType === 'pdf' ? 'pdf' : 'audio',
      itemId: item.id,
      bookId: item.silsilaId,
      title: item.title,
      author: item.teacherName,
      mediaType: item.resourceType === 'audio' ? 'audio' : 'pdf',
      sourceUrl: item.mediaUrl,
      filename: `${item.id}.${ext}`,
    });
    if (!res.queued && res.error) {
      Alert.alert(t('errorTitle'), res.error);
    }
    await loadAll();
  };

  const handleImportManifest = async () => {
    setManifestFeedback(null);
    const res = await localManifestService.importManifestJson(manifestJsonInput);
    if (!res.success) {
      setManifestFeedback(res.errors.join('\n'));
      return;
    }
    setManifestModalVisible(false);
    setManifestJsonInput('');
    await loadAll();
    Alert.alert(
      t('importManifestBtn'),
      `Imported ${res.importedCount} verified lesson(s) into local manifest.`
    );
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar style="dark" />
      <View style={styles.container}>
        <AppHeader onAddPress={() => router.push('/telegram-lessons' as any)} />

        <View style={styles.header}>
          <View style={{ flex: 1 }}>
            <Text style={styles.title}>{t('downloadsHeader')}</Text>
            <Text style={styles.subtitle}>{t('downloadsSub')}</Text>
          </View>
          <View style={{ flexDirection: 'row', gap: 6 }}>
            <TouchableOpacity
              style={styles.manifestBtn}
              onPress={() => router.push('/telegram-sync' as any)}
            >
              <Ionicons name="sync-outline" size={15} color={Palette.forestGreen} />
              <Text style={styles.manifestBtnText}>Sync</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.manifestBtn}
              onPress={() => {
                setManifestFeedback(null);
                setManifestModalVisible(true);
              }}
            >
              <Ionicons name="code-slash-outline" size={15} color={Palette.forestGreen} />
              <Text style={styles.manifestBtnText}>Manifest</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Storage Usage Card (Matches Sample App Layout) */}
        <View style={styles.storageCard}>
          <View style={styles.storageHeaderRow}>
            <Text style={styles.storageLabel}>{t('storageUsed')}</Text>
            <Text style={styles.storageFree}>
              {t('freeSpace')}: {availableGb} GB
            </Text>
          </View>
          <Text style={styles.storageBigNum}>{totalUsedLabel}</Text>
          <View style={styles.storageBarBg}>
            <View
              style={[
                styles.storageBarFill,
                { width: downloadedItems.length > 0 ? '25%' : '4%' },
              ]}
            />
          </View>
          <Text style={styles.storageSummarySub}>
            {downloadedAudioCount} lessons • {downloadedPdfCount} PDF ready for offline use
          </Text>
        </View>

        {/* Audio / PDF Books Switcher matching Sample App */}
        <View style={styles.segmentBox}>
          <TouchableOpacity
            onPress={() => setFilterType(filterType === 'audio' ? 'all' : 'audio')}
            style={[
              styles.segmentPill,
              (filterType === 'audio' || filterType === 'all') && styles.segmentPillActive,
            ]}
          >
            <Ionicons
              name="musical-notes-outline"
              size={15}
              color={
                filterType === 'audio' || filterType === 'all'
                  ? Palette.white
                  : Palette.forestGreen
              }
            />
            <Text
              style={[
                styles.segmentPillText,
                (filterType === 'audio' || filterType === 'all') && styles.segmentPillTextActive,
              ]}
            >
              {t('resourceAudio')} ({downloadedAudioCount})
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => setFilterType(filterType === 'pdf' ? 'all' : 'pdf')}
            style={[styles.segmentPill, filterType === 'pdf' && styles.segmentPillActive]}
          >
            <Ionicons
              name="document-text-outline"
              size={15}
              color={filterType === 'pdf' ? Palette.white : Palette.forestGreen}
            />
            <Text
              style={[
                styles.segmentPillText,
                filterType === 'pdf' && styles.segmentPillTextActive,
              ]}
            >
              PDF Books ({downloadedPdfCount})
            </Text>
          </TouchableOpacity>
        </View>

        {/* Download on Wi-Fi only card */}
        <View style={styles.wifiCard}>
          <Ionicons name="wifi-outline" size={20} color={Palette.forestGreen} />
          <View style={styles.wifiTextWrap}>
            <Text style={styles.wifiTitle}>{t('wifiOnlyLabel')}</Text>
            <Text style={styles.wifiSub}>{t('wifiOnlySub')}</Text>
          </View>
          <Switch
            value={wifiOnly}
            onValueChange={async (val) => {
              setWifiOnly(val);
              await downloadQueueService.setWifiOnly(val);
              await loadAll();
            }}
            trackColor={{ false: '#D1D5DB', true: '#86EFAC' }}
            thumbColor={wifiOnly ? Palette.forestGreen : '#F9FAFB'}
          />
        </View>

        {/* Category & Queue Filter Chips */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterRow}
          style={styles.filterScroll}
        >
          <TouchableOpacity
            onPress={() => {
              setFilterType('all');
              setCategoryFilter('all');
            }}
            style={[
              styles.filterChip,
              filterType === 'all' && categoryFilter === 'all' && styles.filterChipActive,
            ]}
          >
            <Text
              style={[
                styles.filterChipText,
                filterType === 'all' && categoryFilter === 'all' && styles.filterChipTextActive,
              ]}
            >
              {t('filterAll')}
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => setFilterType('queue')}
            style={[styles.filterChip, filterType === 'queue' && styles.filterChipActive]}
          >
            <Text
              style={[
                styles.filterChipText,
                filterType === 'queue' && styles.filterChipTextActive,
              ]}
            >
              {t('queueTitle')} ({activeQueueJobs.length})
            </Text>
          </TouchableOpacity>
          {SAMPLE_CATEGORIES.map((cat) => {
            const active = categoryFilter === cat.key;
            return (
              <TouchableOpacity
                key={cat.key}
                onPress={() => setCategoryFilter(active ? 'all' : cat.key)}
                style={[styles.filterChip, active && styles.filterChipActive]}
              >
                <Text
                  style={[styles.filterChipText, active && styles.filterChipTextActive]}
                >
                  {cat.titleEn}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
          {/* Download Queue */}
          {(filterType === 'all' || filterType === 'queue') && activeQueueJobs.length > 0 && (
            <View style={styles.sectionBlock}>
              <Text style={styles.sectionHeading}>{t('queueTitle')}</Text>
              {activeQueueJobs.map((job) => {
                const pct =
                  job.totalBytes > 0
                    ? Math.round((job.downloadedBytes / job.totalBytes) * 100)
                    : 0;
                return (
                  <View key={job.id} style={styles.downloadCard}>
                    <Text style={styles.itemTitle}>{job.title}</Text>
                    <Text style={styles.itemTeacher}>
                      {job.status.toUpperCase()} • {formatBytes(job.downloadedBytes)} /{' '}
                      {job.totalBytes > 0 ? formatBytes(job.totalBytes) : 'Unknown'}
                    </Text>
                    {job.status === 'downloading' && (
                      <View style={styles.progressTrack}>
                        <View
                          style={[styles.progressFill, { width: `${Math.max(8, pct)}%` }]}
                        />
                      </View>
                    )}
                    {job.errorMessage && <Text style={styles.errorText}>{job.errorMessage}</Text>}
                    <View style={styles.queueActionsRow}>
                      {job.status === 'downloading' && (
                        <TouchableOpacity
                          onPress={() => downloadQueueService.pauseJob(job.id)}
                          style={styles.smallActionBtn}
                        >
                          <Ionicons name="pause" size={14} color={Palette.forestGreen} />
                          <Text style={styles.smallActionText}>{t('pauseDownload')}</Text>
                        </TouchableOpacity>
                      )}
                      {(job.status === 'paused' ||
                        job.status === 'interrupted' ||
                        job.status === 'failed') && (
                        <TouchableOpacity
                          onPress={() => downloadQueueService.resumeOrRetryJob(job.id)}
                          style={styles.smallActionBtn}
                        >
                          <Ionicons name="refresh" size={14} color={Palette.forestGreen} />
                          <Text style={styles.smallActionText}>
                            {job.status === 'failed'
                              ? t('retryDownloadBtn')
                              : t('resumeDownload')}
                          </Text>
                        </TouchableOpacity>
                      )}
                      <TouchableOpacity
                        onPress={() => downloadQueueService.cancelJob(job.id)}
                        style={styles.smallDangerBtn}
                      >
                        <Ionicons name="close" size={14} color="#DC2626" />
                        <Text style={styles.smallDangerText}>{t('cancelDownloadBtn')}</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                );
              })}
            </View>
          )}

          {/* Pending Downloadable Items */}
          {(filterType === 'all' || filterType === 'audio' || filterType === 'pdf') &&
            pendingTelegramDownloads.length > 0 && (
              <View style={styles.sectionBlock}>
                <Text style={styles.sectionHeading}>{t('notDownloadedBadge')}</Text>
                {pendingTelegramDownloads.map((item) => (
                  <View key={item.id} style={styles.downloadCard}>
                    <Text style={styles.itemTitle}>{item.title}</Text>
                    {Boolean(item.teacherName) && (
                      <Text style={styles.itemTeacher}>{item.teacherName}</Text>
                    )}
                    {item.downloadError && (
                      <Text style={styles.errorText}>{item.downloadError}</Text>
                    )}
                    <View style={styles.cardActionRow}>
                      {item.mediaUrl ? (
                        <TouchableOpacity
                          onPress={() => handleDownloadTelegramItem(item)}
                          style={styles.openBtn}
                        >
                          <Ionicons
                            name={
                              item.downloadStatus === 'failed'
                                ? 'refresh'
                                : 'cloud-download-outline'
                            }
                            size={16}
                            color={Palette.forestGreen}
                          />
                          <Text style={styles.openBtnText}>
                            {item.downloadStatus === 'failed'
                              ? t('retryDownloadBtn')
                              : t('downloadOfflineBtn')}
                          </Text>
                        </TouchableOpacity>
                      ) : (
                        <TouchableOpacity
                          onPress={() => handleImportPendingFile(item)}
                          style={styles.openBtn}
                        >
                          <Ionicons
                            name="folder-open-outline"
                            size={16}
                            color={Palette.forestGreen}
                          />
                          <Text style={styles.openBtnText}>{t('pickDeviceFileBtn')}</Text>
                        </TouchableOpacity>
                      )}
                      <TouchableOpacity
                        onPress={() => openTelegramPost(item.telegramUrl)}
                        style={styles.smallActionBtn}
                      >
                        <Ionicons
                          name="paper-plane-outline"
                          size={15}
                          color={Palette.forestGreen}
                        />
                        <Text style={styles.smallActionText}>{t('viewOriginalTelegramPost')}</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                ))}
              </View>
            )}

          {/* Downloaded Verified Files */}
          {(filterType === 'all' || filterType === 'audio' || filterType === 'pdf') && (
            <View style={styles.sectionBlock}>
              <Text style={styles.sectionHeading}>{t('downloadedBadge')}</Text>
              {filteredDownloaded.length === 0 ? (
                <EmptyView
                  icon="cloud-download-outline"
                  title={t('downloadEmptyTitle')}
                  subtitle={t('downloadEmptySub')}
                  actionTitle={t('addTelegramLesson')}
                  onAction={() => router.push('/telegram-lessons' as any)}
                />
              ) : (
                filteredDownloaded.map((item) => {
                  const isAudio = item.resourceType === 'audio';
                  return (
                    <View key={item.id} style={styles.downloadCard}>
                      <View style={styles.cardHeaderRow}>
                        <View style={styles.iconCircle}>
                          <Ionicons
                            name={isAudio ? 'headset' : 'document-text'}
                            size={20}
                            color={Palette.gold}
                          />
                        </View>
                        <View style={styles.metaWrap}>
                          <Text style={styles.itemTitle} numberOfLines={1}>
                            {item.title}
                          </Text>
                          <Text style={styles.itemTeacher}>
                            {item.teacherName || '@UstazAbuzarhassenAbutolha'} •{' '}
                            {formatBytes(item.fileSizeBytes)}
                          </Text>
                        </View>
                        <TouchableOpacity
                          onPress={() => handleDeleteDownloaded(item)}
                          style={styles.deleteBtn}
                          accessibilityLabel={`${t('deleteFile')} ${item.title}`}
                        >
                          <Ionicons name="trash-outline" size={18} color="#DC2626" />
                        </TouchableOpacity>
                      </View>

                      <View style={styles.cardActionRow}>
                        <TouchableOpacity
                          onPress={() => handleOpenDownloaded(item)}
                          style={styles.openBtn}
                        >
                          <Ionicons
                            name={isAudio ? 'play-circle' : 'reader-outline'}
                            size={16}
                            color={Palette.forestGreen}
                          />
                          <Text style={styles.openBtnText}>
                            {isAudio ? t('playOfflineAudioBtn') : t('openOfflinePdfBtn')}
                          </Text>
                        </TouchableOpacity>
                        <View style={styles.verifiedBadge}>
                          <Ionicons
                            name="shield-checkmark"
                            size={12}
                            color={Palette.forestGreen}
                          />
                          <Text style={styles.verifiedText}>{t('downloadedBadge')}</Text>
                        </View>
                      </View>
                    </View>
                  );
                })
              )}
            </View>
          )}

          <View style={styles.noticeBox}>
            <Ionicons name="information-circle-outline" size={16} color={Palette.forestGreen} />
            <Text style={styles.noticeText}>{t('localRetentionNotice')}</Text>
          </View>

          <TelegramBanner compact={true} />
        </ScrollView>
      </View>

      {/* JSON Manifest Import Modal */}
      <Modal
        visible={manifestModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setManifestModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>{t('importManifestBtn')}</Text>
            <Text style={styles.modalSub}>
              Paste a validated local catalog manifest JSON referencing only https://t.me/UstazAbuzarhassenAbutolha and relative paths.
            </Text>
            <TextInput
              style={styles.modalTextArea}
              value={manifestJsonInput}
              onChangeText={(txt) => {
                setManifestJsonInput(txt);
                setManifestFeedback(null);
              }}
              placeholder='{"manifestVersion":1,"officialChannelUrl":"https://t.me/UstazAbuzarhassenAbutolha","silsilas":[],"lessons":[]}'
              placeholderTextColor="#9CA3AF"
              multiline
              textAlignVertical="top"
              autoCapitalize="none"
              autoCorrect={false}
            />
            {manifestFeedback && <Text style={styles.errorText}>{manifestFeedback}</Text>}
            <View style={styles.modalBtns}>
              <Button
                title={t('cancelBtn')}
                variant="secondary"
                onPress={() => setManifestModalVisible(false)}
                style={styles.modalBtn}
              />
              <Button
                title={t('importManifestBtn')}
                variant="primary"
                onPress={handleImportManifest}
                style={styles.modalBtn}
              />
            </View>
          </View>
        </View>
      </Modal>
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
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.lg,
    paddingBottom: Spacing.xs,
  },
  title: {
    fontSize: Typography.fontSizes.xl,
    fontWeight: Typography.fontWeights.bold,
    color: Palette.forestGreen,
  },
  subtitle: {
    fontSize: Typography.fontSizes.xs + 1,
    color: Palette.mutedText,
    marginTop: 2,
  },
  manifestBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: Palette.white,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: Spacing.chipRadius,
    borderWidth: 1,
    borderColor: Palette.border,
  },
  manifestBtnText: {
    fontSize: Typography.fontSizes.xs,
    fontWeight: '700',
    color: Palette.forestGreen,
  },
  storageCard: {
    backgroundColor: Palette.white,
    marginHorizontal: Spacing.lg,
    marginTop: Spacing.sm,
    marginBottom: Spacing.md,
    padding: Spacing.md,
    borderRadius: Spacing.cardRadius,
    borderWidth: 1,
    borderColor: Palette.border,
  },
  storageHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing.sm,
  },
  storageInfoLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  storageLabel: {
    fontSize: Typography.fontSizes.xs,
    color: Palette.mutedText,
  },
  storageVal: {
    fontWeight: '700',
    color: Palette.forestGreen,
  },
  storageFree: {
    fontSize: Typography.fontSizes.xs,
    color: Palette.mutedText,
  },
  storageBarBg: {
    height: 6,
    backgroundColor: '#F3F4F6',
    borderRadius: 3,
    overflow: 'hidden',
  },
  storageBarFill: {
    height: '100%',
    backgroundColor: Palette.forestGreen,
  },
  storageBigNum: {
    fontSize: 26,
    fontWeight: '800',
    color: Palette.forestGreen,
    marginBottom: 8,
  },
  storageSummarySub: {
    fontSize: Typography.fontSizes.xs,
    color: Palette.mutedText,
    marginTop: 8,
  },
  segmentBox: {
    flexDirection: 'row',
    marginHorizontal: Spacing.lg,
    marginBottom: Spacing.sm,
    backgroundColor: Palette.white,
    borderRadius: Spacing.cardRadius,
    padding: 4,
    borderWidth: 1,
    borderColor: Palette.border,
    gap: 6,
  },
  segmentPill: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    borderRadius: 10,
  },
  segmentPillActive: {
    backgroundColor: Palette.forestGreen,
  },
  segmentPillText: {
    fontSize: Typography.fontSizes.xs + 1,
    fontWeight: '700',
    color: Palette.forestGreen,
  },
  segmentPillTextActive: {
    color: Palette.white,
  },
  wifiCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: Palette.white,
    marginHorizontal: Spacing.lg,
    marginBottom: Spacing.sm,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm + 2,
    borderRadius: Spacing.cardRadius,
    borderWidth: 1,
    borderColor: Palette.border,
  },
  wifiTextWrap: {
    flex: 1,
  },
  wifiTitle: {
    fontSize: Typography.fontSizes.sm,
    fontWeight: '700',
    color: Palette.darkText,
  },
  wifiSub: {
    fontSize: Typography.fontSizes.xs,
    color: Palette.mutedText,
    marginTop: 2,
  },
  filterScroll: {
    maxHeight: 46,
    marginBottom: Spacing.sm,
  },
  filterRow: {
    paddingHorizontal: Spacing.lg,
    gap: Spacing.sm,
    alignItems: 'center',
  },
  filterChip: {
    paddingHorizontal: Spacing.md,
    paddingVertical: 7,
    borderRadius: Spacing.chipRadius,
    backgroundColor: Palette.white,
    borderWidth: 1,
    borderColor: Palette.border,
  },
  filterChipActive: {
    backgroundColor: Palette.forestGreen,
    borderColor: Palette.forestGreen,
  },
  filterChipText: {
    fontSize: Typography.fontSizes.xs + 1,
    color: Palette.darkText,
    fontWeight: '500',
  },
  filterChipTextActive: {
    color: Palette.white,
    fontWeight: '700',
  },
  scrollContent: {
    paddingHorizontal: Spacing.lg,
    paddingBottom: Spacing.xxxl + 40,
  },
  sectionBlock: {
    marginBottom: Spacing.md,
  },
  sectionHeading: {
    fontSize: Typography.fontSizes.base,
    fontWeight: Typography.fontWeights.bold,
    color: Palette.forestGreen,
    marginBottom: Spacing.sm,
  },
  downloadCard: {
    backgroundColor: Palette.white,
    borderRadius: Spacing.cardRadius,
    padding: Spacing.md,
    marginBottom: Spacing.md,
    borderWidth: 1,
    borderColor: Palette.border,
  },
  cardHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  iconCircle: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: Palette.forestGreen,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: Spacing.md,
  },
  metaWrap: {
    flex: 1,
    marginRight: Spacing.sm,
  },
  itemTitle: {
    fontSize: Typography.fontSizes.base,
    fontWeight: Typography.fontWeights.bold,
    color: Palette.darkText,
  },
  itemTeacher: {
    fontSize: Typography.fontSizes.xs,
    color: Palette.mutedText,
    marginTop: 2,
  },
  progressTrack: {
    height: 6,
    backgroundColor: '#E5E7EB',
    borderRadius: 3,
    overflow: 'hidden',
    marginTop: Spacing.sm,
  },
  progressFill: {
    height: '100%',
    backgroundColor: Palette.forestGreen,
  },
  errorText: {
    fontSize: Typography.fontSizes.xs,
    color: '#DC2626',
    marginTop: 6,
  },
  queueActionsRow: {
    flexDirection: 'row',
    gap: Spacing.sm,
    marginTop: Spacing.sm,
  },
  smallActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: Palette.creamMuted,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 7,
    borderRadius: 8,
  },
  smallActionText: {
    fontSize: Typography.fontSizes.xs,
    fontWeight: '700',
    color: Palette.forestGreen,
  },
  smallDangerBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#FEE2E2',
    paddingHorizontal: Spacing.sm,
    paddingVertical: 7,
    borderRadius: 8,
  },
  smallDangerText: {
    fontSize: Typography.fontSizes.xs,
    fontWeight: '700',
    color: '#DC2626',
  },
  deleteBtn: {
    padding: 6,
  },
  cardActionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: Spacing.sm,
    marginTop: Spacing.md,
    paddingTop: Spacing.sm,
    borderTopWidth: 1,
    borderTopColor: '#F3F4F6',
  },
  openBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#E8F5E9',
    paddingHorizontal: Spacing.md,
    paddingVertical: 8,
    borderRadius: Spacing.buttonRadius - 2,
  },
  openBtnText: {
    fontSize: Typography.fontSizes.xs,
    fontWeight: '700',
    color: Palette.forestGreen,
  },
  verifiedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  verifiedText: {
    fontSize: 10,
    fontWeight: '600',
    color: Palette.forestGreen,
  },
  noticeBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#E8F5E9',
    borderRadius: Spacing.cardRadius,
    padding: Spacing.md,
    marginVertical: Spacing.sm,
    borderWidth: 1,
    borderColor: '#C8E6C9',
  },
  noticeText: {
    flex: 1,
    fontSize: Typography.fontSizes.xs,
    color: Palette.forestGreen,
    lineHeight: 18,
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
    fontSize: Typography.fontSizes.lg,
    fontWeight: Typography.fontWeights.bold,
    color: Palette.forestGreen,
    marginBottom: Spacing.xs,
  },
  modalSub: {
    fontSize: Typography.fontSizes.xs + 1,
    color: Palette.mutedText,
    lineHeight: 18,
    marginBottom: Spacing.md,
  },
  modalTextArea: {
    borderWidth: 1,
    borderColor: Palette.border,
    borderRadius: Spacing.buttonRadius,
    padding: Spacing.md,
    fontSize: Typography.fontSizes.xs + 1,
    color: Palette.darkText,
    minHeight: 140,
    marginBottom: Spacing.sm,
  },
  modalBtns: {
    flexDirection: 'row',
    gap: Spacing.sm,
    marginTop: Spacing.sm,
  },
  modalBtn: {
    flex: 1,
  },
});
