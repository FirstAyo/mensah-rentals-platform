import Link from 'next/link';
import { redirect } from 'next/navigation';
import { TeamRoleManager } from '@/components/team-role-manager';
import { requireStaffPermission } from '@/lib/auth-server';

export default async function TeamRolesPage() {
  const actor = await requireStaffPermission('role.view');
  if (!actor.roles.some(({ name }) => name === 'SUPER_ADMIN'))
    redirect('/forbidden');
  return (
    <section className="space-y-5">
      <Link href="/team" className="text-sm underline">
        Back to Team
      </Link>
      <h1 className="text-3xl font-semibold">Roles and permissions</h1>
      <TeamRoleManager />
    </section>
  );
}
