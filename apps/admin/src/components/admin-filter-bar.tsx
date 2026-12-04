'use client';

import { RotateCcw, Search, SlidersHorizontal, X } from 'lucide-react';
import {
  useId,
  useRef,
  type FormEventHandler,
  type ReactNode,
  type Ref,
} from 'react';

export const adminFilterControlClass =
  'min-h-11 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background';

export function AdminFilterBar({
  children,
  className = '',
  label = 'Search and filters',
  onReset,
  onSubmit,
}: {
  children: ReactNode;
  className?: string;
  label?: string;
  onReset?: () => void;
  onSubmit?: FormEventHandler<HTMLFormElement>;
}) {
  const content = (
    <>
      <div className="flex min-h-8 flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-sm font-semibold">
          <SlidersHorizontal
            aria-hidden="true"
            className="size-4 text-primary"
          />
          {label}
        </div>
        {onReset ? (
          <button
            type="button"
            onClick={onReset}
            className="inline-flex min-h-9 items-center gap-2 rounded-md px-3 text-sm font-medium text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <RotateCcw aria-hidden="true" className="size-4" />
            Reset filters
          </button>
        ) : null}
      </div>
      <div className={`grid min-w-0 items-end gap-3 ${className}`}>
        {children}
      </div>
    </>
  );
  const panel =
    'space-y-3 rounded-xl border border-border bg-card p-4 shadow-sm sm:p-5';
  return onSubmit ? (
    <form aria-label={label} className={panel} onSubmit={onSubmit}>
      {content}
    </form>
  ) : (
    <section aria-label={label} className={panel}>
      {content}
    </section>
  );
}

export function AdminSearchField({
  className = '',
  id,
  inputRef,
  label,
  maxLength,
  onChange,
  placeholder,
  value,
}: {
  className?: string;
  id?: string;
  inputRef?: Ref<HTMLInputElement>;
  label: string;
  maxLength?: number;
  onChange: (value: string) => void;
  placeholder?: string;
  value: string;
}) {
  const generatedId = useId();
  const fieldId = id ?? generatedId;
  const field = useRef<HTMLInputElement | null>(null);
  return (
    <div className={`min-w-0 ${className}`}>
      <label className="mb-1.5 block text-sm font-medium" htmlFor={fieldId}>
        {label}
      </label>
      <div className="relative">
        <Search
          aria-hidden="true"
          className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
        />
        <input
          className={`${adminFilterControlClass} pl-9 pr-11 [&::-webkit-search-cancel-button]:hidden`}
          id={fieldId}
          maxLength={maxLength}
          onChange={(event) => onChange(event.target.value)}
          placeholder={placeholder}
          ref={(node) => {
            field.current = node;
            if (typeof inputRef === 'function') inputRef(node);
            else if (inputRef) inputRef.current = node;
          }}
          type="search"
          value={value}
        />
        {value ? (
          <button
            aria-label={`Clear ${label.toLowerCase()}`}
            className="absolute right-1.5 top-1/2 inline-flex size-8 -translate-y-1/2 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            onClick={() => {
              onChange('');
              field.current?.focus();
            }}
            type="button"
          >
            <X aria-hidden="true" className="size-4" />
          </button>
        ) : null}
      </div>
    </div>
  );
}
