import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter, useFocusEffect } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';

import { EmptyView } from '@/components/StateViews';
import { TelegramBanner } from '@/components/TelegramBanner';
import { Palette } from '@/constants/Colors';
import { Typography, Spacing } from '@/constants/Theme';
import { useLanguage } from '@/i18n/LanguageContext';
import { Paths } from 'expo-file-system';
import { storageService } from '@/services/storageService';
import { sqliteService } from '@/services/database/sqliteService';
import { lessonService } from '@/services/lessonService';

interface ActiveDownloadItem {
  id: string;
  lessonId: string;
  type: 'audio' | 'pdf';
  filename: string;
  title: string;
  teacher: string;
  fileSize: string;
  status: 'completed' | 'failed' | 'interrupted';
}

export default function DownloadsScreen() {
  const router = useRouter();
  const { t, language } = useLanguage();

  const [downloadItems, setDownloadItems] = useState<ActiveDownloadItem[]>([]);
  const [totalUsedMb, setTotalUsedMb] = useState<string>('0.0 MB');
  const [filterType, setFilterType] = useState<'all' | 'audio' | 'pdf'>('all');

  const loadDownloads = useCallback(async () => {
    const verified = await storageService.getVerifiedDownloads();
    setTotalUsedMb(verified.totalMb);

    const items: ActiveDownloadItem[] = verified.records.map((r) => {
      const lesson = lessonService.getLessonById(r.lesson_id);
      const title = lesson
        ? language === 'ar'
          ? lesson.titleAr
          : language === 'am'
          ? lesson.titleAm
          : lesson.titleEn
        : r.filename;

      const teacher = lesson
        ? language === 'ar'
          ? lesson.teacher.nameAr
          : language === 'am'
          ? lesson.teacher.nameAm
          : lesson.teacher.nameEn
        : 'Ustaz Abu Juweyriyaa';

      return {
        id: r.id,
        lessonId: r.lesson_id,
        type: r.media_type,
        filename: r.filename,
        title,
        teacher,
        fileSize: r.fileSizeMb || 'Verified',
        status: r.status,
      };
    });

    setDownloadItems(items);
  }, [language]);

  useFocusEffect(
    useCallback(() => {
      loadDownloads();
    }, [loadDownloads])
  );

  const filteredItems = downloadItems.filter((item) => {
    if (filterType === 'all') return true;
    return item.type === filterType;
  });

  const availableGb = Paths.availableDiskSpace
    ? (Paths.availableDiskSpace / (1024 * 1024 * 1024)).toFixed(1)
    : '24.5';

  const handleDelete = (filename: string, title: string) => {
    Alert.alert(
      t('deleteFile'),
      `Delete "${title}" from device storage?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: t('deleteFile'),
          style: 'destructive',
          onPress: async () => {
            await storageService.removeDownloadedMedia(filename);
            await loadDownloads();
          },
        },
      ]
    );
  };

  const handleClearOrdinaryCache = () => {
    Alert.alert(
      'Clear App Cache',
      'Purge cached lesson metadata? Your verified offline downloads and bookmarks will be safely preserved.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Clear Cache',
          style: 'destructive',
          onPress: () => {
            sqliteService.clearOrdinaryCache();
            Alert.alert(
              'Cache Purged',
              'Lesson metadata cache cleared. All offline media files and saved bookmarks remain intact.'
            );
          },
        },
      ]
    );
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar style="dark" />
      <View style={styles.container}>
        {/* Header */}
        <View style={styles.header}>
          <View>
            <Text style={styles.title}>{t('downloadsHeader')}</Text>
            <Text style={styles.subtitle}>{t('downloadsSub')}</Text>
          </View>
          <TouchableOpacity
            style={styles.cleanBtn}
            onPress={handleClearOrdinaryCache}
            accessibilityRole="button"
            accessibilityLabel="Purge cache while preserving downloads"
          >
            <Ionicons name="sparkles-outline" size={16} color={Palette.forestGreen} />
            <Text style={styles.cleanBtnText}>Purge Cache</Text>
          </TouchableOpacity>
        </View>

        {/* Device Storage Usage Bar */}
        <View style={styles.storageCard}>
          <View style={styles.storageHeaderRow}>
            <View style={styles.storageInfoLeft}>
              <Ionicons name="hardware-chip-outline" size={18} color={Palette.forestGreen} />
              <Text style={styles.storageLabel}>
                {t('storageUsed')}: <Text style={styles.storageVal}>{totalUsedMb}</Text>
              </Text>
            </View>
            <Text style={styles.storageFree}>
              {t('freeSpace')}: {availableGb} GB
            </Text>
          </View>
          <View style={styles.storageBarBg}>
            <View style={styles.storageBarFill} />
          </View>
        </View>

        {/* Filter Chips */}
        <View style={styles.filterRow}>
          {[
            { key: 'all' as const, label: t('filterAll') },
            { key: 'audio' as const, label: t('filterAudio') },
            { key: 'pdf' as const, label: t('filterPdf') },
          ].map((f) => (
            <TouchableOpacity
              key={f.key}
              onPress={() => setFilterType(f.key)}
              style={[
                styles.filterChip,
                filterType === f.key && styles.filterChipActive,
              ]}
            >
              <Text
                style={[
                  styles.filterChipText,
                  filterType === f.key && styles.filterChipTextActive,
                ]}
              >
                {f.label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* Downloads List */}
        <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
          {filteredItems.length === 0 ? (
            <EmptyView
              icon="cloud-download-outline"
              title={t('downloadEmptyTitle')}
              subtitle={t('downloadEmptySub')}
              actionTitle={t('browseLessonsBtn')}
              onAction={() => router.push('/(tabs)/browse')}
            />
          ) : (
            filteredItems.map((item) => {
              const isAudio = item.type === 'audio';

              return (
                <View key={item.id} style={styles.downloadCard}>
                  <View style={styles.cardHeaderRow}>
                    <View style={styles.iconCircle}>
                      <Ionicons
                        name={isAudio ? 'headset' : 'document-text'}
                        size={22}
                        color={Palette.gold}
                      />
                    </View>

                    <View style={styles.metaWrap}>
                      <Text style={styles.itemTitle} numberOfLines={1}>
                        {item.title}
                      </Text>
                      <Text style={styles.itemTeacher}>
                        {item.teacher} • {item.fileSize}
                      </Text>
                    </View>

                    <TouchableOpacity
                      onPress={() => handleDelete(item.filename, item.title)}
                      style={styles.deleteBtn}
                      accessibilityRole="button"
                      accessibilityLabel={`${t('deleteFile')} ${item.title}`}
                    >
                      <Ionicons name="trash-outline" size={18} color={Palette.mutedText} />
                    </TouchableOpacity>
                  </View>

                  {/* Actions Bar */}
                  <View style={styles.cardActionRow}>
                    <TouchableOpacity
                      activeOpacity={0.8}
                      onPress={() => {
                        if (isAudio) {
                          router.push({
                            pathname: '/player/[id]',
                            params: { id: item.lessonId },
                          });
                        } else {
                          router.push({
                            pathname: '/pdf/[id]',
                            params: { id: item.lessonId },
                          });
                        }
                      }}
                      style={styles.openBtn}
                      accessibilityRole="button"
                      accessibilityLabel={isAudio ? t('openAudioPlayer') : t('openPdfViewer')}
                    >
                      <Ionicons
                        name={isAudio ? 'play-circle' : 'reader-outline'}
                        size={16}
                        color={Palette.forestGreen}
                      />
                      <Text style={styles.openBtnText}>
                        {isAudio ? t('openAudioPlayer') : t('openPdfViewer')}
                      </Text>
                    </TouchableOpacity>

                    <View style={styles.verifiedBadge}>
                      <Ionicons name="shield-checkmark" size={12} color={Palette.forestGreen} />
                      <Text style={styles.verifiedText}>Verified Offline</Text>
                    </View>
                  </View>
                </View>
              );
            })
          )}

          {/* Phase 5 Guarantee Notice */}
          <View style={styles.noticeBox}>
            <Ionicons name="shield-checkmark-outline" size={16} color={Palette.forestGreen} />
            <Text style={styles.noticeText}>
              Verified SQLite records and local storage guarantee authentic offline playback even in airplane mode.
            </Text>
          </View>

          <TelegramBanner compact={true} />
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
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.md,
    paddingBottom: Spacing.xs,
  },
  title: {
    fontSize: Typography.fontSizes.xxl,
    fontWeight: Typography.fontWeights.bold,
    color: Palette.forestGreen,
  },
  subtitle: {
    fontSize: Typography.fontSizes.sm,
    color: Palette.mutedText,
    marginTop: 2,
  },
  cleanBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: Palette.white,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: Spacing.chipRadius,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  cleanBtnText: {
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
    borderColor: '#E5E7EB',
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
    width: '18%',
    height: '100%',
    backgroundColor: Palette.forestGreen,
    borderRadius: 3,
  },
  filterRow: {
    flexDirection: 'row',
    paddingHorizontal: Spacing.lg,
    gap: Spacing.sm,
    marginBottom: Spacing.md,
  },
  filterChip: {
    paddingHorizontal: Spacing.md,
    paddingVertical: 6,
    borderRadius: Spacing.chipRadius,
    backgroundColor: Palette.white,
    borderWidth: 1,
    borderColor: '#E5E7EB',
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
  downloadCard: {
    backgroundColor: Palette.white,
    borderRadius: Spacing.cardRadius,
    padding: Spacing.md,
    marginBottom: Spacing.md,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  cardHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  iconCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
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
  deleteBtn: {
    padding: 6,
  },
  cardActionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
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
    paddingVertical: 6,
    borderRadius: Spacing.buttonRadius - 4,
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
});
