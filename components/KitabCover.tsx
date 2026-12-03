import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Palette } from '@/constants/Colors';
import { CategoryKey } from '@/types';

const COVER_THEMES: Record<CategoryKey, { bg: string; accent: string }> = {
  aqeedah: { bg: '#881337', accent: '#FBBF24' },
  manhaj: { bg: '#1E3A8A', accent: '#FDE68A' },
  tafsir: { bg: '#14532D', accent: '#C8A951' },
  hadith: { bg: '#78350F', accent: '#FCD34D' },
  fiqh: { bg: '#1E40AF', accent: '#FDE68A' },
  seerah: { bg: '#115E59', accent: '#FDE68A' },
  tazkiyah: { bg: '#6B21A8', accent: '#FDE68A' },
  quran_tajweed: { bg: '#0F5132', accent: '#C8A951' },
  arabic: { bg: '#312E81', accent: '#FDE68A' },
  islamic_history: { bg: '#374151', accent: '#C8A951' },
};

interface KitabCoverProps {
  title: string;
  categoryKey?: CategoryKey;
  size?: 'compact' | 'hero';
}

export const KitabCover: React.FC<KitabCoverProps> = ({
  title,
  categoryKey = 'aqeedah',
  size = 'compact',
}) => {
  const theme = COVER_THEMES[categoryKey] || COVER_THEMES.tafsir;
  const isHero = size === 'hero';

  return (
    <View
      style={[
        styles.outer,
        {
          backgroundColor: theme.bg,
          width: isHero ? 104 : 64,
          height: isHero ? 124 : 76,
          borderRadius: isHero ? 14 : 10,
          padding: isHero ? 7 : 4,
        },
      ]}
    >
      <View
        style={[
          styles.innerFrame,
          {
            borderColor: theme.accent,
            borderRadius: isHero ? 9 : 6,
            paddingHorizontal: isHero ? 8 : 4,
            paddingVertical: isHero ? 8 : 5,
          },
        ]}
      >
        <View
          style={[
            styles.emblem,
            {
              borderColor: theme.accent,
              width: isHero ? 22 : 14,
              height: isHero ? 22 : 14,
              borderRadius: isHero ? 11 : 7,
            },
          ]}
        >
          <Ionicons
            name="book-outline"
            size={isHero ? 11 : 8}
            color={theme.accent}
          />
        </View>
        <Text
          style={[
            styles.coverTitle,
            {
              color: Palette.white,
              fontSize: isHero ? 10.5 : 7,
              lineHeight: isHero ? 14 : 9,
            },
          ]}
          numberOfLines={isHero ? 3 : 2}
        >
          {title}
        </Text>
        <View style={[styles.footerRule, { backgroundColor: theme.accent }]} />
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  outer: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.16,
    shadowRadius: 4,
    elevation: 3,
  },
  innerFrame: {
    flex: 1,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  emblem: {
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  coverTitle: {
    fontWeight: '700',
    textAlign: 'center',
  },
  footerRule: {
    width: '55%',
    height: 1.5,
    opacity: 0.85,
  },
});
