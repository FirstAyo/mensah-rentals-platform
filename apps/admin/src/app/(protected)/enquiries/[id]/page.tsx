import { CartEnquiryDetail } from '@/components/cart-enquiry-detail';
import { EnquiryAssignmentPanel } from '@/components/enquiry-assignment-panel';
import { requireStaffPermission } from '@/lib/auth-server';

export default async function CartEnquiryPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await requireStaffPermission('cart_enquiry.view');
  const { id } = await params;
  const canManage = user.permissionKeys.includes('cart_enquiry.manage');
  const canAssign =
    canManage &&
    user.roles.some(({ name }) => name === 'SUPER_ADMIN' || name === 'ADMIN');
  return (
    <>
      <CartEnquiryDetail canManage={canManage} id={id} />
      {canAssign ? <EnquiryAssignmentPanel kind="cart" id={id} /> : null}
    </>
  );
}
