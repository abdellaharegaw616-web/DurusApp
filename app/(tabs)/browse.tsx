import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useMemo, useState } from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { CategoryChip } from '@/components/CategoryChip';
import { SearchInput } from '@/components/SearchInput';
import { EmptyView } from '@/components/StateViews';
import { TelegramBanner } from '@/components/TelegramBanner';

import { Palette } from '@/constants/Colors';
import { Spacing, Typography } from '@/constants/Theme';
import { useLanguage } from '@/i18n/LanguageContext';
import { categoryService } from '@/services/categoryService';
import { lessonService } from '@/services/lessonService';

type BrowseTab = 'categories' | 'teachers';

export default function BrowseScreen() {
  const router = useRouter();
  const { t, language } = useLanguage();
  const [activeTab, setActiveTab] = useState<BrowseTab>('categories');
  const [filterQuery, setFilterQuery] = useState('');

  const allCategories = categoryService.getAllCategories();
  const allTeachers = lessonService.getAllTeachers();

  const filteredCategories = useMemo(() => {
    const q = filterQuery.toLowerCase().trim();
    if (!q) return allCategories;

    return allCategories.filter((cat) => {
      const title =
        language === 'ar'
          ? cat.titleAr
          : language === 'am'
          ? cat.titleAm
          : cat.titleEn;
      const desc =
        language === 'ar'
          ? cat.descriptionAr
          : language === 'am'
          ? cat.descriptionAm
          : cat.descriptionEn;

      return (
        title.toLowerCase().includes(q) ||
        desc.toLowerCase().includes(q) ||
        cat.titleEn.toLowerCase().includes(q)
      );
    });
  }, [allCategories, filterQuery, language]);

  const filteredTeachers = useMemo(() => {
    const q = filterQuery.toLowerCase().trim();
    if (!q) return allTeachers;

    return allTeachers.filter((tch) => {
      const name =
        language === 'ar'
          ? tch.nameAr
          : language === 'am'
          ? tch.nameAm
          : tch.nameEn;
      const role =
        language === 'ar'
          ? tch.roleAr
          : language === 'am'
          ? tch.roleAm
          : tch.roleEn;

      return (
        name.toLowerCase().includes(q) ||
        role.toLowerCase().includes(q) ||
        tch.nameEn.toLowerCase().includes(q)
      );
    });
  }, [allTeachers, filterQuery, language]);

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar style="dark" />
      <View style={styles.container}>
        {/* Header */}
        <View style={styles.header}>
          <View>
            <Text style={styles.headerTitle}>{t('browseHeader')}</Text>
            <Text style={styles.headerSub}>{t('filterByTopic')}</Text>
          </View>
          <TouchableOpacity
            style={styles.searchIconBtn}
            onPress={() => router.push('/search')}
            accessibilityRole="button"
            accessibilityLabel="Open deep search"
          >
            <Ionicons name="search" size={20} color={Palette.forestGreen} />
          </TouchableOpacity>
        </View>

        {/* Search / Filter Input */}
        <View style={styles.searchWrap}>
          <SearchInput
            value={filterQuery}
            onChangeText={setFilterQuery}
            placeholder={
              activeTab === 'categories'
                ? t('searchPlaceholder')
                : 'Search Asatidha / አስተማሪዎችን ፈልግ...'
            }
            onClear={() => setFilterQuery('')}
          />
        </View>

        {/* Segmented Mode Selector: Categories vs Asatidha */}
        <View style={styles.segmentContainer}>
          <TouchableOpacity
            style={[
              styles.segmentBtn,
              activeTab === 'categories' && styles.segmentBtnActive,
            ]}
            onPress={() => setActiveTab('categories')}
            accessibilityRole="tab"
            accessibilityState={{ selected: activeTab === 'categories' }}
          >
            <Ionicons
              name="grid-outline"
              size={16}
              color={activeTab === 'categories' ? Palette.white : Palette.forestGreen}
            />
            <Text
              style={[
                styles.segmentText,
                activeTab === 'categories' && styles.segmentTextActive,
              ]}
            >
              {t('browseByCategory')}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.segmentBtn,
              activeTab === 'teachers' && styles.segmentBtnActive,
            ]}
            onPress={() => setActiveTab('teachers')}
            accessibilityRole="tab"
            accessibilityState={{ selected: activeTab === 'teachers' }}
          >
            <Ionicons
              name="people-outline"
              size={16}
              color={activeTab === 'teachers' ? Palette.white : Palette.forestGreen}
            />
            <Text
              style={[
                styles.segmentText,
                activeTab === 'teachers' && styles.segmentTextActive,
              ]}
            >
              {t('browseByTeacher')}
            </Text>
          </TouchableOpacity>
        </View>

        {/* Content List */}
        <ScrollView
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
        >
          {activeTab === 'categories' ? (
            <>
              <View style={styles.countRow}>
                <Text style={styles.countText}>
                  {filteredCategories.length} {t('categoriesTitle')}
                </Text>
              </View>

              {filteredCategories.length === 0 ? (
                <EmptyView
                  title={t('noLessonsFound')}
                  subtitle="Try searching with another keyword or explore the default categories."
                  actionTitle="Clear Filter"
                  onAction={() => setFilterQuery('')}
                />
              ) : (
                filteredCategories.map((cat) => (
                  <CategoryChip
                    key={cat.id}
                    category={cat}
                    onPress={() =>
                      router.push({
                        pathname: '/category/[id]',
                        params: { id: cat.key },
                      })
                    }
                    layout="card"
                  />
                ))
              )}
            </>
          ) : (
            <>
              <View style={styles.countRow}>
                <Text style={styles.countText}>
                  {filteredTeachers.length} {t('allTeachers')}
                </Text>
              </View>

              {filteredTeachers.length === 0 ? (
                <EmptyView
                  title="No Ustaz Found"
                  subtitle="Try searching by name or specialty."
                  actionTitle="Clear Filter"
                  onAction={() => setFilterQuery('')}
                />
              ) : (
                filteredTeachers.map((tch) => {
                  const teacherLessons = lessonService.getLessonsByTeacher(tch.id);
                  const name =
                    language === 'ar'
                      ? tch.nameAr
                      : language === 'am'
                      ? tch.nameAm
                      : tch.nameEn;
                  const role =
                    language === 'ar'
                      ? tch.roleAr
                      : language === 'am'
                      ? tch.roleAm
                      : tch.roleEn;
                  const bio =
                    language === 'ar'
                      ? tch.bioAr
                      : language === 'am'
                      ? tch.bioAm
                      : tch.bioEn;

                  return (
                    <TouchableOpacity
                      key={tch.id}
                      style={styles.teacherCard}
                      activeOpacity={0.85}
                      onPress={() =>
                        router.push({
                          pathname: '/search',
                          params: { teacher: tch.id },
                        })
                      }
                    >
                      <View style={styles.teacherCardTop}>
                        <View style={styles.teacherAvatar}>
                          <Ionicons
                            name="person"
                            size={24}
                            color={Palette.gold}
                          />
                        </View>
                        <View style={styles.teacherMeta}>
                          <Text style={styles.teacherName}>{name}</Text>
                          <Text style={styles.teacherRole}>{role}</Text>
                        </View>
                        <View style={styles.lessonCountBadge}>
                          <Text style={styles.lessonCountBadgeText}>
                            {teacherLessons.length} Ders
                          </Text>
                        </View>
                      </View>
                      <Text style={styles.teacherBio} numberOfLines={2}>
                        {bio}
                      </Text>
                      <View style={styles.viewDersRow}>
                        <Text style={styles.viewDersText}>View all lessons in order</Text>
                        <Ionicons
                          name="arrow-forward"
                          size={14}
                          color={Palette.forestGreen}
                        />
                      </View>
                    </TouchableOpacity>
                  );
                })
              )}
            </>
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
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.md,
    paddingBottom: Spacing.sm,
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
  searchIconBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: Palette.white,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  searchWrap: {
    paddingHorizontal: Spacing.lg,
    paddingBottom: Spacing.xs,
  },
  segmentContainer: {
    flexDirection: 'row',
    marginHorizontal: Spacing.lg,
    backgroundColor: Palette.white,
    borderRadius: Spacing.buttonRadius,
    padding: 3,
    marginBottom: Spacing.xs,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  segmentBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 8,
    borderRadius: Spacing.buttonRadius - 2,
  },
  segmentBtnActive: {
    backgroundColor: Palette.forestGreen,
  },
  segmentText: {
    fontSize: Typography.fontSizes.xs + 1,
    fontWeight: '600',
    color: Palette.forestGreen,
  },
  segmentTextActive: {
    color: Palette.white,
    fontWeight: '700',
  },
  listContent: {
    paddingHorizontal: Spacing.lg,
    paddingBottom: Spacing.xxxl + 40,
  },
  countRow: {
    marginVertical: Spacing.xs,
  },
  countText: {
    fontSize: Typography.fontSizes.xs + 1,
    fontWeight: '600',
    color: Palette.mutedText,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  teacherCard: {
    backgroundColor: Palette.white,
    borderRadius: Spacing.cardRadius,
    padding: Spacing.md,
    marginBottom: Spacing.md,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  teacherCardTop: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  teacherAvatar: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: Palette.forestGreen,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: Palette.gold,
    marginRight: Spacing.sm,
  },
  teacherMeta: {
    flex: 1,
  },
  teacherName: {
    fontSize: Typography.fontSizes.base,
    fontWeight: '700',
    color: Palette.darkText,
  },
  teacherRole: {
    fontSize: Typography.fontSizes.xs,
    color: Palette.forestGreen,
    fontWeight: '600',
    marginTop: 1,
  },
  lessonCountBadge: {
    backgroundColor: Palette.goldMuted,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  lessonCountBadgeText: {
    fontSize: Typography.fontSizes.xs,
    fontWeight: '700',
    color: Palette.forestGreen,
  },
  teacherBio: {
    fontSize: Typography.fontSizes.xs + 1,
    color: Palette.mutedText,
    lineHeight: 18,
    marginTop: Spacing.sm,
  },
  viewDersRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: Spacing.sm,
    paddingTop: Spacing.xs,
    borderTopWidth: 1,
    borderTopColor: '#F3F4F6',
  },
  viewDersText: {
    fontSize: Typography.fontSizes.xs,
    fontWeight: '600',
    color: Palette.forestGreen,
  },
});
