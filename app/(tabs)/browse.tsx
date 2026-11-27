import React, { useState, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  SafeAreaView,
  ScrollView,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

import { SearchInput } from '@/components/SearchInput';
import { CategoryChip } from '@/components/CategoryChip';
import { LessonCard } from '@/components/LessonCard';
import { TelegramBanner } from '@/components/TelegramBanner';

import { Palette } from '@/constants/Colors';
import { Typography, Spacing } from '@/constants/Theme';
import { SAMPLE_CATEGORIES, SAMPLE_LESSONS } from '@/constants/sampleData';
import { useLanguage } from '@/i18n/LanguageContext';

export default function BrowseScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ category?: string; q?: string }>();
  const { t, language } = useLanguage();

  const [selectedCategory, setSelectedCategory] = useState<string>(
    params.category || 'all'
  );
  const [searchQuery, setSearchQuery] = useState<string>(params.q || '');

  const filteredLessons = useMemo(() => {
    return SAMPLE_LESSONS.filter((lesson) => {
      const matchesCategory =
        selectedCategory === 'all' || lesson.category === selectedCategory;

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

      const q = searchQuery.toLowerCase().trim();
      const matchesSearch =
        q.length === 0 ||
        title.toLowerCase().includes(q) ||
        teacher.toLowerCase().includes(q) ||
        lesson.titleEn.toLowerCase().includes(q);

      return matchesCategory && matchesSearch;
    });
  }, [selectedCategory, searchQuery, language]);

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar style="dark" />
      <View style={styles.container}>
        {/* Header */}
        <View style={styles.header}>
          <Text style={styles.headerTitle}>{t('browseHeader')}</Text>
          <Text style={styles.headerSub}>{t('filterByTopic')}</Text>
        </View>

        {/* Search Input */}
        <View style={styles.searchWrap}>
          <SearchInput
            value={searchQuery}
            onChangeText={setSearchQuery}
            placeholder={t('searchPlaceholder')}
            onClear={() => setSearchQuery('')}
          />
        </View>

        {/* Horizontal Category Chips */}
        <View style={styles.chipsContainer}>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.chipsScroll}
          >
            {/* 'All' Chip */}
            <CategoryChip
              category={{
                id: 'all',
                key: 'all',
                icon: 'apps-outline',
                titleEn: t('allCategories'),
                titleAr: t('allCategories'),
                titleAm: t('allCategories'),
              }}
              selected={selectedCategory === 'all'}
              onPress={() => setSelectedCategory('all')}
              layout="chip"
            />
            {SAMPLE_CATEGORIES.map((cat) => (
              <CategoryChip
                key={cat.id}
                category={cat}
                selected={selectedCategory === cat.key}
                onPress={() => setSelectedCategory(cat.key)}
                layout="chip"
              />
            ))}
          </ScrollView>
        </View>

        {/* Lesson List */}
        <ScrollView
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.countRow}>
            <Text style={styles.countText}>
              {filteredLessons.length} {t('sampleBadge')} lessons
            </Text>
          </View>

          {filteredLessons.length === 0 ? (
            <View style={styles.emptyContainer}>
              <Ionicons
                name="search-outline"
                size={48}
                color={Palette.mutedText}
              />
              <Text style={styles.emptyText}>{t('noLessonsFound')}</Text>
            </View>
          ) : (
            filteredLessons.map((lesson) => (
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
            ))
          )}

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
  headerTitle: {
    fontSize: Typography.fontSizes.xxl,
    fontWeight: Typography.fontWeights.bold,
    color: Palette.forestGreen,
  },
  headerSub: {
    fontSize: Typography.fontSizes.sm,
    color: Palette.mutedText,
    marginTop: 2,
  },
  searchWrap: {
    paddingHorizontal: Spacing.lg,
    marginBottom: Spacing.sm,
  },
  chipsContainer: {
    marginBottom: Spacing.sm,
  },
  chipsScroll: {
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.xs,
  },
  listContent: {
    paddingHorizontal: Spacing.lg,
    paddingBottom: Spacing.xxxl,
  },
  countRow: {
    marginBottom: Spacing.sm,
  },
  countText: {
    fontSize: Typography.fontSizes.xs + 1,
    color: Palette.mutedText,
    fontWeight: Typography.fontWeights.medium,
  },
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: Spacing.xxxl,
  },
  emptyText: {
    marginTop: Spacing.md,
    fontSize: Typography.fontSizes.base,
    color: Palette.mutedText,
    textAlign: 'center',
  },
});
