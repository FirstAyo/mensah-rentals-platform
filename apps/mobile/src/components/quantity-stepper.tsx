import { Minus, Plus } from 'lucide-react-native';
import { Pressable, Text, View } from 'react-native';

import { useMobileTheme } from '@/providers/theme-provider';

export function QuantityStepper({
  disabled,
  onChange,
  value,
}: {
  disabled?: boolean;
  onChange: (value: number) => void;
  value: number;
}) {
  const { colors } = useMobileTheme();
  return (
    <View
      className="flex-row items-center rounded-xl border"
      style={{ borderColor: colors.border }}
    >
      <Pressable
        accessibilityLabel="Decrease quantity"
        className="p-3"
        disabled={disabled || value <= 1}
        onPress={() => onChange(Math.max(1, value - 1))}
      >
        <Minus color={value <= 1 ? colors.muted : colors.text} size={18} />
      </Pressable>
      <Text
        className="min-w-10 text-center font-semibold"
        style={{ color: colors.text }}
      >
        {value}
      </Text>
      <Pressable
        accessibilityLabel="Increase quantity"
        className="p-3"
        disabled={disabled || value >= 1000}
        onPress={() => onChange(Math.min(1000, value + 1))}
      >
        <Plus color={value >= 1000 ? colors.muted : colors.text} size={18} />
      </Pressable>
    </View>
  );
}
