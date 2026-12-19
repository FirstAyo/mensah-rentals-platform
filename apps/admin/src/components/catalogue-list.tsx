'use client';

import type {
  AdminCategoryResponse,
  AdminProductResponse,
  PaginatedResponse,
} from '@mensah-rentals/types';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  flexRender,
  getCoreRowModel,
  useReactTable,
  type ColumnDef,
} from '@tanstack/react-table';
import Link from 'next/link';
import { useCallback, useMemo, useRef, useState } from 'react';
import { AccessibleDialog } from './accessible-dialog';
import {
  AdminFilterBar,
  AdminSearchField,
  adminFilterControlClass,
} from './admin-filter-bar';

type Row = AdminCategoryResponse | AdminProductResponse;

function TableView({
  canDelete,
  canUpdate,
  canViewCategories = false,
  resource,
}: {
  canDelete: boolean;
  canUpdate: boolean;
  canViewCategories?: boolean;
  resource: 'categories' | 'products';
}) {
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [sort, setSort] = useState('');
  const [confirmation, setConfirmation] = useState<{
    action: 'deactivate' | 'delete';
    deletionMode?: 'HARD_DELETE' | 'HISTORICAL_TOMBSTONE';
    row: Row;
  } | null>(null);
  const [mutationError, setMutationError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const cancelRef = useRef<HTMLButtonElement>(null);
  const triggerRef = useRef<HTMLElement | null>(null);
  const queryClient = useQueryClient();

  function closeConfirmation() {
    const pending = confirmation;
    setConfirmation(null);
    window.setTimeout(() => {
      if (triggerRef.current?.isConnected) {
        triggerRef.current.focus();
        return;
      }
      if (!pending) return;
      document
        .querySelector<HTMLButtonElement>(
          `button[data-catalogue-action="${pending.action}"][data-record-id="${pending.row.id}"]`,
        )
        ?.focus();
    }, 0);
  }

  const prepareProductDeletion = useCallback(
    async (row: Row) => {
      if (submitting) return;
      setSubmitting(true);
      setMutationError(null);
      const response = await fetch(`/api/catalogue/products/${row.id}`, {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ confirmPermanentDelete: false }),
      });
      const body = (await response.json().catch(() => null)) as {
        deletionMode?: 'HARD_DELETE' | 'HISTORICAL_TOMBSTONE';
        message?: string;
      } | null;
      if (
        response.status === 409 &&
        (body?.deletionMode === 'HARD_DELETE' ||
          body?.deletionMode === 'HISTORICAL_TOMBSTONE')
      )
        setConfirmation({
          action: 'delete',
          deletionMode: body.deletionMode,
          row,
        });
      else
        setMutationError(
          response.status === 403
            ? 'You do not have permission to delete products.'
            : response.status === 404
              ? 'This product changed while you were viewing it. Refresh and try again.'
              : (body?.message ?? 'This product could not be deleted safely.'),
        );
      setSubmitting(false);
    },
    [submitting],
  );

  async function confirmMutation() {
    if (!confirmation || submitting) return;
    setSubmitting(true);
    setMutationError(null);
    const isCategory = resource === 'categories';
    const deleting = confirmation.action === 'delete';
    const url = deleting
      ? `/api/catalogue/${resource}/${confirmation.row.id}`
      : `/api/catalogue/${resource}/${confirmation.row.id}/deactivate`;
    const response = await fetch(url, {
      method: deleting ? 'DELETE' : 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: deleting
        ? JSON.stringify(
            isCategory
              ? {
                  confirmDeleteProducts:
                    'productCount' in confirmation.row &&
                    confirmation.row.productCount > 0,
                }
              : { confirmPermanentDelete: true },
          )
        : '{}',
    });
    if (!response.ok) {
      const body = (await response.json().catch(() => null)) as {
        message?: string;
      } | null;
      setMutationError(
        response.status === 403
          ? `You do not have permission to delete ${isCategory ? 'categories' : 'products'}.`
          : response.status === 404 || response.status === 409
            ? (body?.message ??
              `This ${isCategory ? 'category' : 'product'} changed while you were viewing it. Refresh and try again.`)
            : (body?.message ??
              `This ${isCategory ? 'category' : 'product'} could not be deleted safely.`),
      );
      setSubmitting(false);
      return;
    }
    const actionLabel = deleting ? 'deleted' : 'deactivated';
    setConfirmation(null);
    setNotice(`${confirmation.row.name} was ${actionLabel}.`);
    await queryClient.invalidateQueries({ queryKey: [resource] });
    setSubmitting(false);
  }
  const categoryOptions = useQuery({
    enabled: resource === 'products' && canViewCategories,
    queryKey: ['categories', 'filter-options'],
    queryFn: async ({ signal }) => {
      const categories: AdminCategoryResponse[] = [];
      let page = 1;
      let totalPages: number;
      do {
        const response = await fetch(
          `/api/catalogue/categories?page=${page}&pageSize=100&sortBy=name`,
          { signal },
        );
        if (!response.ok) throw new Error('Could not load categories');
        const result =
          (await response.json()) as PaginatedResponse<AdminCategoryResponse>;
        categories.push(...result.items);
        totalPages = result.meta.totalPages;
      } while (++page <= totalPages);
      return categories;
    },
  });
  const query = useQuery<PaginatedResponse<Row>>({
    queryKey: [resource, page, search.trim(), status, categoryId, sort],
    queryFn: async ({ signal }) => {
      const params = new URLSearchParams({
        page: String(page),
        pageSize: '20',
      });
      if (search.trim()) params.set('search', search.trim());
      if (status === 'in-house') params.set('isInHouse', 'true');
      else if (status) {
        params.set('isActive', status);
        if (resource === 'products' && status === 'false')
          params.set('isInHouse', 'false');
      }
      if (categoryId) params.set('categoryId', categoryId);
      if (sort) {
        const [sortBy, sortDirection] = sort.split(':');
        if (sortBy && sortDirection) {
          params.set('sortBy', sortBy);
          params.set('sortDirection', sortDirection);
        }
      }
      const response = await fetch(`/api/catalogue/${resource}?${params}`, {
        signal,
      });
      if (!response.ok) throw new Error('Unable to load catalogue records.');
      return response.json() as Promise<PaginatedResponse<Row>>;
    },
  });
  const columns = useMemo<ColumnDef<Row>[]>(
    () => [
      {
        accessorKey: 'name',
        header: 'Name',
        cell: ({ row }) => (
          <div>
            <strong>{row.original.name}</strong>
            <div className="text-xs text-muted-foreground">
              /{row.original.slug}
            </div>
          </div>
        ),
      },
      ...(resource === 'products'
        ? ([
            {
              id: 'category',
              header: 'Category',
              cell: ({ row }: { row: { original: Row } }) =>
                'category' in row.original ? row.original.category.name : '',
            },
          ] as ColumnDef<Row>[])
        : []),
      {
        accessorKey: 'isActive',
        header: 'Status',
        cell: ({ row }) => (
          <span
            className={`rounded-full px-2.5 py-1 text-xs font-semibold ${row.original.isActive ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300' : 'bg-muted text-muted-foreground'}`}
          >
            {'isInHouse' in row.original
              ? row.original.isInHouse
                ? 'In-house'
                : row.original.isActive
                  ? 'Public'
                  : 'Unpublished'
              : row.original.isActive
                ? 'Active'
                : 'Inactive'}
          </span>
        ),
      },
      {
        id: 'actions',
        header: 'Actions',
        cell: ({ row }) => (
          <div className="flex gap-2">
            {canUpdate ? (
              <Link
                className="rounded-md border border-border px-2.5 py-1.5 text-sm"
                href={`/${resource}/${row.original.id}/edit`}
              >
                Edit
              </Link>
            ) : null}
            {canUpdate && row.original.isActive ? (
              <button
                className="rounded-md border border-border px-2.5 py-1.5 text-sm"
                disabled={submitting}
                onClick={(event) => {
                  triggerRef.current = event.currentTarget;
                  setMutationError(null);
                  setConfirmation({ action: 'deactivate', row: row.original });
                }}
                type="button"
              >
                Deactivate
              </button>
            ) : null}
            {canDelete ? (
              <button
                className="rounded-md border border-destructive/50 px-2.5 py-1.5 text-sm text-destructive"
                data-catalogue-action="delete"
                data-record-id={row.original.id}
                disabled={submitting}
                onClick={(event) => {
                  triggerRef.current = event.currentTarget;
                  setMutationError(null);
                  if (resource === 'products')
                    void prepareProductDeletion(row.original);
                  else setConfirmation({ action: 'delete', row: row.original });
                }}
                type="button"
              >
                Delete
              </button>
            ) : null}
            {canUpdate &&
            !row.original.isActive &&
            !('isInHouse' in row.original && row.original.isInHouse) ? (
              <button
                className="rounded-md border border-border px-2.5 py-1.5 text-sm"
                onClick={async () => {
                  const response = await fetch(
                    `/api/catalogue/${resource}/${row.original.id}/activate`,
                    {
                      method: 'POST',
                      headers: { 'Content-Type': 'application/json' },
                      body: '{}',
                    },
                  );
                  if (!response.ok) return;
                  await queryClient.invalidateQueries({ queryKey: [resource] });
                }}
                type="button"
              >
                {resource === 'products' ? 'Publish' : 'Activate'}
              </button>
            ) : null}
          </div>
        ),
      },
    ],
    [
      canDelete,
      canUpdate,
      prepareProductDeletion,
      queryClient,
      resource,
      submitting,
    ],
  );
  const table = useReactTable({
    data: query.data?.items ?? [],
    columns,
    getCoreRowModel: getCoreRowModel(),
  });
  const hasFilters = Boolean(search || status || categoryId || sort);
  const resetFilters = () => {
    setSearch('');
    setStatus('');
    setCategoryId('');
    setSort('');
    setPage(1);
  };
  return (
    <div>
      <div
        aria-live="polite"
        className={`text-sm text-emerald-700 dark:text-emerald-300 ${notice ? 'mb-3' : ''}`}
      >
        {notice}
      </div>
      {mutationError && !confirmation ? (
        <p
          className="mb-3 rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive"
          role="alert"
        >
          {mutationError}
        </p>
      ) : null}
      <div className="mb-4 space-y-3">
        <AdminFilterBar
          label={`Search and filter ${resource}`}
          className="sm:grid-cols-2 xl:grid-cols-4"
          onReset={hasFilters ? resetFilters : undefined}
        >
          <AdminSearchField
            id={`${resource}-search`}
            label={`Search ${resource}`}
            maxLength={100}
            value={search}
            placeholder="Name or slug"
            onChange={(value) => {
              setSearch(value);
              setPage(1);
            }}
          />
          {resource === 'products' && canViewCategories ? (
            <label>
              <span className="mb-1.5 block text-sm font-medium">Category</span>
              <select
                className={adminFilterControlClass}
                value={categoryId}
                disabled={categoryOptions.isPending || categoryOptions.isError}
                onChange={(event) => {
                  setCategoryId(event.target.value);
                  setPage(1);
                }}
              >
                <option value="">
                  {categoryOptions.isPending
                    ? 'Loading categories…'
                    : categoryOptions.isError
                      ? 'Categories unavailable'
                      : 'All categories'}
                </option>
                {categoryOptions.data?.map((category) => (
                  <option key={category.id} value={category.id}>
                    {category.name}
                  </option>
                ))}
              </select>
            </label>
          ) : null}
          <label>
            <span className="mb-1.5 block text-sm font-medium">Status</span>
            <select
              className={adminFilterControlClass}
              value={status}
              onChange={(event) => {
                setStatus(event.target.value);
                setPage(1);
              }}
            >
              <option value="">All statuses</option>
              <option value="true">
                {resource === 'products' ? 'Public' : 'Active'}
              </option>
              {resource === 'products' && (
                <option value="in-house">In-house</option>
              )}
              <option value="false">
                {resource === 'products' ? 'Unpublished' : 'Inactive'}
              </option>
            </select>
          </label>
          <label>
            <span className="mb-1.5 block text-sm font-medium">Sort by</span>
            <select
              className={adminFilterControlClass}
              value={sort}
              onChange={(event) => {
                setSort(event.target.value);
                setPage(1);
              }}
            >
              <option value="">Default order</option>
              <option value="name:asc">Name A–Z</option>
              <option value="name:desc">Name Z–A</option>
              <option value="createdAt:desc">Recently added</option>
              <option value="updatedAt:desc">Recently updated</option>
            </select>
          </label>
        </AdminFilterBar>
        {query.data ? (
          <p className="text-sm text-muted-foreground" aria-live="polite">
            {query.data.meta.total} matching {resource}
          </p>
        ) : null}
      </div>
      {query.isLoading ? (
        <div className="rounded-xl border border-border p-8 text-muted-foreground">
          Loading {resource}…
        </div>
      ) : query.isError ? (
        <div className="rounded-xl border border-border p-8" role="alert">
          Unable to load {resource}.{' '}
          <button onClick={() => query.refetch()} type="button">
            Retry
          </button>
        </div>
      ) : table.getRowModel().rows.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border p-10 text-center text-muted-foreground">
          <p>No {resource} match this view.</p>
          {hasFilters ? (
            <button
              className="mt-3 rounded-md px-3 py-2 font-semibold text-primary underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              onClick={resetFilters}
              type="button"
            >
              Reset filters
            </button>
          ) : null}
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-border">
          <table className="w-full min-w-[680px] text-left text-sm">
            <thead className="bg-muted">
              {table.getHeaderGroups().map((group) => (
                <tr key={group.id}>
                  {group.headers.map((header) => (
                    <th className="px-4 py-3" key={header.id}>
                      {flexRender(
                        header.column.columnDef.header,
                        header.getContext(),
                      )}
                    </th>
                  ))}
                </tr>
              ))}
            </thead>
            <tbody>
              {table.getRowModel().rows.map((row) => (
                <tr className="border-t border-border" key={row.id}>
                  {row.getVisibleCells().map((cell) => (
                    <td className="px-4 py-3" key={cell.id}>
                      {flexRender(
                        cell.column.columnDef.cell,
                        cell.getContext(),
                      )}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <nav aria-label="Pagination" className="mt-4 flex items-center gap-3">
        <button
          className="rounded border border-border px-3 py-2 disabled:opacity-40"
          disabled={page <= 1}
          onClick={() => setPage((value) => value - 1)}
          type="button"
        >
          Previous
        </button>
        <span className="text-sm">
          Page {page} of {query.data?.meta.totalPages || 1}
        </span>
        <button
          className="rounded border border-border px-3 py-2 disabled:opacity-40"
          disabled={page >= (query.data?.meta.totalPages || 1)}
          onClick={() => setPage((value) => value + 1)}
          type="button"
        >
          Next
        </button>
      </nav>
      <AccessibleDialog
        descriptionId="catalogue-confirmation-description"
        initialFocusRef={cancelRef}
        onClose={() => {
          if (!submitting) closeConfirmation();
        }}
        open={Boolean(confirmation)}
        returnFocusRef={triggerRef}
        titleId="catalogue-confirmation-title"
      >
        {confirmation ? (
          <div className="space-y-4 p-5 sm:p-6">
            <h2
              className="text-xl font-semibold"
              id="catalogue-confirmation-title"
            >
              {confirmation.action === 'delete'
                ? resource === 'products'
                  ? confirmation.deletionMode === 'HISTORICAL_TOMBSTONE'
                    ? 'Delete product from catalogue?'
                    : 'Delete this product?'
                  : 'productCount' in confirmation.row &&
                      confirmation.row.productCount > 0
                    ? 'Delete category and products?'
                    : 'Delete this category?'
                : `Deactivate ${confirmation.row.name}?`}
            </h2>
            <div
              className="space-y-3 text-sm text-muted-foreground"
              id="catalogue-confirmation-description"
            >
              {confirmation.action === 'delete' ? (
                resource === 'products' ? (
                  confirmation.deletionMode === 'HISTORICAL_TOMBSTONE' ? (
                    <>
                      <p>
                        This product is used by existing historical or
                        operational records. It will be removed from the active
                        catalogue, but required history will be preserved.
                      </p>
                      <p>This action cannot be undone.</p>
                    </>
                  ) : (
                    <p>
                      This action permanently removes the product from the
                      catalogue and cannot be undone.
                    </p>
                  )
                ) : 'productCount' in confirmation.row &&
                  confirmation.row.productCount > 0 ? (
                  <>
                    <p>
                      <strong className="text-foreground">
                        {confirmation.row.name}
                      </strong>{' '}
                      contains {confirmation.row.productCount} product
                      {confirmation.row.productCount === 1 ? '' : 's'}.
                      Continuing permanently removes the category and all
                      products inside it from the active catalogue.
                    </p>
                    <p>
                      Historical rental, quote, order, inventory, fulfilment,
                      and return records will remain preserved. This action
                      cannot be undone.
                    </p>
                  </>
                ) : (
                  <p>
                    This action permanently removes the category and cannot be
                    undone.
                  </p>
                )
              ) : (
                <p>
                  Deactivation hides this record without permanently deleting
                  it.
                </p>
              )}
            </div>
            {mutationError ? (
              <p
                className="rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive"
                role="alert"
              >
                {mutationError}
              </p>
            ) : null}
            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <button
                className="rounded-lg border border-border px-4 py-2"
                disabled={submitting}
                onClick={closeConfirmation}
                ref={cancelRef}
                type="button"
              >
                Cancel
              </button>
              <button
                className={
                  confirmation.action === 'delete'
                    ? 'rounded-lg bg-destructive px-4 py-2 font-semibold text-destructive-foreground disabled:opacity-50'
                    : 'rounded-lg bg-primary px-4 py-2 font-semibold text-primary-foreground disabled:opacity-50'
                }
                disabled={submitting}
                onClick={() => void confirmMutation()}
                type="button"
              >
                {submitting
                  ? 'Working…'
                  : confirmation.action === 'delete'
                    ? 'productCount' in confirmation.row &&
                      confirmation.row.productCount > 0
                      ? 'Delete category and products'
                      : resource === 'products'
                        ? 'Delete product'
                        : 'Delete category'
                    : 'Deactivate'}
              </button>
            </div>
          </div>
        ) : null}
      </AccessibleDialog>
    </div>
  );
}

export function CatalogueList(props: {
  canCreate: boolean;
  canDelete: boolean;
  canUpdate: boolean;
  canViewCategories?: boolean;
  resource: 'categories' | 'products';
  title: string;
}) {
  return (
    <>
      <div className="mb-6 flex items-center justify-between">
        <div>
          <p className="text-sm font-semibold uppercase tracking-wider text-primary">
            Catalogue management
          </p>
          <h1 className="text-3xl font-semibold">{props.title}</h1>
        </div>
        {props.canCreate ? (
          <Link
            className="rounded-lg bg-primary px-4 py-2 font-semibold text-white"
            href={`/${props.resource}/new`}
          >
            Create {props.resource === 'products' ? 'product' : 'category'}
          </Link>
        ) : null}
      </div>
      <TableView {...props} />
    </>
  );
}
