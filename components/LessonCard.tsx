import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Palette } from '@/constants/Colors';
import { Typography, Spacing } from '@/constants/Theme';
import { SampleLesson } from '@/types';
import { useLanguage } from '@/i18n/LanguageContext';

interface LessonCardProps {
  lesson: SampleLesson;
  onPress: () => void;
}

export const LessonCard: React.FC<LessonCardProps> = ({ lesson, onPress }) => {
  const { language, t } = useLanguage();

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

  return (
    <TouchableOpacity
      activeOpacity={0.8}
      onPress={onPress}
      style={styles.card}
      accessibilityRole="button"
      accessibilityLabel={`${title}, ${teacher}`}
    >
      <View style={styles.contentRow}>
        {/* Thumbnail / Decorative Icon container */}
        <View style={styles.thumbnailContainer}>
          <Ionicons name="book" size={28} color={Palette.gold} />
          <View style={styles.sampleBadge}>
            <Text style={styles.sampleBadgeText}>{t('sampleBadge')}</Text>
          </View>
        </View>

        {/* Info */}
        <View style={styles.infoContainer}>
          <Text style={styles.title} numberOfLines={2}>
            {title}
          </Text>
          <Text style={styles.teacher} numberOfLines={1}>
            {teacher}
          </Text>

          {/* Tags */}
          <View style={styles.tagsRow}>
            <View style={styles.tagItem}>
              <Ionicons name="headset-outline" size={13} color={Palette.forestGreen} />
              <Text style={styles.tagText}>{lesson.duration}</Text>
            </View>
            <View style={styles.tagItem}>
              <Ionicons name="document-text-outline" size={13} color={Palette.forestGreen} />
              <Text style={styles.tagText}>{t('pdfTag')}</Text>
            </View>
            <View style={styles.tagItem}>
              <Ionicons name="link-outline" size={13} color={Palette.forestGreen} />
              <Text style={styles.tagText}>{t('linkTag')}</Text>
            </View>
          </View>
        </View>

        {/* Play Action Icon */}
        <View style={styles.playButton}>
          <Ionicons name="play" size={18} color={Palette.white} />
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
    marginRight: Spacing.sm,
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
    gap: Spacing.md,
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
  playButton: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: Palette.forestGreen,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
