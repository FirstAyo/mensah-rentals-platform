import type { TeamDirectoryResponse } from '@mensah-rentals/types';
import Link from 'next/link';
import { TeamInvitations } from '@/components/team-management';
import { requireStaffPermissions } from '@/lib/auth-server';
import { fetchTeam } from '@/lib/team-server';

export default async function InviteStaffPage() {
  const actor = await requireStaffPermissions('user.view', 'user.create');
  const result = await fetchTeam(new URLSearchParams());
  if (!result.ok) throw new Error('Team roles could not be loaded.');
  const { roles } = (await result.json()) as TeamDirectoryResponse;
  const owner = actor.roles.some(({ name }) => name === 'SUPER_ADMIN');
  return (
    <section className="space-y-5">
      <Link href="/team" className="text-sm underline">
        Back to Team
      </Link>
      <header>
        <h1 className="text-3xl font-semibold">Invite staff</h1>
        <p className="mt-2 text-muted-foreground">
          An invitation lets a staff member set their own password.
        </p>
      </header>
      <TeamInvitations
        roles={roles.filter(
          ({ name }) =>
            name !== 'SUPER_ADMIN' &&
            (owner || ['EDITOR', 'STAFF', 'SALES_PERSON'].includes(name)),
        )}
      />
    </section>
  );
}
