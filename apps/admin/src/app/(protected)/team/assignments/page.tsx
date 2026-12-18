import { cookies } from 'next/headers';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import type { OperationalAssignmentSummary } from '@mensah-rentals/types';

import {
  getApiInternalUrl,
  getStaffSessionCookieName,
} from '@/lib/auth-config';
import { requireCurrentStaffUser } from '@/lib/auth-server';
import {
  humanizeMaintenance,
  maintenanceDate,
  type EquipmentInspectionSummary,
  type MaintenancePagination,
  type MaintenanceWorkOrderSummary,
} from '@/lib/maintenance-types';

async function assignmentQueue<T>(
  endpoint: 'work-orders' | 'inspections' | 'rental-requests' | 'rental-orders',
  page: number,
  assignee?: string,
): Promise<MaintenancePagination<T> | null> {
  const cookie = (await cookies()).get(getStaffSessionCookieName());
  const query = new URLSearchParams({ page: String(page) });
  if (assignee) {
    query.set('assignedToUserId', assignee);
    query.set('pageSize', '15');
    query.set('sortBy', 'updatedAt');
    query.set('sortDirection', 'desc');
  }
  const response = await fetch(
    `${getApiInternalUrl()}/admin/${assignee ? 'maintenance' : 'work-summary/assignments'}/${endpoint}?${query}`,
    {
      cache: 'no-store',
      redirect: 'error',
      headers: cookie ? { Cookie: `${cookie.name}=${cookie.value}` } : {},
    },
  );
  if (response.status === 401) redirect('/login');
  if (response.status === 403 || response.status === 404) return null;
  if (!response.ok) throw new Error('Unable to load your assignment queue.');
  return response.json() as Promise<MaintenancePagination<T>>;
}

async function enquiryQueue(kind: 'contact' | 'cart', page: number) {
  const cookie = (await cookies()).get(getStaffSessionCookieName());
  const query = new URLSearchParams({
    page: String(page),
    pageSize: '15',
    assignment: 'MINE',
  });
  const response = await fetch(
    `${getApiInternalUrl()}/admin/${kind}-enquiries?${query}`,
    {
      cache: 'no-store',
      redirect: 'error',
      headers: cookie ? { Cookie: `${cookie.name}=${cookie.value}` } : {},
    },
  );
  if (response.status === 401) redirect('/login');
  if ([403, 404].includes(response.status)) return null;
  if (!response.ok) throw new Error('Unable to load assigned enquiries.');
  return response.json() as Promise<
    MaintenancePagination<{
      id: string;
      referenceNumber: string;
      status: string;
    }>
  >;
}

function pageNumber(input: string | string[] | undefined) {
  const id = typeof input === 'string' ? Number(input) : 1;
  return Number.isSafeInteger(id) && id > 0 && id <= 100 ? id : 1;
}

export default async function AssignmentsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const actor = await requireCurrentStaffUser();
  const canViewMaintenance = actor.permissionKeys.includes('maintenance.view');
  const canViewInspections = actor.permissionKeys.includes('inspection.view');
  const canViewRentalAssignments = actor.permissionKeys.includes(
    'operations.assignment.view',
  );
  const canViewContact = actor.permissionKeys.includes('contact_enquiry.view');
  const canViewCart = actor.permissionKeys.includes('cart_enquiry.view');
  if (
    !canViewMaintenance &&
    !canViewInspections &&
    !canViewRentalAssignments &&
    !canViewContact &&
    !canViewCart
  )
    redirect('/forbidden');
  const params = await searchParams;
  const workPage = pageNumber(params.workPage);
  const inspectionPage = pageNumber(params.inspectionPage);
  const requestPage = pageNumber(params.requestPage);
  const orderPage = pageNumber(params.orderPage);
  const contactPage = pageNumber(params.contactPage);
  const cartPage = pageNumber(params.cartPage);
  const pages = {
    workPage,
    inspectionPage,
    requestPage,
    orderPage,
    contactPage,
    cartPage,
  };
  function link(key: keyof typeof pages, page: number) {
    const query = new URLSearchParams();
    for (const [name, value] of Object.entries({ ...pages, [key]: page }))
      if (value > 1) query.set(name, String(value));
    return `/team/assignments${query.size ? `?${query}` : ''}`;
  }
  const [work, inspections, requests, orders, contacts, carts] =
    await Promise.all([
      canViewMaintenance
        ? assignmentQueue<MaintenanceWorkOrderSummary>(
            'work-orders',
            workPage,
            actor.id,
          )
        : null,
      canViewInspections
        ? assignmentQueue<EquipmentInspectionSummary>(
            'inspections',
            inspectionPage,
            actor.id,
          )
        : null,
      canViewRentalAssignments
        ? assignmentQueue<OperationalAssignmentSummary>(
            'rental-requests',
            requestPage,
          )
        : null,
      canViewRentalAssignments
        ? assignmentQueue<OperationalAssignmentSummary>(
            'rental-orders',
            orderPage,
          )
        : null,
      canViewContact ? enquiryQueue('contact', contactPage) : null,
      canViewCart ? enquiryQueue('cart', cartPage) : null,
    ]);
  return (
    <section className="space-y-5" aria-labelledby="assignments-heading">
      <header>
        <h1 id="assignments-heading" className="text-3xl font-semibold">
          My Assignments
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          View the work currently assigned to you across enabled operations.
        </p>
      </header>
      {work && (
        <AssignmentList
          heading="Maintenance work orders"
          page={workPage}
          total={work.meta.total}
          prev={link('workPage', workPage - 1)}
          next={link('workPage', workPage + 1)}
          items={work.items.map((row) => ({
            id: row.id,
            href: `/maintenance/work-orders/${row.id}`,
            title: row.title,
            number: row.workOrderNumber,
            status: row.status,
            overdue: row.overdue,
            due: row.dueAt,
          }))}
        />
      )}
      {inspections && (
        <AssignmentList
          heading="Equipment inspections"
          page={inspectionPage}
          total={inspections.meta.total}
          prev={link('inspectionPage', inspectionPage - 1)}
          next={link('inspectionPage', inspectionPage + 1)}
          items={inspections.items.map((row) => ({
            id: row.id,
            href: `/maintenance/inspections/${row.id}`,
            title: row.productName,
            number: row.inspectionNumber,
            status: row.status,
            overdue: row.overdue,
            due: row.scheduledFor,
          }))}
        />
      )}
      {(
        [
          ['Rental requests', requests, 'requestPage'],
          ['Rental orders', orders, 'orderPage'],
        ] as const
      ).map(
        ([heading, queue, key]) =>
          queue && (
            <AssignmentList
              key={key}
              heading={heading}
              page={pages[key]}
              total={queue.meta.total}
              prev={link(key, pages[key] - 1)}
              next={link(key, pages[key] + 1)}
              items={queue.items.map((row) => ({
                id: row.reference,
                title: row.reference,
                status: row.status,
                overdue: false,
                dateLabel: 'Rental starts',
                due: row.rentalStartDate,
              }))}
            />
          ),
      )}
      {(
        [
          ['Contact enquiries', contacts, 'contactPage', 'contact-enquiries'],
          ['Cart enquiries', carts, 'cartPage', 'enquiries'],
        ] as const
      ).map(
        ([heading, queue, key, route]) =>
          queue && (
            <AssignmentList
              key={key}
              heading={heading}
              page={pages[key]}
              total={queue.meta.total}
              prev={link(key, pages[key] - 1)}
              next={link(key, pages[key] + 1)}
              items={queue.items.map((item) => ({
                id: item.id,
                href: `/${route}/${item.id}`,
                title: item.referenceNumber,
                status: item.status,
                overdue: false,
                due: null,
              }))}
            />
          ),
      )}
      {!work && !inspections && !requests && !orders && !contacts && !carts && (
        <p className="text-muted-foreground">
          Assignment queues are unavailable with your current permissions and
          feature settings.
        </p>
      )}
    </section>
  );
}

function AssignmentList({
  heading,
  items,
  total,
  page,
  prev,
  next,
}: {
  heading: string;
  items: {
    id: string;
    href?: string;
    title: string;
    number?: string;
    status: string;
    overdue: boolean;
    due: string | null;
    dateLabel?: string;
  }[];
  total: number;
  page: number;
  prev: string;
  next: string;
}) {
  return (
    <section className="rounded-xl border border-border bg-card p-5">
      <h2 className="text-lg font-semibold">
        {heading} · {total}
      </h2>
      {items.length ? (
        <ul className="mt-3 divide-y divide-border">
          {items.map((item) => (
            <li
              key={item.id}
              className="flex flex-wrap items-center justify-between gap-3 py-3"
            >
              <div>
                {item.href ? (
                  <Link
                    href={item.href}
                    className="font-medium underline underline-offset-4"
                  >
                    {item.title}
                  </Link>
                ) : (
                  <p className="font-medium">{item.title}</p>
                )}
                <p className="text-sm text-muted-foreground">
                  {item.number ? `${item.number} · ` : ''}
                  {humanizeMaintenance(item.status)}
                </p>
              </div>
              <p className="text-sm">
                {item.overdue && (
                  <strong className="mr-2 text-destructive">Overdue</strong>
                )}
                {item.dateLabel && item.due
                  ? `${item.dateLabel}: ${item.due}`
                  : maintenanceDate(item.due)}
              </p>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-3 text-sm text-muted-foreground">
          No assignments on this page.
        </p>
      )}
      <nav className="mt-3 flex gap-4 text-sm" aria-label={`${heading} pages`}>
        {page > 1 && (
          <Link href={prev} className="underline">
            Previous
          </Link>
        )}
        {page < 100 && page * 15 < total && (
          <Link href={next} className="underline">
            Next
          </Link>
        )}
      </nav>
    </section>
  );
}
