import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Palette } from '@/constants/Colors';
import { Typography, Spacing } from '@/constants/Theme';
import { Lesson } from '@/types';
import { useLanguage } from '@/i18n/LanguageContext';
import { useBookmarks } from '@/context/BookmarkContext';
import { usePlayer } from '@/context/PlayerContext';

interface LessonCardProps {
  lesson: Lesson;
  onPress: () => void;
  showBookmarkButton?: boolean;
}

export const LessonCard: React.FC<LessonCardProps> = ({
  lesson,
  onPress,
  showBookmarkButton = true,
}) => {
  const { language, t } = useLanguage();
  const { isBookmarked, toggleBookmark } = useBookmarks();
  const { currentLesson, isPlaying, playLesson, togglePlayPause } = usePlayer();

  const isCurrentPlaying = currentLesson?.id === lesson.id && isPlaying;
  const bookmarked = isBookmarked(lesson.id);
  const isOfflineReady = Boolean(lesson.localAudioPath || lesson.localPdfPath);

  const title =
    language === 'ar'
      ? lesson.titleAr
      : language === 'am'
      ? lesson.titleAm
      : lesson.titleEn;

  const teacher =
    language === 'ar'
      ? lesson.teacher.nameAr
      : language === 'am'
      ? lesson.teacher.nameAm
      : lesson.teacher.nameEn;

  const handlePlayToggle = (e: any) => {
    e.stopPropagation();
    if (!lesson.localAudioPath) {
      onPress();
      return;
    }
    if (currentLesson?.id === lesson.id) {
      togglePlayPause();
    } else {
      playLesson(lesson);
    }
  };

  const handleBookmarkToggle = async (e: any) => {
    e.stopPropagation();
    await toggleBookmark(lesson.id);
  };

  return (
    <TouchableOpacity
      activeOpacity={0.8}
      onPress={onPress}
      style={styles.card}
      accessibilityRole="button"
      accessibilityLabel={`${title}, by ${teacher}`}
    >
      <View style={styles.contentRow}>
        {/* Thumbnail / Decorative Icon container */}
        <View style={styles.thumbnailContainer}>
          <Ionicons
            name={isCurrentPlaying ? 'volume-high' : 'book'}
            size={28}
            color={Palette.gold}
          />
          <View
            style={[
              styles.sampleBadge,
              { backgroundColor: isOfflineReady ? '#16A34A' : '#0284C7' },
            ]}
          >
            <Text style={styles.sampleBadgeText} numberOfLines={1}>
              {isOfflineReady ? t('downloadedBadge') : t('linkTag')}
            </Text>
          </View>
        </View>

        {/* Info Column */}
        <View style={styles.infoContainer}>
          <Text style={styles.title} numberOfLines={2}>
            {title}
          </Text>
          <Text style={styles.teacher} numberOfLines={1}>
            {teacher}
          </Text>

          {/* Tags & Metadata */}
          <View style={styles.tagsRow}>
            {lesson.orderIndex !== undefined && (
              <View style={styles.orderBadge}>
                <Text style={styles.orderBadgeText}>
                  {language === 'am'
                    ? `ደርስ ${lesson.orderIndex}`
                    : language === 'ar'
                    ? `درس ${lesson.orderIndex}`
                    : `Ders ${lesson.orderIndex}`}
                </Text>
              </View>
            )}
            <View style={styles.tagItem}>
              <Ionicons name="time-outline" size={13} color={Palette.forestGreen} />
              <Text style={styles.tagText}>{lesson.duration}</Text>
            </View>
            {lesson.media.hasPdf && (
              <View style={styles.tagItem}>
                <Ionicons name="document-text-outline" size={13} color={Palette.forestGreen} />
                <Text style={styles.tagText}>{t('pdfTag')}</Text>
              </View>
            )}
            <View style={styles.categoryBadge}>
              <Text style={styles.categoryBadgeText}>
                {lesson.categoryKey.toUpperCase()}
              </Text>
            </View>
          </View>
        </View>

        {/* Action Buttons Column */}
        <View style={styles.actionsColumn}>
          {showBookmarkButton && (
            <TouchableOpacity
              activeOpacity={0.7}
              onPress={handleBookmarkToggle}
              style={styles.bookmarkBtn}
              accessibilityRole="button"
              accessibilityLabel={bookmarked ? 'Remove bookmark' : 'Add bookmark'}
            >
              <Ionicons
                name={bookmarked ? 'bookmark' : 'bookmark-outline'}
                size={20}
                color={bookmarked ? Palette.gold : Palette.mutedText}
              />
            </TouchableOpacity>
          )}

          <TouchableOpacity
            activeOpacity={0.8}
            onPress={handlePlayToggle}
            style={[styles.playButton, isCurrentPlaying && styles.playButtonActive]}
            accessibilityRole="button"
            accessibilityLabel={isCurrentPlaying ? 'Pause lesson' : 'Open or play lesson'}
          >
            <Ionicons
              name={
                isCurrentPlaying
                  ? 'pause'
                  : lesson.localAudioPath
                  ? 'play'
                  : lesson.localPdfPath
                  ? 'document-text-outline'
                  : 'open-outline'
              }
              size={18}
              color={Palette.white}
            />
          </TouchableOpacity>
        </View>
      </View>
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  card: {
    backgroundColor: Palette.white,
    borderRadius: Spacing.cardRadius,
    padding: Spacing.md,
    marginBottom: Spacing.md,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 3,
    elevation: 2,
  },
  contentRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  thumbnailContainer: {
    width: 68,
    height: 68,
    borderRadius: 10,
    backgroundColor: Palette.forestGreen,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
    borderWidth: 1,
    borderColor: Palette.gold,
  },
  sampleBadge: {
    position: 'absolute',
    top: 3,
    backgroundColor: Palette.badgeSample,
    paddingHorizontal: 4,
    paddingVertical: 1,
    borderRadius: 4,
  },
  sampleBadgeText: {
    color: Palette.white,
    fontSize: 8,
    fontWeight: '700',
  },
  infoContainer: {
    flex: 1,
    marginLeft: Spacing.md,
    marginRight: Spacing.xs,
  },
  title: {
    fontSize: Typography.fontSizes.base,
    fontWeight: Typography.fontWeights.bold,
    color: Palette.darkText,
    lineHeight: 20,
  },
  teacher: {
    fontSize: Typography.fontSizes.xs + 1,
    color: Palette.mutedText,
    marginTop: 2,
  },
  tagsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: Spacing.sm,
    marginTop: 6,
  },
  tagItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  tagText: {
    fontSize: Typography.fontSizes.xs,
    color: Palette.forestGreen,
    fontWeight: Typography.fontWeights.medium,
  },
  categoryBadge: {
    backgroundColor: Palette.goldMuted,
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 4,
  },
  categoryBadgeText: {
    fontSize: 9,
    fontWeight: '700',
    color: Palette.forestGreen,
  },
  orderBadge: {
    backgroundColor: Palette.forestGreen,
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 4,
  },
  orderBadgeText: {
    fontSize: 9,
    fontWeight: '700',
    color: Palette.gold,
  },
  actionsColumn: {
    alignItems: 'center',
    justifyContent: 'space-between',
    height: 68,
    paddingLeft: Spacing.xs,
  },
  bookmarkBtn: {
    padding: 4,
  },
  playButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: Palette.forestGreen,
    alignItems: 'center',
    justifyContent: 'center',
  },
  playButtonActive: {
    backgroundColor: Palette.gold,
  },
});
