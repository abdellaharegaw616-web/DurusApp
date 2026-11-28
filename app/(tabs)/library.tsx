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

import { LessonCard } from '@/components/LessonCard';
import { EmptyView, LoadingView } from '@/components/StateViews';
import { TelegramBanner } from '@/components/TelegramBanner';

import { Palette } from '@/constants/Colors';
import { Typography, Spacing } from '@/constants/Theme';
import { useLanguage } from '@/i18n/LanguageContext';
import { useBookmarks } from '@/context/BookmarkContext';
import { SAMPLE_LESSONS } from '@/constants/sampleData';

type LibraryTab = 'saved' | 'history';

export default function LibraryScreen() {
  const router = useRouter();
  const { t } = useLanguage();
  const { bookmarkedLessons, clearAllBookmarks, isLoading } = useBookmarks();
  const [activeTab, setActiveTab] = useState<LibraryTab>('saved');

  // Sample recent history items
  const recentHistory = SAMPLE_LESSONS.slice(0, 3);

  const handleClearAll = () => {
    Alert.alert(
      t('clearAll'),
      t('clearConfirm'),
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: t('clearAll'),
          style: 'destructive',
          onPress: async () => {
            await clearAllBookmarks();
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
            <Text style={styles.title}>{t('libraryHeader')}</Text>
            <Text style={styles.subtitle}>{t('librarySub')}</Text>
          </View>

          {activeTab === 'saved' && bookmarkedLessons.length > 0 && (
            <TouchableOpacity
              onPress={handleClearAll}
              style={styles.clearBtn}
              accessibilityRole="button"
              accessibilityLabel={t('clearAll')}
            >
              <Ionicons name="trash-outline" size={16} color="#DC2626" />
              <Text style={styles.clearBtnText}>{t('clearAll')}</Text>
            </TouchableOpacity>
          )}
        </View>

        {/* Tab Switcher: Saved Bookmarks vs Recent History */}
        <View style={styles.tabsWrap}>
          <TouchableOpacity
            style={[styles.tabBtn, activeTab === 'saved' && styles.tabBtnActive]}
            onPress={() => setActiveTab('saved')}
            accessibilityRole="tab"
            accessibilityState={{ selected: activeTab === 'saved' }}
          >
            <Ionicons
              name={activeTab === 'saved' ? 'bookmark' : 'bookmark-outline'}
              size={16}
              color={activeTab === 'saved' ? Palette.white : Palette.darkText}
            />
            <Text style={[styles.tabBtnText, activeTab === 'saved' && styles.tabBtnTextActive]}>
              {t('tabSaved')} ({bookmarkedLessons.length})
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.tabBtn, activeTab === 'history' && styles.tabBtnActive]}
            onPress={() => setActiveTab('history')}
            accessibilityRole="tab"
            accessibilityState={{ selected: activeTab === 'history' }}
          >
            <Ionicons
              name={activeTab === 'history' ? 'time' : 'time-outline'}
              size={16}
              color={activeTab === 'history' ? Palette.white : Palette.darkText}
            />
            <Text style={[styles.tabBtnText, activeTab === 'history' && styles.tabBtnTextActive]}>
              {t('tabHistory')}
            </Text>
          </TouchableOpacity>
        </View>

        {/* Content Area */}
        <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
          {isLoading ? (
            <LoadingView />
          ) : activeTab === 'saved' ? (
            bookmarkedLessons.length === 0 ? (
              <EmptyView
                icon="bookmark-outline"
                title={t('libraryEmptyTitle')}
                subtitle={t('libraryEmptySub')}
                actionTitle={t('browseLessonsBtn')}
                onAction={() => router.push('/(tabs)/browse')}
              />
            ) : (
              bookmarkedLessons.map((lesson) => (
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
            )
          ) : (
            // Recent History view
            recentHistory.map((lesson) => (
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

          <TelegramBanner compact={false} />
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
  clearBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 6,
    borderRadius: 6,
    backgroundColor: '#FEE2E2',
  },
  clearBtnText: {
    fontSize: Typography.fontSizes.xs,
    color: '#DC2626',
    fontWeight: '700',
  },
  tabsWrap: {
    flexDirection: 'row',
    paddingHorizontal: Spacing.lg,
    marginBottom: Spacing.md,
    gap: Spacing.sm,
  },
  tabBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    borderRadius: Spacing.buttonRadius,
    backgroundColor: Palette.white,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    gap: 6,
  },
  tabBtnActive: {
    backgroundColor: Palette.forestGreen,
    borderColor: Palette.forestGreen,
  },
  tabBtnText: {
    fontSize: Typography.fontSizes.sm,
    color: Palette.darkText,
    fontWeight: '600',
  },
  tabBtnTextActive: {
    color: Palette.white,
  },
  scrollContent: {
    paddingHorizontal: Spacing.lg,
    paddingBottom: Spacing.xxxl + 40,
  },
});
