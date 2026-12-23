import type { ReactNode } from 'react';
import { ScrollView, type ScrollViewProps, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useMobileTheme } from '@/providers/theme-provider';

export function Screen({
  children,
  scroll = true,
  ...props
}: ScrollViewProps & { children: ReactNode; scroll?: boolean }) {
  const { colors } = useMobileTheme();
  return (
    <SafeAreaView
      edges={['left', 'right']}
      style={{ flex: 1, backgroundColor: colors.background }}
    >
      {scroll ? (
        <ScrollView
          contentContainerClassName="gap-5 px-5 py-6"
          keyboardShouldPersistTaps="handled"
          {...props}
        >
          {children}
        </ScrollView>
      ) : (
        <View className="flex-1 px-5 py-6">{children}</View>
      )}
    </SafeAreaView>
  );
}
