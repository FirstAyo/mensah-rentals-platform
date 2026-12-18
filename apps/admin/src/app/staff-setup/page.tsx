import type { Metadata } from 'next';
import { ThemeToggle } from '@mensah-rentals/ui';
import { StaffSetupForm } from './staff-setup-form';

export const metadata: Metadata = {
  title: 'Staff password setup',
  robots: { index: false, follow: false },
  referrer: 'no-referrer',
};

export default function StaffSetupPage() {
  return (
    <main className="relative flex min-h-screen items-center justify-center bg-background px-6 py-12 text-foreground">
      <ThemeToggle className="absolute right-6 top-6" />
      <section
        className="w-full max-w-md rounded-3xl border border-border bg-card p-8 shadow-xl sm:p-10"
        aria-labelledby="staff-setup-heading"
      >
        <p className="text-sm font-semibold uppercase tracking-widest">
          Mensah Rentals staff
        </p>
        <h1
          id="staff-setup-heading"
          className="mt-3 text-3xl font-semibold tracking-tight"
        >
          Set your password
        </h1>
        <p className="mt-3 text-muted-foreground">
          Use your private invitation or recovery link. Choose a unique password
          with at least 12 characters.
        </p>
        <StaffSetupForm />
      </section>
    </main>
  );
}
