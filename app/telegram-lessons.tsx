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
import { useFocusEffect, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';

import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { ScholarBannerCard } from '@/components/ScholarBannerCard';
import { SearchInput } from '@/components/SearchInput';
import { EmptyView, ErrorView, LoadingView } from '@/components/StateViews';
import { TelegramLessonModal } from '@/components/TelegramLessonModal';
import { Palette } from '@/constants/Colors';
import { SAMPLE_CATEGORIES } from '@/constants/sampleData';
import { Spacing, Typography } from '@/constants/Theme';
import { useBookmarks } from '@/context/BookmarkContext';
import { useNetwork } from '@/context/NetworkContext';
import { usePlayer } from '@/context/PlayerContext';
import { useLanguage } from '@/i18n/LanguageContext';
import { localManifestService } from '@/services/localManifestService';
import {
  filterTelegramLessons,
  telegramLessonService,
} from '@/services/telegramLessonService';
import { telegramMediaService } from '@/services/telegramMediaService';
import { Silsila } from '@/types';
import {
  CreateTelegramLessonInput,
  SavedTelegramLesson,
  TelegramLessonCategory,
  TelegramLessonResourceType,
} from '@/types/telegramLesson';
import { OFFICIAL_TELEGRAM_URL, openOfficialTelegram, openTelegramPost } from '@/utils/openTelegram';

function formatBytes(bytes?: number): string {
  if (!bytes || bytes <= 0) return '';
  if (bytes < 1024 * 1024) {
    return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function formatSavedDate(isoDate: string): string {
  try {
    const parsed = new Date(isoDate);
    if (Number.isNaN(parsed.getTime())) return isoDate;
    return parsed.toLocaleDateString(undefined, {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  } catch {
    return isoDate;
  }
}

export default function TelegramLessonsScreen() {
  const router = useRouter();
  const { t, language } = useLanguage();
  const { isOnline } = useNetwork();
  const { isBookmarked, toggleBookmark } = useBookmarks();
  const { currentLesson, isPlaying, playLocalAudioLesson } = usePlayer();

  const [lessons, setLessons] = useState<SavedTelegramLesson[]>([]);
  const [silsilas, setSilsilas] = useState<Silsila[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [modalVisible, setModalVisible] = useState<boolean>(false);
  const [editingLesson, setEditingLesson] = useState<SavedTelegramLesson | null>(null);
  const [actionFeedback, setActionFeedback] = useState<string | null>(null);

  const showFeedback = (msg: string) => {
    setActionFeedback(msg);
    setTimeout(() => setActionFeedback(null), 3500);
  };

  const loadLessons = useCallback(async () => {
    setIsLoading(true);
    setLoadError(null);
    try {
      const [reconciled, loadedSilsilas] = await Promise.all([
        telegramLessonService.reconcileMissingDownloads((lesson) =>
          telegramMediaService.hasVerifiedLessonFile(lesson)
        ),
        localManifestService.getSilsilas(),
      ]);
      setLessons(reconciled);
      setSilsilas(loadedSilsilas);
      await localManifestService.syncManifestWithSavedLessons(reconciled);
    } catch (err: any) {
      setLoadError(err?.message || t('telegramLoadErrorSub'));
    } finally {
      setIsLoading(false);
    }
  }, [t]);

  useFocusEffect(
    useCallback(() => {
      loadLessons();
    }, [loadLessons])
  );

  const discoveredTeachers = useMemo(() => {
    const set = new Set<string>();
    for (const l of lessons) {
      if (l.teacherName?.trim()) set.add(l.teacherName.trim());
    }
    for (const s of silsilas) {
      if (s.teacherName?.trim()) set.add(s.teacherName.trim());
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [lessons, silsilas]);

  const filteredLessons = useMemo(
    () =>
      filterTelegramLessons(lessons, {
        query: searchQuery,
        category: selectedCategory,
      }),
    [lessons, searchQuery, selectedCategory]
  );

  const getCategoryLabel = (key: TelegramLessonCategory): string => {
    if (key === 'other') return t('categoryOther');
    const found = SAMPLE_CATEGORIES.find((c) => c.key === key);
    if (!found) return key;
    return language === 'ar'
      ? found.titleAr
      : language === 'am'
      ? found.titleAm
      : found.titleEn;
  };

  const getResourceTypeLabel = (type: TelegramLessonResourceType): string => {
    switch (type) {
      case 'audio':
        return t('resourceAudio');
      case 'pdf':
        return t('resourcePdf');
      case 'book':
        return t('kitabPdfBtn');
      case 'other':
        return t('resourceOther');
      case 'telegram_post':
      default:
        return t('resourceTelegramPost');
    }
  };

  const getResourceTypeIcon = (
    type: TelegramLessonResourceType
  ): keyof typeof Ionicons.glyphMap => {
    switch (type) {
      case 'audio':
        return 'headset-outline';
      case 'pdf':
      case 'book':
        return 'document-text-outline';
      case 'other':
        return 'folder-outline';
      case 'telegram_post':
      default:
        return 'paper-plane-outline';
    }
  };

  const handleOpenAdd = () => {
    setEditingLesson(null);
    setModalVisible(true);
  };

  const handleOpenEdit = (lesson: SavedTelegramLesson) => {
    setEditingLesson(lesson);
    setModalVisible(true);
  };

  const handleSaveSubmit = async (
    payload: CreateTelegramLessonInput,
    editingId?: string
  ) => {
    if (editingId) {
      const prev = lessons.find((l) => l.id === editingId);
      const updated = await telegramLessonService.updateLesson(editingId, payload);
      if (prev && prev.mediaUrl !== updated.mediaUrl) {
        await telegramMediaService.deleteLessonFile(prev);
      }
      const nextList = lessons.map((l) => (l.id === editingId ? updated : l));
      setLessons(nextList);
      await localManifestService.syncManifestWithSavedLessons(nextList);
      showFeedback(t('updateLessonBtn'));
    } else {
      const created = await telegramLessonService.saveLesson(payload);
      const nextList = [created, ...lessons];
      setLessons(nextList);
      await localManifestService.syncManifestWithSavedLessons(nextList);
      showFeedback(t('saveLessonBtn'));
    }
  };

  const handleDeleteLesson = (lesson: SavedTelegramLesson) => {
    if (isPlaying && currentLesson?.id === lesson.id) {
      Alert.alert(
        t('errorTitle'),
        'This lesson is currently playing. Pause or close the player before deleting it.'
      );
      return;
    }

    Alert.alert(t('deleteLessonConfirmTitle'), t('deleteLessonConfirmMsg'), [
      { text: t('cancelBtn'), style: 'cancel' },
      {
        text: t('deleteLessonBtn'),
        style: 'destructive',
        onPress: async () => {
          telegramMediaService.cancelDownload(lesson.id);
          await telegramMediaService.deleteLessonFile(lesson);
          await telegramLessonService.deleteLesson(lesson.id);
          const nextList = lessons.filter((item) => item.id !== lesson.id);
          setLessons(nextList);
          await localManifestService.syncManifestWithSavedLessons(nextList);
        },
      },
    ]);
  };

  const handleOpenTelegramLink = async (url: string) => {
    const res = await openTelegramPost(url);
    if (!res.success) {
      Alert.alert(t('errorTitle'), res.error || 'Could not open Telegram link.');
    }
  };

  const handleDownloadOffline = async (lesson: SavedTelegramLesson) => {
    setLessons((curr) =>
      curr.map((item) =>
        item.id === lesson.id
          ? {
              ...item,
              downloadStatus: 'downloading',
              downloadProgress: 0,
              downloadError: undefined,
            }
          : item
      )
    );

    const res = await telegramMediaService.downloadLessonFile(lesson, (ratio) => {
      setLessons((curr) =>
        curr.map((item) =>
          item.id === lesson.id ? { ...item, downloadProgress: ratio } : item
        )
      );
    });

    if (res.success && res.relativePath && res.filename) {
      const updated = await telegramLessonService.updateDownloadState(lesson.id, {
        downloadStatus: 'downloaded',
        downloadProgress: 1,
        localAudioRelativePath:
          lesson.resourceType === 'audio' ? res.relativePath : undefined,
        localPdfRelativePath:
          lesson.resourceType !== 'audio' ? res.relativePath : undefined,
        localFilename: res.filename,
        fileSizeBytes: res.sizeBytes,
        downloadError: undefined,
        downloadedAt: new Date().toISOString(),
      });
      if (updated) {
        const nextList = lessons.map((item) => (item.id === lesson.id ? updated : item));
        setLessons(nextList);
        await localManifestService.syncManifestWithSavedLessons(nextList);
      }
    } else {
      const updated = await telegramLessonService.updateDownloadState(lesson.id, {
        downloadStatus: 'failed',
        downloadProgress: 0,
        downloadError: res.error || t('downloadFailedLabel'),
      });
      if (updated) {
        setLessons((curr) => curr.map((item) => (item.id === lesson.id ? updated : item)));
      }
    }
  };

  const handleRemoveDownload = (lesson: SavedTelegramLesson) => {
    if (isPlaying && currentLesson?.id === lesson.id) {
      Alert.alert(
        t('errorTitle'),
        'Pause or close the audio player before removing this file.'
      );
      return;
    }

    Alert.alert(t('removeDownloadConfirmTitle'), t('removeDownloadConfirmMsg'), [
      { text: t('cancelBtn'), style: 'cancel' },
      {
        text: t('removeDownloadBtn'),
        style: 'destructive',
        onPress: async () => {
          await telegramMediaService.deleteLessonFile(lesson);
          const updated = await telegramLessonService.updateDownloadState(lesson.id, {
            downloadStatus: 'none',
            downloadProgress: 0,
            localAudioRelativePath: undefined,
            localPdfRelativePath: undefined,
            localFilename: undefined,
            fileSizeBytes: undefined,
            downloadError: undefined,
            downloadedAt: undefined,
          });
          if (updated) {
            const nextList = lessons.map((item) => (item.id === lesson.id ? updated : item));
            setLessons(nextList);
            await localManifestService.syncManifestWithSavedLessons(nextList);
          }
        },
      },
    ]);
  };

  const handlePlayOfflineAudio = async (lesson: SavedTelegramLesson) => {
    const verification = await telegramMediaService.verifyLessonMedia(lesson);
    if (!verification.exists || !verification.uri) {
      const reset = await telegramLessonService.updateDownloadState(lesson.id, {
        downloadStatus: 'none',
        downloadProgress: 0,
        localAudioRelativePath: undefined,
        localFilename: undefined,
        fileSizeBytes: undefined,
        downloadError: 'Downloaded audio file is missing. Please re-import or download again.',
      });
      if (reset) {
        setLessons((curr) => curr.map((item) => (item.id === lesson.id ? reset : item)));
      }
      Alert.alert(t('notDownloadedBadge'), 'Downloaded audio file is missing.');
      return;
    }

    await playLocalAudioLesson(lesson, verification.uri);
  };

  const handleOpenOfflinePdf = async (lesson: SavedTelegramLesson) => {
    const res = await telegramMediaService.openLocalPdf(lesson);
    if (!res.success) {
      await loadLessons();
      Alert.alert(t('notDownloadedBadge'), res.error || 'Could not open PDF.');
    }
  };

  const filterCategories: { key: string; label: string }[] = [
    { key: 'all', label: t('allCategories') },
    ...SAMPLE_CATEGORIES.map((c) => ({
      key: c.key,
      label:
        language === 'ar' ? c.titleAr : language === 'am' ? c.titleAm : c.titleEn,
    })),
    { key: 'other', label: t('categoryOther') },
  ];

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar style="dark" />
      <View style={styles.container}>
        <View style={styles.navBar}>
          <TouchableOpacity
            onPress={() => router.back()}
            style={styles.backBtn}
            accessibilityRole="button"
            accessibilityLabel="Back"
          >
            <Ionicons name="arrow-back" size={22} color={Palette.darkText} />
          </TouchableOpacity>

          <View style={styles.navTitleWrap}>
            <Text style={styles.headerTitle} numberOfLines={1}>
              {t('telegramLessonsTitle')}
            </Text>
            <Text style={styles.headerSubtitle} numberOfLines={1}>
              {t('telegramLessonsSub')}
            </Text>
          </View>

          <TouchableOpacity
            onPress={handleOpenAdd}
            style={styles.addHeaderBtn}
            accessibilityRole="button"
            accessibilityLabel={t('addTelegramLesson')}
          >
            <Ionicons name="add" size={20} color={Palette.white} />
            <Text style={styles.addHeaderBtnText}>{t('addTelegramLesson')}</Text>
          </TouchableOpacity>
        </View>

        {/* Official Channel Strip */}
        <View style={styles.channelStrip}>
          <View style={styles.channelInfo}>
            <View style={styles.channelIconCircle}>
              <Ionicons name="paper-plane" size={18} color={Palette.white} />
            </View>
            <View style={styles.channelTextWrap}>
              <Text style={styles.channelTitle} numberOfLines={1}>
                {OFFICIAL_TELEGRAM_URL}
              </Text>
              <Text style={styles.channelSub} numberOfLines={2}>
                {t('localOnlyStatus')}
              </Text>
              {!isOnline && (
                <View style={styles.offlineChip}>
                  <Ionicons name="cloud-offline-outline" size={12} color={Palette.forestGreen} />
                  <Text style={styles.offlineChipText}>Offline</Text>
                </View>
              )}
            </View>
          </View>
          <TouchableOpacity
            onPress={openOfficialTelegram}
            style={styles.openChannelBtn}
            accessibilityRole="button"
            accessibilityLabel={t('openChannelBtn')}
          >
            <Text style={styles.openChannelBtnText}>{t('openChannelBtn')}</Text>
            <Ionicons name="open-outline" size={14} color={Palette.forestGreen} />
          </TouchableOpacity>
        </View>

        <ScholarBannerCard compact lessonCount={lessons.length} />

        {actionFeedback && (
          <View style={styles.feedbackBar}>
            <Ionicons name="checkmark-circle" size={16} color={Palette.white} />
            <Text style={styles.feedbackBarText}>{actionFeedback}</Text>
          </View>
        )}

        <View style={styles.controlsWrap}>
          <SearchInput
            value={searchQuery}
            onChangeText={setSearchQuery}
            placeholder={t('searchPlaceholder')}
          />

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.filterChipsRow}
          >
            {filterCategories.map((cat) => {
              const selected = selectedCategory === cat.key;
              return (
                <TouchableOpacity
                  key={cat.key}
                  onPress={() => setSelectedCategory(cat.key)}
                  style={[styles.filterChip, selected && styles.filterChipActive]}
                  accessibilityRole="button"
                  accessibilityState={{ selected }}
                >
                  <Text
                    style={[
                      styles.filterChipText,
                      selected && styles.filterChipTextActive,
                    ]}
                  >
                    {cat.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        </View>

        <ScrollView
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          {isLoading ? (
            <LoadingView />
          ) : loadError ? (
            <ErrorView
              title={t('telegramLoadErrorTitle')}
              message={loadError}
              onRetry={loadLessons}
            />
          ) : lessons.length === 0 ? (
            <EmptyView
              icon="bookmark-outline"
              title={t('telegramEmptyTitle')}
              subtitle={t('telegramEmptySub')}
              actionTitle={t('addTelegramLesson')}
              onAction={handleOpenAdd}
            />
          ) : filteredLessons.length === 0 ? (
            <EmptyView
              icon="search-outline"
              title={t('telegramFilteredEmptyTitle')}
              subtitle={t('telegramFilteredEmptySub')}
              actionTitle={t('allCategories')}
              onAction={() => {
                setSearchQuery('');
                setSelectedCategory('all');
              }}
            />
          ) : (
            filteredLessons.map((lesson) => {
              const isDownloaded = lesson.downloadStatus === 'downloaded';
              const isDownloading = lesson.downloadStatus === 'downloading';
              const isFailed = lesson.downloadStatus === 'failed';
              const hasDirectMediaUrl = Boolean(lesson.mediaUrl);
              const progressPct = Math.round((lesson.downloadProgress || 0) * 100);
              const bookmarked = isBookmarked(lesson.id);

              return (
                <Card key={lesson.id} style={styles.lessonCard}>
                  <View style={styles.badgeRow}>
                    <View
                      style={[
                        styles.statusBadge,
                        isDownloaded ? styles.statusDownloaded : styles.statusLinkOnly,
                      ]}
                    >
                      <Ionicons
                        name={isDownloaded ? 'shield-checkmark' : 'cloud-outline'}
                        size={13}
                        color={isDownloaded ? Palette.forestGreen : Palette.mutedText}
                      />
                      <Text
                        style={[
                          styles.statusBadgeText,
                          isDownloaded && styles.statusDownloadedText,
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

                    <View style={styles.typePill}>
                      <Ionicons
                        name={getResourceTypeIcon(lesson.resourceType)}
                        size={12}
                        color={Palette.forestGreen}
                      />
                      <Text style={styles.typePillText}>
                        {getResourceTypeLabel(lesson.resourceType)}
                      </Text>
                    </View>

                    <View style={styles.categoryPill}>
                      <Text style={styles.categoryPillText}>
                        {getCategoryLabel(lesson.category)}
                      </Text>
                    </View>

                    <TouchableOpacity
                      onPress={() => toggleBookmark(lesson.id)}
                      style={styles.bookmarkToggleBtn}
                      accessibilityLabel="Toggle bookmark"
                    >
                      <Ionicons
                        name={bookmarked ? 'bookmark' : 'bookmark-outline'}
                        size={18}
                        color={bookmarked ? Palette.gold : Palette.mutedText}
                      />
                    </TouchableOpacity>
                  </View>

                  <Text style={styles.lessonTitle}>{lesson.title}</Text>
                  {Boolean(lesson.teacherName) && (
                    <Text style={styles.lessonTeacher}>{lesson.teacherName}</Text>
                  )}
                  {Boolean(lesson.silsilaId) && (
                    <TouchableOpacity
                      onPress={() =>
                        router.push({
                          pathname: '/silsila/[id]',
                          params: { id: encodeURIComponent(lesson.silsilaId!) },
                        })
                      }
                    >
                      <Text style={styles.silsilaLinkText}>
                        {t('silsilasTab')}: {lesson.silsilaId}
                        {lesson.partNumber ? ` (#${lesson.partNumber})` : ''}
                      </Text>
                    </TouchableOpacity>
                  )}
                  {Boolean(lesson.description) && (
                    <Text style={styles.lessonDesc}>{lesson.description}</Text>
                  )}

                  <Text style={styles.savedDateText}>
                    {t('savedDateLabel')}: {formatSavedDate(lesson.savedAt)}
                  </Text>

                  <Text style={styles.urlPreview} numberOfLines={1}>
                    {lesson.telegramUrl}
                  </Text>

                  {isDownloading && (
                    <View style={styles.downloadStateBox}>
                      <View style={styles.progressHeader}>
                        <Text style={styles.progressText}>
                          {t('downloadingLabel')} {progressPct > 0 ? `${progressPct}%` : ''}
                        </Text>
                      </View>
                      <View style={styles.progressTrack}>
                        <View
                          style={[
                            styles.progressFill,
                            { width: `${Math.max(8, progressPct)}%` },
                          ]}
                        />
                      </View>
                    </View>
                  )}

                  {isFailed && (
                    <View style={styles.downloadErrorBox}>
                      <Ionicons name="alert-circle-outline" size={16} color="#DC2626" />
                      <Text style={styles.downloadErrorText}>
                        {lesson.downloadError || t('downloadFailedLabel')}
                      </Text>
                    </View>
                  )}

                  <View style={styles.primaryActionsRow}>
                    <Button
                      title={t('viewOriginalTelegramPost')}
                      icon="paper-plane-outline"
                      variant="telegram"
                      onPress={() => handleOpenTelegramLink(lesson.telegramUrl)}
                      style={styles.flexActionBtn}
                    />

                    {isDownloaded && lesson.resourceType === 'audio' && (
                      <Button
                        title={t('playOfflineAudioBtn')}
                        icon="play-circle-outline"
                        variant="primary"
                        onPress={() => handlePlayOfflineAudio(lesson)}
                        style={styles.flexActionBtn}
                      />
                    )}

                    {isDownloaded &&
                      (lesson.resourceType === 'pdf' || lesson.resourceType === 'book') && (
                        <Button
                          title={t('openOfflinePdfBtn')}
                          icon="document-text-outline"
                          variant="primary"
                          onPress={() => handleOpenOfflinePdf(lesson)}
                          style={styles.flexActionBtn}
                        />
                      )}
                  </View>

                  <View style={styles.secondaryActionsRow}>
                    <View style={styles.leftSecondaryActions}>
                      {hasDirectMediaUrl && !isDownloaded && !isDownloading && (
                        <TouchableOpacity
                          onPress={() => handleDownloadOffline(lesson)}
                          style={styles.smallActionBtn}
                        >
                          <Ionicons
                            name={isFailed ? 'refresh-outline' : 'download-outline'}
                            size={16}
                            color={Palette.forestGreen}
                          />
                          <Text style={styles.smallActionText}>
                            {isFailed ? t('retryDownloadBtn') : t('downloadOfflineBtn')}
                          </Text>
                        </TouchableOpacity>
                      )}

                      {isDownloaded && (
                        <TouchableOpacity
                          onPress={() => handleRemoveDownload(lesson)}
                          style={styles.smallActionBtn}
                        >
                          <Ionicons
                            name="cloud-offline-outline"
                            size={16}
                            color={Palette.mutedText}
                          />
                          <Text style={styles.smallActionMutedText}>
                            {t('removeDownloadBtn')}
                          </Text>
                        </TouchableOpacity>
                      )}
                    </View>

                    <View style={styles.rightSecondaryActions}>
                      <TouchableOpacity
                        onPress={() => handleOpenEdit(lesson)}
                        style={styles.smallActionBtn}
                      >
                        <Ionicons name="create-outline" size={16} color={Palette.forestGreen} />
                        <Text style={styles.smallActionText}>{t('editBtn')}</Text>
                      </TouchableOpacity>

                      <TouchableOpacity
                        onPress={() => handleDeleteLesson(lesson)}
                        style={styles.smallDeleteBtn}
                      >
                        <Ionicons name="trash-outline" size={16} color="#DC2626" />
                        <Text style={styles.smallDeleteText}>{t('deleteLessonBtn')}</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                </Card>
              );
            })
          )}
        </ScrollView>

        <TelegramLessonModal
          visible={modalVisible}
          editingLesson={editingLesson}
          existingSilsilas={silsilas}
          existingTeachers={discoveredTeachers}
          onClose={() => setModalVisible(false)}
          onSubmit={handleSaveSubmit}
        />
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
  navBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.sm,
    paddingBottom: Spacing.md,
    gap: Spacing.sm,
  },
  backBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: Palette.white,
    borderWidth: 1,
    borderColor: Palette.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  navTitleWrap: {
    flex: 1,
  },
  headerTitle: {
    fontSize: Typography.fontSizes.xl,
    fontWeight: Typography.fontWeights.bold,
    color: Palette.forestGreen,
  },
  headerSubtitle: {
    fontSize: Typography.fontSizes.xs,
    color: Palette.mutedText,
    marginTop: 2,
  },
  addHeaderBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: Palette.forestGreen,
    paddingHorizontal: Spacing.md,
    paddingVertical: 10,
    minHeight: 44,
    borderRadius: Spacing.buttonRadius,
  },
  addHeaderBtnText: {
    color: Palette.white,
    fontSize: Typography.fontSizes.xs + 1,
    fontWeight: Typography.fontWeights.bold,
  },
  channelStrip: {
    marginHorizontal: Spacing.lg,
    marginBottom: Spacing.md,
    padding: Spacing.md,
    backgroundColor: Palette.forestGreen,
    borderRadius: Spacing.cardRadius,
    borderWidth: 1,
    borderColor: Palette.gold,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  channelInfo: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  channelIconCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(200, 169, 81, 0.25)',
    borderWidth: 1,
    borderColor: Palette.gold,
    alignItems: 'center',
    justifyContent: 'center',
  },
  channelTextWrap: {
    flex: 1,
  },
  channelTitle: {
    fontSize: Typography.fontSizes.xs + 1,
    fontWeight: Typography.fontWeights.bold,
    color: Palette.white,
  },
  channelSub: {
    fontSize: Typography.fontSizes.xs,
    color: Palette.goldLight,
    marginTop: 2,
  },
  offlineChip: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 4,
    marginTop: 6,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 10,
    backgroundColor: Palette.goldLight,
  },
  offlineChipText: {
    fontSize: 10,
    fontWeight: Typography.fontWeights.bold,
    color: Palette.forestGreen,
  },
  openChannelBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: Palette.warmCream,
    paddingHorizontal: Spacing.md,
    paddingVertical: 10,
    minHeight: 40,
    borderRadius: Spacing.buttonRadius,
  },
  openChannelBtnText: {
    color: Palette.forestGreen,
    fontSize: Typography.fontSizes.xs,
    fontWeight: Typography.fontWeights.bold,
  },
  feedbackBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginHorizontal: Spacing.lg,
    marginBottom: Spacing.sm,
    paddingVertical: Spacing.sm,
    paddingHorizontal: Spacing.md,
    borderRadius: Spacing.buttonRadius,
    backgroundColor: Palette.forestGreen,
  },
  feedbackBarText: {
    color: Palette.white,
    fontSize: Typography.fontSizes.xs,
    fontWeight: Typography.fontWeights.semibold,
  },
  controlsWrap: {
    paddingHorizontal: Spacing.lg,
    gap: Spacing.sm,
    marginBottom: Spacing.sm,
  },
  filterChipsRow: {
    gap: Spacing.sm,
    paddingVertical: 4,
  },
  filterChip: {
    paddingHorizontal: Spacing.md,
    paddingVertical: 8,
    minHeight: 36,
    borderRadius: Spacing.chipRadius,
    backgroundColor: Palette.white,
    borderWidth: 1,
    borderColor: Palette.border,
    justifyContent: 'center',
  },
  filterChipActive: {
    backgroundColor: Palette.forestGreen,
    borderColor: Palette.forestGreen,
  },
  filterChipText: {
    fontSize: Typography.fontSizes.xs + 1,
    color: Palette.darkText,
    fontWeight: Typography.fontWeights.medium,
  },
  filterChipTextActive: {
    color: Palette.white,
    fontWeight: Typography.fontWeights.bold,
  },
  scrollContent: {
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.xs,
    paddingBottom: Spacing.xxxl + 40,
  },
  lessonCard: {
    marginBottom: Spacing.md,
  },
  badgeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 6,
    marginBottom: Spacing.sm,
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  statusLinkOnly: {
    backgroundColor: Palette.creamMuted,
  },
  statusDownloaded: {
    backgroundColor: Palette.lightGreen,
  },
  statusBadgeText: {
    fontSize: Typography.fontSizes.xs,
    fontWeight: Typography.fontWeights.semibold,
    color: Palette.mutedText,
  },
  statusDownloadedText: {
    color: Palette.forestGreen,
  },
  typePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: Palette.goldMuted,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  typePillText: {
    fontSize: Typography.fontSizes.xs,
    fontWeight: Typography.fontWeights.semibold,
    color: Palette.forestGreen,
  },
  categoryPill: {
    backgroundColor: '#F3F4F6',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  categoryPillText: {
    fontSize: Typography.fontSizes.xs,
    fontWeight: Typography.fontWeights.medium,
    color: Palette.mutedText,
  },
  bookmarkToggleBtn: {
    marginLeft: 'auto',
    padding: 4,
  },
  lessonTitle: {
    fontSize: Typography.fontSizes.lg,
    fontWeight: Typography.fontWeights.bold,
    color: Palette.darkText,
    lineHeight: 24,
  },
  lessonTeacher: {
    fontSize: Typography.fontSizes.sm,
    fontWeight: Typography.fontWeights.semibold,
    color: Palette.forestGreen,
    marginTop: 4,
  },
  silsilaLinkText: {
    fontSize: Typography.fontSizes.xs,
    fontWeight: Typography.fontWeights.semibold,
    color: '#B45309',
    marginTop: 4,
  },
  lessonDesc: {
    fontSize: Typography.fontSizes.sm,
    color: Palette.mutedText,
    marginTop: 6,
    lineHeight: 20,
  },
  savedDateText: {
    fontSize: Typography.fontSizes.xs,
    color: Palette.mutedText,
    marginTop: Spacing.sm,
  },
  urlPreview: {
    fontSize: Typography.fontSizes.xs,
    color: '#0369A1',
    marginTop: 2,
  },
  downloadStateBox: {
    marginTop: Spacing.sm,
    padding: Spacing.sm,
    backgroundColor: Palette.creamMuted,
    borderRadius: Spacing.buttonRadius,
  },
  progressHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  progressText: {
    fontSize: Typography.fontSizes.xs,
    fontWeight: Typography.fontWeights.semibold,
    color: Palette.forestGreen,
  },
  progressTrack: {
    height: 6,
    backgroundColor: '#D1D5DB',
    borderRadius: 3,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    backgroundColor: Palette.forestGreen,
  },
  downloadErrorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: Spacing.sm,
    padding: Spacing.sm,
    backgroundColor: '#FEE2E2',
    borderRadius: Spacing.buttonRadius,
  },
  downloadErrorText: {
    flex: 1,
    fontSize: Typography.fontSizes.xs,
    color: '#991B1B',
  },
  primaryActionsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
    marginTop: Spacing.md,
  },
  flexActionBtn: {
    flex: 1,
    minWidth: 140,
  },
  secondaryActionsRow: {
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
  leftSecondaryActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  rightSecondaryActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  smallActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 8,
    minHeight: 36,
    borderRadius: 8,
    backgroundColor: Palette.creamMuted,
  },
  smallActionText: {
    fontSize: Typography.fontSizes.xs,
    fontWeight: Typography.fontWeights.semibold,
    color: Palette.forestGreen,
  },
  smallActionMutedText: {
    fontSize: Typography.fontSizes.xs,
    fontWeight: Typography.fontWeights.medium,
    color: Palette.mutedText,
  },
  smallDeleteBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 8,
    minHeight: 36,
    borderRadius: 8,
    backgroundColor: '#FEE2E2',
  },
  smallDeleteText: {
    fontSize: Typography.fontSizes.xs,
    fontWeight: Typography.fontWeights.semibold,
    color: '#DC2626',
  },
});
