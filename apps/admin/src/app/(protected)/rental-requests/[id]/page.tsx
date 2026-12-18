import { RentalRequestDetail } from '@/components/rental-request-detail';
import { requireStaffPermission } from '@/lib/auth-server';

export default async function RentalRequestDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await requireStaffPermission('rental_request.view');
  const { id } = await params;
  return (
    <RentalRequestDetail
      canAssign={
        user.permissionKeys.includes('rental_request.assign') &&
        (!user.roles.some(
          ({ name }) => name === 'SALES_PERSON' || name === 'STAFF',
        ) ||
          user.roles.some(
            ({ name }) => name === 'ADMIN' || name === 'SUPER_ADMIN',
          ))
      }
      canApprove={user.permissionKeys.includes('rental_request.approve')}
      canPartiallyApprove={user.permissionKeys.includes(
        'rental_request.partially_approve',
      )}
      canReject={user.permissionKeys.includes('rental_request.reject')}
      canUpdate={user.permissionKeys.includes('rental_request.update')}
      canViewQuantity={
        user.permissionKeys.includes('inventory.view') &&
        user.permissionKeys.includes('inventory.quantity.view')
      }
      canCreateQuote={user.permissionKeys.includes('quote.create')}
      canViewRevisions={user.permissionKeys.includes(
        'rental_request_revision.view',
      )}
      id={id}
    />
  );
}
