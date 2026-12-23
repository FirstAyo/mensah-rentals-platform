import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Image } from 'expo-image';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { ArrowRight, ShoppingCart } from 'lucide-react-native';
import { useState } from 'react';
import { Alert, Pressable, Text, View } from 'react-native';

import { QuantityStepper } from '@/components/quantity-stepper';
import { Screen } from '@/components/screen';
import { ErrorState, LoadingState } from '@/components/states';
import { publicMediaUrl } from '@/config/environment';
import { getCart, setCartItem } from '@/lib/cart-api';
import { getProduct } from '@/lib/catalogue-api';
import { useMobileTheme } from '@/providers/theme-provider';

function routeParam(value: string | string[] | undefined) {
  return Array.isArray(value) ? (value[0] ?? '') : (value ?? '');
}

export default function ProductDetailScreen() {
  const params = useLocalSearchParams<{
    categorySlug: string;
    productSlug: string;
  }>();
  const categorySlug = routeParam(params.categorySlug);
  const productSlug = routeParam(params.productSlug);
  const [quantity, setQuantity] = useState(1);
  const { colors } = useMobileTheme();
  const queryClient = useQueryClient();
  const router = useRouter();
  const product = useQuery({
    enabled: Boolean(categorySlug && productSlug),
    queryKey: ['product', categorySlug, productSlug],
    queryFn: () => getProduct(categorySlug, productSlug),
  });
  const cart = useQuery({ queryKey: ['cart'], queryFn: getCart });
  const add = useMutation({
    mutationFn: () => setCartItem(productSlug, quantity),
    onSuccess: (next) => {
      queryClient.setQueryData(['cart'], next);
      Alert.alert(
        'Added to cart',
        `${quantity} x ${product.data?.name ?? 'item'} added.`,
        [
          { text: 'Keep browsing' },
          { text: 'View cart', onPress: () => router.push('/(tabs)/cart') },
        ],
      );
    },
    onError: (error) => Alert.alert('Could not update cart', error.message),
  });

  if (product.isPending)
    return (
      <Screen>
        <LoadingState label="Loading equipment..." />
      </Screen>
    );
  if (product.isError || !product.data) {
    return (
      <Screen>
        <ErrorState onRetry={() => void product.refetch()} />
      </Screen>
    );
  }

  const primaryImage =
    product.data.images.find((image) => image.isPrimary) ??
    product.data.images[0];
  const existingItem = cart.data?.items.find(
    (item) => item.product.slug === productSlug,
  );

  return (
    <Screen>
      {primaryImage ? (
        <Image
          accessibilityLabel={primaryImage.altText}
          contentFit="cover"
          source={{ uri: publicMediaUrl(primaryImage.url) }}
          style={{ width: '100%', aspectRatio: 1, borderRadius: 20 }}
        />
      ) : null}
      <View className="gap-3">
        <Text
          className="text-sm font-semibold uppercase tracking-widest"
          style={{ color: colors.primary }}
        >
          {product.data.category.name}
        </Text>
        <Text className="text-3xl font-bold" style={{ color: colors.text }}>
          {product.data.name}
        </Text>
        <Text className="text-base leading-6" style={{ color: colors.muted }}>
          {product.data.description ?? product.data.shortDescription}
        </Text>
      </View>
      {product.data.specifications.length ? (
        <View
          className="gap-2 rounded-2xl border p-4"
          style={{ backgroundColor: colors.card, borderColor: colors.border }}
        >
          <Text
            className="text-lg font-semibold"
            style={{ color: colors.text }}
          >
            Specifications
          </Text>
          {product.data.specifications.map((specification) => (
            <View
              className="flex-row justify-between gap-4 border-b py-2"
              key={`${specification.label}-${specification.value}`}
              style={{ borderColor: colors.border }}
            >
              <Text className="flex-1" style={{ color: colors.muted }}>
                {specification.label}
              </Text>
              <Text
                className="flex-1 text-right font-medium"
                style={{ color: colors.text }}
              >
                {specification.value}
              </Text>
            </View>
          ))}
        </View>
      ) : null}
      <View
        className="gap-3 rounded-2xl border p-4"
        style={{ backgroundColor: colors.card, borderColor: colors.border }}
      >
        {cart.isPending ? (
          <LoadingState label="Checking your cart..." />
        ) : cart.isError ? (
          <>
            <Text className="font-semibold" style={{ color: colors.text }}>
              We could not check your cart.
            </Text>
            <Pressable
              accessibilityRole="button"
              className="items-center rounded-xl border py-3"
              onPress={() => void cart.refetch()}
              style={{ borderColor: colors.border }}
            >
              <Text className="font-semibold" style={{ color: colors.text }}>
                Try again
              </Text>
            </Pressable>
          </>
        ) : existingItem ? (
          <>
            <Text
              className="text-lg font-semibold"
              style={{ color: colors.text }}
            >
              Already in your cart
            </Text>
            <Text className="leading-6" style={{ color: colors.muted }}>
              You requested {existingItem.desiredQuantity}{' '}
              {product.data.rentalUnit}. Edit the quantity or remove this item
              from the Cart screen.
            </Text>
            <Pressable
              accessibilityRole="button"
              className="flex-row items-center justify-center gap-2 rounded-xl py-4"
              onPress={() => router.push('/(tabs)/cart')}
              style={{ backgroundColor: colors.primary }}
            >
              <ShoppingCart color={colors.primaryContrast} size={20} />
              <Text
                className="font-semibold"
                style={{ color: colors.primaryContrast }}
              >
                View cart
              </Text>
              <ArrowRight color={colors.primaryContrast} size={18} />
            </Pressable>
          </>
        ) : (
          <>
            <Text className="font-semibold" style={{ color: colors.text }}>
              Desired quantity
            </Text>
            <View className="flex-row items-center justify-between gap-4">
              <QuantityStepper
                disabled={add.isPending}
                onChange={setQuantity}
                value={quantity}
              />
              <Text style={{ color: colors.muted }}>
                {product.data.rentalUnit}
              </Text>
            </View>
            <Pressable
              accessibilityRole="button"
              className="flex-row items-center justify-center gap-2 rounded-xl py-4"
              disabled={add.isPending}
              onPress={() => add.mutate()}
              style={{
                backgroundColor: colors.primary,
                opacity: add.isPending ? 0.6 : 1,
              }}
            >
              <ShoppingCart color={colors.primaryContrast} size={20} />
              <Text
                className="font-semibold"
                style={{ color: colors.primaryContrast }}
              >
                {add.isPending ? 'Adding...' : 'Add to cart'}
              </Text>
            </Pressable>
          </>
        )}
        <Text className="text-center text-xs" style={{ color: colors.muted }}>
          No price or availability is confirmed until our team reviews your
          enquiry.
        </Text>
      </View>
    </Screen>
  );
}
