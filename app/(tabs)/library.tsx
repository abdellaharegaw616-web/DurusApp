import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  SafeAreaView,
  ScrollView,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

import { LessonCard } from '@/components/LessonCard';
import { TelegramBanner } from '@/components/TelegramBanner';
import { Palette } from '@/constants/Colors';
import { Typography, Spacing } from '@/constants/Theme';
import { SAMPLE_LESSONS } from '@/constants/sampleData';
import { useLanguage } from '@/i18n/LanguageContext';

export default function LibraryScreen() {
  const router = useRouter();
  const { t } = useLanguage();

  const savedLessons = SAMPLE_LESSONS.slice(0, 2);

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar style="dark" />
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Header */}
        <View style={styles.header}>
          <Text style={styles.title}>{t('libraryHeader')}</Text>
          <Text style={styles.subtitle}>{t('librarySub')}</Text>
        </View>

        {/* Phase 1 Scope & Architecture Notice */}
        <View style={styles.noticeCard}>
          <View style={styles.noticeIconWrap}>
            <Ionicons name="bookmark" size={24} color={Palette.gold} />
          </View>
          <View style={styles.noticeTextWrap}>
            <Text style={styles.noticeTitle}>Phase 1 Foundation</Text>
            <Text style={styles.noticeBody}>{t('libraryPhaseNotice')}</Text>
          </View>
        </View>

        {/* Saved Lessons Sample Preview */}
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>
            Saved Lessons Preview ({t('sampleBadge')})
          </Text>
        </View>

        {savedLessons.map((lesson) => (
          <LessonCard
            key={lesson.id}
            lesson={lesson}
            onPress={() =>
              router.push({
                pathname: '/lesson/[id]',
                params: { id: lesson.id },
              })
            }
          />
        ))}

        <TelegramBanner compact={false} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: Palette.warmCream,
  },
  scrollContent: {
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.md,
    paddingBottom: Spacing.xxxl,
  },
  header: {
    marginBottom: Spacing.lg,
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
  noticeCard: {
    flexDirection: 'row',
    backgroundColor: Palette.white,
    borderRadius: Spacing.cardRadius,
    padding: Spacing.md,
    borderWidth: 1,
    borderColor: Palette.goldLight,
    marginBottom: Spacing.xl,
    alignItems: 'center',
  },
  noticeIconWrap: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: Palette.goldMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  noticeTextWrap: {
    flex: 1,
    marginLeft: Spacing.md,
  },
  noticeTitle: {
    fontSize: Typography.fontSizes.base,
    fontWeight: Typography.fontWeights.bold,
    color: Palette.forestGreen,
  },
  noticeBody: {
    fontSize: Typography.fontSizes.xs + 1,
    color: Palette.darkText,
    marginTop: 2,
    lineHeight: 18,
  },
  sectionHeader: {
    marginBottom: Spacing.md,
  },
  sectionTitle: {
    fontSize: Typography.fontSizes.lg,
    fontWeight: Typography.fontWeights.bold,
    color: Palette.darkText,
  },
});
