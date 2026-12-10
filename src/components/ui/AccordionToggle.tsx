import React, { useEffect, useRef } from 'react';
import {
  Animated,
  Easing,
  LayoutAnimation,
  Platform,
  Pressable,
  Text,
  View,
} from 'react-native';
import { ChevronDown } from 'lucide-react-native';
import { useTheme, useThemedStyles } from '@/context/ThemeContext';
import { AppTheme } from '@/theme/tokens';

interface AccordionToggleProps {
  expanded: boolean;
  onPress: () => void;
  count?: number;
  label?: string;
  accessibilityLabel?: string;
}

export function triggerAccordionAnimation(): void {
  if (Platform.OS === 'ios') {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
  }
}

export function AccordionToggle({
  expanded,
  onPress,
  count,
  label,
  accessibilityLabel,
}: AccordionToggleProps) {
  const { theme } = useTheme();
  const styles = useThemedStyles(createStyles);
  const rotateAnim = useRef(new Animated.Value(expanded ? 1 : 0)).current;

  useEffect(() => {
    Animated.timing(rotateAnim, {
      toValue: expanded ? 1 : 0,
      duration: 220,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  }, [expanded, rotateAnim]);

  const rotation = rotateAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '180deg'],
  });

  return (
    <Pressable
      onPress={() => {
        triggerAccordionAnimation();
        onPress();
      }}
      hitSlop={6}
      accessibilityRole="button"
      accessibilityState={{ expanded }}
      accessibilityLabel={
        accessibilityLabel || (expanded ? 'Contraer sección' : 'Expandir sección')
      }
      style={({ pressed }) => [
        styles.pill,
        expanded && styles.pillExpanded,
        count === undefined && !label && styles.pillIconOnly,
        pressed && styles.pressed,
      ]}
    >
      {typeof count === 'number' ? (
        <View style={[styles.countBadge, expanded && styles.countBadgeExpanded]}>
          <Text style={[styles.countText, expanded && styles.countTextExpanded]}>
            {count}
          </Text>
        </View>
      ) : null}

      {label ? (
        <Text
          numberOfLines={1}
          ellipsizeMode="tail"
          style={[styles.labelText, expanded && styles.labelTextExpanded]}
        >
          {label}
        </Text>
      ) : null}

      <Animated.View style={{ transform: [{ rotate: rotation }] }}>
        <ChevronDown
          size={15}
          color={expanded ? theme.colors.accentLink : theme.colors.textSecondary}
          strokeWidth={theme.icons.strokeWidth}
        />
      </Animated.View>
    </Pressable>
  );
}

const createStyles = (theme: AppTheme) => ({
  pill: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    gap: 6,
    height: 32,
    minWidth: 0,
    maxWidth: '100%' as const,
    flexShrink: 0,
    overflow: 'hidden' as const,
    paddingHorizontal: 10,
    borderRadius: theme.radius.pill,
    borderWidth: 1,
    borderColor: theme.colors.glassBorderStrong,
    backgroundColor: theme.colors.pillBg,
  },
  pillIconOnly: {
    width: 32,
    paddingHorizontal: 0,
  },
  pillExpanded: {
    borderColor: theme.colors.accentBorder,
    backgroundColor: theme.colors.accentSoft,
  },
  countBadge: {
    minWidth: 18,
    height: 18,
    paddingHorizontal: 5,
    borderRadius: theme.radius.pill,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    backgroundColor: theme.colors.pillHover,
  },
  countBadgeExpanded: {
    backgroundColor: theme.colors.accentSoft,
  },
  countText: {
    color: theme.colors.textSecondary,
    fontSize: 10.5,
    ...theme.typography.bodyBold,
    ...theme.typography.tabular,
  },
  countTextExpanded: {
    color: theme.colors.accentLink,
  },
  labelText: {
    color: theme.colors.textSecondary,
    fontSize: 11,
    flexShrink: 1,
    minWidth: 0,
    ...theme.typography.bodySemiBold,
  },
  labelTextExpanded: {
    color: theme.colors.textPrimary,
  },
  pressed: {
    opacity: 0.78,
    transform: [{ scale: 0.96 }],
  },
});
