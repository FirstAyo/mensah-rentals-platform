import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { randomUUID } from 'expo-crypto';
import { useRouter } from 'expo-router';
import { Send } from 'lucide-react-native';
import { useRef } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { Pressable, Text, View } from 'react-native';
import { z } from 'zod';

import { FormField } from '@/components/form-field';
import { RentalDateField } from '@/components/rental-date-field';
import { Screen } from '@/components/screen';
import { EmptyState, ErrorState, LoadingState } from '@/components/states';
import { getCart, submitCartEnquiry } from '@/lib/cart-api';
import { isCalendarDate } from '@/lib/enquiry-dates';
import { useMobileTheme } from '@/providers/theme-provider';

const optionalText = (maximum: number) => z.string().trim().max(maximum);
const dateText = z
  .string()
  .trim()
  .refine(isCalendarDate, 'Choose a valid rental date.');
const enquiryFormSchema = z
  .object({
    additionalEquipment: optionalText(1500),
    company: optionalText(160),
    contactEmail: z
      .string()
      .trim()
      .email('Enter a valid email address.')
      .max(254),
    contactPhone: z
      .string()
      .trim()
      .min(5, 'Enter a valid phone number.')
      .max(40),
    customerName: z.string().trim().min(2, 'Enter your name.').max(160),
    customerNotes: optionalText(3000),
    fulfilmentMethod: z.enum(['PICKUP', 'DELIVERY', 'DELIVERY_AND_SETUP']),
    location: optionalText(300),
    projectName: optionalText(180),
    rentalEndDate: dateText,
    rentalStartDate: dateText,
  })
  .refine((value) => value.rentalEndDate >= value.rentalStartDate, {
    message: 'The end date cannot be before the start date.',
    path: ['rentalEndDate'],
  });

type EnquiryForm = z.infer<typeof enquiryFormSchema>;

const fulfilmentOptions = [
  ['PICKUP', 'Pickup'],
  ['DELIVERY', 'Delivery'],
  ['DELIVERY_AND_SETUP', 'Delivery and setup'],
] as const;

const blankToNull = (value: string) => value.trim() || null;

export default function EnquiryScreen() {
  const { colors } = useMobileTheme();
  const router = useRouter();
  const queryClient = useQueryClient();
  const cart = useQuery({ queryKey: ['cart'], queryFn: getCart });
  const attempt = useRef<{ payload: string; operationId: string } | null>(null);
  const submitting = useRef(false);
  const {
    control,
    formState: { errors },
    handleSubmit,
    watch,
  } = useForm<EnquiryForm>({
    defaultValues: {
      additionalEquipment: '',
      company: '',
      contactEmail: '',
      contactPhone: '',
      customerName: '',
      customerNotes: '',
      fulfilmentMethod: 'PICKUP',
      location: '',
      projectName: '',
      rentalEndDate: '',
      rentalStartDate: '',
    },
    resolver: zodResolver(enquiryFormSchema),
  });
  const selectedFulfilment = watch('fulfilmentMethod');
  const submit = useMutation({
    mutationFn: (form: EnquiryForm) => {
      const input = {
        additionalEquipment: blankToNull(form.additionalEquipment),
        company: blankToNull(form.company),
        contactEmail: form.contactEmail.trim(),
        contactPhone: form.contactPhone.trim(),
        customerName: form.customerName.trim(),
        customerNotes: blankToNull(form.customerNotes),
        fulfilmentMethod: form.fulfilmentMethod,
        location: blankToNull(form.location),
        projectName: blankToNull(form.projectName),
        rentalEndDate: form.rentalEndDate,
        rentalStartDate: form.rentalStartDate,
        website: '',
      };
      const payload = JSON.stringify(input);
      if (attempt.current?.payload !== payload) {
        attempt.current = { payload, operationId: randomUUID() };
      }
      return submitCartEnquiry({
        ...input,
        operationId: attempt.current.operationId,
      });
    },
    onSuccess: (receipt) => {
      queryClient.setQueryData(['cart'], {
        desiredUnitCount: 0,
        distinctItemCount: 0,
        items: [],
      });
      router.replace({
        pathname: '/confirmation',
        params: {
          message: receipt.message,
          reference: receipt.referenceNumber ?? '',
        },
      });
    },
    onSettled: () => {
      submitting.current = false;
    },
  });

  if (cart.isPending)
    return (
      <Screen>
        <LoadingState label="Loading your equipment list..." />
      </Screen>
    );
  if (cart.isError || !cart.data)
    return (
      <Screen>
        <ErrorState onRetry={() => void cart.refetch()} />
      </Screen>
    );
  if (cart.data.items.length === 0) {
    return (
      <Screen>
        <EmptyState
          title="Your cart is empty"
          message="Add equipment before starting an enquiry."
        />
        <Pressable
          accessibilityRole="button"
          className="items-center py-3"
          onPress={() => router.replace('/(tabs)/catalogue')}
        >
          <Text className="font-semibold" style={{ color: colors.primary }}>
            Browse equipment
          </Text>
        </Pressable>
      </Screen>
    );
  }
  const hasUnavailableItems = cart.data.items.some(
    (item) => !item.product.requestable,
  );

  const fields: Array<{
    key: Exclude<
      keyof EnquiryForm,
      'fulfilmentMethod' | 'rentalStartDate' | 'rentalEndDate'
    >;
    label: string;
    props?: Record<string, unknown>;
  }> = [
    { key: 'customerName', label: 'Full name' },
    {
      key: 'contactEmail',
      label: 'Email',
      props: { autoCapitalize: 'none', keyboardType: 'email-address' },
    },
    {
      key: 'contactPhone',
      label: 'Phone',
      props: { keyboardType: 'phone-pad' },
    },
    { key: 'company', label: 'Company (optional)' },
    { key: 'projectName', label: 'Event or project (optional)' },
    { key: 'location', label: 'Location (optional)' },
    {
      key: 'additionalEquipment',
      label: 'Other equipment needed (optional)',
      props: { multiline: true },
    },
    {
      key: 'customerNotes',
      label: 'Notes (optional)',
      props: { multiline: true },
    },
  ];

  return (
    <Screen>
      <View className="gap-2">
        <Text className="text-3xl font-bold" style={{ color: colors.text }}>
          Send your equipment enquiry
        </Text>
        <Text className="leading-6" style={{ color: colors.muted }}>
          Your list will be submitted to Mensah Rentals for review. This does
          not reserve equipment or confirm pricing.
        </Text>
      </View>
      <View
        className="gap-3 rounded-2xl border p-4"
        style={{ backgroundColor: colors.card, borderColor: colors.border }}
      >
        <Text
          accessibilityRole="header"
          className="text-lg font-semibold"
          style={{ color: colors.text }}
        >
          Review your equipment
        </Text>
        {cart.data.items.map((item) => (
          <Text key={item.product.slug} style={{ color: colors.text }}>
            {item.desiredQuantity} × {item.product.name}
          </Text>
        ))}
        {hasUnavailableItems ? (
          <Text style={{ color: colors.text }}>
            Remove items that are no longer offered before sending your enquiry.
          </Text>
        ) : null}
        <Pressable
          accessibilityRole="button"
          disabled={submit.isPending}
          className="min-h-11 justify-center"
          onPress={() => {
            if (router.canGoBack()) router.back();
            else router.replace('/(tabs)/cart');
          }}
        >
          <Text className="font-semibold" style={{ color: colors.primary }}>
            Edit equipment list
          </Text>
        </Pressable>
      </View>
      <View className="gap-3">
        <Text
          accessibilityRole="header"
          className="text-lg font-semibold"
          style={{ color: colors.text }}
        >
          Rental dates
        </Text>
        {(['rentalStartDate', 'rentalEndDate'] as const).map((name) => (
          <Controller
            key={name}
            control={control}
            name={name}
            render={({ field, fieldState }) => (
              <RentalDateField
                disabled={submit.isPending}
                error={fieldState.error?.message}
                label={
                  name === 'rentalStartDate'
                    ? 'Rental start date'
                    : 'Rental end date'
                }
                onChange={field.onChange}
                value={field.value}
              />
            )}
          />
        ))}
      </View>
      {fields.map(({ key, label, props }) => (
        <Controller
          control={control}
          key={key}
          name={key}
          render={({ field: { onBlur, onChange, value } }) => (
            <FormField
              error={errors[key]?.message}
              editable={!submit.isPending}
              label={label}
              onBlur={onBlur}
              onChangeText={onChange}
              value={value}
              {...props}
            />
          )}
        />
      ))}
      <View className="gap-2">
        <Text className="font-semibold" style={{ color: colors.text }}>
          Fulfilment preference
        </Text>
        <Controller
          control={control}
          name="fulfilmentMethod"
          render={({ field: { onChange } }) => (
            <View className="gap-2">
              {fulfilmentOptions.map(([value, label]) => {
                const selected = selectedFulfilment === value;
                return (
                  <Pressable
                    accessibilityRole="radio"
                    accessibilityState={{ checked: selected }}
                    disabled={submit.isPending}
                    className="rounded-xl border p-4"
                    key={value}
                    onPress={() => onChange(value)}
                    style={{
                      backgroundColor: selected ? colors.primary : colors.card,
                      borderColor: selected ? colors.primary : colors.border,
                    }}
                  >
                    <Text
                      style={{
                        color: selected ? colors.primaryContrast : colors.text,
                      }}
                    >
                      {label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          )}
        />
      </View>
      {submit.isError ? (
        <View
          accessibilityLiveRegion="polite"
          className="gap-2 rounded-xl border p-4"
          style={{ backgroundColor: colors.card, borderColor: colors.border }}
        >
          <Text
            accessibilityRole="alert"
            className="font-semibold"
            style={{ color: colors.text }}
          >
            We couldn’t confirm your enquiry
          </Text>
          <Text style={{ color: colors.muted }}>
            {submit.error instanceof TypeError
              ? 'Check your connection and try again.'
              : submit.error.message}
          </Text>
          <Text style={{ color: colors.muted }}>
            Your details are still here.
          </Text>
        </View>
      ) : Object.keys(errors).length ? (
        <Text
          accessibilityRole="alert"
          accessibilityLiveRegion="polite"
          style={{ color: colors.text }}
        >
          Check the highlighted fields before sending.
        </Text>
      ) : null}
      <Pressable
        accessibilityRole="button"
        className="flex-row items-center justify-center gap-2 rounded-xl py-4"
        disabled={submit.isPending || hasUnavailableItems}
        onPress={() =>
          void handleSubmit(
            (form) => {
              if (submitting.current || hasUnavailableItems) return;
              submitting.current = true;
              submit.mutate(form);
            },
            () => submit.reset(),
          )()
        }
        style={{
          backgroundColor: colors.primary,
          opacity: submit.isPending || hasUnavailableItems ? 0.6 : 1,
        }}
      >
        <Send color={colors.primaryContrast} size={20} />
        <Text
          className="font-semibold"
          style={{ color: colors.primaryContrast }}
        >
          {submit.isPending ? 'Sending...' : 'Send equipment enquiry'}
        </Text>
      </Pressable>
    </Screen>
  );
}
