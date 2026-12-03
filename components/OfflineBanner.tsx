import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useNetwork } from '@/context/NetworkContext';
import { useLanguage } from '@/i18n/LanguageContext';
import { Palette } from '@/constants/Colors';
import { Typography, Spacing } from '@/constants/Theme';

export const OfflineBanner: React.FC = () => {
  const { isOnline } = useNetwork();
  const { t } = useLanguage();

  if (isOnline) {
    return null;
  }

  return (
    <View style={styles.container}>
      <View style={styles.textWrap}>
        <Ionicons name="cloud-offline-outline" size={16} color={Palette.white} style={styles.icon} />
        <Text style={styles.text} numberOfLines={1}>
          {t('offlineBannerText')}
        </Text>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    backgroundColor: '#B45309',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.md,
    paddingVertical: 7,
  },
  textWrap: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
  },
  icon: {
    marginRight: 6,
  },
  text: {
    color: Palette.white,
    fontSize: Typography.fontSizes.xs,
    fontWeight: '600',
    flex: 1,
  },
});
