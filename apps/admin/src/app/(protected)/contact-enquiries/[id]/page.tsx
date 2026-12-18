import { ContactEnquiryDetail } from '@/components/contact-enquiry-detail';
import { EnquiryAssignmentPanel } from '@/components/enquiry-assignment-panel';
import { requireStaffPermission } from '@/lib/auth-server';

export default async function ContactEnquiryPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await requireStaffPermission('contact_enquiry.view');
  const { id } = await params;
  const canManage = user.permissionKeys.includes('contact_enquiry.manage');
  const canAssign =
    canManage &&
    user.roles.some(({ name }) => name === 'SUPER_ADMIN' || name === 'ADMIN');
  return (
    <>
      <ContactEnquiryDetail canManage={canManage} id={id} />
      {canAssign ? <EnquiryAssignmentPanel kind="contact" id={id} /> : null}
    </>
  );
}
