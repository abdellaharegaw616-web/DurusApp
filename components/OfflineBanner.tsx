import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useNetwork } from '@/context/NetworkContext';
import { useLanguage } from '@/i18n/LanguageContext';
import { Palette } from '@/constants/Colors';
import { Typography, Spacing } from '@/constants/Theme';

export const OfflineBanner: React.FC = () => {
  const { isOnline, isSyncing, syncNow } = useNetwork();
  const { language } = useLanguage();

  if (isOnline && !isSyncing) {
    return null;
  }

  if (isSyncing) {
    return (
      <View style={[styles.container, styles.syncingContainer]}>
        <Ionicons name="sync" size={15} color={Palette.white} style={styles.icon} />
        <Text style={styles.text} numberOfLines={1}>
          {language === 'ar'
            ? 'متصل — جاري مزامنة المحفوظات والتقدم...'
            : language === 'am'
            ? 'ተገናኝቷል — የተቀመጡ ትምህርቶች በመመሳሰል ላይ...'
            : 'Online — Synchronizing bookmarks and progress...'}
        </Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.textWrap}>
        <Ionicons name="cloud-offline-outline" size={16} color={Palette.white} style={styles.icon} />
        <Text style={styles.text} numberOfLines={1}>
          {language === 'ar'
            ? 'وضع عدم الاتصال — الدروس المحفوظة محلياً متاحة'
            : language === 'am'
            ? 'ኦፍላይን — በስልክዎ የተቀመጡ ትምህርቶች ይሰራሉ'
            : 'Offline Mode — Local SQLite cache & verified downloads active'}
        </Text>
      </View>
      <TouchableOpacity
        style={styles.retryBtn}
        onPress={syncNow}
        accessibilityRole="button"
        accessibilityLabel="Retry connection sync"
      >
        <Ionicons name="refresh-outline" size={14} color={Palette.forestGreen} />
        <Text style={styles.retryText}>
          {language === 'ar' ? 'تحديث' : language === 'am' ? 'ሞክር' : 'Retry'}
        </Text>
      </TouchableOpacity>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    backgroundColor: '#B45309', // Amber warning shade
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.md,
    paddingVertical: 7,
  },
  syncingContainer: {
    backgroundColor: Palette.forestGreen,
  },
  textWrap: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    marginRight: Spacing.sm,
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
  retryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: Palette.white,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 4,
  },
  retryText: {
    color: Palette.forestGreen,
    fontSize: 10,
    fontWeight: '700',
  },
});
