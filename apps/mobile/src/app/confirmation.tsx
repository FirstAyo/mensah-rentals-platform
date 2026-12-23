import * as Clipboard from 'expo-clipboard';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { CheckCircle2 } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { Screen } from '@/components/screen';
import { useMobileTheme } from '@/providers/theme-provider';

const first = (value: string | string[] | undefined) =>
  Array.isArray(value) ? (value[0] ?? '') : (value ?? '');

export default function ConfirmationScreen() {
  const { colors } = useMobileTheme();
  const router = useRouter();
  const [copyStatus, setCopyStatus] = useState('');
  const params = useLocalSearchParams<{
    message?: string;
    reference?: string;
  }>();
  const reference = first(params.reference);
  const message =
    first(params.message) || 'Your equipment enquiry has been received.';

  return (
    <Screen contentContainerStyle={{ flexGrow: 1, justifyContent: 'center' }}>
      <View
        className="items-center gap-5 rounded-2xl border p-6"
        style={{ backgroundColor: colors.card, borderColor: colors.border }}
      >
        <CheckCircle2 color={colors.primary} size={64} />
        <Text
          className="text-center text-3xl font-bold"
          style={{ color: colors.text }}
        >
          Enquiry received
        </Text>
        <Text className="text-center leading-6" style={{ color: colors.muted }}>
          {message}
        </Text>
        {reference ? (
          <View
            className="items-center gap-1 rounded-xl p-4"
            style={{ backgroundColor: colors.background }}
          >
            <Text className="text-sm" style={{ color: colors.muted }}>
              Reference number
            </Text>
            <Text
              className="text-lg font-bold"
              selectable
              style={{ color: colors.text }}
            >
              {reference}
            </Text>
            <Pressable
              accessibilityRole="button"
              className="min-h-11 justify-center px-3"
              onPress={async () => {
                const copied = await Clipboard.setStringAsync(reference).catch(
                  () => false,
                );
                setCopyStatus(
                  copied
                    ? 'Reference copied'
                    : 'Could not copy. Select the reference to copy it manually.',
                );
              }}
            >
              <Text className="font-semibold" style={{ color: colors.primary }}>
                Copy reference
              </Text>
            </Pressable>
            {copyStatus ? (
              <Text
                accessibilityLiveRegion="polite"
                style={{ color: colors.text }}
              >
                {copyStatus}
              </Text>
            ) : null}
          </View>
        ) : null}
        <Text
          className="text-center text-sm leading-5"
          style={{ color: colors.muted }}
        >
          The Mensah Rentals team will review your requested quantities and
          contact you about availability and a custom quote. This is not a
          booking or a reservation.
        </Text>
        <Pressable
          accessibilityRole="button"
          className="w-full items-center rounded-xl py-4"
          onPress={() => router.replace('/(tabs)/catalogue')}
          style={{ backgroundColor: colors.primary }}
        >
          <Text
            className="font-semibold"
            style={{ color: colors.primaryContrast }}
          >
            Return to catalogue
          </Text>
        </Pressable>
      </View>
    </Screen>
  );
}
