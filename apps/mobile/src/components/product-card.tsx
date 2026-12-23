import type { PublicProductSummaryResponse } from '@mensah-rentals/types';
import { Image } from 'expo-image';
import { type Href, useRouter } from 'expo-router';
import { ArrowRight } from 'lucide-react-native';
import { Pressable, Text, View } from 'react-native';

import { publicMediaUrl } from '@/config/environment';
import { useMobileTheme } from '@/providers/theme-provider';

export function ProductCard({
  product,
}: {
  product: PublicProductSummaryResponse;
}) {
  const router = useRouter();
  const { colors } = useMobileTheme();
  const image = product.images[0];
  return (
    <Pressable
      accessibilityLabel={`View ${product.name}`}
      accessibilityRole="button"
      className="mb-4 overflow-hidden rounded-2xl border"
      onPress={() =>
        router.push(`/product/${product.category.slug}/${product.slug}` as Href)
      }
      style={{ backgroundColor: colors.card, borderColor: colors.border }}
    >
      {image ? (
        <Image
          accessibilityLabel={image.altText}
          contentFit="cover"
          source={{ uri: publicMediaUrl(image.url) }}
          style={{ width: '100%', aspectRatio: 4 / 3 }}
        />
      ) : (
        <View
          className="items-center justify-center"
          style={{ backgroundColor: colors.background, aspectRatio: 4 / 3 }}
        >
          <Text style={{ color: colors.muted }}>Image coming soon</Text>
        </View>
      )}
      <View className="gap-2 p-4">
        <Text
          className="text-xs font-semibold uppercase tracking-widest"
          style={{ color: colors.primary }}
        >
          {product.category.name}
        </Text>
        <Text className="text-lg font-semibold" style={{ color: colors.text }}>
          {product.name}
        </Text>
        <Text numberOfLines={2} style={{ color: colors.muted }}>
          {product.shortDescription}
        </Text>
        <View className="mt-1 flex-row items-center gap-2">
          <Text className="font-semibold" style={{ color: colors.primary }}>
            View equipment
          </Text>
          <ArrowRight color={colors.primary} size={17} />
        </View>
      </View>
    </Pressable>
  );
}
