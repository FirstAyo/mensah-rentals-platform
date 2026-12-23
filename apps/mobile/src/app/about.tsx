import { useQuery } from '@tanstack/react-query';
import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { ArrowRight, Check } from 'lucide-react-native';
import { Pressable, Text, View } from 'react-native';

import { Screen } from '@/components/screen';
import { ErrorState, LoadingState } from '@/components/states';
import { publicMediaUrl } from '@/config/environment';
import { getPublicPage } from '@/lib/content-api';
import { useMobileTheme } from '@/providers/theme-provider';

export default function AboutScreen() {
  const { colors } = useMobileTheme();
  const router = useRouter();
  const page = useQuery({
    queryKey: ['public-page', 'ABOUT'],
    queryFn: () => getPublicPage('ABOUT'),
  });

  if (page.isPending)
    return (
      <Screen>
        <LoadingState label="Loading about us..." />
      </Screen>
    );
  if (page.isError || !page.data || page.data.key !== 'ABOUT') {
    return (
      <Screen>
        <ErrorState onRetry={() => void page.refetch()} />
      </Screen>
    );
  }
  const c = page.data.content;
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
        <Text
          className="text-4xl font-bold leading-tight"
          style={{ color: colors.text }}
        >
          {c.hero.title}
        </Text>
        <Text className="text-base leading-7" style={{ color: colors.muted }}>
          {c.hero.description}
        </Text>
      </View>

      {c.introduction.visible ? (
        <View
          className="gap-3 rounded-2xl border p-5"
          style={{ backgroundColor: colors.card, borderColor: colors.border }}
        >
          <Text
            className="text-xs font-bold uppercase tracking-widest"
            style={{ color: colors.primary }}
          >
            {c.introduction.eyebrow}
          </Text>
          <Text className="text-2xl font-bold" style={{ color: colors.text }}>
            {c.introduction.title}
          </Text>
          <Text className="leading-7" style={{ color: colors.muted }}>
            {c.introduction.body}
          </Text>
        </View>
      ) : null}

      {c.benefits.visible ? (
        <View className="gap-4">
          <Text className="text-3xl font-bold" style={{ color: colors.text }}>
            {c.benefits.title}
          </Text>
          {c.benefits.items.map((item) => (
            <View className="flex-row gap-3" key={item.title}>
              <View
                className="mt-1 rounded-full p-2"
                style={{ backgroundColor: colors.primary }}
              >
                <Check color={colors.primaryContrast} size={15} />
              </View>
              <View className="flex-1 gap-1">
                <Text
                  className="text-lg font-semibold"
                  style={{ color: colors.text }}
                >
                  {item.title}
                </Text>
                <Text className="leading-6" style={{ color: colors.muted }}>
                  {item.description}
                </Text>
              </View>
            </View>
          ))}
        </View>
      ) : null}

      {c.process.visible ? (
        <View className="gap-4 rounded-3xl bg-neutral-950 p-6">
          <Text className="text-xs font-bold uppercase tracking-widest text-amber-300">
            {c.process.eyebrow}
          </Text>
          <Text className="text-3xl font-bold text-white">
            {c.process.title}
          </Text>
          {c.process.items.map((item, index) => (
            <View className="border-l border-white/20 pl-4" key={item.title}>
              <Text className="text-sm font-bold text-amber-300">
                0{index + 1}
              </Text>
              <Text className="mt-1 text-lg font-semibold text-white">
                {item.title}
              </Text>
              <Text className="mt-1 leading-6 text-white/70">
                {item.description}
              </Text>
            </View>
          ))}
        </View>
      ) : null}

      <Pressable
        className="flex-row items-center justify-center gap-2 rounded-xl py-4"
        onPress={() => router.push('/(tabs)/catalogue')}
        style={{ backgroundColor: colors.primary }}
      >
        <Text
          className="font-semibold"
          style={{ color: colors.primaryContrast }}
        >
          Browse equipment
        </Text>
        <ArrowRight color={colors.primaryContrast} size={18} />
      </Pressable>
    </Screen>
  );
}
