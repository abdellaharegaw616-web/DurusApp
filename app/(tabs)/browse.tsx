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

export default function BrowseScreen() {
  const router = useRouter();
  const { t, language } = useLanguage();
  const [filterQuery, setFilterQuery] = useState('');

  const allCategories = categoryService.getAllCategories();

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
            placeholder={t('searchPlaceholder')}
            onClear={() => setFilterQuery('')}
          />
        </View>

        {/* Categories List */}
        <ScrollView
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
        >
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
    maxWidth: 270,
  },
  searchIconBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#E8F5E9',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: Palette.forestGreen,
  },
  searchWrap: {
    paddingHorizontal: Spacing.lg,
    marginBottom: Spacing.sm,
  },
  listContent: {
    paddingHorizontal: Spacing.lg,
    paddingBottom: Spacing.xxxl + 30,
  },
  countRow: {
    marginBottom: Spacing.sm,
  },
  countText: {
    fontSize: Typography.fontSizes.xs + 1,
    color: Palette.mutedText,
    fontWeight: Typography.fontWeights.semibold,
  },
});
