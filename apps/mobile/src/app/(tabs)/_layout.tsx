import { useQuery } from '@tanstack/react-query';
import { Tabs } from 'expo-router';
import { House, Menu, PackageSearch, ShoppingCart } from 'lucide-react-native';

import { getCart } from '@/lib/cart-api';
import { useMobileTheme } from '@/providers/theme-provider';

export default function TabLayout() {
  const { colors } = useMobileTheme();
  const cart = useQuery({ queryKey: ['cart'], queryFn: getCart });
  const cartCount = cart.data?.distinctItemCount ?? 0;
  return (
    <Tabs
      screenOptions={{
        headerStyle: { backgroundColor: colors.card },
        headerTintColor: colors.text,
        headerShadowVisible: false,
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.muted,
        tabBarStyle: {
          backgroundColor: colors.card,
          borderTopColor: colors.border,
        },
        tabBarBadgeStyle: {
          backgroundColor: colors.primary,
          color: colors.primaryContrast,
        },
      }}
    >
      <Tabs.Screen
        name="home"
        options={{
          title: 'Home',
          tabBarIcon: ({ color, size }) => <House color={color} size={size} />,
        }}
      />
      <Tabs.Screen
        name="catalogue"
        options={{
          title: 'Rentals',
          tabBarIcon: ({ color, size }) => (
            <PackageSearch color={color} size={size} />
          ),
        }}
      />
      <Tabs.Screen
        name="cart"
        options={{
          title: 'Cart',
          tabBarBadge: cartCount > 0 ? cartCount : undefined,
          tabBarIcon: ({ color, size }) => (
            <ShoppingCart color={color} size={size} />
          ),
        }}
      />
      <Tabs.Screen
        name="more"
        options={{
          title: 'More',
          tabBarIcon: ({ color, size }) => <Menu color={color} size={size} />,
        }}
      />
    </Tabs>
  );
}
