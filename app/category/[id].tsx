import React, { useState, useMemo, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';

import { LessonCard } from '@/components/LessonCard';
import { TelegramBanner } from '@/components/TelegramBanner';
import { EmptyView, ErrorView } from '@/components/StateViews';

import { Palette } from '@/constants/Colors';
import { Typography, Spacing } from '@/constants/Theme';
import { categoryService } from '@/services/categoryService';
import { lessonService, mapTelegramLessonToLesson } from '@/services/lessonService';
import { telegramLessonService } from '@/services/telegramLessonService';
import { useLanguage } from '@/i18n/LanguageContext';
import { Lesson, SortOption, Teacher } from '@/types';

export default function CategoryDetailsScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t, language } = useLanguage();
  const [sortOption, setSortOption] = useState<SortOption>('order_asc');
  const [selectedTeacher, setSelectedTeacher] = useState<string>('all');
  const [allLessons, setAllLessons] = useState<Lesson[]>([]);

  useFocusEffect(
    useCallback(() => {
      telegramLessonService
        .loadLessons()
        .then((saved) => setAllLessons(saved.map(mapTelegramLessonToLesson)))
        .catch(() => {});
    }, [])
  );

  const category = useMemo(() => {
    return categoryService.getCategoryByKey(id || '');
  }, [id]);

  const categoryLessonsRaw = useMemo(() => {
    if (!category) return [];
    return allLessons.filter((l) => l.categoryKey === category.key);
  }, [allLessons, category]);

  const teachers = useMemo<Teacher[]>(() => {
    const map = new Map<string, Teacher>();
    for (const l of categoryLessonsRaw) {
      if (!map.has(l.teacherId)) {
        map.set(l.teacherId, l.teacher);
      }
    }
    return Array.from(map.values());
  }, [categoryLessonsRaw]);

  const lessons = useMemo(() => {
    const filtered =
      selectedTeacher === 'all'
        ? categoryLessonsRaw
        : categoryLessonsRaw.filter((l) => l.teacherId === selectedTeacher);
    return lessonService.sortLessons(filtered, sortOption);
  }, [categoryLessonsRaw, sortOption, selectedTeacher]);

  if (!category) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <StatusBar style="dark" />
        <View style={styles.navBar}>
          <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
            <Ionicons name="arrow-back" size={24} color={Palette.darkText} />
          </TouchableOpacity>
        </View>
        <ErrorView
          title={t('errorTitle')}
          message="Category not found."
          onRetry={() => router.push('/(tabs)/browse')}
        />
      </SafeAreaView>
    );
  }

  const title =
    language === 'ar'
      ? category.titleAr
      : language === 'am'
      ? category.titleAm
      : category.titleEn;

  const description =
    language === 'ar'
      ? category.descriptionAr
      : language === 'am'
      ? category.descriptionAm
      : category.descriptionEn;

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar style="dark" />
      {/* Navigation Header */}
      <View style={styles.navBar}>
        <TouchableOpacity
          activeOpacity={0.7}
          onPress={() => router.back()}
          style={styles.backBtn}
          accessibilityRole="button"
          accessibilityLabel="Back"
        >
          <Ionicons name="arrow-back" size={24} color={Palette.darkText} />
        </TouchableOpacity>
        <Text style={styles.navTitle} numberOfLines={1}>
          {title}
        </Text>
        <TouchableOpacity
          activeOpacity={0.7}
          onPress={() =>
            router.push({
              pathname: '/search',
              params: { category: category.key },
            })
          }
          style={styles.searchBtn}
          accessibilityRole="button"
          accessibilityLabel={`Search within ${title}`}
        >
          <Ionicons name="search" size={20} color={Palette.forestGreen} />
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* Category Hero Banner */}
        <View style={styles.categoryHero}>
          <View style={styles.heroHeaderRow}>
            <View style={styles.iconCircle}>
              <Ionicons name={category.icon as any} size={30} color={Palette.gold} />
            </View>
            <View style={styles.badgeWrap}>
              <Text style={styles.badgeText}>
                {lessons.length} {t('categoryLessons')}
              </Text>
            </View>
          </View>

          <Text style={styles.heroTitle}>{title}</Text>
          <Text style={styles.heroDesc}>{description}</Text>
        </View>

        {/* Sort Bar */}
        <View style={styles.sortBar}>
          <Text style={styles.sortBarLabel}>{t('sortBy')}:</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.sortScroll}>
            {[
              { key: 'order_asc' as SortOption, label: t('sortOrderAsc') },
              { key: 'newest' as SortOption, label: t('sortNewest') },
              { key: 'duration' as SortOption, label: t('sortDuration') },
              { key: 'title_asc' as SortOption, label: t('sortTitleAsc') },
            ].map((opt) => (
              <TouchableOpacity
                key={opt.key}
                onPress={() => setSortOption(opt.key)}
                style={[
                  styles.sortChip,
                  sortOption === opt.key && styles.sortChipActive,
                ]}
              >
                <Text
                  style={[
                    styles.sortChipText,
                    sortOption === opt.key && styles.sortChipTextActive,
                  ]}
                >
                  {opt.label}
                </Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>

        {/* Teacher Filter Bar */}
        <View style={styles.sortBar}>
          <Text style={styles.sortBarLabel}>{t('filterByTeacher')}:</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.sortScroll}>
            <TouchableOpacity
              style={[
                styles.sortChip,
                selectedTeacher === 'all' && styles.sortChipActive,
              ]}
              onPress={() => setSelectedTeacher('all')}
            >
              <Text
                style={[
                  styles.sortChipText,
                  selectedTeacher === 'all' && styles.sortChipTextActive,
                ]}
              >
                {t('allTeachers')}
              </Text>
            </TouchableOpacity>
            {teachers.map((tch) => {
              const isSelected = selectedTeacher === tch.id;
              const name =
                language === 'ar'
                  ? tch.nameAr
                  : language === 'am'
                  ? tch.nameAm
                  : tch.nameEn;
              return (
                <TouchableOpacity
                  key={tch.id}
                  style={[
                    styles.sortChip,
                    isSelected && styles.sortChipActive,
                  ]}
                  onPress={() => setSelectedTeacher(tch.id)}
                >
                  <Text
                    style={[
                      styles.sortChipText,
                      isSelected && styles.sortChipTextActive,
                    ]}
                  >
                    {name}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        </View>

        {/* Lessons List */}
        <View style={styles.lessonsContainer}>
          {lessons.length === 0 ? (
            <EmptyView
              icon="paper-plane-outline"
              title={t('noLessonsFound')}
              subtitle="Save lessons, kitab PDFs, and audio from https://t.me/Mehabetu_aselefyah in Telegram Lessons."
              actionTitle={t('addTelegramLesson')}
              onAction={() => router.push('/telegram-lessons' as any)}
            />
          ) : (
            lessons.map((lesson) => (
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
        </View>

        {/* Official Telegram Shortcut */}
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
  navBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
  },
  backBtn: {
    padding: 4,
  },
  navTitle: {
    fontSize: Typography.fontSizes.lg,
    fontWeight: Typography.fontWeights.bold,
    color: Palette.darkText,
    maxWidth: 240,
  },
  searchBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#E8F5E9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  scrollContent: {
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.md,
    paddingBottom: Spacing.xxxl + 40,
  },
  categoryHero: {
    backgroundColor: Palette.forestGreen,
    borderRadius: Spacing.cardRadius,
    padding: Spacing.xl,
    borderWidth: 1.5,
    borderColor: Palette.gold,
    marginBottom: Spacing.md,
  },
  heroHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: Spacing.sm,
  },
  iconCircle: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: 'rgba(200, 169, 81, 0.25)',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: Palette.gold,
  },
  badgeWrap: {
    backgroundColor: Palette.gold,
    paddingHorizontal: Spacing.sm + 2,
    paddingVertical: 4,
    borderRadius: 12,
  },
  badgeText: {
    color: Palette.forestGreen,
    fontSize: Typography.fontSizes.xs,
    fontWeight: '700',
  },
  heroTitle: {
    fontSize: Typography.fontSizes.xl + 2,
    fontWeight: Typography.fontWeights.bold,
    color: Palette.white,
    marginBottom: 6,
  },
  heroDesc: {
    fontSize: Typography.fontSizes.sm,
    color: Palette.goldLight,
    lineHeight: 20,
  },
  sortBar: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: Spacing.md,
  },
  sortBarLabel: {
    fontSize: Typography.fontSizes.xs + 1,
    color: Palette.mutedText,
    fontWeight: '600',
    marginRight: Spacing.sm,
  },
  sortScroll: {
    gap: Spacing.xs,
  },
  sortChip: {
    backgroundColor: Palette.white,
    paddingHorizontal: Spacing.md,
    paddingVertical: 5,
    borderRadius: Spacing.chipRadius,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  sortChipActive: {
    backgroundColor: Palette.forestGreen,
    borderColor: Palette.forestGreen,
  },
  sortChipText: {
    fontSize: Typography.fontSizes.xs,
    color: Palette.darkText,
    fontWeight: '500',
  },
  sortChipTextActive: {
    color: Palette.white,
    fontWeight: '700',
  },
  lessonsContainer: {
    marginBottom: Spacing.md,
  },
});
