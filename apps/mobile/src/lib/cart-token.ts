import * as SecureStore from 'expo-secure-store';

const CART_TOKEN_KEY = 'mensah-rentals.cart-token.v1';

export const cartTokenStore = {
  clear: () => SecureStore.deleteItemAsync(CART_TOKEN_KEY),
  get: () => SecureStore.getItemAsync(CART_TOKEN_KEY),
  set: (token: string) => SecureStore.setItemAsync(CART_TOKEN_KEY, token),
};
