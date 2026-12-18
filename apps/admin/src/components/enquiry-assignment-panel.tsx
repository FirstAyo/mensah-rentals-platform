'use client';

import { useQuery } from '@tanstack/react-query';
import { useId, useRef, useState, type FormEvent } from 'react';

interface Assignment {
  assignedToUserId: string | null;
  version?: number;
  candidates: Array<{ id: string; firstName: string; lastName: string }>;
  history: Array<{
    id: string;
    occurredAt: string;
    summary: string;
    actor: { firstName: string; lastName: string } | null;
  }>;
}

export function EnquiryAssignmentPanel({
  kind,
  id,
  onSaved,
}: {
  kind: 'cart' | 'contact' | 'inspection';
  id: string;
  onSaved?: () => Promise<void>;
}) {
  const controlId = useId();
  const inspection = kind === 'inspection';
  const endpoint = inspection
    ? `/api/maintenance/inspections/${encodeURIComponent(id)}/assignment`
    : `/api/${kind}-enquiries/${encodeURIComponent(id)}/assignment`;
  const query = useQuery({
    queryKey: ['operational-assignment', kind, id],
    queryFn: async ({ signal }) => {
      const response = await fetch(endpoint, { cache: 'no-store', signal });
      if (!response.ok) throw new Error('Assignment could not be loaded.');
      return (await response.json()) as Assignment;
    },
    retry: false,
  });
  const pending = useRef(false);
  const [busy, setBusy] = useState(false);
  const [selection, setSelection] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending.current || selection === null) return;
    pending.current = true;
    setBusy(true);
    setNotice('');
    setError('');
    try {
      const response = await fetch(endpoint, {
        method: inspection ? 'POST' : 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          assigneeUserId: selection || null,
          ...(inspection
            ? {
                expectedVersion: query.data?.version,
                operationId: crypto.randomUUID(),
              }
            : {}),
        }),
        redirect: 'error',
      });
      if (!response.ok)
        throw new Error(
          'Assignment could not be saved. Check that the employee is still eligible.',
        );
      await Promise.all([query.refetch(), onSaved?.()]);
      setSelection(null);
      setNotice('Assignment saved.');
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : 'Assignment could not be saved.',
      );
    } finally {
      setBusy(false);
      pending.current = false;
    }
  }

  const current = query.data?.assignedToUserId ?? '';
  return (
    <section
      aria-labelledby={`${controlId}-heading`}
      className="mt-6 rounded-xl border border-border bg-card p-5"
    >
      <h2 className="mb-3 text-lg font-semibold" id={`${controlId}-heading`}>
        {inspection ? 'Inspection assignment' : 'Enquiry assignment'}
      </h2>
      {query.isPending ? <p role="status">Loading assignment…</p> : null}
      {query.isError ? (
        <p role="alert">Assignment could not be loaded.</p>
      ) : null}
      {query.data ? (
        <form className="flex flex-wrap items-end gap-3" onSubmit={save}>
          <div className="min-w-0 space-y-1">
            <label className="block text-sm font-medium" htmlFor={controlId}>
              Assigned employee
            </label>
            <select
              id={controlId}
              value={selection ?? current}
              disabled={busy}
              className="control"
              onChange={(event) => setSelection(event.target.value)}
            >
              <option value="">Unassigned</option>
              {current &&
              !query.data.candidates.some(({ id }) => id === current) ? (
                <option value={current} disabled>
                  Inactive or ineligible employee
                </option>
              ) : null}
              {query.data.candidates.map(({ id, firstName, lastName }) => (
                <option key={id} value={id}>
                  {firstName} {lastName}
                </option>
              ))}
            </select>
          </div>
          <button
            type="submit"
            disabled={busy || selection === null || selection === current}
            className="min-h-11 rounded-lg bg-primary px-4 py-2 font-semibold text-primary-foreground disabled:opacity-50"
          >
            {busy ? 'Saving…' : 'Save assignment'}
          </button>
        </form>
      ) : null}
      {error ? (
        <p className="mt-2 text-destructive" role="alert">
          {error}
        </p>
      ) : null}
      {notice ? (
        <p className="mt-2" role="status">
          {notice}
        </p>
      ) : null}
      {query.data?.history.length ? (
        <details className="mt-4 text-sm">
          <summary className="cursor-pointer font-medium">
            Assignment history
          </summary>
          <ul className="mt-2 space-y-2">
            {query.data.history.map(({ id, occurredAt, summary, actor }) => (
              <li key={id}>
                {summary}{' '}
                {actor ? `${actor.firstName} ${actor.lastName} · ` : ''}
                <time dateTime={occurredAt}>
                  {new Date(occurredAt).toLocaleString()}
                </time>
              </li>
            ))}
          </ul>
        </details>
      ) : null}
    </section>
  );
}
