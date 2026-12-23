import type { TextInputProps } from 'react-native';
import { Text, TextInput, View } from 'react-native';

import { useMobileTheme } from '@/providers/theme-provider';

interface FormFieldProps extends TextInputProps {
  error?: string;
  label: string;
}

export function FormField({
  error,
  label,
  multiline,
  ...props
}: FormFieldProps) {
  const { colors } = useMobileTheme();
  return (
    <View className="gap-2">
      <Text className="font-semibold" style={{ color: colors.text }}>
        {label}
      </Text>
      <TextInput
        accessibilityLabel={label}
        className="rounded-xl border px-4 py-3"
        multiline={multiline}
        placeholderTextColor={colors.muted}
        style={{
          backgroundColor: colors.card,
          borderColor: error ? '#dc2626' : colors.border,
          color: colors.text,
          minHeight: multiline ? 104 : undefined,
          textAlignVertical: multiline ? 'top' : 'center',
        }}
        {...props}
      />
      {error ? <Text className="text-sm text-red-600">{error}</Text> : null}
    </View>
  );
}
