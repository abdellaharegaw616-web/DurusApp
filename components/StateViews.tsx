import React from 'react';
import { View, Text, StyleSheet, ActivityIndicator } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Palette } from '@/constants/Colors';
import { Typography, Spacing } from '@/constants/Theme';
import { Button } from './Button';
import { useLanguage } from '@/i18n/LanguageContext';

interface LoadingViewProps {
  message?: string;
}

export const LoadingView: React.FC<LoadingViewProps> = ({ message }) => {
  const { t } = useLanguage();
  return (
    <View style={styles.centerContainer}>
      <ActivityIndicator size="large" color={Palette.forestGreen} />
      <Text style={styles.loadingText}>{message || t('loading')}</Text>
    </View>
  );
};

interface EmptyViewProps {
  icon?: keyof typeof Ionicons.glyphMap;
  title: string;
  subtitle?: string;
  actionTitle?: string;
  onAction?: () => void;
}

export const EmptyView: React.FC<EmptyViewProps> = ({
  icon = 'file-tray-outline',
  title,
  subtitle,
  actionTitle,
  onAction,
}) => {
  return (
    <View style={styles.centerContainer}>
      <View style={styles.iconCircle}>
        <Ionicons name={icon} size={42} color={Palette.forestGreen} />
      </View>
      <Text style={styles.emptyTitle}>{title}</Text>
      {subtitle && <Text style={styles.emptySubtitle}>{subtitle}</Text>}
      {actionTitle && onAction && (
        <Button
          title={actionTitle}
          onPress={onAction}
          variant="primary"
          style={styles.actionBtn}
        />
      )}
    </View>
  );
};

interface ErrorViewProps {
  title?: string;
  message?: string;
  onRetry: () => void;
}

export const ErrorView: React.FC<ErrorViewProps> = ({
  title,
  message,
  onRetry,
}) => {
  const { t } = useLanguage();
  return (
    <View style={styles.centerContainer}>
      <View style={[styles.iconCircle, { backgroundColor: '#FEE2E2' }]}>
        <Ionicons name="alert-circle-outline" size={42} color="#DC2626" />
      </View>
      <Text style={styles.emptyTitle}>{title || t('errorTitle')}</Text>
      <Text style={styles.emptySubtitle}>{message || t('errorDesc')}</Text>
      <Button
        title={t('retryBtn')}
        onPress={onRetry}
        variant="outline"
        icon="refresh-outline"
        style={styles.actionBtn}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  centerContainer: {
    paddingVertical: Spacing.xxxl,
    paddingHorizontal: Spacing.xl,
    alignItems: 'center',
    justifyContent: 'center',
  },
  loadingText: {
    marginTop: Spacing.md,
    fontSize: Typography.fontSizes.sm,
    color: Palette.mutedText,
    fontWeight: Typography.fontWeights.medium,
  },
  iconCircle: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: '#E8F5E9',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.md,
  },
  emptyTitle: {
    fontSize: Typography.fontSizes.lg,
    fontWeight: Typography.fontWeights.bold,
    color: Palette.darkText,
    textAlign: 'center',
    marginBottom: Spacing.xs,
  },
  emptySubtitle: {
    fontSize: Typography.fontSizes.sm,
    color: Palette.mutedText,
    textAlign: 'center',
    lineHeight: 20,
    maxWidth: 300,
  },
  actionBtn: {
    marginTop: Spacing.lg,
    minWidth: 160,
  },
});
