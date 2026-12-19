'use client';

import type {
  AdminInventoryMetadataResponse,
  AdminInventoryQuantityResponse,
  AdminProductResponse,
  PaginatedResponse,
} from '@mensah-rentals/types';
import { useQuery } from '@tanstack/react-query';
import { Plus, Warehouse } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import type { InventoryLifecycleFilter } from '@/lib/inventory-management';
import { AdminFilterBar, AdminSearchField } from './admin-filter-bar';
import { InventoryExportDialog } from './inventory-export-dialog';

function Quantity({ id }: { id: string }) {
  const result = useQuery<AdminInventoryQuantityResponse>({
    queryKey: ['inventory-quantity', id],
    queryFn: async () => {
      const response = await fetch(`/api/inventory/${id}/quantities`);
      if (!response.ok) throw new Error('Quantity unavailable');
      return response.json() as Promise<AdminInventoryQuantityResponse>;
    },
  });
  if (result.isLoading) return <span>Loading…</span>;
  if (!result.data)
    return <span className="text-muted-foreground">Unavailable</span>;
  return <span className="font-semibold">{result.data.totalQuantity}</span>;
}

function InventoryListBody({
  canAdjust,
  canViewQuantity,
  canExport = false,
}: {
  canAdjust: boolean;
  canViewQuantity: boolean;
  canExport?: boolean;
}) {
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [lifecycle, setLifecycle] =
    useState<InventoryLifecycleFilter>('ACTIVE');
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [showCreate, setShowCreate] = useState(false);
  const [productId, setProductId] = useState('');
  const [trackingMode, setTrackingMode] = useState<'BULK' | 'SERIALIZED'>(
    'BULK',
  );
  const [quantity, setQuantity] = useState(1);
  const [operationId, setOperationId] = useState(() => crypto.randomUUID());
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const inventory = useQuery<PaginatedResponse<AdminInventoryMetadataResponse>>(
    {
      queryKey: ['inventory', page, search, lifecycle],
      queryFn: async () => {
        const query = new URLSearchParams({
          page: String(page),
          pageSize: '20',
          lifecycle,
        });
        if (search) query.set('search', search);
        const response = await fetch(`/api/inventory?${query}`);
        if (!response.ok) throw new Error('Unable to load inventory.');
        return response.json() as Promise<
          PaginatedResponse<AdminInventoryMetadataResponse>
        >;
      },
    },
  );
  const products = useQuery<AdminProductResponse[]>({
    queryKey: ['inventory-product-options'],
    enabled: showCreate,
    queryFn: async ({ signal }) => {
      const options: AdminProductResponse[] = [];
      for (let page = 1; ; page++) {
        const response = await fetch(
          `/api/catalogue/products?page=${page}&pageSize=100`,
          { signal },
        );
        if (!response.ok) throw new Error('Unable to load products.');
        const result: PaginatedResponse<AdminProductResponse> =
          await response.json();
        options.push(...result.items);
        if (page >= result.meta.totalPages || !result.items.length)
          return options;
      }
    },
  });
  async function create() {
    if (isSubmitting) return;
    setIsSubmitting(true);
    setError(null);
    try {
      const response = await fetch('/api/inventory', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          productId,
          trackingMode,
          ...(trackingMode === 'BULK' ? { initialQuantity: quantity } : {}),
          initialState: 'RENTABLE',
          operationId,
          reason: 'Initial inventory setup',
        }),
      });
      if (!response.ok) {
        const result = (await response.json().catch(() => null)) as {
          message?: string;
        } | null;
        setError(result?.message ?? 'Unable to create inventory.');
        return;
      }
      setOperationId(crypto.randomUUID());
      setShowCreate(false);
      setProductId('');
      setNotice('Inventory record created successfully.');
      await inventory.refetch();
    } catch {
      setError(
        'Unable to create inventory. Retry to safely reuse this attempt.',
      );
    } finally {
      setIsSubmitting(false);
    }
  }
  return (
    <div className="min-w-0 max-w-full space-y-6 overflow-x-hidden">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold">Inventory</h1>
          <p className="mt-1 text-muted-foreground">
            Confidential operational inventory records.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {canExport ? (
            <InventoryExportDialog
              search={search}
              lifecycle={lifecycle}
              selectedIds={selectedIds}
            />
          ) : null}
          {canAdjust && canViewQuantity ? (
            <button
              className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 font-semibold text-primary-foreground"
              onClick={() => {
                setOperationId(crypto.randomUUID());
                setShowCreate((value) => !value);
              }}
              type="button"
            >
              <Plus className="h-4 w-4" /> Create inventory
            </button>
          ) : null}
        </div>
      </div>
      {canExport && selectedIds.length ? (
        <div className="flex flex-wrap items-center gap-3 text-sm text-muted-foreground">
          <span role="status">
            {selectedIds.length} of 200 records selected across pages
          </span>
          <button
            type="button"
            className="underline underline-offset-4"
            onClick={() => setSelectedIds([])}
          >
            Clear selection
          </button>
        </div>
      ) : null}
      {showCreate ? (
        <section className="grid gap-4 rounded-xl border border-border bg-card p-5 md:grid-cols-3">
          <label className="space-y-2">
            <span>Product</span>
            <select
              className="w-full rounded-lg border border-border bg-background px-3 py-2"
              onChange={(event) => {
                setOperationId(crypto.randomUUID());
                setProductId(event.target.value);
              }}
              value={productId}
            >
              <option value="">Select product</option>
              {products.data?.map((product) => (
                <option key={product.id} value={product.id}>
                  {product.name}
                  {product.isInHouse
                    ? ' (in-house)'
                    : !product.isActive
                      ? ' (unpublished)'
                      : ''}
                </option>
              ))}
            </select>
          </label>
          <label className="space-y-2">
            <span>Tracking</span>
            <select
              className="w-full rounded-lg border border-border bg-background px-3 py-2"
              onChange={(event) => {
                setOperationId(crypto.randomUUID());
                setTrackingMode(event.target.value as 'BULK' | 'SERIALIZED');
              }}
              value={trackingMode}
            >
              <option value="BULK">Bulk quantity</option>
              <option value="SERIALIZED">Serialized assets</option>
            </select>
          </label>
          {trackingMode === 'BULK' ? (
            <label className="space-y-2">
              <span>Initial rentable quantity</span>
              <input
                className="w-full rounded-lg border border-border bg-background px-3 py-2"
                min="1"
                onChange={(event) => {
                  setOperationId(crypto.randomUUID());
                  setQuantity(Number(event.target.value));
                }}
                type="number"
                value={quantity}
              />
            </label>
          ) : (
            <div className="text-sm text-muted-foreground">
              Assets are added individually after creation.
            </div>
          )}
          {error ? (
            <p className="text-destructive md:col-span-3">{error}</p>
          ) : null}
          <button
            className="w-fit rounded-lg bg-primary px-4 py-2 font-semibold text-primary-foreground md:col-span-3"
            disabled={!productId || isSubmitting}
            onClick={() => void create()}
            type="button"
          >
            {isSubmitting ? 'Savingâ€¦' : 'Save inventory'}
          </button>
        </section>
      ) : null}
      <AdminFilterBar
        label="Inventory filters"
        className="md:grid-cols-[minmax(0,1fr)_auto]"
        onReset={
          search || lifecycle !== 'ACTIVE'
            ? () => {
                setSearch('');
                setLifecycle('ACTIVE');
                setPage(1);
              }
            : undefined
        }
      >
        <AdminSearchField
          label="Search inventory"
          onChange={(value) => {
            setSearch(value);
            setPage(1);
          }}
          placeholder="Search products"
          value={search}
        />
        <div
          aria-label="Inventory status filter"
          className="flex flex-wrap gap-2"
          role="group"
        >
          {(['ACTIVE', 'ARCHIVED', 'ALL'] as const).map((value) => (
            <button
              aria-pressed={lifecycle === value}
              className={`min-h-11 rounded-lg border px-4 py-2 text-sm font-semibold ${
                lifecycle === value
                  ? 'border-primary bg-primary text-primary-foreground'
                  : 'border-border bg-card'
              }`}
              key={value}
              onClick={() => {
                setLifecycle(value);
                setPage(1);
              }}
              type="button"
            >
              {value === 'ALL'
                ? 'All inventory'
                : value === 'ACTIVE'
                  ? 'Active'
                  : 'Archived'}
            </button>
          ))}
        </div>
      </AdminFilterBar>
      <div
        aria-live="polite"
        className="min-h-6 text-sm text-emerald-700 dark:text-emerald-300"
        role="status"
      >
        {notice}
      </div>
      {inventory.isLoading ? (
        <div className="rounded-xl border p-8">Loading inventory…</div>
      ) : null}
      {inventory.isError ? (
        <div
          className="rounded-xl border border-destructive/40 p-5"
          role="alert"
        >
          Unable to load inventory.{' '}
          <button
            className="font-semibold underline"
            onClick={() => inventory.refetch()}
            type="button"
          >
            Retry
          </button>
        </div>
      ) : null}
      {inventory.data?.items.length === 0 ? (
        <div className="rounded-xl border border-dashed p-10 text-center">
          <Warehouse className="mx-auto h-8 w-8" />
          <p className="mt-3">No inventory records yet.</p>
        </div>
      ) : null}
      {inventory.data?.items.length ? (
        <div className="w-full min-w-0 max-w-full overflow-x-auto rounded-xl border border-border bg-card [contain:inline-size]">
          <table className="w-full min-w-[700px] text-left">
            <thead className="bg-muted/60">
              <tr>
                {canExport ? (
                  <th className="p-4" scope="col">
                    Select
                  </th>
                ) : null}
                <th className="p-4">Product</th>
                <th className="p-4">Tracking</th>
                {canViewQuantity ? <th className="p-4">Total</th> : null}
                <th className="p-4">Status</th>
                <th className="p-4">Updated</th>
                <th className="relative p-4">
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {inventory.data.items.map((item) => (
                <tr className="border-t border-border" key={item.id}>
                  {canExport ? (
                    <td className="p-4">
                      <input
                        type="checkbox"
                        className="size-4 accent-primary"
                        aria-label={`Select ${item.product.name} for export`}
                        checked={selectedIds.includes(item.id)}
                        disabled={
                          selectedIds.length >= 200 &&
                          !selectedIds.includes(item.id)
                        }
                        onChange={(event) => {
                          const checked = event.target.checked;
                          setSelectedIds((current) =>
                            checked
                              ? current.length < 200 &&
                                !current.includes(item.id)
                                ? [...current, item.id]
                                : current
                              : current.filter((id) => id !== item.id),
                          );
                        }}
                      />
                    </td>
                  ) : null}
                  <td className="p-4 font-medium">{item.product.name}</td>
                  <td className="p-4">{item.trackingMode}</td>
                  {canViewQuantity ? (
                    <td className="p-4">
                      <Quantity id={item.id} />
                    </td>
                  ) : null}
                  <td className="p-4">
                    <span
                      className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${
                        item.isActive
                          ? 'bg-emerald-500/15 text-foreground'
                          : 'bg-muted text-muted-foreground'
                      }`}
                    >
                      {item.isActive ? 'Active' : 'Archived'}
                    </span>
                  </td>
                  <td className="p-4">
                    {new Date(item.updatedAt).toLocaleDateString()}
                  </td>
                  <td className="p-4 text-right">
                    <div className="flex flex-wrap justify-end gap-x-3 gap-y-2 text-sm">
                      <Link
                        className="text-primary underline"
                        href={`/inventory/${item.id}`}
                      >
                        View
                      </Link>
                      {canAdjust ? (
                        <>
                          <Link
                            className="text-primary underline"
                            href={`/inventory/${item.id}?action=edit#inventory-actions`}
                          >
                            Edit
                          </Link>
                          {item.isActive && item.trackingMode === 'BULK' ? (
                            <Link
                              className="text-primary underline"
                              href={`/inventory/${item.id}?action=add#inventory-actions`}
                            >
                              Add stock
                            </Link>
                          ) : null}
                          <Link
                            className="text-destructive underline"
                            href={`/inventory/${item.id}?action=lifecycle#inventory-actions`}
                          >
                            {item.isActive
                              ? 'Delete / Archive'
                              : 'Manage lifecycle'}
                          </Link>
                        </>
                      ) : null}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
      {inventory.data && inventory.data.meta.totalPages > 1 ? (
        <div className="flex gap-2">
          <button
            className="rounded border px-3 py-2"
            disabled={page <= 1}
            onClick={() => setPage((value) => value - 1)}
          >
            Previous
          </button>
          <button
            className="rounded border px-3 py-2"
            disabled={page >= inventory.data.meta.totalPages}
            onClick={() => setPage((value) => value + 1)}
          >
            Next
          </button>
        </div>
      ) : null}
    </div>
  );
}

export function InventoryList(props: {
  canAdjust: boolean;
  canViewQuantity: boolean;
  canExport?: boolean;
}) {
  return <InventoryListBody {...props} />;
}
