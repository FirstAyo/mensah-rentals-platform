import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { Send, Trash2 } from 'lucide-react-native';
import { Alert, Pressable, Text, View } from 'react-native';

import { QuantityStepper } from '@/components/quantity-stepper';
import { Screen } from '@/components/screen';
import { EmptyState, ErrorState, LoadingState } from '@/components/states';
import { publicMediaUrl } from '@/config/environment';
import {
  clearCart,
  getCart,
  removeCartItem,
  setCartItem,
} from '@/lib/cart-api';
import { useMobileTheme } from '@/providers/theme-provider';

export default function CartScreen() {
  const { colors } = useMobileTheme();
  const router = useRouter();
  const queryClient = useQueryClient();
  const cart = useQuery({ queryKey: ['cart'], queryFn: getCart });
  const update = useMutation({
    mutationFn: ({
      productSlug,
      quantity,
    }: {
      productSlug: string;
      quantity: number;
    }) => setCartItem(productSlug, quantity),
    onSuccess: (next) => queryClient.setQueryData(['cart'], next),
    onError: (error) => Alert.alert('Could not update cart', error.message),
  });
  const remove = useMutation({
    mutationFn: removeCartItem,
    onSuccess: (next) => queryClient.setQueryData(['cart'], next),
    onError: (error) => Alert.alert('Could not update cart', error.message),
  });
  const clear = useMutation({
    mutationFn: clearCart,
    onSuccess: (next) => queryClient.setQueryData(['cart'], next),
    onError: (error) => Alert.alert('Could not clear cart', error.message),
  });
  const changingCart = update.isPending || remove.isPending || clear.isPending;

  if (cart.isPending)
    return (
      <Screen>
        <LoadingState label="Loading your cart..." />
      </Screen>
    );
  if (cart.isError || !cart.data)
    return (
      <Screen>
        <ErrorState onRetry={() => void cart.refetch()} />
      </Screen>
    );

  return (
    <Screen>
      <View className="gap-2">
        <Text className="text-3xl font-bold" style={{ color: colors.text }}>
          Your equipment list
        </Text>
        <Text style={{ color: colors.muted }}>
          {cart.data.distinctItemCount} products - {cart.data.desiredUnitCount}{' '}
          requested units
        </Text>
      </View>
      {cart.data.items.length === 0 ? (
        <EmptyState
          title="Your cart is empty"
          message="Browse the rental catalogue and add the equipment you need."
        />
      ) : (
        <>
          {cart.data.items.map((item) => (
            <View
              className="gap-4 rounded-2xl border p-4"
              key={item.product.slug}
              style={{
                backgroundColor: colors.card,
                borderColor: colors.border,
              }}
            >
              <View className="flex-row gap-4">
                {item.product.image ? (
                  <Image
                    accessibilityLabel={item.product.image.altText}
                    contentFit="cover"
                    source={{ uri: publicMediaUrl(item.product.image.url) }}
                    style={{ width: 92, height: 92, borderRadius: 12 }}
                  />
                ) : null}
                <View className="flex-1 gap-1">
                  <Text
                    className="text-lg font-semibold"
                    style={{ color: colors.text }}
                  >
                    {item.product.name}
                  </Text>
                  <Text style={{ color: colors.muted }}>
                    {item.product.category.name}
                  </Text>
                  {!item.product.requestable ? (
                    <Text className="text-sm text-red-600">
                      No longer available for new enquiries.
                    </Text>
                  ) : null}
                </View>
              </View>
              <View className="flex-row items-center justify-between">
                <QuantityStepper
                  disabled={changingCart || !item.product.requestable}
                  onChange={(quantity) =>
                    update.mutate({ productSlug: item.product.slug, quantity })
                  }
                  value={item.desiredQuantity}
                />
                <Pressable
                  accessibilityLabel={`Remove ${item.product.name}`}
                  accessibilityRole="button"
                  className="p-3"
                  disabled={changingCart}
                  onPress={() => remove.mutate(item.product.slug)}
                >
                  <Trash2 color="#dc2626" size={20} />
                </Pressable>
              </View>
            </View>
          ))}
          <Pressable
            accessibilityRole="button"
            className="flex-row items-center justify-center gap-2 rounded-xl py-4"
            disabled={changingCart}
            onPress={() => router.push('/enquiry')}
            style={{
              backgroundColor: colors.primary,
              opacity: changingCart ? 0.6 : 1,
            }}
          >
            <Send color={colors.primaryContrast} size={20} />
            <Text
              className="font-semibold"
              style={{ color: colors.primaryContrast }}
            >
              Review and continue
            </Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            className="items-center py-3"
            disabled={changingCart}
            onPress={() =>
              Alert.alert('Clear cart?', 'Remove every item from this cart?', [
                { text: 'Cancel', style: 'cancel' },
                {
                  text: 'Clear',
                  style: 'destructive',
                  onPress: () => clear.mutate(),
                },
              ])
            }
          >
            <Text className="font-semibold text-red-600">Clear cart</Text>
          </Pressable>
        </>
      )}
    </Screen>
  );
}
