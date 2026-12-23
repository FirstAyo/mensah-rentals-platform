import { Link } from 'expo-router';
import {
  Building2,
  ChevronRight,
  FileText,
  Mail,
  PackageSearch,
  Shield,
} from 'lucide-react-native';
import { Pressable, Text, View } from 'react-native';

import { Screen } from '@/components/screen';
import { ThemeControl } from '@/components/theme-control';
import { useMobileTheme } from '@/providers/theme-provider';

export default function MoreScreen() {
  const { colors } = useMobileTheme();
  const links = [
    {
      label: 'Browse rentals',
      description: 'Explore equipment by category',
      icon: PackageSearch,
      route: '/(tabs)/catalogue' as const,
    },
    {
      label: 'About Mensah Rentals',
      description: 'Learn about our service and approach',
      icon: Building2,
      route: '/about' as const,
    },
    {
      label: 'Contact us',
      description: 'Call, email, or send an enquiry',
      icon: Mail,
      route: '/contact' as const,
    },
    {
      label: 'Privacy policy',
      description: 'Read how Mensah Rentals handles your information',
      icon: Shield,
      route: 'https://mensahrentals.com/privacy' as const,
    },
    {
      label: 'Terms of use',
      description: 'Read the terms on the Mensah Rentals website',
      icon: FileText,
      route: 'https://mensahrentals.com/terms' as const,
    },
  ];
  return (
    <Screen>
      <View className="gap-2">
        <Text className="text-3xl font-bold" style={{ color: colors.text }}>
          Explore
        </Text>
        <Text className="leading-6" style={{ color: colors.muted }}>
          Find equipment, learn about Mensah Rentals, or get help from our team.
        </Text>
      </View>
      <View className="gap-3">
        {links.map(({ label, description, icon: Icon, route }) => (
          <Link href={route} key={label} asChild>
            <Pressable
              accessibilityRole="link"
              className="flex-row items-center gap-4 rounded-2xl border p-4"
              style={{
                backgroundColor: colors.card,
                borderColor: colors.border,
              }}
            >
              <View
                className="rounded-xl p-3"
                style={{ backgroundColor: colors.background }}
              >
                <Icon color={colors.primary} size={22} />
              </View>
              <View className="flex-1 gap-1">
                <Text className="font-semibold" style={{ color: colors.text }}>
                  {label}
                </Text>
                <Text style={{ color: colors.muted }}>{description}</Text>
              </View>
              <ChevronRight color={colors.muted} size={20} />
            </Pressable>
          </Link>
        ))}
      </View>
      <View
        className="gap-3 rounded-2xl border p-4"
        style={{ backgroundColor: colors.card, borderColor: colors.border }}
      >
        <Text className="text-lg font-semibold" style={{ color: colors.text }}>
          Appearance
        </Text>
        <ThemeControl />
      </View>
    </Screen>
  );
}
