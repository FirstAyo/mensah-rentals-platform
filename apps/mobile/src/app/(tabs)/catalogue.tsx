import { useQuery } from '@tanstack/react-query';
import { Image } from 'expo-image';
import { useLocalSearchParams } from 'expo-router';
import { Search } from 'lucide-react-native';
import { useEffect, useMemo, useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';

import logoDark from '../../../assets/logo-dark.png';
import logoLight from '../../../assets/logo-light.png';

import { ProductCard } from '@/components/product-card';
import { Screen } from '@/components/screen';
import { EmptyState, ErrorState, LoadingState } from '@/components/states';
import { ThemeControl } from '@/components/theme-control';
import { getCategories, getProducts } from '@/lib/catalogue-api';
import { useMobileTheme } from '@/providers/theme-provider';

export default function CatalogueScreen() {
  const { colors, resolvedTheme } = useMobileTheme();
  const params = useLocalSearchParams<{ categorySlug?: string | string[] }>();
  const [categorySlug, setCategorySlug] = useState<string>();
  const [search, setSearch] = useState('');
  const normalizedSearch = search.trim();
  const categories = useQuery({
    queryKey: ['categories'],
    queryFn: getCategories,
  });
  const products = useQuery({
    queryKey: ['products', categorySlug ?? '', normalizedSearch],
    queryFn: () => getProducts({ categorySlug, search: normalizedSearch }),
  });
  const logo = useMemo(
    () => (resolvedTheme === 'dark' ? logoDark : logoLight),
    [resolvedTheme],
  );

  useEffect(() => {
    const next = Array.isArray(params.categorySlug)
      ? params.categorySlug[0]
      : params.categorySlug;
    setCategorySlug(next || undefined);
  }, [params.categorySlug]);

  return (
    <Screen>
      <View className="gap-4">
        <Image
          contentFit="contain"
          source={logo}
          style={{ width: 210, height: 72 }}
        />
        <Text className="text-3xl font-bold" style={{ color: colors.text }}>
          Equipment for your next project
        </Text>
        <Text className="text-base leading-6" style={{ color: colors.muted }}>
          Browse the catalogue, choose the quantities you need, and send the
          list to our team for a staff-reviewed quote.
        </Text>
        <ThemeControl />
      </View>

      <View
        className="flex-row items-center rounded-xl border px-4"
        style={{ backgroundColor: colors.card, borderColor: colors.border }}
      >
        <Search color={colors.muted} size={19} />
        <TextInput
          accessibilityLabel="Search equipment"
          className="flex-1 px-3 py-4"
          onChangeText={setSearch}
          placeholder="Search equipment"
          placeholderTextColor={colors.muted}
          style={{ color: colors.text }}
          value={search}
        />
      </View>

      <View className="flex-row flex-wrap gap-2">
        <Pressable
          className="rounded-full border px-4 py-2"
          onPress={() => setCategorySlug(undefined)}
          style={{
            backgroundColor: !categorySlug ? colors.primary : colors.card,
            borderColor: !categorySlug ? colors.primary : colors.border,
          }}
        >
          <Text
            style={{
              color: !categorySlug ? colors.primaryContrast : colors.text,
            }}
          >
            All
          </Text>
        </Pressable>
        {categories.data?.items.map((category) => {
          const active = category.slug === categorySlug;
          return (
            <Pressable
              className="rounded-full border px-4 py-2"
              key={category.slug}
              onPress={() => setCategorySlug(category.slug)}
              style={{
                backgroundColor: active ? colors.primary : colors.card,
                borderColor: active ? colors.primary : colors.border,
              }}
            >
              <Text
                style={{ color: active ? colors.primaryContrast : colors.text }}
              >
                {category.name}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {products.isPending ? <LoadingState label="Loading equipment…" /> : null}
      {products.isError ? (
        <ErrorState onRetry={() => void products.refetch()} />
      ) : null}
      {products.data?.items.length === 0 ? (
        <EmptyState
          title="No equipment found"
          message="Try another category or search term."
        />
      ) : null}
      <View>
        {products.data?.items.map((product) => (
          <ProductCard
            key={`${product.category.slug}-${product.slug}`}
            product={product}
          />
        ))}
      </View>
    </Screen>
  );
}
