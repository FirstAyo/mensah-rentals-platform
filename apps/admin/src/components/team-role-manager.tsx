'use client';

import Link from 'next/link';
import { useEffect, useState, type FormEvent } from 'react';
import type {
  PermissionResponse,
  RoleDetailResponse,
  RoleResponse,
} from '@mensah-rentals/types';
import { OperationalConfirmationDialog } from './operational-confirmation-dialog';
import {
  teamRequest,
  teamInput,
  teamButton,
  TeamFeedback,
  useTeamAction,
} from './team-management';

function protectedPermission(key: string) {
  return (
    /^(role\.|user\.|audit_log\.|backup\.|observability\.|feature_settings\.)/.test(
      key,
    ) || key === 'inventory.export'
  );
}

export function TeamRoleManager({ roleId }: { roleId?: string }) {
  const action = useTeamAction();
  const [revision, setRevision] = useState(0);
  const [error, setError] = useState('');
  const [roles, setRoles] = useState<RoleResponse[] | null>(null);
  const [role, setRole] = useState<RoleDetailResponse | null>(null);
  const [permissions, setPermissions] = useState<PermissionResponse[]>([]);
  const [selected, setSelected] = useState<string[]>([]);
  const [confirm, setConfirm] = useState(false);
  const [search, setSearch] = useState('');
  useEffect(() => {
    let current = true;
    async function load() {
      try {
        if (!roleId) {
          const data: RoleResponse[] = await teamRequest('roles');
          if (current) setRoles(data);
        } else {
          const [data, list]: [RoleDetailResponse, PermissionResponse[]] =
            await Promise.all([
              teamRequest(`roles/${roleId}`),
              teamRequest('permissions'),
            ]);
          if (current) {
            setRole(data);
            setPermissions(list);
            setSelected(data.permissions.map(({ id }) => id));
          }
        }
        if (current) setError('');
      } catch (cause) {
        if (current)
          setError(
            cause instanceof Error ? cause.message : 'Could not load roles.',
          );
      }
    }
    void load();
    return () => {
      current = false;
    };
  }, [roleId, revision]);
  async function create(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    if (
      await action.run('roles', 'POST', Object.fromEntries(new FormData(form)))
    ) {
      form.reset();
      setRevision((value) => value + 1);
    }
  }
  async function save() {
    if (
      role &&
      (await action.run(`roles/${role.id}/permissions`, 'PUT', {
        permissionIds: selected,
      }))
    ) {
      setConfirm(false);
      setRevision((value) => value + 1);
    }
  }
  const dirty = Boolean(
    role &&
      (selected.length !== role.permissionCount ||
        role.permissions.some(({ id }) => !selected.includes(id))),
  );
  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  if (!roleId)
    return (
      <div className="space-y-5">
        <TeamFeedback error={error || action.error} setupUrl="" />
        <ul className="divide-y rounded-xl border bg-card">
          {roles?.map((item) => (
            <li key={item.id} className="p-4">
              <Link
                className="font-semibold underline"
                href={`/team/roles/${item.id}`}
              >
                {item.displayName}
              </Link>
              <p className="text-sm text-muted-foreground">
                {item.isSystem ? 'Protected system role' : 'Custom role'} ·{' '}
                {item.permissionCount} permissions · {item.assignedUserCount}{' '}
                assigned
              </p>
            </li>
          )) ?? <li className="p-4">Loading roles…</li>}
        </ul>
        <form
          onSubmit={create}
          className="grid gap-3 rounded-xl border bg-card p-5 sm:grid-cols-2"
        >
          <h2 className="text-lg font-semibold sm:col-span-2">
            Create a custom role
          </h2>
          <label className="space-y-1">
            Display name
            <input
              name="displayName"
              required
              maxLength={80}
              className={teamInput}
            />
          </label>
          <label className="space-y-1">
            Role key (example: EVENT_COORDINATOR)
            <input
              name="name"
              required
              minLength={3}
              maxLength={60}
              pattern="[A-Z][A-Z0-9_]*"
              className={teamInput}
            />
          </label>
          <label className="space-y-1 sm:col-span-2">
            Description
            <input name="description" maxLength={250} className={teamInput} />
          </label>
          <button
            className={`${teamButton} justify-self-start`}
            disabled={action.busy}
          >
            Create role
          </button>
        </form>
      </div>
    );
  if (!role) return error ? <p role="alert">{error}</p> : <p>Loading role…</p>;
  const seen = new Map<string, PermissionResponse[]>();
  for (const permission of role.isSystem ? role.permissions : permissions) {
    if (
      search &&
      !`${permission.key} ${permission.description}`
        .toLowerCase()
        .includes(search.trim().toLowerCase())
    )
      continue;
    const group = permission.key.split('.')[0] ?? 'Other';
    seen.set(group, [...(seen.get(group) ?? []), permission]);
  }
  return (
    <div className="space-y-4">
      <h2 className="text-2xl font-semibold">{role.displayName}</h2>
      <p className="text-muted-foreground">
        {role.description}{' '}
        {role.isSystem
          ? 'This system role is protected and cannot be edited.'
          : `${selected.length} effective permissions from this role.`}
      </p>
      <label className="block">
        Search permissions
        <input
          type="search"
          className={teamInput}
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />
      </label>
      {dirty && <p role="status">You have unsaved permission changes.</p>}
      {[...seen].map(([group, list]) => (
        <details
          key={group}
          className="rounded-xl border bg-card p-4"
          open={Boolean(search) || undefined}
        >
          <summary className="cursor-pointer font-medium capitalize">
            {group.replaceAll('_', ' ')} · {list.length}
          </summary>
          <div className="mt-3 grid gap-2 sm:grid-cols-2">
            {list.map((entry) => (
              <label key={entry.id} className="flex items-start gap-2">
                <input
                  className="mt-1"
                  type="checkbox"
                  checked={selected.includes(entry.id)}
                  disabled={
                    role.isSystem ||
                    action.busy ||
                    (protectedPermission(entry.key) &&
                      !selected.includes(entry.id))
                  }
                  onChange={(event) =>
                    setSelected((old) =>
                      event.target.checked
                        ? [...old, entry.id]
                        : old.filter((id) => id !== entry.id),
                    )
                  }
                />
                <span>
                  <span className="block text-sm font-medium">
                    {entry.key}
                    {protectedPermission(entry.key) ? ' (protected)' : ''}
                  </span>
                  <span className="text-sm text-muted-foreground">
                    {entry.description}
                  </span>
                </span>
              </label>
            ))}
          </div>
        </details>
      ))}
      {!seen.size && <p>No matching permissions.</p>}
      {!role.isSystem && (
        <button
          type="button"
          className={teamButton}
          disabled={!dirty || action.busy}
          onClick={() => setConfirm(true)}
        >
          Review permission changes
        </button>
      )}
      <TeamFeedback error={action.error} setupUrl="" />
      <OperationalConfirmationDialog
        title="Apply permission changes?"
        consequence="Staff with this role gain or lose these permissions on their next authenticated request."
        confirmLabel="Apply permissions"
        busy={action.busy}
        open={confirm}
        onClose={() => setConfirm(false)}
        onConfirm={() => void save()}
      />
    </div>
  );
}
