import React, { useCallback, useMemo, useState } from 'react';
import {
  Alert,
  RefreshControl,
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
import { MediaDownloadControls } from '@/components/MediaDownloadControls';
import { SearchInput } from '@/components/SearchInput';
import { EmptyView, ErrorView, LoadingView } from '@/components/StateViews';
import { TelegramLessonModal } from '@/components/TelegramLessonModal';
import { Palette } from '@/constants/Colors';
import { SAMPLE_CATEGORIES } from '@/constants/sampleData';
import {
  matchesSheikhAbuDharTeacher,
  SHEIKH_ABU_DHAR_SCHOLAR,
} from '@/constants/scholar';
import { Spacing, Typography } from '@/constants/Theme';
import { useBookmarks } from '@/context/BookmarkContext';
import { useNetwork } from '@/context/NetworkContext';
import { usePlayer } from '@/context/PlayerContext';
import { useLanguage } from '@/i18n/LanguageContext';
import { downloadQueueService } from '@/services/downloadQueueService';
import { localManifestService } from '@/services/localManifestService';
import { localMediaStorage } from '@/services/localMediaStorage';
import {
  filterTelegramLessons,
  telegramLessonService,
} from '@/services/telegramLessonService';
import { telegramMediaService } from '@/services/telegramMediaService';
import { Silsila } from '@/types';
import {
  CreateTelegramLessonInput,
  SavedTelegramLesson,
} from '@/types/telegramLesson';
import { openOfficialTelegram, openTelegramPost } from '@/utils/openTelegram';
import { isOfficialChannelTelegramUrl } from '@/utils/telegramUrl';

type MediaFilterTab = 'all' | 'audio' | 'pdf' | 'downloaded';

function formatBytes(bytes?: number | null): string {
  if (!bytes || bytes <= 0) return '0 MB';
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  if (bytes >= 1024 * 1024 * 1024) {
    return `${(bytes / (1024 * 1024 * 1024)).toFixed(1)} GB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export default function SheikhAbuDharScholarScreen() {
  const router = useRouter();
  const { t, language } = useLanguage();
  const { isOnline, isWifi } = useNetwork();
  const { isBookmarked, toggleBookmark } = useBookmarks();
  const { currentLesson, playLocalAudioLesson } = usePlayer();

  const [lessons, setLessons] = useState<SavedTelegramLesson[]>([]);
  const [silsilas, setSilsilas] = useState<Silsila[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [mediaFilter, setMediaFilter] = useState<MediaFilterTab>('all');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [modalVisible, setModalVisible] = useState(false);
  const [editingLesson, setEditingLesson] = useState<SavedTelegramLesson | null>(null);
  const [usedStorageBytes, setUsedStorageBytes] = useState(0);
  const [freeStorageBytes, setFreeStorageBytes] = useState<number | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setFeedback(msg);
    setTimeout(() => setFeedback(null), 4000);
  };

  const loadScholarCatalog = useCallback(async () => {
    setLoadError(null);
    try {
      const [reconciled, loadedSilsilas] = await Promise.all([
        telegramLessonService.reconcileMissingDownloads((lesson) =>
          telegramMediaService.hasVerifiedLessonFile(lesson)
        ),
        localManifestService.getSilsilas(),
      ]);

      const scholarOnly = reconciled.filter(
        (lesson) =>
          matchesSheikhAbuDharTeacher(lesson.teacherName) ||
          (!lesson.teacherName.trim() && isOfficialChannelTelegramUrl(lesson.telegramUrl)) ||
          isOfficialChannelTelegramUrl(lesson.telegramUrl)
      );

      setLessons(scholarOnly);
      setSilsilas(loadedSilsilas);
      setUsedStorageBytes(localMediaStorage.getTotalLocalMediaBytes());
      setFreeStorageBytes(localMediaStorage.getAvailableDiskSpaceBytes());
      await localManifestService.syncManifestWithSavedLessons(reconciled);
    } catch (err: any) {
      setLoadError(err?.message || t('telegramLoadErrorSub'));
    } finally {
      setIsLoading(false);
    }
  }, [t]);

  useFocusEffect(
    useCallback(() => {
      loadScholarCatalog();
    }, [loadScholarCatalog])
  );

  const handleRefresh = async () => {
    setIsRefreshing(true);
    await loadScholarCatalog();
    setIsRefreshing(false);
  };

  const stats = useMemo(() => {
    const audioCount = lessons.filter((l) => l.resourceType === 'audio').length;
    const pdfCount = lessons.filter(
      (l) => l.resourceType === 'pdf' || l.resourceType === 'book'
    ).length;
    const downloadedCount = lessons.filter((l) => l.downloadStatus === 'downloaded').length;
    return {
      total: lessons.length,
      audioCount,
      pdfCount,
      downloadedCount,
    };
  }, [lessons]);

  const filteredLessons = useMemo(() => {
    const base = filterTelegramLessons(lessons, {
      query: searchQuery,
      category: selectedCategory,
    });
    return base.filter((item) => {
      if (mediaFilter === 'audio') return item.resourceType === 'audio';
      if (mediaFilter === 'pdf') {
        return item.resourceType === 'pdf' || item.resourceType === 'book';
      }
      if (mediaFilter === 'downloaded') return item.downloadStatus === 'downloaded';
      return true;
    });
  }, [lessons, searchQuery, selectedCategory, mediaFilter]);

  const handleSaveLesson = async (
    payload: CreateTelegramLessonInput,
    editingId?: string
  ) => {
    const enrichedPayload: CreateTelegramLessonInput = {
      ...payload,
      teacherName: payload.teacherName?.trim() || SHEIKH_ABU_DHAR_SCHOLAR.nameEn,
      attribution:
        payload.attribution?.trim() ||
        `${SHEIKH_ABU_DHAR_SCHOLAR.nameEn} • ${payload.telegramUrl}`,
    };

    if (editingId) {
      await telegramLessonService.updateLesson(editingId, enrichedPayload);
      showToast('Lesson metadata updated in local JSON catalog.');
    } else {
      await telegramLessonService.saveLesson(enrichedPayload);
      showToast('Lesson saved to local catalog.');
    }
    await loadScholarCatalog();
  };

  const handleImportResultJson = async () => {
    const picked = await localMediaStorage.pickJsonFileText();
    if (picked.canceled) return;
    if (!picked.success || !picked.text) {
      Alert.alert(t('errorTitle'), picked.error || 'Unable to read Telegram export file.');
      return;
    }

    try {
      const res = await localManifestService.importTelegramChannelExport(picked.text);
      await loadScholarCatalog();
      Alert.alert(
        t('savedLinkBadge'),
        `Imported ${res.importedSilsilas} series and ${res.importedLessons} posts from ${SHEIKH_ABU_DHAR_SCHOLAR.channelHandle} (${res.skippedDuplicates} duplicates skipped).`
      );
    } catch (err: any) {
      Alert.alert(
        t('errorTitle'),
        err?.message || 'Malformed or invalid Telegram Desktop result.json export.'
      );
    }
  };

  const handleDeleteLesson = (lesson: SavedTelegramLesson) => {
    if (currentLesson?.id === lesson.id) {
      Alert.alert(
        t('errorTitle'),
        'Pause or close the active audio player before deleting this lesson.'
      );
      return;
    }

    Alert.alert(
      t('deleteLessonBtn'),
      `Remove "${lesson.title}" and any downloaded local file from device storage?`,
      [
        { text: t('cancelBtn'), style: 'cancel' },
        {
          text: t('deleteLessonBtn'),
          style: 'destructive',
          onPress: async () => {
            const rel = lesson.localAudioRelativePath || lesson.localPdfRelativePath;
            if (rel) {
              await downloadQueueService.removeCompletedDownload(
                rel,
                currentLesson?.id,
                lesson.id
              );
            }
            await telegramMediaService.deleteLessonFile(lesson);
            await telegramLessonService.deleteLesson(lesson.id);
            await loadScholarCatalog();
            showToast('Lesson deleted from local catalog.');
          },
        },
      ]
    );
  };

  const handlePlayAudio = async (lesson: SavedTelegramLesson) => {
    const verified = await telegramMediaService.verifyLessonMedia(lesson);
    if (!verified.exists || !verified.uri) {
      await loadScholarCatalog();
      Alert.alert(
        t('notDownloadedBadge'),
        'Downloaded audio file is missing or corrupt. Please import or download it again.'
      );
      return;
    }
    await playLocalAudioLesson(lesson, verified.uri);
  };

  const handleOpenPdf = (lesson: SavedTelegramLesson) => {
    router.push({ pathname: '/pdf/[id]', params: { id: lesson.id } });
  };

  const getCategoryLabel = (key: string) => {
    const found = SAMPLE_CATEGORIES.find((c) => c.key === key);
    if (!found) return t('categoryOther');
    if (language === 'ar') return found.titleAr;
    if (language === 'am') return found.titleAm;
    return found.titleEn;
  };

  const getStatusChip = (lesson: SavedTelegramLesson) => {
    if (lesson.downloadStatus === 'downloaded') {
      return {
        label: t('downloadedBadge'),
        bg: Palette.lightGreen,
        color: Palette.forestGreen,
        icon: 'checkmark-circle' as const,
      };
    }
    if (lesson.downloadStatus === 'failed') {
      return {
        label: t('downloadFailedLabel'),
        bg: '#FEF2F2',
        color: '#DC2626',
        icon: 'alert-circle' as const,
      };
    }
    return {
      label: t('metadataOnlyBadge'),
      bg: Palette.creamMuted,
      color: Palette.mutedText,
      icon: 'cloud-outline' as const,
    };
  };

  const scholarDisplaySubtitle =
    language === 'ar'
      ? SHEIKH_ABU_DHAR_SCHOLAR.subtitleAr
      : language === 'am'
      ? SHEIKH_ABU_DHAR_SCHOLAR.subtitleAm
      : SHEIKH_ABU_DHAR_SCHOLAR.subtitleEn;

  const scholarNameLocalized =
    language === 'ar' ? SHEIKH_ABU_DHAR_SCHOLAR.nameAr : SHEIKH_ABU_DHAR_SCHOLAR.nameEn;

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar style="dark" />
      <View style={styles.container}>
        {/* Top Bar */}
        <View style={styles.topBar}>
          <TouchableOpacity
            onPress={() => router.back()}
            style={styles.backBtn}
            accessibilityRole="button"
            accessibilityLabel="Back"
          >
            <Ionicons name="arrow-back" size={22} color={Palette.darkText} />
          </TouchableOpacity>

          <View style={styles.topTitleWrap}>
            <Text style={styles.topEyebrow}>{t('scholarPageBadge')}</Text>
            <Text style={styles.topTitle} numberOfLines={1}>
              {SHEIKH_ABU_DHAR_SCHOLAR.displayName}
            </Text>
          </View>

          <TouchableOpacity
            onPress={() => {
              setEditingLesson(null);
              setModalVisible(true);
            }}
            style={styles.addHeaderBtn}
            accessibilityRole="button"
            accessibilityLabel={t('addTelegramLesson')}
          >
            <Ionicons name="add" size={18} color={Palette.white} />
            <Text style={styles.addHeaderText}>{t('addTelegramLesson')}</Text>
          </TouchableOpacity>
        </View>

        {feedback && (
          <View style={styles.feedbackBar}>
            <Ionicons name="checkmark-circle" size={16} color={Palette.white} />
            <Text style={styles.feedbackText}>{feedback}</Text>
          </View>
        )}

        <ScrollView
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={isRefreshing}
              onRefresh={handleRefresh}
              tintColor={Palette.forestGreen}
              colors={[Palette.forestGreen]}
            />
          }
        >
          {/* Dedicated Scholar Identity Hero Card */}
          <View style={styles.scholarHeroCard}>
            <View style={styles.heroHeaderRow}>
              <View style={styles.scholarEmblem}>
                <Ionicons name="mic-outline" size={26} color={Palette.gold} />
              </View>
              <View style={styles.heroTitleCol}>
                <Text style={styles.heroAmharicTitle}>
                  {SHEIKH_ABU_DHAR_SCHOLAR.dualHeaderTitle}
                </Text>
                <Text style={styles.heroScholarName}>{scholarNameLocalized}</Text>
                <Text style={styles.heroArabicName}>
                  {SHEIKH_ABU_DHAR_SCHOLAR.officialBioAr}
                </Text>
              </View>
            </View>

            <Text style={styles.heroDesc}>{scholarDisplaySubtitle}</Text>

            <View style={styles.heroMetaChips}>
              <View style={styles.heroChip}>
                <Ionicons
                  name={isOnline ? (isWifi ? 'wifi' : 'cellular') : 'cloud-offline-outline'}
                  size={13}
                  color={Palette.goldLight}
                />
                <Text style={styles.heroChipText}>
                  {!isOnline
                    ? t('offlineBadge')
                    : isWifi
                    ? t('wifiConnectedBadge')
                    : t('cellularPausedBadge')}
                </Text>
              </View>
              <View style={styles.heroChip}>
                <Ionicons name="folder-outline" size={13} color={Palette.goldLight} />
                <Text style={styles.heroChipText}>
                  {formatBytes(usedStorageBytes)} used
                  {freeStorageBytes !== null ? ` • ${formatBytes(freeStorageBytes)} free` : ''}
                </Text>
              </View>
            </View>

            {/* Stats Row */}
            <View style={styles.statsRow}>
              <View style={styles.statBox}>
                <Text style={styles.statNum}>{stats.total}</Text>
                <Text style={styles.statLabel}>Lessons</Text>
              </View>
              <View style={styles.statDivider} />
              <View style={styles.statBox}>
                <Text style={styles.statNum}>{stats.audioCount}</Text>
                <Text style={styles.statLabel}>{t('resourceAudio')}</Text>
              </View>
              <View style={styles.statDivider} />
              <View style={styles.statBox}>
                <Text style={styles.statNum}>{stats.pdfCount}</Text>
                <Text style={styles.statLabel}>{t('resourcePdf')}</Text>
              </View>
              <View style={styles.statDivider} />
              <View style={styles.statBox}>
                <Text style={styles.statNum}>{stats.downloadedCount}</Text>
                <Text style={styles.statLabel}>{t('downloadedFilterTab')}</Text>
              </View>
            </View>

            {/* Official Channel Link & Manual Import Actions */}
            <View style={styles.heroActions}>
              <TouchableOpacity
                onPress={openOfficialTelegram}
                style={styles.channelLinkBtn}
                accessibilityRole="button"
                accessibilityLabel={SHEIKH_ABU_DHAR_SCHOLAR.channelUrl}
              >
                <Ionicons name="paper-plane" size={15} color={Palette.forestGreen} />
                <Text style={styles.channelLinkText} numberOfLines={1}>
                  {SHEIKH_ABU_DHAR_SCHOLAR.channelHandle}
                </Text>
                <Ionicons name="open-outline" size={14} color={Palette.forestGreen} />
              </TouchableOpacity>

              <TouchableOpacity
                onPress={handleImportResultJson}
                style={styles.importExportBtn}
                accessibilityRole="button"
              >
                <Ionicons name="document-attach-outline" size={15} color={Palette.white} />
                <Text style={styles.importExportText}>result.json</Text>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={() => router.push('/telegram-sync' as any)}
                style={styles.importExportBtn}
                accessibilityRole="button"
              >
                <Ionicons name="sync-outline" size={15} color={Palette.white} />
                <Text style={styles.importExportText}>Sync</Text>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={() => router.push('/fatwa' as any)}
                style={styles.importExportBtn}
                accessibilityRole="button"
              >
                <Ionicons name="help-circle-outline" size={15} color={Palette.white} />
                <Text style={styles.importExportText}>{t('fatwaArchiveTitle')}</Text>
              </TouchableOpacity>
            </View>
          </View>

          {/* Manual Import Workflow Notice */}
          <View style={styles.manualInfoCard}>
            <Ionicons name="shield-checkmark-outline" size={18} color={Palette.forestGreen} />
            <Text style={styles.manualInfoText}>{t('scholarManualWorkflowNote')}</Text>
          </View>

          {/* Media Type Segmented Tabs */}
          <View style={styles.segmentContainer}>
            {(
              [
                { key: 'all', label: `All (${stats.total})` },
                { key: 'audio', label: `${t('resourceAudio')} (${stats.audioCount})` },
                { key: 'pdf', label: `${t('resourcePdf')} (${stats.pdfCount})` },
                {
                  key: 'downloaded',
                  label: `${t('downloadedFilterTab')} (${stats.downloadedCount})`,
                },
              ] as { key: MediaFilterTab; label: string }[]
            ).map((tab) => {
              const active = mediaFilter === tab.key;
              return (
                <TouchableOpacity
                  key={tab.key}
                  onPress={() => setMediaFilter(tab.key)}
                  style={[styles.segmentBtn, active && styles.segmentBtnActive]}
                >
                  <Text
                    style={[styles.segmentText, active && styles.segmentTextActive]}
                    numberOfLines={1}
                  >
                    {tab.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          {/* Search Bar */}
          <View style={styles.searchWrap}>
            <SearchInput
              value={searchQuery}
              onChangeText={setSearchQuery}
              placeholder={t('searchPlaceholder')}
              onClear={() => setSearchQuery('')}
            />
          </View>

          {/* Category Filter Chips */}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.categoryChipsRow}
          >
            <TouchableOpacity
              onPress={() => setSelectedCategory('all')}
              style={[
                styles.categoryChip,
                selectedCategory === 'all' && styles.categoryChipActive,
              ]}
            >
              <Text
                style={[
                  styles.categoryChipText,
                  selectedCategory === 'all' && styles.categoryChipTextActive,
                ]}
              >
                {t('allCategories')}
              </Text>
            </TouchableOpacity>
            {SAMPLE_CATEGORIES.map((cat) => {
              const selected = selectedCategory === cat.key;
              return (
                <TouchableOpacity
                  key={cat.key}
                  onPress={() => setSelectedCategory(cat.key)}
                  style={[styles.categoryChip, selected && styles.categoryChipActive]}
                >
                  <Text
                    style={[
                      styles.categoryChipText,
                      selected && styles.categoryChipTextActive,
                    ]}
                  >
                    {language === 'ar'
                      ? cat.titleAr
                      : language === 'am'
                      ? cat.titleAm
                      : cat.titleEn}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>

          {/* Catalog Content */}
          {isLoading ? (
            <LoadingView message={t('loading')} />
          ) : loadError ? (
            <ErrorView
              title={t('errorTitle')}
              message={loadError}
              onRetry={loadScholarCatalog}
            />
          ) : filteredLessons.length === 0 ? (
            <View style={styles.emptyWrap}>
              <EmptyView
                icon="library-outline"
                title={t('scholarEmptyTitle')}
                subtitle={t('scholarEmptySub')}
                onAction={() => {
                  setEditingLesson(null);
                  setModalVisible(true);
                }}
                actionTitle={t('addTelegramLesson')}
              />
              <View style={styles.emptySecondaryActions}>
                <Button
                  title={t('importTelegramExportBtn')}
                  variant="outline"
                  icon="document-attach-outline"
                  onPress={handleImportResultJson}
                />
              </View>
            </View>
          ) : (
            <View style={styles.lessonsList}>
              {filteredLessons.map((lesson) => {
                const statusChip = getStatusChip(lesson);
                const bookmarked = isBookmarked(lesson.id);
                const isAudio = lesson.resourceType === 'audio';
                const isPdf =
                  lesson.resourceType === 'pdf' || lesson.resourceType === 'book';
                const controlMediaType: 'audio' | 'pdf' = isPdf ? 'pdf' : 'audio';

                return (
                  <View key={lesson.id} style={styles.lessonCard}>
                    <View style={styles.cardHeaderRow}>
                      <View style={styles.badgesWrap}>
                        <View style={styles.catBadge}>
                          <Text style={styles.catBadgeText}>
                            {getCategoryLabel(lesson.category)}
                          </Text>
                        </View>
                        <View style={styles.langBadge}>
                          <Text style={styles.langBadgeText}>
                            {lesson.language.toUpperCase()}
                          </Text>
                        </View>
                        <View
                          style={[
                            styles.statusBadge,
                            { backgroundColor: statusChip.bg },
                          ]}
                        >
                          <Ionicons
                            name={statusChip.icon}
                            size={12}
                            color={statusChip.color}
                          />
                          <Text
                            style={[
                              styles.statusBadgeText,
                              { color: statusChip.color },
                            ]}
                          >
                            {statusChip.label}
                          </Text>
                        </View>
                      </View>

                      <View style={styles.iconActionsRow}>
                        <TouchableOpacity
                          onPress={() => toggleBookmark(lesson.id)}
                          style={styles.iconBtn}
                          accessibilityRole="button"
                          accessibilityLabel="Bookmark"
                        >
                          <Ionicons
                            name={bookmarked ? 'bookmark' : 'bookmark-outline'}
                            size={18}
                            color={bookmarked ? Palette.gold : Palette.mutedText}
                          />
                        </TouchableOpacity>
                        <TouchableOpacity
                          onPress={() => {
                            setEditingLesson(lesson);
                            setModalVisible(true);
                          }}
                          style={styles.iconBtn}
                          accessibilityRole="button"
                          accessibilityLabel={t('editTelegramLesson')}
                        >
                          <Ionicons
                            name="create-outline"
                            size={18}
                            color={Palette.forestGreen}
                          />
                        </TouchableOpacity>
                        <TouchableOpacity
                          onPress={() => handleDeleteLesson(lesson)}
                          style={styles.iconBtn}
                          accessibilityRole="button"
                          accessibilityLabel={t('deleteLessonBtn')}
                        >
                          <Ionicons name="trash-outline" size={18} color="#DC2626" />
                        </TouchableOpacity>
                      </View>
                    </View>

                    <TouchableOpacity
                      onPress={() =>
                        router.push({
                          pathname: '/lesson/[id]',
                          params: { id: lesson.id },
                        })
                      }
                      activeOpacity={0.75}
                    >
                      <Text style={styles.lessonTitle}>{lesson.title}</Text>
                      <Text style={styles.scholarMeta}>
                        {lesson.teacherName || SHEIKH_ABU_DHAR_SCHOLAR.nameEn}
                      </Text>
                      {lesson.description ? (
                        <Text style={styles.lessonDesc} numberOfLines={2}>
                          {lesson.description}
                        </Text>
                      ) : null}
                    </TouchableOpacity>

                    {/* Original Telegram Post Link + Attribution */}
                    <TouchableOpacity
                      onPress={() => openTelegramPost(lesson.telegramUrl)}
                      style={styles.postLinkRow}
                      accessibilityRole="link"
                    >
                      <Ionicons
                        name="paper-plane-outline"
                        size={14}
                        color={Palette.forestGreen}
                      />
                      <Text style={styles.postLinkText} numberOfLines={1}>
                        {lesson.telegramUrl}
                      </Text>
                      <Ionicons
                        name="open-outline"
                        size={13}
                        color={Palette.forestGreen}
                      />
                    </TouchableOpacity>

                    <Text style={styles.attributionText} numberOfLines={1}>
                      {lesson.attribution || SHEIKH_ABU_DHAR_SCHOLAR.attributionEn}
                    </Text>

                    {/* Audio / PDF Download & Device Import Controls */}
                    <View style={styles.controlsDivider}>
                      <MediaDownloadControls
                        lesson={lesson}
                        mediaType={controlMediaType}
                        activePlayingLessonId={currentLesson?.id}
                        onStatusChanged={loadScholarCatalog}
                        onOpenDownloaded={
                          isAudio
                            ? () => handlePlayAudio(lesson)
                            : () => handleOpenPdf(lesson)
                        }
                      />
                    </View>
                  </View>
                );
              })}
            </View>
          )}
        </ScrollView>
      </View>

      <TelegramLessonModal
        visible={modalVisible}
        editingLesson={editingLesson}
        initialTeacherName={SHEIKH_ABU_DHAR_SCHOLAR.nameEn}
        initialCategory={selectedCategory !== 'all' ? (selectedCategory as any) : 'aqeedah'}
        existingSilsilas={silsilas}
        existingTeachers={[SHEIKH_ABU_DHAR_SCHOLAR.nameEn]}
        onClose={() => setModalVisible(false)}
        onSubmit={handleSaveLesson}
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
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: Palette.border,
    backgroundColor: Palette.white,
    gap: 10,
  },
  backBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Palette.warmCream,
  },
  topTitleWrap: {
    flex: 1,
  },
  topEyebrow: {
    fontSize: 10,
    fontWeight: '700',
    color: Palette.gold,
    letterSpacing: 0.8,
  },
  topTitle: {
    fontSize: Typography.fontSizes.base,
    fontWeight: '700',
    color: Palette.darkText,
  },
  addHeaderBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Palette.forestGreen,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 20,
    gap: 4,
  },
  addHeaderText: {
    color: Palette.white,
    fontSize: Typography.fontSizes.xs,
    fontWeight: '700',
  },
  feedbackBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: Palette.forestGreen,
    paddingHorizontal: Spacing.md,
    paddingVertical: 8,
  },
  feedbackText: {
    color: Palette.white,
    fontSize: Typography.fontSizes.xs,
    fontWeight: '600',
  },
  scrollContent: {
    padding: Spacing.lg,
    paddingBottom: Spacing.xxxl + 40,
  },
  scholarHeroCard: {
    backgroundColor: Palette.forestGreen,
    borderRadius: 18,
    padding: Spacing.lg,
    borderWidth: 1,
    borderColor: Palette.gold,
    marginBottom: Spacing.md,
  },
  heroHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  scholarEmblem: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: 'rgba(200, 169, 81, 0.16)',
    borderWidth: 1,
    borderColor: Palette.gold,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroTitleCol: {
    flex: 1,
  },
  heroAmharicTitle: {
    fontSize: Typography.fontSizes.lg,
    fontWeight: '800',
    color: Palette.white,
    lineHeight: 24,
  },
  heroScholarName: {
    fontSize: Typography.fontSizes.sm,
    fontWeight: '700',
    color: Palette.goldLight,
    marginTop: 2,
  },
  heroArabicName: {
    fontSize: Typography.fontSizes.sm,
    fontWeight: '600',
    color: 'rgba(255,255,255,0.88)',
    marginTop: 2,
  },
  heroDesc: {
    fontSize: Typography.fontSizes.xs,
    color: 'rgba(255,255,255,0.86)',
    lineHeight: 18,
    marginTop: Spacing.sm,
  },
  heroMetaChips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: Spacing.sm,
  },
  heroChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(0,0,0,0.22)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  heroChipText: {
    fontSize: 11,
    color: Palette.goldLight,
    fontWeight: '600',
  },
  statsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.1)',
    borderRadius: 12,
    paddingVertical: 10,
    marginTop: Spacing.md,
  },
  statBox: {
    flex: 1,
    alignItems: 'center',
  },
  statNum: {
    fontSize: Typography.fontSizes.base,
    fontWeight: '800',
    color: Palette.white,
  },
  statLabel: {
    fontSize: 11,
    color: Palette.goldLight,
    marginTop: 2,
  },
  statDivider: {
    width: 1,
    height: 24,
    backgroundColor: 'rgba(255,255,255,0.18)',
  },
  heroActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: Spacing.md,
  },
  channelLinkBtn: {
    flex: 1,
    minWidth: 160,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: Palette.gold,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 10,
  },
  channelLinkText: {
    fontSize: Typography.fontSizes.xs,
    fontWeight: '700',
    color: Palette.forestGreen,
  },
  importExportBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(255,255,255,0.16)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.28)',
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 10,
  },
  importExportText: {
    fontSize: Typography.fontSizes.xs,
    fontWeight: '700',
    color: Palette.white,
  },
  manualInfoCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    backgroundColor: Palette.goldMuted,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Palette.goldLight,
    padding: Spacing.sm,
    marginBottom: Spacing.md,
  },
  manualInfoText: {
    flex: 1,
    fontSize: Typography.fontSizes.xs,
    color: Palette.darkText,
    lineHeight: 17,
  },
  segmentContainer: {
    flexDirection: 'row',
    backgroundColor: Palette.creamMuted,
    borderRadius: 12,
    padding: 4,
    gap: 4,
    marginBottom: Spacing.sm,
  },
  segmentBtn: {
    flex: 1,
    paddingVertical: 8,
    paddingHorizontal: 6,
    borderRadius: 9,
    alignItems: 'center',
  },
  segmentBtnActive: {
    backgroundColor: Palette.white,
    shadowColor: '#000',
    shadowOpacity: 0.06,
    shadowRadius: 4,
    elevation: 2,
  },
  segmentText: {
    fontSize: 12,
    fontWeight: '600',
    color: Palette.mutedText,
  },
  segmentTextActive: {
    color: Palette.forestGreen,
    fontWeight: '700',
  },
  searchWrap: {
    marginBottom: Spacing.sm,
  },
  categoryChipsRow: {
    gap: 8,
    paddingBottom: Spacing.md,
  },
  categoryChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: Palette.white,
    borderWidth: 1,
    borderColor: Palette.border,
  },
  categoryChipActive: {
    backgroundColor: Palette.forestGreen,
    borderColor: Palette.forestGreen,
  },
  categoryChipText: {
    fontSize: 12,
    fontWeight: '600',
    color: Palette.darkText,
  },
  categoryChipTextActive: {
    color: Palette.white,
  },
  emptyWrap: {
    marginTop: Spacing.md,
  },
  emptySecondaryActions: {
    marginTop: Spacing.sm,
    paddingHorizontal: Spacing.md,
  },
  lessonsList: {
    gap: Spacing.md,
  },
  lessonCard: {
    backgroundColor: Palette.white,
    borderRadius: 16,
    padding: Spacing.md,
    borderWidth: 1,
    borderColor: Palette.border,
  },
  cardHeaderRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 8,
    marginBottom: 8,
  },
  badgesWrap: {
    flex: 1,
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  catBadge: {
    backgroundColor: Palette.goldMuted,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  catBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: Palette.forestGreen,
  },
  langBadge: {
    backgroundColor: Palette.creamMuted,
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 6,
  },
  langBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: Palette.darkText,
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  statusBadgeText: {
    fontSize: 11,
    fontWeight: '700',
  },
  iconActionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  iconBtn: {
    padding: 4,
  },
  lessonTitle: {
    fontSize: Typography.fontSizes.base,
    fontWeight: '700',
    color: Palette.darkText,
    lineHeight: 22,
  },
  scholarMeta: {
    fontSize: Typography.fontSizes.xs,
    fontWeight: '700',
    color: Palette.forestGreen,
    marginTop: 4,
  },
  lessonDesc: {
    fontSize: Typography.fontSizes.xs,
    color: Palette.mutedText,
    lineHeight: 18,
    marginTop: 4,
  },
  postLinkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: Palette.lightGreen,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 8,
    marginTop: 10,
  },
  postLinkText: {
    flex: 1,
    fontSize: 12,
    fontWeight: '600',
    color: Palette.forestGreen,
  },
  attributionText: {
    fontSize: 11,
    color: Palette.mutedText,
    marginTop: 6,
  },
  controlsDivider: {
    marginTop: 4,
  },
});
