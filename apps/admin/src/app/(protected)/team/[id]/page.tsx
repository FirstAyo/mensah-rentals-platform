import type { TeamMemberSummary } from '@mensah-rentals/types';
import Link from 'next/link';
import { notFound } from 'next/navigation';

import { requireStaffPermission } from '@/lib/auth-server';
import { fetchTeam } from '@/lib/team-server';
import { TeamMemberManagement } from '@/components/team-management';

const dateFormat = new Intl.DateTimeFormat('en-CA', {
  dateStyle: 'medium',
  timeZone: 'UTC',
});

export default async function TeamMemberPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const actor = await requireStaffPermission('user.view');
  const { id } = await params;
  const response = await fetchTeam({ memberId: id });
  if ([400, 404].includes(response.status)) notFound();
  if (!response.ok) throw new Error('The staff profile could not be loaded.');
  const member = (await response.json()) as TeamMemberSummary;
  const owner = actor.roles.some(({ name }) => name === 'SUPER_ADMIN');
  const admin = actor.roles.some(({ name }) => name === 'ADMIN');
  const manager =
    actor.id !== member.id &&
    !member.roles.some(({ name }) => name === 'SUPER_ADMIN') &&
    (owner ||
      (admin &&
        member.roles.every(({ name }) =>
          ['EDITOR', 'STAFF', 'SALES_PERSON'].includes(name),
        )));
  const canAssign =
    manager && actor.permissionKeys.includes('user.role.manage');
  const directory = canAssign ? await fetchTeam(new URLSearchParams()) : null;
  const roles = directory?.ok
    ? (
        (await directory.json()) as { roles: TeamMemberSummary['roles'] }
      ).roles.filter(
        ({ name }) =>
          name !== 'SUPER_ADMIN' &&
          (owner || ['EDITOR', 'STAFF', 'SALES_PERSON'].includes(name)),
      )
    : [];
  return (
    <section className="space-y-5" aria-labelledby="team-member-heading">
      <Link
        href="/team"
        className="text-sm font-medium underline underline-offset-4"
      >
        Back to Team
      </Link>
      <h1
        id="team-member-heading"
        className="text-3xl font-semibold tracking-tight"
      >
        {member.firstName} {member.lastName}
      </h1>
      <dl className="grid gap-5 rounded-xl border border-border bg-card p-5 sm:grid-cols-2">
        <div>
          <dt className="text-sm font-medium text-muted-foreground">
            Account created (UTC)
          </dt>
          <dd>
            <time dateTime={member.createdAt}>
              {dateFormat.format(new Date(member.createdAt))}
            </time>
          </dd>
        </div>
        <div>
          <dt className="text-sm font-medium text-muted-foreground">Email</dt>
          <dd className="break-all">{member.email}</dd>
        </div>
        <div>
          <dt className="text-sm font-medium text-muted-foreground">
            Account status
          </dt>
          <dd>{member.status === 'ACTIVE' ? 'Active' : 'Disabled'}</dd>
        </div>
        <div>
          <dt className="text-sm font-medium text-muted-foreground">
            Assigned roles
          </dt>
          <dd>
            {member.roles.map(({ displayName }) => displayName).join(', ') ||
              'No roles'}
          </dd>
        </div>
        <div>
          <dt className="text-sm font-medium text-muted-foreground">
            Last sign-in (UTC)
          </dt>
          <dd>
            {member.lastLoginAt ? (
              <time dateTime={member.lastLoginAt}>
                {dateFormat.format(new Date(member.lastLoginAt))}
              </time>
            ) : (
              'Never'
            )}
          </dd>
        </div>
      </dl>
      <TeamMemberManagement
        member={member}
        roles={roles}
        canEdit={manager && actor.permissionKeys.includes('user.update')}
        canAssign={canAssign && Boolean(directory?.ok)}
      />
    </section>
  );
}
