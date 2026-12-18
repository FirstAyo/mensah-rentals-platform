import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { prisma, type Prisma } from '@mensah-rentals/database';

export function isWarehouseScoped(
  roles: ReadonlyArray<{ name: string; isSystem?: boolean }>,
): boolean {
  const system = roles
    .filter((role) => role.isSystem !== false)
    .map(({ name }) => name);
  return (
    system.includes('STAFF') &&
    !system.includes('ADMIN') &&
    !system.includes('SUPER_ADMIN')
  );
}

export function requireUnscopedOperations(
  roles: Parameters<typeof isWarehouseScoped>[0],
): void {
  if (isAssignmentScoped(roles))
    throw new ForbiddenException('This operation requires unscoped access');
}

type OperationalRole = { name: string; isSystem?: boolean };

export function assignedSalesActor(actor: {
  id: string;
  roles: ReadonlyArray<OperationalRole>;
}): string | undefined {
  return isAssignmentScoped(actor.roles) ? actor.id : undefined;
}

function isAssignmentScoped(roles: ReadonlyArray<OperationalRole>): boolean {
  const names = roles
    .filter((role) => role.isSystem !== false)
    .map((role) => role.name);
  return (
    !names.includes('ADMIN') &&
    !names.includes('SUPER_ADMIN') &&
    (names.includes('SALES_PERSON') || names.includes('STAFF'))
  );
}

export async function requireRequestAssignment(
  requestId: string,
  assignee: string | undefined,
  client: Pick<Prisma.TransactionClient, 'rentalRequest'> = prisma,
): Promise<void> {
  if (assignee === undefined) return;
  const matching = await client.rentalRequest.findFirst({
    where: { id: requestId, assignedToUserId: assignee },
    select: { id: true },
  });
  if (!matching) throw new NotFoundException('Rental request not found');
}

export async function liveAssignedSalesActor(
  tx: Prisma.TransactionClient,
  id: string,
): Promise<string | undefined> {
  const roles = await tx.role.findMany({
    where: { isSystem: true, users: { some: { userId: id } } },
    select: { name: true },
  });
  return assignedSalesActor({ id, roles });
}
