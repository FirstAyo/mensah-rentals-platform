import DateTimePicker from '@react-native-community/datetimepicker';
import { CalendarDays } from 'lucide-react-native';
import { useState } from 'react';
import { Modal, Platform, Pressable, Text, View } from 'react-native';

import { toLocalCalendarDate } from '@/lib/enquiry-dates';
import { useMobileTheme } from '@/providers/theme-provider';

import type { RentalDateFieldProps } from './rental-date-field';

export function RentalDateField({
  disabled,
  error,
  label,
  onChange,
  value,
}: RentalDateFieldProps) {
  const { colors, resolvedTheme } = useMobileTheme();
  const [draft, setDraft] = useState<Date | null>(null);
  const selected = value ? new Date(`${value}T12:00:00`) : null;
  const display = selected?.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
  const close = () => setDraft(null);
  const commit = (date: Date) => {
    onChange(toLocalCalendarDate(date));
    close();
  };

  return (
    <View className="gap-2">
      <Text className="font-semibold" style={{ color: colors.text }}>
        {label}
      </Text>
      <Pressable
        accessibilityLabel={`${label}: ${display ?? 'Choose a date'}`}
        accessibilityRole="button"
        disabled={disabled}
        className="min-h-12 flex-row items-center gap-3 rounded-xl border px-4 py-3"
        style={{ backgroundColor: colors.card, borderColor: colors.border }}
        onPress={() => setDraft(selected ?? new Date())}
      >
        <CalendarDays color={colors.primary} size={20} />
        <Text style={{ color: display ? colors.text : colors.muted }}>
          {display ?? 'Choose a date'}
        </Text>
      </Pressable>
      {error ? (
        <Text accessibilityRole="alert" style={{ color: colors.text }}>
          {error}
        </Text>
      ) : null}
      {draft && Platform.OS === 'android' ? (
        <DateTimePicker
          mode="date"
          value={draft}
          onChange={(event, date) => {
            if (event.type === 'set' && date) commit(date);
            else close();
          }}
        />
      ) : null}
      {draft && Platform.OS === 'ios' ? (
        <Modal animationType="slide" transparent onRequestClose={close}>
          <View className="flex-1 justify-center bg-black/60 p-5">
            <View
              accessibilityViewIsModal
              className="items-center gap-3 rounded-2xl p-4"
              style={{ backgroundColor: colors.card }}
            >
              <Text
                accessibilityRole="header"
                className="text-lg font-semibold"
                style={{ color: colors.text }}
              >
                {label}
              </Text>
              <DateTimePicker
                display="spinner"
                mode="date"
                themeVariant={resolvedTheme}
                value={draft}
                onChange={(_, date) => {
                  if (date) setDraft(date);
                }}
              />
              <View className="w-full flex-row justify-between">
                <Pressable
                  accessibilityRole="button"
                  className="p-3"
                  onPress={close}
                >
                  <Text style={{ color: colors.text }}>Cancel</Text>
                </Pressable>
                <Pressable
                  accessibilityRole="button"
                  className="p-3"
                  onPress={() => commit(draft)}
                >
                  <Text
                    className="font-semibold"
                    style={{ color: colors.primary }}
                  >
                    Done
                  </Text>
                </Pressable>
              </View>
            </View>
          </View>
        </Modal>
      ) : null}
    </View>
  );
}
