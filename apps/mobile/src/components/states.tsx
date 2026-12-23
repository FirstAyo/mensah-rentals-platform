import { AlertCircle, PackageOpen } from 'lucide-react-native';
import { ActivityIndicator, Pressable, Text, View } from 'react-native';

import { useMobileTheme } from '@/providers/theme-provider';

export function LoadingState({ label = 'Loading…' }: { label?: string }) {
  const { colors } = useMobileTheme();
  return (
    <View className="flex-1 items-center justify-center gap-3 py-16">
      <ActivityIndicator color={colors.primary} />
      <Text style={{ color: colors.muted }}>{label}</Text>
    </View>
  );
}

export function EmptyState({
  message,
  title,
}: {
  message: string;
  title: string;
}) {
  const { colors } = useMobileTheme();
  return (
    <View className="items-center gap-3 py-16">
      <PackageOpen color={colors.primary} size={34} />
      <Text
        className="text-center text-xl font-semibold"
        style={{ color: colors.text }}
      >
        {title}
      </Text>
      <Text className="text-center" style={{ color: colors.muted }}>
        {message}
      </Text>
    </View>
  );
}

export function ErrorState({
  message = 'Please check your connection and try again.',
  onRetry,
}: {
  message?: string;
  onRetry?: () => void;
}) {
  const { colors } = useMobileTheme();
  return (
    <View className="items-center gap-4 py-16">
      <AlertCircle color="#dc2626" size={34} />
      <Text
        className="text-center text-lg font-semibold"
        style={{ color: colors.text }}
      >
        This content could not load
      </Text>
      <Text className="text-center" style={{ color: colors.muted }}>
        {message}
      </Text>
      {onRetry ? (
        <Pressable
          accessibilityRole="button"
          className="rounded-xl px-5 py-3"
          onPress={onRetry}
          style={{ backgroundColor: colors.primary }}
        >
          <Text
            className="font-semibold"
            style={{ color: colors.primaryContrast }}
          >
            Try again
          </Text>
        </Pressable>
      ) : null}
    </View>
  );
}
