import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';
import { Paths } from 'expo-file-system';

import { Button } from '@/components/Button';
import { EmptyView } from '@/components/StateViews';
import { Palette } from '@/constants/Colors';
import { SAMPLE_CATEGORIES } from '@/constants/sampleData';
import { Spacing, Typography } from '@/constants/Theme';
import { useNetwork } from '@/context/NetworkContext';
import { usePlayer } from '@/context/PlayerContext';
import { useLanguage } from '@/i18n/LanguageContext';
import { DownloadJobRecord, downloadQueueService } from '@/services/downloadQueueService';
import { localManifestService } from '@/services/localManifestService';
import { localMediaStorage } from '@/services/localMediaStorage';
import { preferencesService } from '@/services/preferencesService';
import { INITIAL_SYNC_STATE, paginateSyncItems, TelegramSyncState } from '@/services/telegramSyncCore';
import { telegramSyncService } from '@/services/telegramSyncService';
import { telegramLessonService } from '@/services/telegramLessonService';
import { telegramMediaService } from '@/services/telegramMediaService';
import { Silsila } from '@/types';
import { SavedTelegramLesson } from '@/types/telegramLesson';
import { OFFICIAL_TELEGRAM_URL, openOfficialTelegram, openTelegramPost } from '@/utils/openTelegram';

type MediaTypeFilter = 'all' | 'audio' | 'pdf';

function formatBytes(bytes?: number): string {
  if (!bytes || bytes <= 0) return '0 B';
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export default function TelegramSyncScreen() {
  const router = useRouter();
  const { t, language } = useLanguage();
  const { isOnline, isWifi } = useNetwork();
  const { playLocalAudioLesson } = usePlayer();

  const [syncState, setSyncState] = useState<TelegramSyncState>(INITIAL_SYNC_STATE);
  const [lessons, setLessons] = useState<SavedTelegramLesson[]>([]);
  const [silsilas, setSilsilas] = useState<Silsila[]>([]);
  const [jobs, setJobs] = useState<DownloadJobRecord[]>([]);
  const [wifiOnly, setWifiOnly] = useState<boolean>(true);
  const [storageUsedBytes, setStorageUsedBytes] = useState<number>(0);

  const [mediaFilter, setMediaFilter] = useState<MediaTypeFilter>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [seriesFilter, setSeriesFilter] = useState<string>('all');
  const [page, setPage] = useState<number>(1);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  const [isSyncing, setIsSyncing] = useState<boolean>(false);
  const [feedbackBanner, setFeedbackBanner] = useState<string | null>(null);

  const loadAll = useCallback(async () => {
    const [loadedSync, reconciled, loadedSilsilas, loadedJobs, prefs] = await Promise.all([
      telegramSyncService.loadSyncState(),
      telegramLessonService.reconcileMissingDownloads((l) =>
        telegramMediaService.hasVerifiedLessonFile(l)
      ),
      localManifestService.getSilsilas(),
      downloadQueueService.loadJobs(),
      preferencesService.getPreferences(),
    ]);

    setSyncState(loadedSync);
    setLessons(reconciled);
    setSilsilas(loadedSilsilas);
    setJobs(loadedJobs);
    setWifiOnly(prefs.wifiOnly);
    setStorageUsedBytes(localMediaStorage.getTotalLocalMediaBytes());
  }, []);

  useEffect(() => {
    const unsub = downloadQueueService.subscribe((updatedJobs) => {
      setJobs(updatedJobs);
      setStorageUsedBytes(localMediaStorage.getTotalLocalMediaBytes());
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

  const jobsByItemId = useMemo(() => {
    const map = new Map<string, DownloadJobRecord>();
    for (const j of jobs) {
      map.set(j.itemId, j);
    }
    return map;
  }, [jobs]);

  const filteredPosts = useMemo(() => {
    return lessons.filter((item) => {
      if (mediaFilter === 'audio' && item.resourceType !== 'audio') return false;
      if (
        mediaFilter === 'pdf' &&
        item.resourceType !== 'pdf' &&
        item.resourceType !== 'book'
      ) {
        return false;
      }
      if (categoryFilter !== 'all' && item.category !== categoryFilter) return false;
      if (seriesFilter !== 'all' && item.silsilaId !== seriesFilter) return false;
      return true;
    });
  }, [lessons, mediaFilter, categoryFilter, seriesFilter]);

  const paginated = useMemo(
    () => paginateSyncItems(filteredPosts, page, 15),
    [filteredPosts, page]
  );

  const failedJobsCount = jobs.filter(
    (j) => j.status === 'failed' || j.status === 'interrupted'
  ).length;

  const toggleWifiOnly = async (nextValue: boolean) => {
    setWifiOnly(nextValue);
    await downloadQueueService.setWifiOnly(nextValue);
    await loadAll();
  };

  const handleSyncNow = async () => {
    setIsSyncing(true);
    try {
      const nextState = await telegramSyncService.syncOfficialChannel({
        isOnline,
        isWifi,
      });
      setSyncState(nextState);
      await loadAll();
      setFeedbackBanner(nextState.lastSyncMessage);
    } finally {
      setIsSyncing(false);
    }
  };

  const handleImportExportFile = async () => {
    setIsSyncing(true);
    try {
      const res = await telegramSyncService.importTelegramExportFile();
      if (res.canceled) return;
      if (res.error) {
        Alert.alert(t('errorTitle'), res.error);
        return;
      }
      await loadAll();
      setFeedbackBanner(
        `Imported ${res.importedSilsilas} series and ${res.importedLessons} posts from @UstazAbuzarhassenAbutolha.`
      );
    } finally {
      setIsSyncing(false);
    }
  };

  const toggleSelectPost = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleDownloadSelected = async () => {
    const selectedItems = lessons.filter((l) => selectedIds.has(l.id));
    if (selectedItems.length === 0) {
      Alert.alert(t('telegramSyncTitle'), 'Select one or more discovered posts first.');
      return;
    }
    const summary = await telegramSyncService.downloadBatch(selectedItems);
    setSelectedIds(new Set());
    await loadAll();
    Alert.alert(
      t('queueTitle'),
      `Queued: ${summary.queuedCount}\nPaused for Wi-Fi: ${summary.pausedForWifiCount}\nAlready offline: ${summary.alreadyDownloadedCount}\nNo direct HTTPS file URL (Telegram post link only): ${summary.skippedNoUrlCount}`
    );
  };

  const handleDownloadSeries = async () => {
    const targetItems =
      seriesFilter !== 'all'
        ? lessons.filter((l) => l.silsilaId === seriesFilter)
        : filteredPosts;
    if (targetItems.length === 0) return;

    const summary = await telegramSyncService.downloadBatch(targetItems);
    await loadAll();
    Alert.alert(
      t('downloadSeriesBtn'),
      `Queued: ${summary.queuedCount}\nPaused for Wi-Fi: ${summary.pausedForWifiCount}\nAlready offline: ${summary.alreadyDownloadedCount}\nNo direct HTTPS URL: ${summary.skippedNoUrlCount}`
    );
  };

  const handleRetryFailed = async () => {
    const retried = await downloadQueueService.retryAllFailed();
    await loadAll();
    setFeedbackBanner(
      retried > 0
        ? `Retried ${retried} failed/interrupted download(s).`
        : 'No failed downloads to retry.'
    );
  };

  const handleOpenItemOffline = async (item: SavedTelegramLesson) => {
    if (item.downloadStatus !== 'downloaded') {
      await openTelegramPost(item.telegramUrl);
      return;
    }
    if (item.resourceType === 'audio') {
      const verified = await telegramMediaService.verifyLessonMedia(item);
      if (!verified.exists || !verified.uri) {
        await loadAll();
        Alert.alert(t('notDownloadedBadge'), 'Audio file is missing from local storage.');
        return;
      }
      await playLocalAudioLesson(item, verified.uri);
      return;
    }
    if (item.resourceType === 'pdf' || item.resourceType === 'book') {
      const res = await telegramMediaService.openLocalPdf(item);
      if (!res.success) {
        Alert.alert(t('errorTitle'), res.error || 'Could not open PDF.');
      }
      return;
    }
    await openTelegramPost(item.telegramUrl);
  };

  const connectionLabel = !isOnline
    ? t('offlineBadge')
    : isWifi
    ? t('wifiConnectedBadge')
    : wifiOnly
    ? t('cellularPausedBadge')
    : 'Mobile Data Active';

  const connectionBg = !isOnline
    ? '#FEE2E2'
    : isWifi
    ? '#DCFCE7'
    : wifiOnly
    ? '#FEF3C7'
    : '#E0F2FE';

  const connectionFg = !isOnline
    ? '#991B1B'
    : isWifi
    ? '#166534'
    : wifiOnly
    ? '#92400E'
    : '#0369A1';

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar style="dark" />
      <View style={styles.topBar}>
        <TouchableOpacity
          onPress={() => router.back()}
          style={styles.backBtn}
          accessibilityRole="button"
          accessibilityLabel="Back"
        >
          <Ionicons name="arrow-back" size={22} color={Palette.forestGreen} />
        </TouchableOpacity>
        <Text style={styles.topTitle}>{t('telegramSyncTitle')}</Text>
        <TouchableOpacity
          onPress={handleSyncNow}
          disabled={isSyncing}
          style={styles.refreshCircleBtn}
          accessibilityRole="button"
          accessibilityLabel={t('syncNowBtn')}
        >
          {isSyncing ? (
            <ActivityIndicator size="small" color={Palette.forestGreen} />
          ) : (
            <Ionicons name="refresh" size={20} color={Palette.forestGreen} />
          )}
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* Official Channel & Connection Card */}
        <View style={styles.channelCard}>
          <View style={styles.channelHeaderRow}>
            <View style={styles.channelIcon}>
              <Ionicons name="paper-plane" size={22} color={Palette.white} />
            </View>
            <View style={styles.channelMeta}>
              <Text style={styles.channelName} numberOfLines={1}>
                {syncState.channelTitle || '@UstazAbuzarhassenAbutolha'}
              </Text>
              <Text style={styles.channelUrl}>{OFFICIAL_TELEGRAM_URL}</Text>
            </View>
            <View style={[styles.connBadge, { backgroundColor: connectionBg }]}>
              <Text style={[styles.connBadgeText, { color: connectionFg }]}>
                {connectionLabel}
              </Text>
            </View>
          </View>

          <Text style={styles.syncStatusText}>
            {feedbackBanner || syncState.lastSyncMessage}
          </Text>

          {syncState.lastSyncAt && (
            <Text style={styles.syncTimestamp}>
              Last checked: {new Date(syncState.lastSyncAt).toLocaleString()} • Cursor ID:{' '}
              {syncState.lastSyncedMessageId}
            </Text>
          )}

          <View style={styles.syncBtnRow}>
            <Button
              title={t('syncNowBtn')}
              icon="sync-outline"
              variant="primary"
              loading={isSyncing}
              onPress={handleSyncNow}
              style={styles.syncBtn}
            />
            <Button
              title="result.json"
              icon="document-attach-outline"
              variant="outline"
              onPress={handleImportExportFile}
              style={styles.syncBtn}
            />
          </View>

          <TouchableOpacity onPress={openOfficialTelegram} style={styles.openChannelLink}>
            <Ionicons name="open-outline" size={15} color="#0369A1" />
            <Text style={styles.openChannelLinkText}>{t('openChannelBtn')}</Text>
          </TouchableOpacity>
        </View>

        {/* Wi-Fi Only & Storage Card */}
        <View style={styles.policyCard}>
          <View style={styles.wifiRow}>
            <View style={styles.wifiTextWrap}>
              <Text style={styles.wifiLabel}>{t('wifiOnlyLabel')}</Text>
              <Text style={styles.wifiSub}>{t('wifiOnlySub')}</Text>
            </View>
            <Switch
              value={wifiOnly}
              onValueChange={toggleWifiOnly}
              trackColor={{ false: '#D1D5DB', true: '#86EFAC' }}
              thumbColor={wifiOnly ? Palette.forestGreen : '#F9FAFB'}
              accessibilityLabel={t('wifiOnlyLabel')}
            />
          </View>

          <View style={styles.divider} />

          <View style={styles.storageRow}>
            <Text style={styles.storageText}>
              {t('storageUsed')}:{' '}
              <Text style={styles.storageBold}>{formatBytes(storageUsedBytes)}</Text>
            </Text>
            <Text style={styles.storageText}>
              {t('freeSpace')}: <Text style={styles.storageBold}>{availableGb} GB</Text>
            </Text>
          </View>
        </View>

        {/* Batch Actions Row */}
        <View style={styles.batchRow}>
          <TouchableOpacity
            onPress={handleDownloadSelected}
            style={styles.batchBtnPrimary}
            accessibilityRole="button"
          >
            <Ionicons name="cloud-download-outline" size={16} color={Palette.white} />
            <Text style={styles.batchBtnPrimaryText}>
              {t('downloadSelectedBtn')} ({selectedIds.size})
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={handleDownloadSeries}
            style={styles.batchBtnSecondary}
            accessibilityRole="button"
          >
            <Ionicons name="albums-outline" size={16} color={Palette.forestGreen} />
            <Text style={styles.batchBtnSecondaryText}>{t('downloadSeriesBtn')}</Text>
          </TouchableOpacity>

          {failedJobsCount > 0 && (
            <TouchableOpacity
              onPress={handleRetryFailed}
              style={styles.batchBtnWarn}
              accessibilityRole="button"
            >
              <Ionicons name="refresh" size={15} color="#92400E" />
              <Text style={styles.batchBtnWarnText}>
                {t('retryFailedBtn')} ({failedJobsCount})
              </Text>
            </TouchableOpacity>
          )}
        </View>

        {/* Audio / PDF / All Filter */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chipRow}
          style={styles.chipScroll}
        >
          {(
            [
              { key: 'all', label: `${t('filterAll')} (${lessons.length})` },
              { key: 'audio', label: t('filterAudio') },
              { key: 'pdf', label: t('filterPdf') },
            ] as { key: MediaTypeFilter; label: string }[]
          ).map((f) => (
            <TouchableOpacity
              key={f.key}
              onPress={() => {
                setMediaFilter(f.key);
                setPage(1);
              }}
              style={[styles.filterChip, mediaFilter === f.key && styles.filterChipActive]}
            >
              <Text
                style={[
                  styles.filterChipText,
                  mediaFilter === f.key && styles.filterChipTextActive,
                ]}
              >
                {f.label}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>

        {/* Category Filter */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chipRow}
          style={styles.chipScroll}
        >
          <TouchableOpacity
            onPress={() => {
              setCategoryFilter('all');
              setPage(1);
            }}
            style={[styles.filterChip, categoryFilter === 'all' && styles.filterChipActive]}
          >
            <Text
              style={[
                styles.filterChipText,
                categoryFilter === 'all' && styles.filterChipTextActive,
              ]}
            >
              {t('allCategories')}
            </Text>
          </TouchableOpacity>
          {SAMPLE_CATEGORIES.map((cat) => {
            const label =
              language === 'ar'
                ? cat.titleAr
                : language === 'am'
                ? cat.titleAm
                : cat.titleEn;
            const active = categoryFilter === cat.key;
            return (
              <TouchableOpacity
                key={cat.key}
                onPress={() => {
                  setCategoryFilter(cat.key);
                  setPage(1);
                }}
                style={[styles.filterChip, active && styles.filterChipActive]}
              >
                <Text
                  style={[
                    styles.filterChipText,
                    active && styles.filterChipTextActive,
                  ]}
                >
                  {label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        {/* Series Filter */}
        {silsilas.length > 0 && (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.chipRow}
            style={styles.chipScroll}
          >
            <TouchableOpacity
              onPress={() => {
                setSeriesFilter('all');
                setPage(1);
              }}
              style={[styles.filterChip, seriesFilter === 'all' && styles.filterChipActive]}
            >
              <Text
                style={[
                  styles.filterChipText,
                  seriesFilter === 'all' && styles.filterChipTextActive,
                ]}
              >
                All {t('silsilasTab')}
              </Text>
            </TouchableOpacity>
            {silsilas.map((s) => {
              const active = seriesFilter === s.id;
              const sTitle =
                language === 'ar' ? s.titleAr : language === 'am' ? s.titleAm : s.titleEn;
              return (
                <TouchableOpacity
                  key={s.id}
                  onPress={() => {
                    setSeriesFilter(s.id);
                    setPage(1);
                  }}
                  style={[styles.filterChip, active && styles.filterChipActive]}
                >
                  <Text
                    style={[
                      styles.filterChipText,
                      active && styles.filterChipTextActive,
                    ]}
                  >
                    {sTitle}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        )}

        {/* Discovered Posts List */}
        {paginated.items.length === 0 ? (
          <EmptyView
            icon="sync-outline"
            title={t('telegramEmptyTitle')}
            subtitle="Import your Telegram Desktop result.json export or add verified posts from https://t.me/UstazAbuzarhassenAbutolha."
            actionTitle="Import result.json"
            onAction={handleImportExportFile}
          />
        ) : (
          paginated.items.map((item) => {
            const job = jobsByItemId.get(item.id);
            const isDownloaded = item.downloadStatus === 'downloaded';
            const isSelected = selectedIds.has(item.id);
            const pct =
              job && job.totalBytes > 0
                ? Math.round((job.downloadedBytes / job.totalBytes) * 100)
                : 0;

            return (
              <View key={item.id} style={styles.postCard}>
                <View style={styles.postTopRow}>
                  <TouchableOpacity
                    onPress={() => toggleSelectPost(item.id)}
                    style={[styles.checkbox, isSelected && styles.checkboxSelected]}
                    accessibilityRole="checkbox"
                    accessibilityState={{ checked: isSelected }}
                  >
                    {isSelected && (
                      <Ionicons name="checkmark" size={14} color={Palette.white} />
                    )}
                  </TouchableOpacity>

                  <TouchableOpacity
                    onPress={() => handleOpenItemOffline(item)}
                    style={styles.postMeta}
                  >
                    <Text style={styles.postTitle} numberOfLines={2}>
                      {item.title}
                    </Text>
                    <Text style={styles.postSub}>
                      {item.teacherName || '@UstazAbuzarhassenAbutolha'} •{' '}
                      {isDownloaded
                        ? `${t('downloadedBadge')}${
                            item.fileSizeBytes
                              ? ` (${formatBytes(item.fileSizeBytes)})`
                              : ''
                          }`
                        : t('notDownloadedBadge')}
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    onPress={() => openTelegramPost(item.telegramUrl)}
                    style={styles.postTgBtn}
                    accessibilityLabel={t('viewOriginalTelegramPost')}
                  >
                    <Ionicons name="paper-plane-outline" size={16} color="#0369A1" />
                  </TouchableOpacity>
                </View>

                {job && job.status !== 'completed' && (
                  <View style={styles.jobBox}>
                    <Text style={styles.jobStatusLine}>
                      {job.status.toUpperCase()} • {formatBytes(job.downloadedBytes)}
                      {job.totalBytes > 0 ? ` / ${formatBytes(job.totalBytes)} (${pct}%)` : ''}
                    </Text>
                    {job.status === 'downloading' && (
                      <View style={styles.progressTrack}>
                        <View
                          style={[styles.progressFill, { width: `${Math.max(8, pct)}%` }]}
                        />
                      </View>
                    )}
                    {job.errorMessage && (
                      <Text style={styles.jobErrorText}>{job.errorMessage}</Text>
                    )}
                    <View style={styles.jobActions}>
                      {job.status === 'downloading' && (
                        <TouchableOpacity
                          onPress={() => downloadQueueService.pauseJob(job.id, 'user')}
                          style={styles.jobBtn}
                        >
                          <Text style={styles.jobBtnText}>{t('pauseDownload')}</Text>
                        </TouchableOpacity>
                      )}
                      {(job.status === 'paused' ||
                        job.status === 'interrupted' ||
                        job.status === 'failed') && (
                        <TouchableOpacity
                          onPress={() => downloadQueueService.resumeOrRetryJob(job.id)}
                          style={styles.jobBtn}
                        >
                          <Text style={styles.jobBtnText}>
                            {job.status === 'failed'
                              ? t('retryDownloadBtn')
                              : t('resumeDownload')}
                          </Text>
                        </TouchableOpacity>
                      )}
                      <TouchableOpacity
                        onPress={() => downloadQueueService.cancelJob(job.id)}
                        style={styles.jobCancelBtn}
                      >
                        <Text style={styles.jobCancelText}>{t('cancelDownloadBtn')}</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                )}
              </View>
            );
          })
        )}

        {paginated.hasMore && (
          <Button
            title={`${t('loadMoreBtn')} (${paginated.items.length}/${paginated.totalItems})`}
            variant="secondary"
            onPress={() => setPage((p) => p + 1)}
            style={styles.loadMoreBtn}
          />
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
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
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
  topTitle: {
    flex: 1,
    fontSize: Typography.fontSizes.lg,
    fontWeight: Typography.fontWeights.bold,
    color: Palette.forestGreen,
  },
  refreshCircleBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: Palette.lightGreen,
    borderWidth: 1,
    borderColor: '#C8E6C9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  scrollContent: {
    paddingHorizontal: Spacing.lg,
    paddingBottom: Spacing.xxxl + 40,
  },
  channelCard: {
    backgroundColor: Palette.white,
    borderRadius: 16,
    padding: Spacing.md,
    borderWidth: 1,
    borderColor: Palette.border,
    marginBottom: Spacing.md,
  },
  channelHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  channelIcon: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: '#0088CC',
    alignItems: 'center',
    justifyContent: 'center',
  },
  channelMeta: {
    flex: 1,
  },
  channelName: {
    fontSize: Typography.fontSizes.base,
    fontWeight: Typography.fontWeights.bold,
    color: Palette.darkText,
  },
  channelUrl: {
    fontSize: Typography.fontSizes.xs,
    color: Palette.mutedText,
  },
  connBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
  },
  connBadgeText: {
    fontSize: 11,
    fontWeight: Typography.fontWeights.bold,
  },
  syncStatusText: {
    fontSize: Typography.fontSizes.xs + 1,
    color: Palette.darkText,
    lineHeight: 18,
    marginTop: Spacing.sm,
  },
  syncTimestamp: {
    fontSize: 11,
    color: Palette.mutedText,
    marginTop: 4,
  },
  syncBtnRow: {
    flexDirection: 'row',
    gap: Spacing.sm,
    marginTop: Spacing.md,
  },
  syncBtn: {
    flex: 1,
  },
  openChannelLink: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    marginTop: Spacing.sm,
    paddingVertical: 4,
  },
  openChannelLinkText: {
    fontSize: Typography.fontSizes.xs,
    fontWeight: Typography.fontWeights.semibold,
    color: '#0369A1',
  },
  policyCard: {
    backgroundColor: Palette.white,
    borderRadius: 16,
    padding: Spacing.md,
    borderWidth: 1,
    borderColor: Palette.border,
    marginBottom: Spacing.md,
  },
  wifiRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.md,
  },
  wifiTextWrap: {
    flex: 1,
  },
  wifiLabel: {
    fontSize: Typography.fontSizes.sm + 1,
    fontWeight: Typography.fontWeights.bold,
    color: Palette.darkText,
  },
  wifiSub: {
    fontSize: Typography.fontSizes.xs,
    color: Palette.mutedText,
    marginTop: 2,
  },
  divider: {
    height: 1,
    backgroundColor: '#F3F4F6',
    marginVertical: Spacing.sm,
  },
  storageRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  storageText: {
    fontSize: Typography.fontSizes.xs,
    color: Palette.mutedText,
  },
  storageBold: {
    fontWeight: Typography.fontWeights.bold,
    color: Palette.forestGreen,
  },
  batchRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.xs + 2,
    marginBottom: Spacing.md,
  },
  batchBtnPrimary: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: Palette.forestGreen,
    paddingHorizontal: Spacing.md,
    paddingVertical: 9,
    borderRadius: Spacing.buttonRadius,
  },
  batchBtnPrimaryText: {
    color: Palette.white,
    fontSize: Typography.fontSizes.xs,
    fontWeight: Typography.fontWeights.bold,
  },
  batchBtnSecondary: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: Palette.lightGreen,
    borderWidth: 1,
    borderColor: '#C8E6C9',
    paddingHorizontal: Spacing.md,
    paddingVertical: 9,
    borderRadius: Spacing.buttonRadius,
  },
  batchBtnSecondaryText: {
    color: Palette.forestGreen,
    fontSize: Typography.fontSizes.xs,
    fontWeight: Typography.fontWeights.bold,
  },
  batchBtnWarn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#FEF3C7',
    borderWidth: 1,
    borderColor: '#FDE68A',
    paddingHorizontal: Spacing.md,
    paddingVertical: 9,
    borderRadius: Spacing.buttonRadius,
  },
  batchBtnWarnText: {
    color: '#92400E',
    fontSize: Typography.fontSizes.xs,
    fontWeight: Typography.fontWeights.bold,
  },
  chipScroll: {
    marginBottom: Spacing.sm,
    flexGrow: 0,
  },
  chipRow: {
    gap: 6,
  },
  filterChip: {
    backgroundColor: Palette.white,
    borderWidth: 1,
    borderColor: Palette.border,
    borderRadius: 18,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  filterChipActive: {
    backgroundColor: Palette.forestGreen,
    borderColor: Palette.forestGreen,
  },
  filterChipText: {
    fontSize: Typography.fontSizes.xs,
    color: Palette.darkText,
    fontWeight: Typography.fontWeights.semibold,
  },
  filterChipTextActive: {
    color: Palette.white,
  },
  postCard: {
    backgroundColor: Palette.white,
    borderRadius: 14,
    padding: Spacing.md,
    borderWidth: 1,
    borderColor: Palette.border,
    marginBottom: Spacing.sm,
  },
  postTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  checkbox: {
    width: 22,
    height: 22,
    borderRadius: 6,
    borderWidth: 1.5,
    borderColor: Palette.forestGreen,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkboxSelected: {
    backgroundColor: Palette.forestGreen,
  },
  postMeta: {
    flex: 1,
  },
  postTitle: {
    fontSize: Typography.fontSizes.sm + 1,
    fontWeight: Typography.fontWeights.bold,
    color: Palette.darkText,
  },
  postSub: {
    fontSize: Typography.fontSizes.xs,
    color: Palette.mutedText,
    marginTop: 2,
  },
  postTgBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: '#E0F2FE',
    alignItems: 'center',
    justifyContent: 'center',
  },
  jobBox: {
    marginTop: Spacing.sm,
    paddingTop: Spacing.sm,
    borderTopWidth: 1,
    borderTopColor: '#F3F4F6',
  },
  jobStatusLine: {
    fontSize: Typography.fontSizes.xs,
    fontWeight: Typography.fontWeights.semibold,
    color: Palette.forestGreen,
  },
  progressTrack: {
    width: '100%',
    height: 5,
    backgroundColor: '#E5E7EB',
    borderRadius: 3,
    marginTop: 5,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    backgroundColor: Palette.forestGreen,
  },
  jobErrorText: {
    fontSize: 11,
    color: '#B45309',
    marginTop: 4,
  },
  jobActions: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 6,
  },
  jobBtn: {
    backgroundColor: Palette.lightGreen,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
  },
  jobBtnText: {
    fontSize: 11,
    fontWeight: Typography.fontWeights.bold,
    color: Palette.forestGreen,
  },
  jobCancelBtn: {
    backgroundColor: '#FEE2E2',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
  },
  jobCancelText: {
    fontSize: 11,
    fontWeight: Typography.fontWeights.bold,
    color: '#DC2626',
  },
  loadMoreBtn: {
    marginTop: Spacing.md,
  },
});
