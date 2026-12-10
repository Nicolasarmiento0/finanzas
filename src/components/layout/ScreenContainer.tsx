import React from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  View,
  ViewStyle,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useThemedStyles } from '@/context/ThemeContext';
import { useResponsive } from '@/hooks/useResponsive';
import { AppTheme } from '@/theme/tokens';

interface ScreenContainerProps {
  children: React.ReactNode;
  centered?: boolean;
  maxWidth?: number;
  contentStyle?: ViewStyle;
  scrollRef?: React.RefObject<ScrollView>;
  stickyHeader?: React.ReactNode;
  onScrollY?: (y: number) => void;
}

export function ScreenContainer({
  children,
  centered = true,
  maxWidth = 740,
  contentStyle,
  scrollRef,
  stickyHeader,
  onScrollY,
}: ScreenContainerProps) {
  const { isDesktop } = useResponsive();
  const insets = useSafeAreaInsets();
  const styles = useThemedStyles(createStyles);
  const isWeb = Platform.OS === 'web';

  const webSafeAreaStyle = isWeb
    ? ({
        paddingTop: 'env(safe-area-inset-top, 0px)',
        paddingLeft: 'env(safe-area-inset-left, 0px)',
        paddingRight: 'env(safe-area-inset-right, 0px)',
      } as unknown as ViewStyle)
    : undefined;

  const mobileScrollInsetsStyle = isWeb
    ? ({
        paddingHorizontal: 16,
        paddingTop: stickyHeader ? 10 : 16,
        paddingBottom: 'calc(124px + env(safe-area-inset-bottom, 0px))',
      } as unknown as ViewStyle)
    : {
        paddingTop: stickyHeader ? 10 : Math.max(insets.top, 16),
        paddingBottom: 148 + insets.bottom,
      };

  return (
    <SafeAreaView
      style={[styles.safeArea, webSafeAreaStyle]}
      edges={isWeb ? [] : ['top', 'left', 'right']}
    >
      {/* Luz ambiental monocromática + coral sutil estilo Titanium Monochrome */}
      <View pointerEvents="none" style={styles.ambientGlowTop} />
      <View pointerEvents="none" style={styles.ambientGlowBottom} />

      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        {stickyHeader ? <View style={styles.stickyHeaderSlot}>{stickyHeader}</View> : null}

        <ScrollView
          ref={scrollRef}
          style={styles.scrollView}
          contentContainerStyle={[
            styles.scrollContent,
            stickyHeader ? styles.scrollContentWithSticky : null,
            !isDesktop && [styles.scrollContentMobile, mobileScrollInsetsStyle],
            centered && styles.centeredContent,
          ]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          onScroll={
            onScrollY
              ? (e) => onScrollY(e.nativeEvent.contentOffset.y)
              : undefined
          }
          scrollEventThrottle={onScrollY ? 16 : undefined}
        >
          <View
            style={[
              styles.innerContainer,
              isDesktop
                ? { maxWidth, alignSelf: 'center' }
                : styles.innerContainerMobile,
              contentStyle,
            ]}
          >
            {children}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const createStyles = (theme: AppTheme) => ({
  safeArea: {
    flex: 1,
    width: '100%' as const,
    maxWidth: '100%' as const,
    height: '100%' as const,
    backgroundColor: theme.colors.canvas,
    overflow: 'hidden' as const,
  },
  flex: {
    flex: 1,
    width: '100%' as const,
    height: '100%' as const,
    minWidth: 0,
  },
  scrollView: {
    flex: 1,
    width: '100%' as const,
    height: '100%' as const,
    ...(Platform.OS === 'web'
      ? ({
          overflowX: 'hidden',
          WebkitOverflowScrolling: 'touch',
          scrollPaddingBottom: 'calc(112px + env(safe-area-inset-bottom, 0px))',
        } as unknown as ViewStyle)
      : {}),
  },
  ambientGlowTop: {
    position: 'absolute' as const,
    top: -170,
    alignSelf: 'center' as const,
    width: 440,
    height: 440,
    borderRadius: 220,
    backgroundColor: theme.isDark
      ? 'rgba(250, 107, 107, 0.045)'
      : 'rgba(250, 107, 107, 0.035)',
  },
  ambientGlowBottom: {
    position: 'absolute' as const,
    bottom: -200,
    alignSelf: 'center' as const,
    width: 460,
    height: 460,
    borderRadius: 230,
    backgroundColor: theme.isDark
      ? 'rgba(255, 255, 255, 0.02)'
      : 'rgba(15, 17, 21, 0.02)',
  },
  stickyHeaderSlot: {
    width: '100%' as const,
    zIndex: 40,
  },
  scrollContent: {
    flexGrow: 1,
    width: '100%' as const,
    alignItems: 'center' as const,
    paddingHorizontal: 24,
    paddingTop: theme.spacing.xl,
    paddingBottom: 64,
  },
  scrollContentWithSticky: {
    paddingTop: theme.spacing.base,
  },
  scrollContentMobile: {
    width: '100%' as const,
    alignItems: 'stretch' as const,
    paddingHorizontal: 14,
    paddingTop: 14,
    paddingBottom: 148,
  },
  centeredContent: {
    justifyContent: 'center' as const,
    alignItems: 'center' as const,
  },
  innerContainer: {
    width: '100%' as const,
    maxWidth: '100%' as const,
    minWidth: 0,
    flexGrow: 1,
  },
  innerContainerMobile: {
    width: '100%' as const,
    maxWidth: '100%' as const,
    minWidth: 0,
    alignSelf: 'stretch' as const,
    flexGrow: 1,
  },
});
