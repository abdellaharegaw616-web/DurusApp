import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  SafeAreaView,
  ScrollView,
  TouchableOpacity,
  Share,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

import { Button } from '@/components/Button';
import { Palette } from '@/constants/Colors';
import { Typography, Spacing } from '@/constants/Theme';
import { SAMPLE_LESSONS } from '@/constants/sampleData';
import { useLanguage } from '@/i18n/LanguageContext';
import { openOfficialTelegram, OFFICIAL_TELEGRAM_URL } from '@/utils/openTelegram';

export default function LessonDetailsScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t, language } = useLanguage();

  const lesson =
    SAMPLE_LESSONS.find((l) => l.id === id) || SAMPLE_LESSONS[0];

  const title =
    language === 'ar'
      ? lesson.titleAr
      : language === 'am'
      ? lesson.titleAm
      : lesson.titleEn;

  const teacher =
    language === 'ar'
      ? lesson.teacherAr
      : language === 'am'
      ? lesson.teacherAm
      : lesson.teacherEn;

  const description =
    language === 'ar'
      ? lesson.descriptionAr
      : language === 'am'
      ? lesson.descriptionAm
      : lesson.descriptionEn;

  const handleShare = async () => {
    try {
      await Share.share({
        message: `${title} - ${teacher}\n${OFFICIAL_TELEGRAM_URL}`,
        title: title,
      });
    } catch {
      // Ignore cancel
    }
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar style="dark" />
      {/* Top Navigation Bar */}
      <View style={styles.navBar}>
        <TouchableOpacity
          activeOpacity={0.7}
          onPress={() => router.back()}
          style={styles.backButton}
          accessibilityRole="button"
          accessibilityLabel="Go back"
        >
          <Ionicons name="arrow-back" size={24} color={Palette.darkText} />
        </TouchableOpacity>
        <Text style={styles.navTitle}>{t('lessonDetails')}</Text>
        <TouchableOpacity
          activeOpacity={0.7}
          onPress={handleShare}
          style={styles.shareButton}
          accessibilityRole="button"
          accessibilityLabel="Share lesson"
        >
          <Ionicons name="share-social-outline" size={22} color={Palette.darkText} />
        </TouchableOpacity>
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Hero Card / Book Illustration */}
        <View style={styles.heroCard}>
          <View style={styles.heroCircle}>
            <Ionicons name="book" size={54} color={Palette.gold} />
          </View>
          <View style={styles.sampleBadge}>
            <Text style={styles.sampleBadgeText}>{t('sampleBadge')}</Text>
          </View>
        </View>

        {/* Title & Metadata */}
        <View style={styles.headerSection}>
          <Text style={styles.title}>{title}</Text>
          <Text style={styles.teacher}>
            {t('teacherLabel')}: <Text style={styles.teacherName}>{teacher}</Text>
          </Text>

          {/* Chips */}
          <View style={styles.chipsRow}>
            <View style={styles.chipGold}>
              <Text style={styles.chipGoldText}>{lesson.category.toUpperCase()}</Text>
            </View>
            <View style={styles.chipCream}>
              <Text style={styles.chipCreamText}>{lesson.languageEn}</Text>
            </View>
          </View>
        </View>

        {/* Audio Player Card (Phase 1 Honest State) */}
        <View style={styles.playerCard}>
          <View style={styles.playerControlsRow}>
            <View style={styles.playIconCircle}>
              <Ionicons name="play" size={22} color={Palette.white} />
            </View>
            <View style={styles.playerTimeline}>
              <View style={styles.timeRow}>
                <Text style={styles.timeText}>0:00 / {lesson.duration}</Text>
                <Ionicons name="volume-medium-outline" size={18} color={Palette.white} />
              </View>
              <View style={styles.progressBarBg}>
                <View style={styles.progressBarFill} />
              </View>
            </View>
          </View>
          <View style={styles.audioNoticeWrap}>
            <Ionicons name="information-circle-outline" size={14} color={Palette.goldLight} />
            <Text style={styles.audioNoticeText}>{t('audioNotice')}</Text>
          </View>
        </View>

        {/* Action Buttons */}
        <View style={styles.actionsWrap}>
          <Button
            title={t('openPdf')}
            variant="secondary"
            icon="document-text-outline"
            onPress={() => {}}
            style={styles.actionBtn}
          />
          <Button
            title={t('openTelegram')}
            variant="telegram"
            icon="paper-plane"
            onPress={openOfficialTelegram}
            style={styles.actionBtn}
          />
          <Button
            title={t('bookmarkBtn')}
            variant="secondary"
            icon="bookmark-outline"
            onPress={() => {}}
            style={styles.actionBtn}
          />
        </View>

        {/* About This Lesson Section */}
        <View style={styles.aboutCard}>
          <Text style={styles.aboutTitle}>{t('aboutLesson')}</Text>
          <Text style={styles.aboutDescription}>{description}</Text>
          <View style={styles.aboutDivider} />
          <Text style={styles.telegramHint}>
            To access verified audio tracks, PDFs, and scholarly Q&A, join the official Telegram channel:
          </Text>
          <Text style={styles.telegramLink} onPress={openOfficialTelegram}>
            {OFFICIAL_TELEGRAM_URL}
          </Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: Palette.warmCream,
  },
  navBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
    backgroundColor: Palette.warmCream,
  },
  backButton: {
    padding: 4,
  },
  navTitle: {
    fontSize: Typography.fontSizes.lg,
    fontWeight: Typography.fontWeights.bold,
    color: Palette.darkText,
  },
  shareButton: {
    padding: 4,
  },
  scrollContent: {
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.md,
    paddingBottom: Spacing.xxxl,
  },
  heroCard: {
    backgroundColor: Palette.forestGreen,
    borderRadius: Spacing.cardRadius,
    height: 180,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.lg,
    borderWidth: 1.5,
    borderColor: Palette.gold,
    position: 'relative',
  },
  heroCircle: {
    width: 90,
    height: 90,
    borderRadius: 45,
    backgroundColor: 'rgba(200, 169, 81, 0.2)',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: Palette.gold,
  },
  sampleBadge: {
    position: 'absolute',
    top: Spacing.md,
    right: Spacing.md,
    backgroundColor: Palette.badgeSample,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 3,
    borderRadius: 6,
  },
  sampleBadgeText: {
    color: Palette.white,
    fontSize: Typography.fontSizes.xs,
    fontWeight: '700',
  },
  headerSection: {
    marginBottom: Spacing.lg,
  },
  title: {
    fontSize: Typography.fontSizes.xl + 2,
    fontWeight: Typography.fontWeights.bold,
    color: Palette.darkText,
    lineHeight: 28,
  },
  teacher: {
    fontSize: Typography.fontSizes.sm,
    color: Palette.mutedText,
    marginTop: 4,
  },
  teacherName: {
    fontWeight: Typography.fontWeights.bold,
    color: Palette.forestGreen,
  },
  chipsRow: {
    flexDirection: 'row',
    gap: Spacing.sm,
    marginTop: Spacing.sm,
  },
  chipGold: {
    backgroundColor: Palette.goldMuted,
    paddingHorizontal: Spacing.md,
    paddingVertical: 4,
    borderRadius: Spacing.chipRadius,
    borderWidth: 1,
    borderColor: Palette.goldLight,
  },
  chipGoldText: {
    fontSize: Typography.fontSizes.xs,
    fontWeight: Typography.fontWeights.bold,
    color: Palette.forestGreen,
  },
  chipCream: {
    backgroundColor: Palette.white,
    paddingHorizontal: Spacing.md,
    paddingVertical: 4,
    borderRadius: Spacing.chipRadius,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  chipCreamText: {
    fontSize: Typography.fontSizes.xs,
    fontWeight: Typography.fontWeights.medium,
    color: Palette.darkText,
  },
  playerCard: {
    backgroundColor: Palette.forestGreen,
    borderRadius: Spacing.cardRadius,
    padding: Spacing.md,
    marginBottom: Spacing.lg,
    borderWidth: 1,
    borderColor: Palette.gold,
  },
  playerControlsRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  playIconCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(255, 255, 255, 0.25)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  playerTimeline: {
    flex: 1,
    marginLeft: Spacing.md,
  },
  timeRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  timeText: {
    color: Palette.white,
    fontSize: Typography.fontSizes.xs + 1,
    fontWeight: Typography.fontWeights.medium,
  },
  progressBarBg: {
    height: 4,
    backgroundColor: 'rgba(255, 255, 255, 0.3)',
    borderRadius: 2,
  },
  progressBarFill: {
    width: '0%',
    height: 4,
    backgroundColor: Palette.gold,
    borderRadius: 2,
  },
  audioNoticeWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: Spacing.sm,
    gap: 6,
    paddingTop: 6,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255, 255, 255, 0.15)',
  },
  audioNoticeText: {
    fontSize: Typography.fontSizes.xs - 1,
    color: Palette.goldLight,
    flex: 1,
    fontStyle: 'italic',
  },
  actionsWrap: {
    gap: Spacing.sm,
    marginBottom: Spacing.lg,
  },
  actionBtn: {
    width: '100%',
  },
  aboutCard: {
    backgroundColor: Palette.white,
    borderRadius: Spacing.cardRadius,
    padding: Spacing.lg,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  aboutTitle: {
    fontSize: Typography.fontSizes.base,
    fontWeight: Typography.fontWeights.bold,
    color: Palette.darkText,
    marginBottom: Spacing.xs,
  },
  aboutDescription: {
    fontSize: Typography.fontSizes.sm,
    color: Palette.darkText,
    lineHeight: 22,
  },
  aboutDivider: {
    height: 1,
    backgroundColor: '#F3F4F6',
    marginVertical: Spacing.md,
  },
  telegramHint: {
    fontSize: Typography.fontSizes.xs + 1,
    color: Palette.mutedText,
    lineHeight: 18,
  },
  telegramLink: {
    fontSize: Typography.fontSizes.xs + 1,
    color: '#229ED9',
    fontWeight: Typography.fontWeights.bold,
    marginTop: 4,
  },
});
