import React, { useState, useMemo, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, useRouter, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';

import { SearchInput } from '@/components/SearchInput';
import { LessonCard } from '@/components/LessonCard';
import { EmptyView } from '@/components/StateViews';

import { Palette } from '@/constants/Colors';
import { Typography, Spacing } from '@/constants/Theme';
import { SAMPLE_CATEGORIES } from '@/constants/sampleData';
import { lessonService, mapTelegramLessonToLesson } from '@/services/lessonService';
import { telegramLessonService } from '@/services/telegramLessonService';
import { useLanguage } from '@/i18n/LanguageContext';
import { Lesson, SortOption, Teacher } from '@/types';

export default function SearchScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{
    q?: string;
    category?: string;
    teacher?: string;
  }>();
  const { t, language } = useLanguage();

  const [query, setQuery] = useState(params.q || '');
  const [selectedCategory, setSelectedCategory] = useState<string>(
    params.category || 'all'
  );
  const [selectedTeacher, setSelectedTeacher] = useState<string>(
    params.teacher || 'all'
  );
  const [sortOption, setSortOption] = useState<SortOption>('order_asc');
  const [showSortMenu, setShowSortMenu] = useState(false);
  const [allLessons, setAllLessons] = useState<Lesson[]>([]);

  useFocusEffect(
    useCallback(() => {
      telegramLessonService
        .loadLessons()
        .then((saved) => setAllLessons(saved.map(mapTelegramLessonToLesson)))
        .catch(() => {});
    }, [])
  );

  const teachers = useMemo<Teacher[]>(() => {
    const map = new Map<string, Teacher>();
    for (const l of allLessons) {
      if (!map.has(l.teacherId)) {
        map.set(l.teacherId, l.teacher);
      }
    }
    return Array.from(map.values());
  }, [allLessons]);

  const results = useMemo(() => {
    let list = [...allLessons];
    if (selectedCategory !== 'all') {
      list = list.filter((l) => l.categoryKey === selectedCategory);
    }
    if (selectedTeacher !== 'all') {
      list = list.filter((l) => l.teacherId === selectedTeacher);
    }
    if (query.trim().length > 0) {
      const q = query.trim().toLowerCase();
      list = list.filter(
        (l) =>
          l.titleEn.toLowerCase().includes(q) ||
          l.teacher.nameEn.toLowerCase().includes(q) ||
          l.descriptionEn.toLowerCase().includes(q) ||
          (l.seriesName && l.seriesName.toLowerCase().includes(q))
      );
    }
    return lessonService.sortLessons(list, sortOption);
  }, [allLessons, query, selectedCategory, sortOption, selectedTeacher]);

  const hasActiveFilters =
    query.trim().length > 0 ||
    selectedCategory !== 'all' ||
    selectedTeacher !== 'all';

  const clearAllFilters = () => {
    setQuery('');
    setSelectedCategory('all');
    setSelectedTeacher('all');
    setSortOption('order_asc');
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar style="dark" />
      {/* Top Header */}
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
        <Text style={styles.navTitle}>{t('searchResults')}</Text>
        <TouchableOpacity
          activeOpacity={0.7}
          onPress={() => setShowSortMenu((prev) => !prev)}
          style={[styles.sortBtn, showSortMenu && styles.sortBtnActive]}
          accessibilityRole="button"
          accessibilityLabel="Sort results"
        >
          <Ionicons
            name="funnel-outline"
            size={18}
            color={showSortMenu ? Palette.white : Palette.forestGreen}
          />
        </TouchableOpacity>
      </View>

      {/* Search Input */}
      <View style={styles.searchBarWrap}>
        <SearchInput
          value={query}
          onChangeText={setQuery}
          placeholder={t('searchPlaceholder')}
          onClear={() => setQuery('')}
        />
      </View>

      {/* Sort Menu Options (collapsible) */}
      {showSortMenu && (
        <View style={styles.sortMenu}>
          <Text style={styles.sortMenuLabel}>{t('sortBy')}:</Text>
          <View style={styles.sortOptionsRow}>
            {[
              { key: 'order_asc' as SortOption, label: t('sortOrderAsc') },
              { key: 'newest' as SortOption, label: t('sortNewest') },
              { key: 'duration' as SortOption, label: t('sortDuration') },
              { key: 'title_asc' as SortOption, label: t('sortTitleAsc') },
            ].map((opt) => (
              <TouchableOpacity
                key={opt.key}
                onPress={() => {
                  setSortOption(opt.key);
                  setShowSortMenu(false);
                }}
                style={[
                  styles.sortOptionBadge,
                  sortOption === opt.key && styles.sortOptionBadgeActive,
                ]}
              >
                <Text
                  style={[
                    styles.sortOptionText,
                    sortOption === opt.key && styles.sortOptionTextActive,
                  ]}
                >
                  {opt.label}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>
      )}

      {/* Teacher / Ustaz Filter Chips */}
      <View style={styles.chipsSection}>
        <Text style={styles.chipSectionTitle}>{t('filterByTeacher')}</Text>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chipsScroll}
        >
          <TouchableOpacity
            style={[
              styles.filterChip,
              selectedTeacher === 'all' && styles.filterChipActive,
            ]}
            onPress={() => setSelectedTeacher('all')}
          >
            <Text
              style={[
                styles.filterChipText,
                selectedTeacher === 'all' && styles.filterChipTextActive,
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
                  styles.filterChip,
                  isSelected && styles.filterChipActive,
                ]}
                onPress={() => setSelectedTeacher(tch.id)}
              >
                <Ionicons
                  name="person-outline"
                  size={12}
                  color={isSelected ? Palette.white : Palette.forestGreen}
                  style={{ marginRight: 4 }}
                />
                <Text
                  style={[
                    styles.filterChipText,
                    isSelected && styles.filterChipTextActive,
                  ]}
                >
                  {name}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      {/* Category Filter Chips */}
      <View style={styles.chipsSection}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chipsScroll}
        >
          <TouchableOpacity
            style={[
              styles.filterChip,
              selectedCategory === 'all' && styles.filterChipActive,
            ]}
            onPress={() => setSelectedCategory('all')}
          >
            <Text
              style={[
                styles.filterChipText,
                selectedCategory === 'all' && styles.filterChipTextActive,
              ]}
            >
              {t('allCategories')}
            </Text>
          </TouchableOpacity>
          {SAMPLE_CATEGORIES.map((cat) => {
            const isSelected = selectedCategory === cat.key;
            const title =
              language === 'ar'
                ? cat.titleAr
                : language === 'am'
                ? cat.titleAm
                : cat.titleEn;

            return (
              <TouchableOpacity
                key={cat.id}
                style={[
                  styles.filterChip,
                  isSelected && styles.filterChipActive,
                ]}
                onPress={() => setSelectedCategory(cat.key)}
              >
                <Text
                  style={[
                    styles.filterChipText,
                    isSelected && styles.filterChipTextActive,
                  ]}
                >
                  {title}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      {/* Main Results */}
      <ScrollView
        contentContainerStyle={styles.resultsScroll}
        showsVerticalScrollIndicator={false}
      >

        {/* Results summary & Active Filter Bar */}
        <View style={styles.summaryRow}>
          <Text style={styles.summaryText}>
            {results.length} {t('categoryLessons')}
          </Text>
          {hasActiveFilters && (
            <TouchableOpacity
              onPress={clearAllFilters}
              style={styles.clearFilterBtn}
            >
              <Ionicons name="close-circle" size={14} color={Palette.forestGreen} />
              <Text style={styles.clearFilterText}>Reset Filters</Text>
            </TouchableOpacity>
          )}
        </View>

        {results.length === 0 ? (
          <EmptyView
            title={t('noLessonsFound')}
            subtitle={t('tryAdjustingSearch')}
            actionTitle={t('allCategories')}
            onAction={clearAllFilters}
          />
        ) : (
          results.map((lesson) => (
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
  },
  sortBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#E8F5E9',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: Palette.forestGreen,
  },
  sortBtnActive: {
    backgroundColor: Palette.forestGreen,
  },
  searchBarWrap: {
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.md,
    paddingBottom: Spacing.xs,
  },
  sortMenu: {
    backgroundColor: Palette.white,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.sm,
    marginHorizontal: Spacing.lg,
    borderRadius: Spacing.buttonRadius,
    borderWidth: 1,
    borderColor: Palette.goldLight,
    marginBottom: Spacing.xs,
  },
  sortMenuLabel: {
    fontSize: Typography.fontSizes.xs,
    color: Palette.mutedText,
    marginBottom: 4,
    fontWeight: '600',
  },
  sortOptionsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.xs,
  },
  sortOptionBadge: {
    backgroundColor: Palette.warmCream,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 4,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  sortOptionBadgeActive: {
    backgroundColor: Palette.forestGreen,
    borderColor: Palette.forestGreen,
  },
  sortOptionText: {
    fontSize: Typography.fontSizes.xs,
    color: Palette.darkText,
  },
  sortOptionTextActive: {
    color: Palette.white,
    fontWeight: 'bold',
  },
  chipsSection: {
    marginBottom: 4,
  },
  chipSectionTitle: {
    fontSize: 10,
    fontWeight: '700',
    color: Palette.mutedText,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    paddingHorizontal: Spacing.lg,
    marginBottom: 2,
  },
  chipsScroll: {
    paddingHorizontal: Spacing.lg,
    paddingVertical: 2,
    gap: Spacing.xs,
  },
  filterChip: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.md,
    paddingVertical: 5,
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
    fontSize: Typography.fontSizes.xs,
    color: Palette.darkText,
    fontWeight: '500',
  },
  filterChipTextActive: {
    color: Palette.white,
    fontWeight: '700',
  },
  resultsScroll: {
    paddingHorizontal: Spacing.lg,
    paddingBottom: Spacing.xxxl + 40,
  },
  popularWrap: {
    backgroundColor: Palette.white,
    borderRadius: Spacing.cardRadius,
    padding: Spacing.md,
    marginTop: Spacing.sm,
    marginBottom: Spacing.md,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  popularTitle: {
    fontSize: Typography.fontSizes.xs + 1,
    fontWeight: '700',
    color: Palette.mutedText,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: Spacing.sm,
  },
  popularTagsContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.xs + 2,
  },
  popularTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#E8F5E9',
    paddingHorizontal: Spacing.md,
    paddingVertical: 6,
    borderRadius: Spacing.chipRadius,
  },
  popularTagText: {
    fontSize: Typography.fontSizes.xs,
    color: Palette.forestGreen,
    fontWeight: '600',
  },
  summaryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginVertical: Spacing.xs + 2,
  },
  summaryText: {
    fontSize: Typography.fontSizes.xs + 1,
    color: Palette.mutedText,
    fontWeight: '600',
  },
  clearFilterBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingVertical: 2,
    paddingHorizontal: 6,
    backgroundColor: '#E8F5E9',
    borderRadius: 4,
  },
  clearFilterText: {
    fontSize: Typography.fontSizes.xs,
    color: Palette.forestGreen,
    fontWeight: '600',
  },
});
