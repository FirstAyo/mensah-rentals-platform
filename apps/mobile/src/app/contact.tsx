import { useQuery } from '@tanstack/react-query';
import { Image } from 'expo-image';
import * as Linking from 'expo-linking';
import { useRouter } from 'expo-router';
import { Mail, MapPin, Phone } from 'lucide-react-native';
import { Pressable, Text, View } from 'react-native';

import { Screen } from '@/components/screen';
import { ErrorState, LoadingState } from '@/components/states';
import { publicMediaUrl } from '@/config/environment';
import { getPublicPage } from '@/lib/content-api';
import { useMobileTheme } from '@/providers/theme-provider';

export default function ContactScreen() {
  const { colors } = useMobileTheme();
  const router = useRouter();
  const page = useQuery({
    queryKey: ['public-page', 'CONTACT'],
    queryFn: () => getPublicPage('CONTACT'),
  });

  if (page.isPending)
    return (
      <Screen>
        <LoadingState label="Loading contact information..." />
      </Screen>
    );
  if (page.isError || !page.data || page.data.key !== 'CONTACT') {
    return (
      <Screen>
        <ErrorState onRetry={() => void page.refetch()} />
      </Screen>
    );
  }
  const c = page.data.content;
  const contacts = [
    {
      icon: Phone,
      label: c.contactCards.phoneLabel,
      value: '(604) 644-5265',
      action: () => Linking.openURL('tel:+16046445265'),
    },
    {
      icon: Mail,
      label: c.contactCards.emailLabel,
      value: 'info@mensahrentals.com',
      action: () => Linking.openURL('mailto:info@mensahrentals.com'),
    },
    {
      icon: MapPin,
      label: c.contactCards.locationLabel,
      value: 'Richmond, British Columbia',
    },
  ];
  return (
    <Screen>
      <View className="gap-4">
        {c.hero.image.imageUrl ? (
          <Image
            accessibilityLabel={c.hero.image.altText}
            contentFit="cover"
            source={{ uri: publicMediaUrl(c.hero.image.imageUrl) }}
            style={{ width: '100%', aspectRatio: 4 / 3, borderRadius: 24 }}
          />
        ) : null}
        <Text
          className="text-xs font-bold uppercase tracking-widest"
          style={{ color: colors.primary }}
        >
          {c.hero.eyebrow}
        </Text>
        <Text className="text-4xl font-bold" style={{ color: colors.text }}>
          {c.hero.title}
        </Text>
        <Text className="text-base leading-7" style={{ color: colors.muted }}>
          {c.hero.description}
        </Text>
      </View>

      {c.contactCards.visible ? (
        <View className="gap-3">
          {contacts.map(({ icon: Icon, label, value, action }) => (
            <Pressable
              className="flex-row items-center gap-4 rounded-2xl border p-4"
              disabled={!action}
              key={label}
              onPress={action}
              style={{
                backgroundColor: colors.card,
                borderColor: colors.border,
              }}
            >
              <Icon color={colors.primary} size={24} />
              <View className="flex-1 gap-1">
                <Text className="font-semibold" style={{ color: colors.text }}>
                  {label}
                </Text>
                <Text style={{ color: colors.muted }}>{value}</Text>
              </View>
            </Pressable>
          ))}
        </View>
      ) : null}

      {c.rentalHelp.visible ? (
        <View
          className="gap-3 rounded-2xl border p-5"
          style={{ backgroundColor: colors.card, borderColor: colors.border }}
        >
          <Text className="text-2xl font-bold" style={{ color: colors.text }}>
            {c.rentalHelp.title}
          </Text>
          <Text className="leading-6" style={{ color: colors.muted }}>
            {c.rentalHelp.description}
          </Text>
          <Pressable
            className="items-center rounded-xl py-4"
            onPress={() => router.push('/(tabs)/catalogue')}
            style={{ backgroundColor: colors.primary }}
          >
            <Text
              className="font-semibold"
              style={{ color: colors.primaryContrast }}
            >
              Browse rentals
            </Text>
          </Pressable>
        </View>
      ) : null}

      {c.faq.visible ? (
        <View className="gap-3">
          <Text className="text-3xl font-bold" style={{ color: colors.text }}>
            {c.faq.title}
          </Text>
          {c.faq.items.map((item) => (
            <View
              className="gap-2 rounded-2xl border p-4"
              key={item.question}
              style={{
                backgroundColor: colors.card,
                borderColor: colors.border,
              }}
            >
              <Text className="font-semibold" style={{ color: colors.text }}>
                {item.question}
              </Text>
              <Text className="leading-6" style={{ color: colors.muted }}>
                {item.answer}
              </Text>
            </View>
          ))}
        </View>
      ) : null}
    </Screen>
  );
}
