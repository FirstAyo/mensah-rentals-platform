import { Moon, Smartphone, Sun } from 'lucide-react-native';
import { Pressable, Text, View } from 'react-native';

import {
  type ThemePreference,
  useMobileTheme,
} from '@/providers/theme-provider';

const choices: Array<{
  Icon: typeof Sun;
  label: string;
  value: ThemePreference;
}> = [
  { Icon: Smartphone, label: 'System', value: 'system' },
  { Icon: Sun, label: 'Light', value: 'light' },
  { Icon: Moon, label: 'Dark', value: 'dark' },
];

export function ThemeControl() {
  const { colors, preference, setPreference } = useMobileTheme();
  return (
    <View className="flex-row gap-2">
      {choices.map(({ Icon, label, value }) => {
        const active = preference === value;
        return (
          <Pressable
            accessibilityLabel={`Use ${label.toLowerCase()} theme`}
            accessibilityRole="button"
            accessibilityState={{ selected: active }}
            className="flex-row items-center gap-1 rounded-full border px-3 py-2"
            key={value}
            onPress={() => setPreference(value)}
            style={{
              backgroundColor: active ? colors.primary : colors.card,
              borderColor: active ? colors.primary : colors.border,
            }}
          >
            <Icon
              color={active ? colors.primaryContrast : colors.text}
              size={15}
            />
            <Text
              className="text-xs font-semibold"
              style={{ color: active ? colors.primaryContrast : colors.text }}
            >
              {label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}
