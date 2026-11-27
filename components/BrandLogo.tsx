import React from 'react';
import { View, Image, StyleSheet, ViewStyle } from 'react-native';
import { Text } from './Themed';
import { Palette } from '@/constants/Colors';
import { Typography, Spacing } from '@/constants/Theme';

interface BrandLogoProps {
  size?: number;
  showText?: boolean;
  textColor?: string;
  style?: ViewStyle;
}

export const BrandLogo: React.FC<BrandLogoProps> = ({
  size = 44,
  showText = true,
  textColor,
  style,
}) => {
  return (
    <View style={[styles.container, style]}>
      <Image
        source={require('@/assets/images/logo.png')}
        style={[
          styles.logoImage,
          { width: size, height: size, borderRadius: size * 0.22 },
        ]}
        resizeMode="contain"
      />
      {showText && (
        <View style={styles.textContainer}>
          <View style={styles.titleRow}>
            <Text
              style={[
                styles.title,
                textColor ? { color: textColor } : { color: Palette.forestGreen },
              ]}
            >
              Durus
            </Text>
            <Text style={styles.arabicTitle}>دروس</Text>
          </View>
          <View style={styles.subRow}>
            <Text style={styles.subtitle}>Noor Al-Huda</Text>
            <Text style={styles.arabicSubtitle}>نور الهدى</Text>
          </View>
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm + 2,
  },
  logoImage: {
    borderWidth: 1.5,
    borderColor: Palette.gold,
  },
  textContainer: {
    justifyContent: 'center',
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  title: {
    fontSize: Typography.fontSizes.xl,
    fontWeight: Typography.fontWeights.bold,
    letterSpacing: 0.3,
  },
  arabicTitle: {
    fontSize: Typography.fontSizes.lg,
    fontWeight: Typography.fontWeights.bold,
    color: Palette.gold,
  },
  subRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: -2,
  },
  subtitle: {
    fontSize: Typography.fontSizes.xs,
    color: Palette.mutedText,
    fontWeight: Typography.fontWeights.medium,
  },
  arabicSubtitle: {
    fontSize: Typography.fontSizes.xs,
    color: Palette.gold,
    fontWeight: Typography.fontWeights.semibold,
  },
});
