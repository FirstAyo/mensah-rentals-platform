import { useQuery } from '@tanstack/react-query';
import { Image } from 'expo-image';
import { type Href, useRouter } from 'expo-router';
import { ArrowRight, MessageCircle } from 'lucide-react-native';
import { Pressable, ScrollView, Text, View } from 'react-native';

import { ProductCard } from '@/components/product-card';
import { Screen } from '@/components/screen';
import { ErrorState, LoadingState } from '@/components/states';
import { publicMediaUrl } from '@/config/environment';
import { getHomepage } from '@/lib/content-api';
import { useMobileTheme } from '@/providers/theme-provider';

export default function HomeScreen() {
  const { colors } = useMobileTheme();
  const router = useRouter();
  const homepage = useQuery({ queryKey: ['homepage'], queryFn: getHomepage });

  if (homepage.isPending)
    return (
      <Screen>
        <LoadingState label="Loading Mensah Rentals..." />
      </Screen>
    );
  if (homepage.isError || !homepage.data)
    return (
      <Screen>
        <ErrorState onRetry={() => void homepage.refetch()} />
      </Screen>
    );

  const { content, categories, products } = homepage.data;
  const heroSlide = content.hero.slides.find((slide) => slide.enabled);

  return (
    <Screen contentContainerClassName="gap-8 pb-10">
      <View
        className="min-h-[480px] justify-end overflow-hidden rounded-3xl"
        style={{ backgroundColor: '#111827' }}
      >
        {heroSlide ? (
          <Image
            accessibilityLabel={heroSlide.description}
            contentFit="cover"
            source={{
              uri: publicMediaUrl(heroSlide.mobileUrl ?? heroSlide.desktopUrl),
            }}
            style={{ position: 'absolute', inset: 0 }}
          />
        ) : null}
        <View
          style={{
            position: 'absolute',
            inset: 0,
            backgroundColor:
              content.hero.overlayIntensity === 'STRONG'
                ? 'rgba(0,0,0,0.7)'
                : content.hero.overlayIntensity === 'MEDIUM'
                  ? 'rgba(0,0,0,0.58)'
                  : 'rgba(0,0,0,0.45)',
          }}
        />
        <View className="gap-4 p-6">
          <Text className="text-xs font-bold uppercase tracking-widest text-amber-300">
            {content.hero.eyebrow}
          </Text>
          <Text className="text-4xl font-bold leading-tight text-white">
            {content.hero.heading}
          </Text>
          <Text className="text-base leading-6 text-white/80">
            {content.hero.description}
          </Text>
          <View className="mt-2 gap-3">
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
            <Pressable
              className="items-center rounded-xl border border-white/50 py-4"
              onPress={() => router.push('/contact')}
            >
              <Text className="font-semibold text-white">Contact us</Text>
            </Pressable>
          </View>
        </View>
      </View>

      <View className="gap-4">
        <Text
          className="text-xs font-bold uppercase tracking-widest"
          style={{ color: colors.primary }}
        >
          {content.featuredCategories.eyebrow}
        </Text>
        <Text className="text-3xl font-bold" style={{ color: colors.text }}>
          {content.featuredCategories.heading}
        </Text>
        <Text className="leading-6" style={{ color: colors.muted }}>
          {content.featuredCategories.description}
        </Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          <View className="flex-row gap-3 pr-5">
            {categories.map((category) => (
              <Pressable
                className="w-64 overflow-hidden rounded-2xl border"
                key={category.slug}
                onPress={() =>
                  router.push(
                    `/(tabs)/catalogue?categorySlug=${category.slug}` as Href,
                  )
                }
                style={{
                  backgroundColor: colors.card,
                  borderColor: colors.border,
                }}
              >
                {category.image.url ? (
                  <Image
                    accessibilityLabel={category.image.altText}
                    contentFit="cover"
                    source={{ uri: publicMediaUrl(category.image.url) }}
                    style={{ width: '100%', height: 150 }}
                  />
                ) : null}
                <View className="gap-1 p-4">
                  <Text
                    className="text-lg font-semibold"
                    style={{ color: colors.text }}
                  >
                    {category.name}
                  </Text>
                  <Text numberOfLines={2} style={{ color: colors.muted }}>
                    {category.description}
                  </Text>
                </View>
              </Pressable>
            ))}
          </View>
        </ScrollView>
      </View>

      {content.benefits.enabled ? (
        <View className="gap-4">
          <Text className="text-3xl font-bold" style={{ color: colors.text }}>
            {content.benefits.heading}
          </Text>
          {content.benefits.items
            .filter((item) => item.enabled)
            .map((item) => (
              <View
                className="gap-2 rounded-2xl border p-5"
                key={item.title}
                style={{
                  backgroundColor: colors.card,
                  borderColor: colors.border,
                }}
              >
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
            ))}
        </View>
      ) : null}

      {products.length ? (
        <View className="gap-4">
          <Text className="text-3xl font-bold" style={{ color: colors.text }}>
            {content.featuredProducts.heading}
          </Text>
          {products.slice(0, 4).map((product) => (
            <ProductCard
              key={`${product.category.slug}-${product.slug}`}
              product={product}
            />
          ))}
        </View>
      ) : null}

      <View
        className="gap-4 rounded-3xl p-6"
        style={{ backgroundColor: colors.primary }}
      >
        <MessageCircle color={colors.primaryContrast} size={28} />
        <Text
          className="text-3xl font-bold"
          style={{ color: colors.primaryContrast }}
        >
          {content.finalCta.heading}
        </Text>
        <Text className="leading-6" style={{ color: colors.primaryContrast }}>
          {content.finalCta.description}
        </Text>
        <Pressable
          className="items-center rounded-xl bg-white py-4"
          onPress={() => router.push('/contact')}
        >
          <Text className="font-semibold text-neutral-950">
            Contact our team
          </Text>
        </Pressable>
      </View>
    </Screen>
  );
}
