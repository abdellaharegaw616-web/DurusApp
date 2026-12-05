import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useState } from 'react';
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
import { Card } from '@/components/Card';
import { ScholarBannerCard } from '@/components/ScholarBannerCard';
import { EmptyView, LoadingView } from '@/components/StateViews';
import { TelegramBanner } from '@/components/TelegramBanner';
import { Palette } from '@/constants/Colors';
import { Spacing, Typography } from '@/constants/Theme';
import { useBookmarks } from '@/context/BookmarkContext';
import { usePlayer } from '@/context/PlayerContext';
import { useLanguage } from '@/i18n/LanguageContext';
import { localManifestService } from '@/services/localManifestService';
import { progressService, RecentlyStudiedRecord } from '@/services/progressService';
import { telegramLessonService } from '@/services/telegramLessonService';
import { telegramMediaService } from '@/services/telegramMediaService';
import { Silsila } from '@/types';
import { SavedTelegramLesson } from '@/types/telegramLesson';
import { openTelegramPost } from '@/utils/openTelegram';

type LibrarySection = 'saved' | 'audio' | 'books' | 'pdfs' | 'silsilas' | 'recent';

function formatBytes(bytes?: number): string {
  if (!bytes || bytes <= 0) return '';
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export default function LibraryScreen() {
  const router = useRouter();
  const { t, language } = useLanguage();
  const { bookmarkedIds, clearAllBookmarks, isLoading, refreshBookmarks } = useBookmarks();
  const { currentLesson, isPlaying, playLocalAudioLesson } = usePlayer();

  const [activeSection, setActiveSection] = useState<LibrarySection>('saved');
  const [telegramLessons, setTelegramLessons] = useState<SavedTelegramLesson[]>([]);
  const [silsilas, setSilsilas] = useState<Silsila[]>([]);
  const [recentlyStudied, setRecentlyStudied] = useState<RecentlyStudiedRecord[]>([]);
  const [completedIds, setCompletedIds] = useState<Set<string>>(new Set());

  const loadOfflineLibrary = useCallback(async () => {
    const [tgItems, manifestSilsilas, recent, completed] = await Promise.all([
      telegramLessonService.reconcileMissingDownloads((lesson) =>
        telegramMediaService.hasVerifiedLessonFile(lesson)
      ),
      localManifestService.getSilsilas(),
      progressService.getRecentlyStudied(20),
      progressService.getCompletedLessonIds(),
      refreshBookmarks(),
    ]);
    setTelegramLessons(tgItems);
    setSilsilas(manifestSilsilas);
    setRecentlyStudied(recent);
    setCompletedIds(new Set(completed));
  }, [refreshBookmarks]);

  useFocusEffect(
    useCallback(() => {
      loadOfflineLibrary();
    }, [loadOfflineLibrary])
  );

  const downloadedAudio = telegramLessons.filter(
    (l) => l.downloadStatus === 'downloaded' && l.resourceType === 'audio'
  );
  const downloadedBooks = telegramLessons.filter(
    (l) => l.downloadStatus === 'downloaded' && l.resourceType === 'book'
  );
  const downloadedPdfs = telegramLessons.filter(
    (l) =>
      l.downloadStatus === 'downloaded' &&
      (l.resourceType === 'pdf' || l.resourceType === 'book')
  );

  // Merge manifest silsilas with silsilaIds referenced on saved lessons
  const silsilaList = (() => {
    const map = new Map<string, { id: string; title: string; count: number; done: number }>();
    for (const s of silsilas) {
      map.set(s.id, {
        id: s.id,
        title: language === 'ar' ? s.titleAr : language === 'am' ? s.titleAm : s.titleEn,
        count: 0,
        done: 0,
      });
    }
    for (const l of telegramLessons) {
      if (!l.silsilaId) continue;
      const existing = map.get(l.silsilaId) || {
        id: l.silsilaId,
        title: l.silsilaId,
        count: 0,
        done: 0,
      };
      existing.count += 1;
      if (completedIds.has(l.id)) existing.done += 1;
      map.set(l.silsilaId, existing);
    }
    return Array.from(map.values());
  })();

  const handleOpenAudio = async (lesson: SavedTelegramLesson) => {
    const verified = await telegramMediaService.verifyLessonMedia(lesson);
    if (!verified.exists || !verified.uri) {
      await loadOfflineLibrary();
      Alert.alert(t('notDownloadedBadge'), 'Audio file is missing from persistent local storage.');
      return;
    }
    await playLocalAudioLesson(lesson, verified.uri);
  };

  const handleOpenPdf = async (lesson: SavedTelegramLesson) => {
    const res = await telegramMediaService.openLocalPdf(lesson);
    if (!res.success) {
      await loadOfflineLibrary();
      Alert.alert(t('notDownloadedBadge'), res.error || 'Could not open PDF.');
    }
  };

  const handleRemoveFileOnly = (lesson: SavedTelegramLesson) => {
    if (isPlaying && currentLesson?.id === lesson.id) {
      Alert.alert(
        t('errorTitle'),
        'This audio file is currently playing. Pause or stop playback before removing it.'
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
          await telegramLessonService.updateDownloadState(lesson.id, {
            downloadStatus: 'none',
            downloadProgress: 0,
            localAudioRelativePath: undefined,
            localPdfRelativePath: undefined,
            localFilename: undefined,
            fileSizeBytes: undefined,
            downloadedAt: undefined,
          });
          await loadOfflineLibrary();
        },
      },
    ]);
  };

  const handleClearBookmarks = () => {
    Alert.alert(t('clearAll'), t('clearConfirm'), [
      { text: t('cancelBtn'), style: 'cancel' },
      {
        text: t('clearAll'),
        style: 'destructive',
        onPress: async () => {
          await clearAllBookmarks();
        },
      },
    ]);
  };

  const sections: {
    key: LibrarySection;
    label: string;
    icon: keyof typeof Ionicons.glyphMap;
    count: number;
  }[] = [
    {
      key: 'saved',
      label: t('libSectionSaved'),
      icon: 'bookmark-outline',
      count: telegramLessons.length,
    },
    {
      key: 'books',
      label: t('libSectionBooks'),
      icon: 'library-outline',
      count: downloadedBooks.length,
    },
    {
      key: 'pdfs',
      label: t('libSectionPdfs'),
      icon: 'document-text-outline',
      count: downloadedPdfs.length,
    },
    {
      key: 'audio',
      label: t('libSectionAudio'),
      icon: 'headset-outline',
      count: downloadedAudio.length,
    },
    {
      key: 'silsilas',
      label: t('libSectionSilsilas'),
      icon: 'albums-outline',
      count: silsilaList.length,
    },
    {
      key: 'recent',
      label: t('libSectionRecent'),
      icon: 'time-outline',
      count: recentlyStudied.length,
    },
  ];

  const bookmarkedIdSet = new Set(bookmarkedIds);

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar style="dark" />
      <View style={styles.container}>
        <AppHeader onAddPress={() => router.push('/telegram-lessons' as any)} />

        {/* Local-Only Status Strip */}
        <View style={styles.syncStrip}>
          <Ionicons name="shield-checkmark-outline" size={15} color={Palette.forestGreen} />
          <Text style={styles.syncStripText} numberOfLines={1}>
            {t('syncStatusLocalOnly')}
          </Text>
          {activeSection === 'saved' && bookmarkedIds.length > 0 && (
            <TouchableOpacity onPress={handleClearBookmarks}>
              <Text style={styles.clearLinkText}>{t('clearAll')}</Text>
            </TouchableOpacity>
          )}
        </View>

        {/* Scholar Dedicated Page Card */}
        <ScholarBannerCard compact lessonCount={telegramLessons.length} />

        {/* Manage / Import Entry Card */}
        <TouchableOpacity
          activeOpacity={0.85}
          onPress={() => router.push('/telegram-lessons' as any)}
          style={styles.telegramLibraryCard}
          accessibilityRole="button"
        >
          <View style={styles.telegramLibraryLeft}>
            <View style={styles.telegramLibraryIcon}>
              <Ionicons name="paper-plane" size={18} color={Palette.white} />
            </View>
            <View style={styles.telegramLibraryTextWrap}>
              <Text style={styles.telegramLibraryTitle}>
                {t('telegramLessonsCardTitle')} ({telegramLessons.length})
              </Text>
              <Text style={styles.telegramLibrarySub} numberOfLines={1}>
                {t('telegramLessonsCardSub')}
              </Text>
            </View>
          </View>
          <Ionicons name="chevron-forward" size={18} color={Palette.forestGreen} />
        </TouchableOpacity>

        {/* 6-Section Offline Library Switcher */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.tabsWrap}
          style={styles.tabsScroll}
        >
          {sections.map((sec) => {
            const active = activeSection === sec.key;
            return (
              <TouchableOpacity
                key={sec.key}
                style={[styles.tabBtn, active && styles.tabBtnActive]}
                onPress={() => setActiveSection(sec.key)}
                accessibilityRole="tab"
                accessibilityState={{ selected: active }}
              >
                <Ionicons
                  name={sec.icon}
                  size={15}
                  color={active ? Palette.white : Palette.forestGreen}
                />
                <Text style={[styles.tabBtnText, active && styles.tabBtnTextActive]}>
                  {sec.label} ({sec.count})
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
          {isLoading ? (
            <LoadingView />
          ) : activeSection === 'saved' ? (
            telegramLessons.length === 0 ? (
              <EmptyView
                icon="bookmark-outline"
                title={t('telegramEmptyTitle')}
                subtitle={t('telegramEmptySub')}
                actionTitle={t('addTelegramLesson')}
                onAction={() => router.push('/telegram-lessons' as any)}
              />
            ) : (
              telegramLessons.map((lesson) => {
                const isDownloaded = lesson.downloadStatus === 'downloaded';
                const isBookmarked = bookmarkedIdSet.has(lesson.id);
                return (
                  <Card key={lesson.id} style={styles.itemCard}>
                    <View style={styles.badgeRow}>
                      <View
                        style={[
                          styles.statusPill,
                          isDownloaded ? styles.statusGreen : styles.statusMuted,
                        ]}
                      >
                        <Ionicons
                          name={isDownloaded ? 'shield-checkmark' : 'cloud-outline'}
                          size={12}
                          color={isDownloaded ? Palette.forestGreen : Palette.mutedText}
                        />
                        <Text
                          style={[
                            styles.statusPillText,
                            isDownloaded && styles.statusPillTextGreen,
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
                      {isBookmarked && (
                        <View style={styles.bookmarkPill}>
                          <Ionicons name="bookmark" size={11} color={Palette.forestGreen} />
                        </View>
                      )}
                    </View>

                    <Text style={styles.itemTitle}>{lesson.title}</Text>
                    {Boolean(lesson.teacherName) && (
                      <Text style={styles.itemSub}>{lesson.teacherName}</Text>
                    )}

                    <View style={styles.inlineActions}>
                      <TouchableOpacity
                        onPress={() => openTelegramPost(lesson.telegramUrl)}
                        style={styles.inlineActionBtn}
                      >
                        <Ionicons name="paper-plane-outline" size={14} color={Palette.forestGreen} />
                        <Text style={styles.inlineActionText}>{t('viewOriginalTelegramPost')}</Text>
                      </TouchableOpacity>
                      {isDownloaded && lesson.resourceType === 'audio' && (
                        <TouchableOpacity
                          onPress={() => handleOpenAudio(lesson)}
                          style={styles.inlineActionBtn}
                        >
                          <Ionicons name="play-circle" size={15} color={Palette.forestGreen} />
                          <Text style={styles.inlineActionText}>{t('playOfflineAudioBtn')}</Text>
                        </TouchableOpacity>
                      )}
                      {isDownloaded &&
                        (lesson.resourceType === 'pdf' || lesson.resourceType === 'book') && (
                          <TouchableOpacity
                            onPress={() => handleOpenPdf(lesson)}
                            style={styles.inlineActionBtn}
                          >
                            <Ionicons name="reader-outline" size={15} color={Palette.forestGreen} />
                            <Text style={styles.inlineActionText}>{t('openOfflinePdfBtn')}</Text>
                          </TouchableOpacity>
                        )}
                    </View>
                  </Card>
                );
              })
            )
          ) : activeSection === 'books' ? (
            downloadedBooks.length === 0 ? (
              <EmptyView
                icon="library-outline"
                title={t('booksEmptyTitle')}
                subtitle={t('booksEmptySub')}
                actionTitle={t('addTelegramLesson')}
                onAction={() => router.push('/telegram-lessons' as any)}
              />
            ) : (
              downloadedBooks.map((book) => (
                <Card key={book.id} style={styles.itemCard}>
                  <View style={styles.badgeRow}>
                    <View style={[styles.statusPill, styles.statusGreen]}>
                      <Ionicons name="shield-checkmark" size={12} color={Palette.forestGreen} />
                      <Text style={[styles.statusPillText, styles.statusPillTextGreen]}>
                        {t('downloadedBadge')} • {formatBytes(book.fileSizeBytes)}
                      </Text>
                    </View>
                  </View>
                  <Text style={styles.itemTitle}>{book.title}</Text>
                  {Boolean(book.teacherName) && (
                    <Text style={styles.itemSub}>{book.teacherName}</Text>
                  )}
                  <View style={styles.inlineActions}>
                    <TouchableOpacity
                      onPress={() => handleOpenPdf(book)}
                      style={styles.inlineActionBtn}
                    >
                      <Ionicons name="reader-outline" size={15} color={Palette.forestGreen} />
                      <Text style={styles.inlineActionText}>{t('openOfflinePdfBtn')}</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      onPress={() => handleRemoveFileOnly(book)}
                      style={styles.inlineDangerBtn}
                    >
                      <Ionicons name="trash-outline" size={15} color="#DC2626" />
                      <Text style={styles.inlineDangerText}>{t('removeDownloadBtn')}</Text>
                    </TouchableOpacity>
                  </View>
                </Card>
              ))
            )
          ) : activeSection === 'pdfs' ? (
            downloadedPdfs.length === 0 ? (
              <EmptyView
                icon="document-text-outline"
                title={t('pdfEmptyTitle')}
                subtitle={t('pdfEmptySub')}
                actionTitle={t('addTelegramLesson')}
                onAction={() => router.push('/telegram-lessons' as any)}
              />
            ) : (
              downloadedPdfs.map((pdf) => (
                <Card key={pdf.id} style={styles.itemCard}>
                  <View style={styles.badgeRow}>
                    <View style={[styles.statusPill, styles.statusGreen]}>
                      <Ionicons name="shield-checkmark" size={12} color={Palette.forestGreen} />
                      <Text style={[styles.statusPillText, styles.statusPillTextGreen]}>
                        {t('downloadedBadge')} • {formatBytes(pdf.fileSizeBytes)}
                      </Text>
                    </View>
                  </View>
                  <Text style={styles.itemTitle}>{pdf.title}</Text>
                  {Boolean(pdf.teacherName) && (
                    <Text style={styles.itemSub}>{pdf.teacherName}</Text>
                  )}
                  <View style={styles.inlineActions}>
                    <TouchableOpacity
                      onPress={() => handleOpenPdf(pdf)}
                      style={styles.inlineActionBtn}
                    >
                      <Ionicons name="reader-outline" size={15} color={Palette.forestGreen} />
                      <Text style={styles.inlineActionText}>{t('openOfflinePdfBtn')}</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      onPress={() => openTelegramPost(pdf.telegramUrl)}
                      style={styles.inlineActionBtn}
                    >
                      <Ionicons name="paper-plane-outline" size={14} color={Palette.forestGreen} />
                      <Text style={styles.inlineActionText}>{t('viewOriginalTelegramPost')}</Text>
                    </TouchableOpacity>
                  </View>
                </Card>
              ))
            )
          ) : activeSection === 'audio' ? (
            downloadedAudio.length === 0 ? (
              <EmptyView
                icon="headset-outline"
                title={t('audioEmptyTitle')}
                subtitle={t('audioEmptySub')}
                actionTitle={t('addTelegramLesson')}
                onAction={() => router.push('/telegram-lessons' as any)}
              />
            ) : (
              downloadedAudio.map((audio) => (
                <Card key={audio.id} style={styles.itemCard}>
                  <View style={styles.badgeRow}>
                    <View style={[styles.statusPill, styles.statusGreen]}>
                      <Ionicons name="shield-checkmark" size={12} color={Palette.forestGreen} />
                      <Text style={[styles.statusPillText, styles.statusPillTextGreen]}>
                        {t('downloadedBadge')} • {formatBytes(audio.fileSizeBytes)}
                      </Text>
                    </View>
                  </View>
                  <Text style={styles.itemTitle}>{audio.title}</Text>
                  {Boolean(audio.teacherName) && (
                    <Text style={styles.itemSub}>{audio.teacherName}</Text>
                  )}
                  <View style={styles.inlineActions}>
                    <TouchableOpacity
                      onPress={() => handleOpenAudio(audio)}
                      style={styles.inlineActionBtn}
                    >
                      <Ionicons name="play-circle" size={16} color={Palette.forestGreen} />
                      <Text style={styles.inlineActionText}>{t('playOfflineAudioBtn')}</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      onPress={() => handleRemoveFileOnly(audio)}
                      style={styles.inlineDangerBtn}
                    >
                      <Ionicons name="trash-outline" size={15} color="#DC2626" />
                      <Text style={styles.inlineDangerText}>{t('removeDownloadBtn')}</Text>
                    </TouchableOpacity>
                  </View>
                </Card>
              ))
            )
          ) : activeSection === 'silsilas' ? (
            silsilaList.length === 0 ? (
              <EmptyView
                icon="albums-outline"
                title={t('libSectionSilsilas')}
                subtitle="Assign a Silsila name when importing lessons from @UstazAbuzarhassenAbutolha to view ordered series here."
                actionTitle={t('addTelegramLesson')}
                onAction={() => router.push('/telegram-lessons' as any)}
              />
            ) : (
              silsilaList.map((s) => (
                <TouchableOpacity
                  key={s.id}
                  onPress={() =>
                    router.push({
                      pathname: '/silsila/[id]',
                      params: { id: encodeURIComponent(s.id) },
                    })
                  }
                  style={styles.silsilaCard}
                >
                  <View style={styles.silsilaIcon}>
                    <Ionicons name="albums" size={20} color={Palette.gold} />
                  </View>
                  <View style={styles.silsilaTextWrap}>
                    <Text style={styles.itemTitle}>{s.title}</Text>
                    <Text style={styles.itemSub}>
                      {s.done} / {s.count} {t('silsilaLessonsCount')}
                    </Text>
                  </View>
                  <Ionicons name="chevron-forward" size={18} color={Palette.forestGreen} />
                </TouchableOpacity>
              ))
            )
          ) : recentlyStudied.length === 0 ? (
            <EmptyView
              icon="time-outline"
              title={t('recentEmptyTitle')}
              subtitle={t('recentEmptySub')}
              actionTitle={t('telegramLessonsTitle')}
              onAction={() => router.push('/telegram-lessons' as any)}
            />
          ) : (
            recentlyStudied.map((rec) => {
              const tg = telegramLessons.find((item) => item.id === rec.lessonId);
              const title = tg?.title || rec.lessonId;
              const progressLabel =
                rec.kind === 'audio'
                  ? `${Math.floor((rec.positionSeconds || 0) / 60)}m / ${Math.floor(
                      (rec.durationSeconds || 0) / 60
                    )}m`
                  : `Page ${rec.lastPage || 1} / ${rec.totalPages || 1}`;

              return (
                <Card key={`${rec.kind}_${rec.lessonId}`} style={styles.itemCard}>
                  <View style={styles.badgeRow}>
                    <View style={[styles.statusPill, styles.statusMuted]}>
                      <Ionicons
                        name={rec.kind === 'audio' ? 'headset-outline' : 'book-outline'}
                        size={12}
                        color={Palette.forestGreen}
                      />
                      <Text style={styles.statusPillText}>
                        {progressLabel}
                        {rec.isCompleted ? ' • Completed' : ''}
                      </Text>
                    </View>
                  </View>
                  <Text style={styles.itemTitle}>{title}</Text>
                  {tg && (
                    <View style={styles.inlineActions}>
                      <TouchableOpacity
                        onPress={() =>
                          rec.kind === 'audio' ? handleOpenAudio(tg) : handleOpenPdf(tg)
                        }
                        style={styles.inlineActionBtn}
                      >
                        <Text style={styles.inlineActionText}>
                          {rec.kind === 'audio'
                            ? t('playOfflineAudioBtn')
                            : t('openOfflinePdfBtn')}
                        </Text>
                      </TouchableOpacity>
                    </View>
                  )}
                </Card>
              );
            })
          )}

          <TelegramBanner compact={false} />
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
  syncStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginHorizontal: Spacing.lg,
    marginBottom: Spacing.sm,
    paddingHorizontal: Spacing.md,
    paddingVertical: 7,
    borderRadius: Spacing.buttonRadius,
    backgroundColor: Palette.lightGreen,
  },
  syncStripText: {
    flex: 1,
    fontSize: Typography.fontSizes.xs,
    color: Palette.forestGreen,
    fontWeight: '600',
  },
  clearLinkText: {
    fontSize: Typography.fontSizes.xs,
    color: '#DC2626',
    fontWeight: '700',
  },
  telegramLibraryCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginHorizontal: Spacing.lg,
    marginBottom: Spacing.md,
    padding: Spacing.md,
    backgroundColor: Palette.white,
    borderRadius: Spacing.cardRadius,
    borderWidth: 1,
    borderColor: Palette.gold,
  },
  telegramLibraryLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    marginRight: Spacing.sm,
  },
  telegramLibraryIcon: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: Palette.forestGreen,
    alignItems: 'center',
    justifyContent: 'center',
  },
  telegramLibraryTextWrap: {
    flex: 1,
  },
  telegramLibraryTitle: {
    fontSize: Typography.fontSizes.sm + 1,
    fontWeight: Typography.fontWeights.bold,
    color: Palette.forestGreen,
  },
  telegramLibrarySub: {
    fontSize: Typography.fontSizes.xs,
    color: Palette.mutedText,
    marginTop: 2,
  },
  tabsScroll: {
    maxHeight: 48,
    marginBottom: Spacing.sm,
  },
  tabsWrap: {
    flexDirection: 'row',
    paddingHorizontal: Spacing.lg,
    gap: Spacing.sm,
    alignItems: 'center',
  },
  tabBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: Spacing.md,
    paddingVertical: 9,
    borderRadius: Spacing.chipRadius,
    backgroundColor: Palette.white,
    borderWidth: 1,
    borderColor: Palette.border,
    gap: 6,
  },
  tabBtnActive: {
    backgroundColor: Palette.forestGreen,
    borderColor: Palette.forestGreen,
  },
  tabBtnText: {
    fontSize: Typography.fontSizes.xs + 1,
    color: Palette.darkText,
    fontWeight: '600',
  },
  tabBtnTextActive: {
    color: Palette.white,
  },
  scrollContent: {
    paddingHorizontal: Spacing.lg,
    paddingBottom: Spacing.xxxl + 40,
  },
  itemCard: {
    marginBottom: Spacing.md,
  },
  badgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 6,
  },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  statusGreen: {
    backgroundColor: Palette.lightGreen,
  },
  statusMuted: {
    backgroundColor: Palette.creamMuted,
  },
  statusPillText: {
    fontSize: Typography.fontSizes.xs,
    fontWeight: '600',
    color: Palette.mutedText,
  },
  statusPillTextGreen: {
    color: Palette.forestGreen,
  },
  bookmarkPill: {
    padding: 4,
    borderRadius: 6,
    backgroundColor: Palette.goldMuted,
  },
  itemTitle: {
    fontSize: Typography.fontSizes.base,
    fontWeight: Typography.fontWeights.bold,
    color: Palette.darkText,
  },
  itemSub: {
    fontSize: Typography.fontSizes.xs + 1,
    color: Palette.mutedText,
    marginTop: 3,
  },
  inlineActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
    marginTop: Spacing.md,
  },
  inlineActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: Palette.lightGreen,
    paddingHorizontal: Spacing.md,
    paddingVertical: 7,
    borderRadius: 8,
  },
  inlineActionText: {
    fontSize: Typography.fontSizes.xs,
    fontWeight: '700',
    color: Palette.forestGreen,
  },
  inlineDangerBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#FEE2E2',
    paddingHorizontal: Spacing.md,
    paddingVertical: 7,
    borderRadius: 8,
  },
  inlineDangerText: {
    fontSize: Typography.fontSizes.xs,
    fontWeight: '700',
    color: '#DC2626',
  },
  silsilaCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Palette.white,
    borderRadius: Spacing.cardRadius,
    padding: Spacing.md,
    marginBottom: Spacing.md,
    borderWidth: 1,
    borderColor: Palette.border,
    gap: Spacing.md,
  },
  silsilaIcon: {
    width: 44,
    height: 44,
    borderRadius: 10,
    backgroundColor: Palette.forestGreen,
    alignItems: 'center',
    justifyContent: 'center',
  },
  silsilaTextWrap: {
    flex: 1,
  },
});
