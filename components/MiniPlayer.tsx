import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Platform } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Palette } from '@/constants/Colors';
import { Typography, Spacing } from '@/constants/Theme';
import { usePlayer } from '@/context/PlayerContext';
import { useLanguage } from '@/i18n/LanguageContext';

export const MiniPlayer: React.FC = () => {
  const router = useRouter();
  const { currentLesson, isPlaying, position, duration, togglePlayPause, isMiniPlayerVisible } =
    usePlayer();
  const { language } = useLanguage();

  if (!isMiniPlayerVisible || !currentLesson) {
    return null;
  }

  const title =
    language === 'ar'
      ? currentLesson.titleAr
      : language === 'am'
      ? currentLesson.titleAm
      : currentLesson.titleEn;

  const teacher =
    language === 'ar'
      ? currentLesson.teacher.nameAr
      : language === 'am'
      ? currentLesson.teacher.nameAm
      : currentLesson.teacher.nameEn;

  const progressPercent = duration > 0 ? (position / duration) * 100 : 0;

  return (
    <View style={styles.wrapper}>
      {/* Slim progress bar on top edge */}
      <View style={styles.progressBarTrack}>
        <View style={[styles.progressBarFill, { width: `${progressPercent}%` }]} />
      </View>

      <TouchableOpacity
        activeOpacity={0.9}
        onPress={() =>
          router.push({
            pathname: '/player/[id]',
            params: { id: currentLesson.id },
          })
        }
        style={styles.container}
        accessibilityRole="button"
        accessibilityLabel={`Now playing ${title}. Tap to open full player.`}
      >
        {/* Disc Icon */}
        <View style={styles.discContainer}>
          <Ionicons name="disc" size={24} color={Palette.gold} />
        </View>

        {/* Track Metadata */}
        <View style={styles.metaContainer}>
          <Text style={styles.title} numberOfLines={1}>
            {title}
          </Text>
          <Text style={styles.teacher} numberOfLines={1}>
            {teacher}
          </Text>
        </View>

        {/* Play/Pause Button */}
        <TouchableOpacity
          activeOpacity={0.7}
          onPress={(e) => {
            e.stopPropagation();
            togglePlayPause();
          }}
          style={styles.playBtn}
          accessibilityRole="button"
          accessibilityLabel={isPlaying ? 'Pause audio' : 'Play audio'}
        >
          <Ionicons
            name={isPlaying ? 'pause' : 'play'}
            size={20}
            color={Palette.white}
          />
        </TouchableOpacity>
      </TouchableOpacity>
    </View>
  );
};

const styles = StyleSheet.create({
  wrapper: {
    backgroundColor: Palette.forestGreen,
    borderTopWidth: 1,
    borderTopColor: Palette.gold,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -2 },
    shadowOpacity: 0.12,
    shadowRadius: 4,
    elevation: 8,
  },
  progressBarTrack: {
    height: 3,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    width: '100%',
  },
  progressBarFill: {
    height: 3,
    backgroundColor: Palette.gold,
  },
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.md,
    paddingVertical: Platform.OS === 'ios' ? 10 : 8,
  },
  discContainer: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(200, 169, 81, 0.2)',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: Spacing.sm,
    borderWidth: 1,
    borderColor: Palette.gold,
  },
  metaContainer: {
    flex: 1,
    marginRight: Spacing.sm,
  },
  title: {
    fontSize: Typography.fontSizes.sm,
    fontWeight: Typography.fontWeights.bold,
    color: Palette.white,
  },
  teacher: {
    fontSize: Typography.fontSizes.xs,
    color: Palette.goldLight,
    marginTop: 1,
  },
  playBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: Palette.gold,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
