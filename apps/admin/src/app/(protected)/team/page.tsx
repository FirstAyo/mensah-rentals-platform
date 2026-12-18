import type { TeamDirectoryResponse } from '@mensah-rentals/types';
import Link from 'next/link';
import { redirect } from 'next/navigation';

import { requireStaffPermission } from '@/lib/auth-server';
import { fetchTeam } from '@/lib/team-server';

const field =
  'rounded-lg border border-border bg-background px-3 py-2 text-sm focus-visible:outline-2 focus-visible:outline-offset-2';
const dateFormat = new Intl.DateTimeFormat('en-CA', {
  dateStyle: 'medium',
  timeZone: 'UTC',
});

type SearchParams = Record<string, string | string[] | undefined>;

export default async function TeamPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const actor = await requireStaffPermission('user.view');
  const values = await searchParams;
  const filters = new URLSearchParams();
  for (const key of ['search', 'roleId', 'status', 'sort', 'page']) {
    const value = values[key];
    if (typeof value === 'string' && value.trim())
      filters.set(key, value.trim());
  }
  const response = await fetchTeam(filters);
  if (response.status === 400) redirect('/team');
  if (!response.ok) throw new Error('The Team directory could not be loaded.');
  const { members, page, pageSize, roles, total, summary } =
    (await response.json()) as TeamDirectoryResponse;
  const pageCount = Math.min(1000, Math.max(1, Math.ceil(total / pageSize)));
  if (page > pageCount) redirect(`/team?${withPage(pageCount)}`);

  function withPage(nextPage: number) {
    const next = new URLSearchParams(filters);
    next.set('page', String(nextPage));
    return next.toString();
  }

  return (
    <section className="space-y-6" aria-labelledby="team-heading">
      <header>
        <p className="text-sm font-semibold uppercase tracking-wide text-primary">
          Administration
        </p>
        <h1 id="team-heading" className="text-3xl font-semibold tracking-tight">
          Team
        </h1>
        <p className="mt-2 text-muted-foreground">
          Find staff members and review their assigned roles and account status.
        </p>
        <nav
          className="mt-3 flex flex-wrap gap-4 text-sm underline underline-offset-4"
          aria-label="Team tools"
        >
          {actor.permissionKeys.includes('user.create') && (
            <Link href="/team/invite">Invite staff</Link>
          )}
          {actor.roles.some(({ name }) => name === 'SUPER_ADMIN') &&
            actor.permissionKeys.includes('role.view') && (
              <Link href="/team/roles">Manage roles</Link>
            )}
          {actor.permissionKeys.some((key) =>
            ['maintenance.view', 'inspection.view'].includes(key),
          ) && <Link href="/team/assignments">My assignments</Link>}
        </nav>
      </header>
      <dl
        className="grid grid-cols-2 gap-3 lg:grid-cols-4"
        aria-label="Team totals"
      >
        {[
          ['Staff accounts', summary.active + summary.disabled],
          ['Active', summary.active],
          ['Pending invitations', summary.pending],
          ['Disabled', summary.disabled],
        ].map(([label, value]) => (
          <div
            key={label}
            className="rounded-xl border border-border bg-card p-4"
          >
            <dt className="text-sm text-muted-foreground">{label}</dt>
            <dd className="text-2xl font-semibold">{value}</dd>
          </div>
        ))}
      </dl>
      <form
        action="/team"
        method="get"
        className="grid gap-4 rounded-xl border border-border bg-card p-4 sm:grid-cols-2 xl:grid-cols-[minmax(12rem,2fr)_1fr_1fr_1fr_auto]"
      >
        <label className="flex flex-col gap-1.5 text-sm font-medium">
          Search staff
          <input
            name="search"
            type="search"
            defaultValue={filters.get('search') ?? ''}
            maxLength={120}
            placeholder="Name or email"
            className={field}
          />
        </label>
        <label className="flex flex-col gap-1.5 text-sm font-medium">
          Role
          <select
            name="roleId"
            defaultValue={filters.get('roleId') ?? ''}
            className={field}
          >
            <option value="">All roles</option>
            {roles.map((role) => (
              <option key={role.id} value={role.id}>
                {role.displayName}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1.5 text-sm font-medium">
          Status
          <select
            name="status"
            defaultValue={filters.get('status') ?? ''}
            className={field}
          >
            <option value="">All statuses</option>
            <option value="ACTIVE">Active</option>
            <option value="DISABLED">Disabled</option>
          </select>
        </label>
        <label className="flex flex-col gap-1.5 text-sm font-medium">
          Sort by
          <select
            name="sort"
            defaultValue={filters.get('sort') ?? 'name'}
            className={field}
          >
            <option value="name">Name</option>
            <option value="recent">Most recent sign-in</option>
          </select>
        </label>
        <div className="flex items-center gap-3 self-end">
          <button
            type="submit"
            className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground"
          >
            Apply filters
          </button>
          <Link
            href="/team"
            className="text-sm font-medium underline underline-offset-4"
          >
            Clear
          </Link>
        </div>
      </form>
      <p className="text-sm text-muted-foreground">
        {total} matching {total === 1 ? 'member' : 'members'}
      </p>
      {members.length ? (
        <div
          className="overflow-x-auto rounded-xl border border-border bg-card"
          tabIndex={0}
          role="region"
          aria-label="Team members table"
        >
          <table className="w-full whitespace-nowrap text-left text-sm">
            <thead className="bg-muted">
              <tr>
                {['Staff member', 'Roles', 'Status', 'Last sign-in (UTC)'].map(
                  (heading) => (
                    <th className="px-4 py-3" key={heading} scope="col">
                      {heading}
                    </th>
                  ),
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {members.map((member) => (
                <tr key={member.id}>
                  <th scope="row" className="px-4 py-3 text-left font-medium">
                    <span
                      aria-hidden="true"
                      className="mr-2 inline-flex size-7 items-center justify-center rounded-full bg-muted text-[11px] font-semibold text-muted-foreground"
                    >
                      {`${member.firstName[0] ?? ''}${member.lastName[0] ?? ''}`.toLocaleUpperCase()}
                    </span>
                    <Link
                      href={`/team/${member.id}`}
                      className="underline underline-offset-4"
                    >
                      {member.firstName} {member.lastName}
                    </Link>
                    <span className="block font-normal text-muted-foreground">
                      {member.email}
                    </span>
                  </th>
                  <td className="px-4 py-3">
                    {member.roles
                      .map(({ displayName }) => displayName)
                      .join(', ') || 'No roles'}
                  </td>
                  <td className="px-4 py-3">
                    {member.status === 'ACTIVE' ? 'Active' : 'Disabled'}
                  </td>
                  <td className="px-4 py-3">
                    {member.lastLoginAt ? (
                      <time dateTime={member.lastLoginAt}>
                        {dateFormat.format(new Date(member.lastLoginAt))}
                      </time>
                    ) : (
                      'Never'
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="rounded-xl border border-border bg-card p-5">
          No staff members match these filters.
        </p>
      )}
      {pageCount > 1 && (
        <nav
          className="flex flex-wrap items-center gap-4 text-sm"
          aria-label="Team directory pages"
        >
          {page > 1 && (
            <Link className="underline" href={`/team?${withPage(page - 1)}`}>
              Previous
            </Link>
          )}
          <span>
            Page {page} of {pageCount}
          </span>
          {page < pageCount && (
            <Link className="underline" href={`/team?${withPage(page + 1)}`}>
              Next
            </Link>
          )}
        </nav>
      )}
    </section>
  );
}
