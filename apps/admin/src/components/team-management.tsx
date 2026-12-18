'use client';

import { useRouter } from 'next/navigation';
import {
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from 'react';
import type {
  StaffRoleSummary,
  TeamMemberSummary,
} from '@mensah-rentals/types';
import { OperationalConfirmationDialog } from './operational-confirmation-dialog';

export const teamInput =
  'w-full rounded-lg border border-border bg-background px-3 py-2';
export const teamButton =
  'min-h-10 rounded-lg border border-border px-3 py-2 font-medium disabled:opacity-50';

export async function teamRequest(
  path: string,
  method = 'GET',
  input?: unknown,
) {
  const response = await fetch(`/api/team/${path}`, {
    method,
    cache: 'no-store',
    headers: method === 'GET' ? {} : { 'Content-Type': 'application/json' },
    body: method === 'GET' ? undefined : JSON.stringify(input ?? {}),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok)
    throw new Error(
      typeof data.message === 'string'
        ? data.message
        : 'The request could not be completed.',
    );
  return data;
}

export function useTeamAction() {
  const router = useRouter();
  const lock = useRef(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [setupUrl, setSetupUrl] = useState('');
  async function run(path: string, method: string, input?: unknown) {
    if (lock.current) return false;
    lock.current = true;
    setBusy(true);
    setError('');
    setSetupUrl('');
    try {
      const result = await teamRequest(path, method, input);
      if (
        process.env.NODE_ENV !== 'production' ||
        window.location.hostname === 'localhost'
      ) {
        if (typeof result.developmentSetupUrl === 'string')
          setSetupUrl(result.developmentSetupUrl);
      }
      router.refresh();
      return true;
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : 'The request could not be completed.',
      );
      return false;
    } finally {
      setBusy(false);
      lock.current = false;
    }
  }
  return { busy, error, run, setupUrl };
}

export function TeamFeedback({
  error,
  setupUrl,
}: {
  error: string;
  setupUrl: string;
}) {
  return (
    <>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      {setupUrl && (
        <div className="space-y-2 rounded-lg border p-3">
          <label htmlFor="local-staff-link" className="block font-medium">
            Local testing link (single-use)
          </label>
          <input
            id="local-staff-link"
            value={setupUrl}
            readOnly
            className={teamInput}
            onFocus={(event) => event.target.select()}
          />
          <p className="text-sm text-muted-foreground">
            Copy it into a private window. Treat the link like a password.
          </p>
        </div>
      )}
    </>
  );
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block space-y-1.5 text-sm font-medium">
      <span>{label}</span>
      {children}
    </label>
  );
}

type Invitation = {
  id: string;
  email: string;
  status: string;
  expiresAt: string;
};
type Activity = { id: string; summary: string; occurredAt: string };

export function TeamInvitations({ roles }: { roles: StaffRoleSummary[] }) {
  const action = useTeamAction();
  const [items, setItems] = useState<Invitation[]>([]);
  const [readError, setReadError] = useState('');
  const [refresh, setRefresh] = useState(0);
  const [cancelId, setCancelId] = useState('');
  useEffect(() => {
    let current = true;
    void teamRequest('invitations').then(
      (data) => {
        if (current) {
          setItems(data.items ?? []);
          setReadError('');
        }
      },
      (cause: Error) => {
        if (current) setReadError(cause.message);
      },
    );
    return () => {
      current = false;
    };
  }, [refresh]);
  async function invite(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    if (
      await action.run(
        'invitations',
        'POST',
        Object.fromEntries(new FormData(form)),
      )
    ) {
      form.reset();
      setRefresh((value) => value + 1);
    }
  }
  async function manage(id: string, type: 'cancel' | 'resend') {
    if (await action.run(`invitations/${id}/${type}`, 'POST')) {
      setRefresh((value) => value + 1);
      setCancelId('');
    }
  }
  return (
    <div className="space-y-6">
      <form
        onSubmit={invite}
        className="grid gap-4 rounded-xl border bg-card p-5 sm:grid-cols-2"
      >
        <Field label="First name">
          <input
            className={teamInput}
            name="firstName"
            required
            maxLength={80}
          />
        </Field>
        <Field label="Last name">
          <input
            className={teamInput}
            name="lastName"
            required
            maxLength={80}
          />
        </Field>
        <Field label="Email address">
          <input
            className={teamInput}
            type="email"
            name="email"
            required
            maxLength={254}
          />
        </Field>
        <Field label="Role">
          <select className={teamInput} name="roleId" required>
            <option value="">Choose a role</option>
            {roles.map((role) => (
              <option key={role.id} value={role.id}>
                {role.displayName}
              </option>
            ))}
          </select>
        </Field>
        <button
          disabled={action.busy || !roles.length}
          className={`${teamButton} justify-self-start bg-primary text-primary-foreground`}
        >
          {action.busy ? 'Working…' : 'Send invitation'}
        </button>
      </form>
      <TeamFeedback
        error={action.error || readError}
        setupUrl={action.setupUrl}
      />
      <section className="space-y-3" aria-label="Recent invitations">
        <h2 className="text-xl font-semibold">Recent invitations</h2>
        {items.length === 0 && (
          <p className="text-muted-foreground">No invitations to show.</p>
        )}
        {items.map((item) => (
          <div
            key={item.id}
            className="flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-card p-4"
          >
            <div className="min-w-0 break-words">
              <div>{item.email}</div>
              <div className="text-sm text-muted-foreground">
                {item.status.toLowerCase()} · Expires{' '}
                {new Date(item.expiresAt).toLocaleDateString()}
              </div>
            </div>
            <div className="flex gap-2">
              {['PENDING', 'EXPIRED'].includes(item.status) && (
                <button
                  type="button"
                  className={teamButton}
                  disabled={action.busy}
                  onClick={() => void manage(item.id, 'resend')}
                >
                  Resend
                </button>
              )}
              {item.status === 'PENDING' && (
                <button
                  type="button"
                  className={teamButton}
                  disabled={action.busy}
                  onClick={() => setCancelId(item.id)}
                >
                  Cancel invitation
                </button>
              )}
            </div>
          </div>
        ))}
      </section>
      <OperationalConfirmationDialog
        title="Cancel invitation?"
        consequence="The outstanding setup link will no longer work."
        confirmLabel="Cancel invitation"
        busy={action.busy}
        open={Boolean(cancelId)}
        onClose={() => setCancelId('')}
        onConfirm={() => void manage(cancelId, 'cancel')}
      />
    </div>
  );
}

const memberActions = {
  disable: {
    title: 'Disable account',
    description:
      'This person will immediately lose access and all active sessions will be revoked.',
  },
  reactivate: {
    title: 'Reactivate account',
    description:
      'This person will be able to sign in again with their current credentials.',
  },
  'revoke-sessions': {
    title: 'Revoke sessions',
    description: 'This person will be signed out on all devices.',
  },
  recover: {
    title: 'Start password recovery',
    description:
      'Send a single-use password setup link to this person’s existing email address.',
  },
} as const;

export function TeamMemberManagement({
  member,
  roles,
  canEdit,
  canAssign,
}: {
  member: TeamMemberSummary;
  roles: StaffRoleSummary[];
  canEdit: boolean;
  canAssign: boolean;
}) {
  const action = useTeamAction();
  const [pending, setPending] = useState<
    keyof typeof memberActions | 'roles' | ''
  >('');
  const [roleIds, setRoleIds] = useState(member.roles.map(({ id }) => id));
  const [activity, setActivity] = useState<Activity[] | null>(null);
  const [historyError, setHistoryError] = useState('');
  async function profile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    await action.run(
      `${member.id}/profile`,
      'PATCH',
      Object.fromEntries(new FormData(event.currentTarget)),
    );
  }
  async function confirm() {
    if (
      pending &&
      (await action.run(
        `${member.id}/${pending}`,
        pending === 'roles' ? 'PUT' : 'POST',
        pending === 'roles' ? { roleIds } : {},
      ))
    ) {
      setPending('');
      setActivity(null);
    }
  }
  const details =
    pending === 'roles'
      ? {
          title: 'Change assigned roles',
          description:
            'This changes the permissions available to this account on its next request.',
        }
      : pending
        ? memberActions[pending]
        : null;
  return (
    <div className="space-y-5">
      {canEdit && (
        <form
          onSubmit={profile}
          className="grid gap-3 rounded-xl border bg-card p-5 sm:grid-cols-2"
        >
          <Field label="First name">
            <input
              className={teamInput}
              name="firstName"
              required
              maxLength={80}
              defaultValue={member.firstName}
            />
          </Field>
          <Field label="Last name">
            <input
              className={teamInput}
              name="lastName"
              required
              maxLength={80}
              defaultValue={member.lastName}
            />
          </Field>
          <button
            disabled={action.busy}
            className={`${teamButton} justify-self-start`}
          >
            Save profile
          </button>
        </form>
      )}
      {canAssign && (
        <fieldset
          className="space-y-3 rounded-xl border bg-card p-5"
          disabled={action.busy}
        >
          <legend className="px-2 font-semibold">Assigned roles</legend>
          <div className="grid gap-2 sm:grid-cols-2">
            {roles.map((role) => (
              <label key={role.id} className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={roleIds.includes(role.id)}
                  onChange={(event) =>
                    setRoleIds((old) =>
                      event.target.checked
                        ? [...old, role.id]
                        : old.filter((id) => id !== role.id),
                    )
                  }
                />
                {role.displayName}
              </label>
            ))}
          </div>
          <button className={teamButton} onClick={() => setPending('roles')}>
            Review role changes
          </button>
        </fieldset>
      )}
      {canEdit && (
        <div className="flex flex-wrap gap-2">
          {(Object.keys(memberActions) as Array<keyof typeof memberActions>)
            .filter((key) =>
              member.status === 'ACTIVE'
                ? key !== 'reactivate'
                : key === 'reactivate',
            )
            .map((key) => (
              <button
                key={key}
                className={teamButton}
                disabled={action.busy}
                onClick={() => setPending(key)}
              >
                {memberActions[key].title}
              </button>
            ))}
        </div>
      )}
      <button
        className={teamButton}
        onClick={() => {
          setHistoryError('');
          void teamRequest(`${member.id}/activity`).then(
            (data) => setActivity(data.items ?? []),
            (cause: Error) => setHistoryError(cause.message),
          );
        }}
      >
        Load staff activity
      </button>
      {activity &&
        (activity.length ? (
          <ul
            className="divide-y rounded-xl border"
            aria-label="Staff activity"
          >
            {activity.map((item) => (
              <li key={item.id} className="p-3">
                {item.summary}{' '}
                <time
                  className="text-sm text-muted-foreground"
                  dateTime={item.occurredAt}
                >
                  {new Date(item.occurredAt).toLocaleString()}
                </time>
              </li>
            ))}
          </ul>
        ) : (
          <p>No staff activity recorded.</p>
        ))}
      <TeamFeedback
        error={action.error || historyError}
        setupUrl={action.setupUrl}
      />
      {details && (
        <OperationalConfirmationDialog
          title={details.title}
          consequence={details.description}
          confirmLabel={details.title}
          busy={action.busy}
          open
          onClose={() => setPending('')}
          onConfirm={() => void confirm()}
        />
      )}
    </div>
  );
}
