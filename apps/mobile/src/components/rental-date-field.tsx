import { FormField } from './form-field';

export interface RentalDateFieldProps {
  disabled: boolean;
  error?: string;
  label: string;
  onChange: (value: string) => void;
  value: string;
}

export function RentalDateField({
  disabled,
  error,
  label,
  onChange,
  value,
}: RentalDateFieldProps) {
  return (
    <FormField
      editable={!disabled}
      error={error}
      label={label}
      onChangeText={onChange}
      placeholder="YYYY-MM-DD"
      value={value}
    />
  );
}
