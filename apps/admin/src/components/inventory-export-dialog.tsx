'use client';

import type {
  AdminCategoryResponse,
  PaginatedResponse,
} from '@mensah-rentals/types';
import { useQuery } from '@tanstack/react-query';
import { Download } from 'lucide-react';
import { useRef, useState } from 'react';
import type { InventoryLifecycleFilter } from '@/lib/inventory-management';
import { useAdminNotifications } from './admin-notifications';

type Scope = 'active' | 'filtered' | 'selected' | 'category';
type ExportFormat = 'csv' | 'pdf' | 'xlsx';
const exportMime: Record<ExportFormat, string> = {
  csv: 'text/csv',
  pdf: 'application/pdf',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
};
type Tracking = '' | 'BULK' | 'SERIALIZED';
const field = 'rounded-lg border border-border bg-background px-3 py-2';

async function postExport(
  path: '' | '/preview',
  payload: object,
  signal?: AbortSignal,
) {
  const response = await fetch(`/api/inventory/exports${path}`, {
    method: 'POST',
    cache: 'no-store',
    signal,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!response.ok)
    throw new Error(
      response.status === 403
        ? 'You no longer have permission to export inventory.'
        : response.status === 429
          ? 'Too many export requests. Wait a moment and try again.'
          : 'Unable to prepare this inventory export.',
    );
  return response;
}

export function InventoryExportDialog({
  search,
  lifecycle,
  selectedIds,
}: {
  search: string;
  lifecycle: InventoryLifecycleFilter;
  selectedIds: string[];
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const running = useRef(false);
  const { notify } = useAdminNotifications();
  const [open, setOpen] = useState(false);
  const [scope, setScope] = useState<Scope>('active');
  const [format, setFormat] = useState<ExportFormat>('csv');
  const [trackingMode, setTrackingMode] = useState<Tracking>('');
  const [includeAssets, setIncludeAssets] = useState(false);
  const [archive, setArchive] = useState<InventoryLifecycleFilter>('ACTIVE');
  const [categoryId, setCategoryId] = useState('');
  const [categoryPage, setCategoryPage] = useState(1);
  const [downloading, setDownloading] = useState(false);
  const [error, setError] = useState('');

  const categories = useQuery<PaginatedResponse<AdminCategoryResponse>>({
    queryKey: ['inventory-export-categories', categoryPage],
    enabled: open && scope === 'category',
    queryFn: async ({ signal }) => {
      const response = await fetch(
        `/api/catalogue/categories?page=${categoryPage}&pageSize=100&sortBy=name`,
        { signal, cache: 'no-store' },
      );
      if (!response.ok) throw new Error('Categories could not be loaded.');
      return response.json();
    },
  });
  const payload = {
    format,
    lifecycle:
      scope === 'active'
        ? 'ACTIVE'
        : scope === 'filtered'
          ? lifecycle
          : archive,
    ...(trackingMode ? { trackingMode } : {}),
    ...(scope === 'category' ? { categoryId } : {}),
    ...(scope === 'selected' ? { selectedIds } : {}),
    ...(scope === 'filtered' && search.trim() ? { search: search.trim() } : {}),
    ...(format === 'xlsx' && trackingMode !== 'BULK' && includeAssets
      ? { includeSerializedAssets: true }
      : {}),
  };
  const valid =
    (scope !== 'category' || Boolean(categoryId)) &&
    (scope !== 'selected' || selectedIds.length > 0);
  const preview = useQuery<{
    count: number;
    limit: number;
    assetCount?: number;
    assetLimit?: number;
  }>({
    queryKey: ['inventory-export-preview', payload],
    enabled: open && valid,
    retry: false,
    staleTime: 0,
    gcTime: 0,
    queryFn: async ({ signal }) =>
      (await postExport('/preview', payload, signal)).json(),
  });
  const canDownload =
    valid &&
    !preview.isFetching &&
    !!preview.data &&
    preview.data.count > 0 &&
    preview.data.count <= preview.data.limit &&
    (preview.data.assetCount ?? 0) <= (preview.data.assetLimit ?? 0);

  async function download() {
    if (!canDownload || running.current) return;
    running.current = true;
    setDownloading(true);
    setError('');
    try {
      const response = await postExport('', payload);
      const file = await response.blob();
      if (file.type.split(';')[0] !== exportMime[format])
        throw new Error('The export returned an unexpected file format.');
      const url = URL.createObjectURL(file);
      const link = document.createElement('a');
      link.href = url;
      link.download = `mensah-inventory.${format}`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      dialog.current?.close();
      notify('success', 'Inventory export download started.');
    } catch (cause) {
      const message =
        cause instanceof Error ? cause.message : 'Inventory export failed.';
      setError(message);
      notify('error', message);
    } finally {
      running.current = false;
      setDownloading(false);
    }
  }

  return (
    <>
      <button
        type="button"
        className="inline-flex items-center gap-2 rounded-lg border border-border bg-background px-4 py-2 font-semibold"
        onClick={() => {
          setError('');
          setOpen(true);
          dialog.current?.showModal();
        }}
      >
        <Download aria-hidden="true" size={16} /> Export inventory
      </button>
      <dialog
        ref={dialog}
        aria-labelledby="inventory-export-title"
        onClose={() => setOpen(false)}
        onCancel={(event) => {
          if (downloading) event.preventDefault();
        }}
        className="fixed inset-0 m-auto max-h-[90dvh] w-[calc(100vw_-_2rem)] max-w-lg overflow-auto rounded-xl border border-border bg-card p-5 text-card-foreground shadow-xl backdrop:bg-black/60"
      >
        <h2 id="inventory-export-title" className="text-xl font-semibold">
          Export inventory
        </h2>
        <p className="mb-5 mt-2 text-sm text-muted-foreground">
          Downloads confidential physical counts and separate reservation
          commitments.
        </p>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="grid gap-1.5 text-sm">
            Scope
            <select
              className={field}
              value={scope}
              disabled={downloading}
              onChange={(event) => {
                setScope(event.target.value as Scope);
                setError('');
              }}
            >
              <option value="active">All active inventory</option>
              <option value="filtered">Current filters, all pages</option>
              <option value="selected">
                Selected records ({selectedIds.length})
              </option>
              <option value="category">Specific category</option>
            </select>
          </label>
          <label className="grid gap-1.5 text-sm">
            Format
            <select
              className={field}
              value={format}
              disabled={downloading}
              onChange={(event) =>
                setFormat(event.target.value as ExportFormat)
              }
            >
              <option value="csv">CSV (.csv)</option>
              <option value="pdf">PDF (.pdf)</option>
              <option value="xlsx">Excel (.xlsx)</option>
            </select>
          </label>
          <label className="grid gap-1.5 text-sm">
            Tracking type
            <select
              className={field}
              value={trackingMode}
              disabled={downloading}
              onChange={(event) =>
                setTrackingMode(event.target.value as Tracking)
              }
            >
              <option value="">All tracking types</option>
              <option value="BULK">Bulk</option>
              <option value="SERIALIZED">Serialized</option>
            </select>
          </label>
          {scope === 'category' || scope === 'selected' ? (
            <label className="grid gap-1.5 text-sm">
              Inventory status
              <select
                className={field}
                value={archive}
                disabled={downloading}
                onChange={(event) =>
                  setArchive(event.target.value as InventoryLifecycleFilter)
                }
              >
                <option value="ACTIVE">Active only</option>
                <option value="ARCHIVED">Archived only</option>
                <option value="ALL">Include archived</option>
              </select>
            </label>
          ) : null}
        </div>
        {format === 'xlsx' && trackingMode !== 'BULK' ? (
          <label className="mt-4 flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              className="size-4 accent-primary"
              checked={includeAssets}
              onChange={(event) => setIncludeAssets(event.target.checked)}
              disabled={downloading}
            />{' '}
            Include a serialized asset details worksheet
          </label>
        ) : null}
        {scope === 'filtered' ? (
          <p className="mt-3 text-sm text-muted-foreground">
            Status:{' '}
            {lifecycle === 'ALL'
              ? 'including archived'
              : lifecycle.toLowerCase()}
            .{' '}
            {search.trim() ? 'Current search is applied.' : 'No search filter.'}
          </p>
        ) : null}
        {scope === 'category' ? (
          <div className="mt-4 space-y-2">
            <label className="grid gap-1.5 text-sm">
              Category
              <select
                className={field}
                value={categoryId}
                disabled={downloading || categories.isPending}
                onChange={(event) => setCategoryId(event.target.value)}
              >
                <option value="">Choose a category</option>
                {categories.data?.items.map((category) => (
                  <option key={category.id} value={category.id}>
                    {category.name}
                  </option>
                ))}
              </select>
            </label>
            {categories.isError ? (
              <p role="alert" className="text-sm">
                Categories could not be loaded.
              </p>
            ) : null}
            {(categories.data?.meta.totalPages ?? 0) > 1 || categoryPage > 1 ? (
              <div className="flex gap-3 text-sm">
                <button
                  type="button"
                  className="underline disabled:no-underline"
                  disabled={categoryPage <= 1 || downloading}
                  onClick={() => {
                    setCategoryId('');
                    setCategoryPage(categoryPage - 1);
                  }}
                >
                  Previous categories
                </button>
                <button
                  type="button"
                  className="underline disabled:no-underline"
                  disabled={
                    categoryPage >=
                      (categories.data?.meta.totalPages ?? categoryPage) ||
                    downloading
                  }
                  onClick={() => {
                    setCategoryId('');
                    setCategoryPage(categoryPage + 1);
                  }}
                >
                  Next categories
                </button>
              </div>
            ) : null}
          </div>
        ) : null}
        <p className="my-4 min-h-5 text-sm text-muted-foreground" role="status">
          {!valid
            ? scope === 'selected'
              ? 'Select inventory rows before exporting.'
              : 'Choose a category to preview the export.'
            : preview.isFetching
              ? 'Counting matching inventory…'
              : preview.isError
                ? preview.error.message
                : preview.data
                  ? `${preview.data.count} matching ${preview.data.count === 1 ? 'record' : 'records'}${preview.data.count > preview.data.limit ? `; narrow your selection to ${preview.data.limit} or fewer.` : '.'}`
                  : ''}
        </p>
        {preview.data?.assetCount !== undefined &&
        preview.data.assetLimit !== undefined ? (
          <p className="my-2 text-sm text-muted-foreground" role="status">
            {preview.data.assetCount} serialized assets
            {preview.data.assetCount > preview.data.assetLimit
              ? `; narrow the scope to ${preview.data.assetLimit} or fewer to include the detail worksheet.`
              : '.'}
          </p>
        ) : null}
        {error ? (
          <p role="alert" className="mb-4 text-sm text-destructive">
            {error}
          </p>
        ) : null}
        <div className="flex flex-wrap justify-end gap-3">
          <button
            type="button"
            className={field}
            disabled={downloading}
            onClick={() => dialog.current?.close()}
          >
            Close
          </button>
          <button
            type="button"
            className="rounded-lg bg-primary px-4 py-2 font-semibold text-primary-foreground disabled:opacity-50"
            disabled={!canDownload || downloading}
            onClick={download}
          >
            {downloading
              ? 'Preparing export…'
              : `Download ${format.toUpperCase()}`}
          </button>
        </div>
      </dialog>
    </>
  );
}
