import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';

import { EmptyView } from '@/components/StateViews';
import { TelegramBanner } from '@/components/TelegramBanner';
import { Palette } from '@/constants/Colors';
import { Typography, Spacing } from '@/constants/Theme';
import { INITIAL_SAMPLE_DOWNLOADS } from '@/constants/sampleData';
import { DownloadItem } from '@/types';
import { useLanguage } from '@/i18n/LanguageContext';
import { Paths } from 'expo-file-system';
import { storageService } from '@/services/storageService';

export default function DownloadsScreen() {
  const router = useRouter();
  const { t } = useLanguage();

  const [downloads, setDownloads] = useState<DownloadItem[]>(INITIAL_SAMPLE_DOWNLOADS);
  const [filterType, setFilterType] = useState<'all' | 'audio' | 'pdf'>('all');

  const filteredItems = downloads.filter((item) => {
    if (filterType === 'all') return true;
    return item.type === filterType;
  });

  const availableGb = Paths.availableDiskSpace
    ? (Paths.availableDiskSpace / (1024 * 1024 * 1024)).toFixed(1)
    : '24.5';

  const handleDelete = (id: string, title: string) => {
    Alert.alert(
      t('deleteFile'),
      `Delete "${title}" from offline downloads?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: t('deleteFile'),
          style: 'destructive',
          onPress: async () => {
            const item = downloads.find((d) => d.id === id);
            if (item) {
              const filename = `${item.lessonId}.${item.type === 'audio' ? 'mp3' : 'pdf'}`;
              await storageService.removeDownloadedMedia(filename);
            }
            setDownloads((prev) => prev.filter((d) => d.id !== id));
          },
        },
      ]
    );
  };

  const handleTogglePause = (id: string) => {
    setDownloads((prev) =>
      prev.map((d) => {
        if (d.id === id) {
          const nextStatus = d.status === 'paused' ? 'downloading' : 'paused';
          return { ...d, status: nextStatus };
        }
        return d;
      })
    );
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar style="dark" />
      <View style={styles.container}>
        {/* Header */}
        <View style={styles.header}>
          <Text style={styles.title}>{t('downloadsHeader')}</Text>
          <Text style={styles.subtitle}>{t('downloadsSub')}</Text>
        </View>

        {/* Device Storage Usage Bar */}
        <View style={styles.storageCard}>
          <View style={styles.storageHeaderRow}>
            <View style={styles.storageInfoLeft}>
              <Ionicons name="hardware-chip-outline" size={18} color={Palette.forestGreen} />
              <Text style={styles.storageLabel}>{t('storageUsed')}: <Text style={styles.storageVal}>57.6 MB</Text></Text>
            </View>
            <Text style={styles.storageFree}>{t('freeSpace')}: {availableGb} GB</Text>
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
                      onPress={() => handleDelete(item.id, item.title)}
                      style={styles.deleteBtn}
                      accessibilityRole="button"
                      accessibilityLabel={`${t('deleteFile')} ${item.title}`}
                    >
                      <Ionicons name="trash-outline" size={18} color={Palette.mutedText} />
                    </TouchableOpacity>
                  </View>

                  {/* Progress bar if downloading or paused */}
                  {item.status !== 'completed' && (
                    <View style={styles.progressContainer}>
                      <View style={styles.progressRow}>
                        <Text style={styles.statusText}>
                          {item.status === 'paused' ? t('pauseDownload') : 'Downloading...'} (
                          {Math.round(item.progress * 100)}%)
                        </Text>
                        <TouchableOpacity
                          onPress={() => handleTogglePause(item.id)}
                          style={styles.pauseBtn}
                        >
                          <Ionicons
                            name={item.status === 'paused' ? 'play' : 'pause'}
                            size={14}
                            color={Palette.forestGreen}
                          />
                          <Text style={styles.pauseBtnText}>
                            {item.status === 'paused' ? t('resumeDownload') : t('pauseDownload')}
                          </Text>
                        </TouchableOpacity>
                      </View>
                      <View style={styles.progressBarTrack}>
                        <View
                          style={[
                            styles.progressBarFill,
                            { width: `${item.progress * 100}%` },
                          ]}
                        />
                      </View>
                    </View>
                  )}

                  {/* Open Action if completed */}
                  {item.status === 'completed' && (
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
                    </View>
                  )}
                </View>
              );
            })
          )}

          {/* Phase 2 Notice */}
          <View style={styles.noticeBox}>
            <Ionicons name="information-circle-outline" size={16} color={Palette.forestGreen} />
            <Text style={styles.noticeText}>{t('offlineNotice')}</Text>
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
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.md,
    marginBottom: Spacing.sm,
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
  storageCard: {
    backgroundColor: Palette.white,
    marginHorizontal: Spacing.lg,
    borderRadius: Spacing.cardRadius,
    padding: Spacing.md,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    marginBottom: Spacing.sm,
  },
  storageHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  storageInfoLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  storageLabel: {
    fontSize: Typography.fontSizes.xs + 1,
    color: Palette.darkText,
  },
  storageVal: {
    fontWeight: 'bold',
    color: Palette.forestGreen,
  },
  storageFree: {
    fontSize: Typography.fontSizes.xs,
    color: Palette.mutedText,
  },
  storageBarBg: {
    height: 6,
    backgroundColor: '#E5E7EB',
    borderRadius: 3,
    overflow: 'hidden',
  },
  storageBarFill: {
    width: '18%',
    height: 6,
    backgroundColor: Palette.gold,
    borderRadius: 3,
  },
  filterRow: {
    flexDirection: 'row',
    paddingHorizontal: Spacing.lg,
    marginBottom: Spacing.sm,
    gap: Spacing.xs + 2,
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
  },
  metaWrap: {
    flex: 1,
    marginLeft: Spacing.md,
  },
  itemTitle: {
    fontSize: Typography.fontSizes.sm + 1,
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
  progressContainer: {
    marginTop: Spacing.sm,
    paddingTop: Spacing.xs,
    borderTopWidth: 1,
    borderTopColor: '#F3F4F6',
  },
  progressRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  statusText: {
    fontSize: Typography.fontSizes.xs,
    color: Palette.mutedText,
  },
  pauseBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  pauseBtnText: {
    fontSize: Typography.fontSizes.xs,
    color: Palette.forestGreen,
    fontWeight: 'bold',
  },
  progressBarTrack: {
    height: 4,
    backgroundColor: '#E5E7EB',
    borderRadius: 2,
  },
  progressBarFill: {
    height: 4,
    backgroundColor: Palette.forestGreen,
    borderRadius: 2,
  },
  cardActionRow: {
    marginTop: Spacing.sm,
    paddingTop: Spacing.xs,
    borderTopWidth: 1,
    borderTopColor: '#F3F4F6',
    flexDirection: 'row',
    justifyContent: 'flex-end',
  },
  openBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: Spacing.md,
    paddingVertical: 5,
    backgroundColor: '#E8F5E9',
    borderRadius: 6,
  },
  openBtnText: {
    fontSize: Typography.fontSizes.xs + 1,
    fontWeight: 'bold',
    color: Palette.forestGreen,
  },
  noticeBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#E8F5E9',
    borderRadius: Spacing.buttonRadius,
    padding: Spacing.md,
    gap: 8,
    marginVertical: Spacing.md,
    borderWidth: 1,
    borderColor: '#C6F6D5',
  },
  noticeText: {
    fontSize: Typography.fontSizes.xs,
    color: Palette.forestGreen,
    flex: 1,
    lineHeight: 18,
  },
});
