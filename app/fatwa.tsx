import React, { useCallback, useMemo, useState } from 'react';
import {
  Alert,
  Modal,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';

import { Button } from '@/components/Button';
import { MediaDownloadControls } from '@/components/MediaDownloadControls';
import { SearchInput } from '@/components/SearchInput';
import { EmptyView, LoadingView } from '@/components/StateViews';
import { TelegramLessonModal } from '@/components/TelegramLessonModal';
import { Palette } from '@/constants/Colors';
import { SHEIKH_ABU_DHAR_SCHOLAR } from '@/constants/scholar';
import { Spacing, Typography } from '@/constants/Theme';
import { usePlayer } from '@/context/PlayerContext';
import { useLanguage } from '@/i18n/LanguageContext';
import { localManifestService } from '@/services/localManifestService';
import {
  filterTelegramLessons,
  telegramLessonService,
} from '@/services/telegramLessonService';
import { telegramMediaService } from '@/services/telegramMediaService';
import {
  CreateTelegramLessonInput,
  SavedTelegramLesson,
} from '@/types/telegramLesson';
import { openTelegramPost } from '@/utils/openTelegram';

const SCHEDULE_STORAGE_KEY = '@durus_weekly_schedule_v1';

interface WeeklyClassEntry {
  id: string;
  day: string;
  time: string;
  kitab: string;
}

type FatwaFilter = 'all' | 'audio' | 'aqeedah' | 'fiqh' | 'other';

export default function FatwaArchiveScreen() {
  const router = useRouter();
  const { t } = useLanguage();
  const { currentLesson, playLocalAudioLesson } = usePlayer();

  const [lessons, setLessons] = useState<SavedTelegramLesson[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [activeFilter, setActiveFilter] = useState<FatwaFilter>('all');
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});
  const [modalVisible, setModalVisible] = useState(false);

  const [scheduleVisible, setScheduleVisible] = useState(false);
  const [scheduleEntries, setScheduleEntries] = useState<WeeklyClassEntry[]>([]);
  const [schedDay, setSchedDay] = useState('');
  const [schedTime, setSchedTime] = useState('');
  const [schedKitab, setSchedKitab] = useState('');

  const loadFatwas = useCallback(async () => {
    setIsLoading(true);
    try {
      const [reconciled, rawSchedule] = await Promise.all([
        telegramLessonService.reconcileMissingDownloads((l) =>
          telegramMediaService.hasVerifiedLessonFile(l)
        ),
        AsyncStorage.getItem(SCHEDULE_STORAGE_KEY),
      ]);
      setLessons(reconciled);
      if (rawSchedule) {
        const parsed = JSON.parse(rawSchedule);
        if (Array.isArray(parsed)) setScheduleEntries(parsed);
      }
    } catch {
      // Preserve UI state safely
    } finally {
      setIsLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadFatwas();
    }, [loadFatwas])
  );

  const fatwaItems = useMemo(() => {
    const filtered = filterTelegramLessons(lessons, { query: searchQuery });
    return filtered.filter((item) => {
      if (activeFilter === 'audio') return item.resourceType === 'audio';
      if (activeFilter === 'aqeedah') return item.category === 'aqeedah';
      if (activeFilter === 'fiqh') return item.category === 'fiqh';
      if (activeFilter === 'other') {
        return item.category !== 'aqeedah' && item.category !== 'fiqh';
      }
      return true;
    });
  }, [lessons, searchQuery, activeFilter]);

  const toggleExpanded = (id: string) => {
    setExpandedIds((curr) => ({ ...curr, [id]: !curr[id] }));
  };

  const handleShareFatwa = async (item: SavedTelegramLesson) => {
    try {
      await Share.share({
        message: `${item.title}\n${item.teacherName || SHEIKH_ABU_DHAR_SCHOLAR.nameAm}\n${item.description || ''}\n${item.telegramUrl}`.trim(),
      });
    } catch {}
  };

  const handleListenAudio = async (item: SavedTelegramLesson) => {
    const verified = await telegramMediaService.verifyLessonMedia(item);
    if (!verified.exists || !verified.uri) {
      await loadFatwas();
      Alert.alert(
        t('notDownloadedBadge'),
        'Audio answer is not downloaded yet. Import an audio file or download it below first.'
      );
      return;
    }
    await playLocalAudioLesson(item, verified.uri);
  };

  const handleSaveFatwa = async (payload: CreateTelegramLessonInput) => {
    await telegramLessonService.saveLesson({
      ...payload,
      teacherName: payload.teacherName?.trim() || SHEIKH_ABU_DHAR_SCHOLAR.nameAm,
      attribution:
        payload.attribution?.trim() ||
        `${SHEIKH_ABU_DHAR_SCHOLAR.dualHeaderTitle} • ${payload.telegramUrl}`,
    });
    const all = await telegramLessonService.loadLessons();
    await localManifestService.syncManifestWithSavedLessons(all);
    await loadFatwas();
  };

  const handleAddScheduleEntry = async () => {
    if (!schedDay.trim() || !schedKitab.trim()) return;
    const next: WeeklyClassEntry[] = [
      ...scheduleEntries,
      {
        id: `sched_${Date.now()}`,
        day: schedDay.trim(),
        time: schedTime.trim() || 'After Maghrib',
        kitab: schedKitab.trim(),
      },
    ];
    setScheduleEntries(next);
    setSchedDay('');
    setSchedTime('');
    setSchedKitab('');
    await AsyncStorage.setItem(SCHEDULE_STORAGE_KEY, JSON.stringify(next));
  };

  const handleRemoveScheduleEntry = async (id: string) => {
    const next = scheduleEntries.filter((e) => e.id !== id);
    setScheduleEntries(next);
    await AsyncStorage.setItem(SCHEDULE_STORAGE_KEY, JSON.stringify(next));
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar style="dark" />
      <View style={styles.container}>
        {/* Top Bar matching Fatwa Archive screenshot */}
        <View style={styles.topBar}>
          <TouchableOpacity
            onPress={() => router.back()}
            style={styles.backBtn}
            accessibilityRole="button"
            accessibilityLabel="Back"
          >
            <Ionicons name="arrow-back" size={20} color={Palette.forestGreen} />
          </TouchableOpacity>
          <View style={styles.topTitleWrap}>
            <Text style={styles.topTitle} numberOfLines={1}>
              {t('fatwaArchiveTitle')} ({fatwaItems.length})
            </Text>
            <Text style={styles.topSub} numberOfLines={1}>
              {SHEIKH_ABU_DHAR_SCHOLAR.nameAm} • {SHEIKH_ABU_DHAR_SCHOLAR.channelHandle}
            </Text>
          </View>
          <TouchableOpacity
            onPress={() => setModalVisible(true)}
            style={styles.addBtn}
            accessibilityRole="button"
            accessibilityLabel={t('addTelegramLesson')}
          >
            <Ionicons name="add" size={20} color={Palette.white} />
          </TouchableOpacity>
        </View>

        <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
          {/* Archive Heading + Weekly Class Schedule Pill */}
          <View style={styles.archiveHeaderRow}>
            <Text style={styles.archiveTitle}>
              {t('fatwaArchiveTitle')} ({fatwaItems.length})
            </Text>
            <TouchableOpacity
              onPress={() => setScheduleVisible(true)}
              style={styles.scheduleBtn}
              accessibilityRole="button"
            >
              <Ionicons name="calendar-outline" size={14} color={Palette.forestGreen} />
              <Text style={styles.scheduleBtnText}>{t('weeklyScheduleBtn')}</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.searchWrap}>
            <SearchInput
              value={searchQuery}
              onChangeText={setSearchQuery}
              placeholder={t('searchPlaceholder')}
              onClear={() => setSearchQuery('')}
            />
          </View>

          {/* Filter Chips matching Screenshot 1 */}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.chipsRow}
          >
            {(
              [
                { key: 'all', label: t('filterAll'), icon: null },
                { key: 'audio', label: t('resourceAudio'), icon: 'headset-outline' },
                { key: 'aqeedah', label: 'Aqeedah', icon: null },
                { key: 'fiqh', label: 'Fiqh', icon: null },
                { key: 'other', label: 'Family / Other', icon: null },
              ] as {
                key: FatwaFilter;
                label: string;
                icon: keyof typeof Ionicons.glyphMap | null;
              }[]
            ).map((chip) => {
              const active = activeFilter === chip.key;
              return (
                <TouchableOpacity
                  key={chip.key}
                  onPress={() => setActiveFilter(chip.key)}
                  style={[styles.chip, active && styles.chipActive]}
                >
                  {chip.icon && (
                    <Ionicons
                      name={chip.icon}
                      size={13}
                      color={active ? Palette.white : Palette.forestGreen}
                    />
                  )}
                  <Text style={[styles.chipText, active && styles.chipTextActive]}>
                    {chip.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>

          {isLoading ? (
            <LoadingView message={t('loading')} />
          ) : fatwaItems.length === 0 ? (
            <EmptyView
              icon="chatbubbles-outline"
              title="No Saved Fatwas or Q&As Yet"
              subtitle={`Save Q&A / Fatwa posts or audio answers directly from ${SHEIKH_ABU_DHAR_SCHOLAR.channelUrl}.`}
              actionTitle={t('addTelegramLesson')}
              onAction={() => setModalVisible(true)}
            />
          ) : (
            <View style={styles.cardsList}>
              {fatwaItems.map((item) => {
                const expanded = expandedIds[item.id] ?? true;
                const isAudio = item.resourceType === 'audio';
                const isDownloaded =
                  item.downloadStatus === 'downloaded' &&
                  Boolean(item.localAudioRelativePath || item.localPdfRelativePath);

                return (
                  <View key={item.id} style={styles.fatwaCard}>
                    <TouchableOpacity
                      onPress={() => toggleExpanded(item.id)}
                      style={styles.cardTopRow}
                      activeOpacity={0.75}
                    >
                      <View style={styles.audioCircle}>
                        <Ionicons
                          name={isAudio ? 'volume-high-outline' : 'document-text-outline'}
                          size={20}
                          color={Palette.forestGreen}
                        />
                      </View>
                      <View style={styles.cardTitleWrap}>
                        <Text style={styles.cardTitle}>{item.title}</Text>
                        <Text style={styles.cardSubMeta} numberOfLines={1}>
                          {item.category.toUpperCase()} •{' '}
                          {isDownloaded ? t('downloadedBadge') : t('metadataOnlyBadge')}
                        </Text>
                      </View>
                      <Ionicons
                        name={expanded ? 'chevron-up' : 'chevron-down'}
                        size={18}
                        color={Palette.mutedText}
                      />
                    </TouchableOpacity>

                    {expanded && (
                      <View style={styles.answerBody}>
                        <Text style={styles.answerHeader}>ANSWER / SOURCE:</Text>
                        {item.description ? (
                          <Text style={styles.answerText}>{item.description}</Text>
                        ) : null}

                        <Text style={styles.metaLine}>
                          • {item.teacherName || SHEIKH_ABU_DHAR_SCHOLAR.dualHeaderTitle}
                        </Text>

                        <TouchableOpacity
                          onPress={() => openTelegramPost(item.telegramUrl)}
                          style={styles.linkLineBtn}
                        >
                          <Text style={styles.linkLineText} numberOfLines={1}>
                            {item.telegramUrl}
                          </Text>
                        </TouchableOpacity>

                        {/* Action buttons matching Screenshot 1 */}
                        <View style={styles.cardButtonsRow}>
                          <TouchableOpacity
                            onPress={() =>
                              isAudio
                                ? handleListenAudio(item)
                                : router.push({
                                    pathname: '/lesson/[id]',
                                    params: { id: item.id },
                                  })
                            }
                            style={styles.listenBtn}
                          >
                            <Ionicons
                              name={isAudio ? 'volume-high' : 'open-outline'}
                              size={16}
                              color={Palette.white}
                            />
                            <Text style={styles.listenBtnText}>
                              {isAudio ? 'Listen to Audio Answer' : t('openPostBtn')}
                            </Text>
                          </TouchableOpacity>

                          <TouchableOpacity
                            onPress={() => handleShareFatwa(item)}
                            style={styles.shareBtn}
                          >
                            <Ionicons
                              name="copy-outline"
                              size={15}
                              color={Palette.forestGreen}
                            />
                            <Text style={styles.shareBtnText}>Copy & Share</Text>
                          </TouchableOpacity>
                        </View>

                        <MediaDownloadControls
                          lesson={item}
                          mediaType={
                            item.resourceType === 'pdf' || item.resourceType === 'book'
                              ? 'pdf'
                              : 'audio'
                          }
                          activePlayingLessonId={currentLesson?.id}
                          onStatusChanged={loadFatwas}
                          onOpenDownloaded={() => handleListenAudio(item)}
                        />
                      </View>
                    )}
                  </View>
                );
              })}
            </View>
          )}
        </ScrollView>
      </View>

      {/* Weekly Class Schedule Modal */}
      <Modal
        visible={scheduleVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setScheduleVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>{t('weeklyScheduleBtn')}</Text>
              <TouchableOpacity onPress={() => setScheduleVisible(false)}>
                <Ionicons name="close" size={22} color={Palette.darkText} />
              </TouchableOpacity>
            </View>
            <Text style={styles.modalSub}>
              {SHEIKH_ABU_DHAR_SCHOLAR.dualHeaderTitle} ({SHEIKH_ABU_DHAR_SCHOLAR.channelHandle})
            </Text>

            <ScrollView style={styles.scheduleList}>
              {scheduleEntries.length === 0 ? (
                <Text style={styles.scheduleEmpty}>
                  No weekly classes recorded yet. Check {SHEIKH_ABU_DHAR_SCHOLAR.channelHandle} or add your local class times below.
                </Text>
              ) : (
                scheduleEntries.map((entry) => (
                  <View key={entry.id} style={styles.scheduleItem}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.scheduleDay}>
                        {entry.day} • {entry.time}
                      </Text>
                      <Text style={styles.scheduleKitab}>{entry.kitab}</Text>
                    </View>
                    <TouchableOpacity onPress={() => handleRemoveScheduleEntry(entry.id)}>
                      <Ionicons name="trash-outline" size={18} color="#DC2626" />
                    </TouchableOpacity>
                  </View>
                ))
              )}
            </ScrollView>

            <View style={styles.scheduleForm}>
              <TextInput
                value={schedDay}
                onChangeText={setSchedDay}
                placeholder="Day (e.g., Saturday)"
                placeholderTextColor="#9CA3AF"
                style={styles.input}
              />
              <TextInput
                value={schedTime}
                onChangeText={setSchedTime}
                placeholder="Time (e.g., After Maghrib)"
                placeholderTextColor="#9CA3AF"
                style={styles.input}
              />
              <TextInput
                value={schedKitab}
                onChangeText={setSchedKitab}
                placeholder="Kitab / Class Topic"
                placeholderTextColor="#9CA3AF"
                style={styles.input}
              />
              <Button
                title="Add Class Time"
                variant="primary"
                onPress={handleAddScheduleEntry}
              />
            </View>
          </View>
        </View>
      </Modal>

      <TelegramLessonModal
        visible={modalVisible}
        editingLesson={null}
        initialTeacherName={SHEIKH_ABU_DHAR_SCHOLAR.nameAm}
        initialCategory="fiqh"
        initialResourceType="audio"
        onClose={() => setModalVisible(false)}
        onSubmit={handleSaveFatwa}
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
    backgroundColor: Palette.white,
    borderBottomWidth: 1,
    borderBottomColor: Palette.border,
    gap: 10,
  },
  backBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: Palette.lightGreen,
    alignItems: 'center',
    justifyContent: 'center',
  },
  topTitleWrap: {
    flex: 1,
  },
  topTitle: {
    fontSize: Typography.fontSizes.base,
    fontWeight: '800',
    color: Palette.darkText,
  },
  topSub: {
    fontSize: 11,
    color: Palette.forestGreen,
    fontWeight: '600',
  },
  addBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: Palette.forestGreen,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scrollContent: {
    padding: Spacing.lg,
    paddingBottom: Spacing.xxxl + 40,
  },
  archiveHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    marginBottom: Spacing.md,
  },
  archiveTitle: {
    fontSize: Typography.fontSizes.lg,
    fontWeight: '800',
    color: Palette.darkText,
  },
  scheduleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: Palette.lightGreen,
    borderWidth: 1,
    borderColor: '#BBF7D0',
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 10,
  },
  scheduleBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: Palette.forestGreen,
  },
  searchWrap: {
    marginBottom: Spacing.sm,
  },
  chipsRow: {
    gap: 8,
    paddingBottom: Spacing.md,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: Palette.white,
    borderWidth: 1,
    borderColor: Palette.border,
  },
  chipActive: {
    backgroundColor: Palette.forestGreen,
    borderColor: Palette.forestGreen,
  },
  chipText: {
    fontSize: 12,
    fontWeight: '600',
    color: Palette.darkText,
  },
  chipTextActive: {
    color: Palette.white,
  },
  cardsList: {
    gap: Spacing.md,
  },
  fatwaCard: {
    backgroundColor: Palette.white,
    borderRadius: 16,
    padding: Spacing.md,
    borderWidth: 1,
    borderColor: Palette.border,
  },
  cardTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  audioCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: Palette.lightGreen,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardTitleWrap: {
    flex: 1,
  },
  cardTitle: {
    fontSize: Typography.fontSizes.base,
    fontWeight: '700',
    color: Palette.darkText,
  },
  cardSubMeta: {
    fontSize: 11,
    fontWeight: '600',
    color: Palette.forestGreen,
    marginTop: 2,
  },
  answerBody: {
    marginTop: Spacing.sm,
    paddingTop: Spacing.sm,
    borderTopWidth: 1,
    borderTopColor: '#F3F4F6',
  },
  answerHeader: {
    fontSize: 11,
    fontWeight: '800',
    color: Palette.forestGreen,
    letterSpacing: 0.5,
    marginBottom: 4,
  },
  answerText: {
    fontSize: Typography.fontSizes.sm,
    color: Palette.darkText,
    lineHeight: 20,
    marginBottom: 8,
  },
  metaLine: {
    fontSize: Typography.fontSizes.xs,
    color: Palette.mutedText,
    marginBottom: 4,
  },
  linkLineBtn: {
    marginBottom: 10,
  },
  linkLineText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#0369A1',
  },
  cardButtonsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 6,
  },
  listenBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: Palette.forestGreen,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 10,
  },
  listenBtnText: {
    color: Palette.white,
    fontSize: 12,
    fontWeight: '700',
  },
  shareBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: Palette.creamMuted,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 10,
  },
  shareBtnText: {
    color: Palette.forestGreen,
    fontSize: 12,
    fontWeight: '700',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'flex-end',
  },
  modalCard: {
    backgroundColor: Palette.white,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: Spacing.lg,
    maxHeight: '85%',
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  modalTitle: {
    fontSize: Typography.fontSizes.lg,
    fontWeight: '800',
    color: Palette.darkText,
  },
  modalSub: {
    fontSize: 12,
    color: Palette.forestGreen,
    fontWeight: '600',
    marginBottom: Spacing.md,
  },
  scheduleList: {
    maxHeight: 220,
    marginBottom: Spacing.md,
  },
  scheduleEmpty: {
    fontSize: Typography.fontSizes.xs,
    color: Palette.mutedText,
    lineHeight: 18,
    paddingVertical: 12,
  },
  scheduleItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Palette.warmCream,
    padding: 10,
    borderRadius: 10,
    marginBottom: 8,
  },
  scheduleDay: {
    fontSize: 12,
    fontWeight: '700',
    color: Palette.forestGreen,
  },
  scheduleKitab: {
    fontSize: Typography.fontSizes.sm,
    color: Palette.darkText,
    marginTop: 2,
  },
  scheduleForm: {
    gap: 8,
  },
  input: {
    backgroundColor: Palette.warmCream,
    borderWidth: 1,
    borderColor: Palette.border,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
    fontSize: Typography.fontSizes.sm,
    color: Palette.darkText,
  },
});
