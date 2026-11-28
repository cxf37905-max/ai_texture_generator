'use client';

import { UserDetailViewer } from '@/components/admin/user-detail-viewer';
import { DataTableAdvancedToolbar } from '@/components/data-table/data-table-advanced-toolbar';
import { DataTableColumnHeader } from '@/components/data-table/data-table-column-header';
import { DataTableFacetedFilter } from '@/components/data-table/data-table-faceted-filter';
import { DataTablePagination } from '@/components/data-table/data-table-pagination';
import { Input } from '@/components/ui/input';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import type { AdminUser as User } from '@/payment/admin/user-types';
import { UserOrderCell } from './user-order-cells';
import { formatDate } from '@/lib/formatter';
import { cn } from '@/lib/utils';
import {
  type ColumnDef,
  type ColumnFiltersState,
  type SortingState,
  type VisibilityState,
  flexRender,
  getCoreRowModel,
  getFilteredRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  useReactTable,
} from '@tanstack/react-table';
import { MailCheckIcon, MailQuestionIcon, XIcon } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useMemo, useState } from 'react';
import { toast } from 'sonner';
import { Badge } from '../ui/badge';
import { Skeleton } from '../ui/skeleton';

function TableRowSkeleton({ columns }: { columns: number }) {
  return (
    <TableRow className="h-14">
      {Array.from({ length: columns }).map((_, index) => {
        if (index === 0) {
          // First column: Name column with avatar + text structure
          return (
            <TableCell key={index} className="py-3">
              <div className="flex items-center gap-2">
                <Skeleton className="size-8 rounded-full shrink-0 bg-muted" />
                <Skeleton className="h-4 w-20" />
              </div>
            </TableCell>
          );
        }
        if (index === 1) {
          // Second column: Email column with icon + badge structure
          return (
            <TableCell key={index} className="py-3">
              <div className="flex items-center gap-2">
                <Skeleton className="h-6 w-32" />
              </div>
            </TableCell>
          );
        }
        if (index === 2 || index === 5) {
          // Role and Status columns: Badge structure
          return (
            <TableCell key={index} className="py-3">
              <div className="flex items-center gap-2">
                <Skeleton className="h-6 w-16" />
              </div>
            </TableCell>
          );
        }
        // Other columns: Regular text content
        return (
          <TableCell key={index} className="py-3">
            <div className="flex items-center gap-2">
              <Skeleton className="h-4 w-24" />
            </div>
          </TableCell>
        );
      })}
    </TableRow>
  );
}

interface UsersTableProps {
  data: User[];
  total: number;
  pageIndex: number;
  pageSize: number;
  search: string;
  sorting: SortingState;
  filters?: ColumnFiltersState;
  loading?: boolean;
  onSearch: (search: string) => void;
  onPageChange: (page: number) => void;
  onPageSizeChange: (size: number) => void;
  onSortingChange?: (sorting: SortingState) => void;
  onFiltersChange?: (filters: ColumnFiltersState) => void;
}

/**
 * https://www.diceui.com/docs/components/data-table
 */
export function UsersTable({
  data,
  total,
  pageIndex,
  pageSize,
  search,
  sorting,
  filters,
  loading,
  onSearch,
  onPageChange,
  onPageSizeChange,
  onSortingChange,
  onFiltersChange,
}: UsersTableProps) {
  const t = useTranslations('Dashboard.admin.users');
  const [selectedPayments, setSelectedPayments] = useState<
    Record<string, string>
  >({});
  const [columnVisibility, setColumnVisibility] = useState<VisibilityState>({});

  const roleFilterOptions = useMemo(
    () => [
      { label: t('admin'), value: 'admin' },
      { label: t('user'), value: 'user' },
    ],
    [t]
  );

  const statusFilterOptions = useMemo(
    () =>
      (
        [
          'none',
          'active',
          'canceling',
          'trialing',
          'canceled',
          'expired',
          'past_due',
          'on_hold',
          'paused',
          'failed',
          'incomplete',
          'incomplete_expired',
          'unpaid',
        ] as const
      ).map((status) => ({
        label: t(`subscriptionStatus.${status}`),
        value: status,
      })),
    [t]
  );

  // Table columns definition
  const columns: ColumnDef<User>[] = useMemo(
    () => [
      {
        id: 'name',
        accessorKey: 'name',
        header: ({ column }) => (
          <DataTableColumnHeader column={column} label={t('columns.name')} />
        ),
        cell: ({ row }) => {
          const user = row.original;
          return <UserDetailViewer user={user} />;
        },
        meta: {
          label: t('columns.name'),
        },
        minSize: 120,
        size: 140,
      },
      {
        id: 'email',
        accessorKey: 'email',
        header: ({ column }) => (
          <DataTableColumnHeader column={column} label={t('columns.email')} />
        ),
        cell: ({ row }) => {
          const user = row.original;
          return (
            <div className="flex items-center gap-2">
              <Badge
                variant="outline"
                className="text-sm border-transparent px-1.5 py-2 hover:cursor-pointer hover:underline hover:underline-offset-4"
                onClick={() => {
                  navigator.clipboard.writeText(user.email);
                  toast.success(t('emailCopied'));
                }}
              >
                {user.emailVerified ? (
                  <MailCheckIcon className="stroke-green-500 dark:stroke-green-400" />
                ) : (
                  <MailQuestionIcon className="stroke-red-500 dark:stroke-red-400" />
                )}
                {user.email}
              </Badge>
            </div>
          );
        },
        meta: {
          label: t('columns.email'),
        },
        minSize: 180,
        size: 200,
      },
      {
        id: 'role',
        accessorKey: 'role',
        header: ({ column }) => (
          <DataTableColumnHeader column={column} label={t('columns.role')} />
        ),
        cell: ({ row }) => {
          const user = row.original;
          const role = user.role || 'user';
          return (
            <div className="flex items-center gap-2">
              <Badge
                variant="outline"
                className={cn(
                  'px-1.5 border-transparent',
                  role === 'admin'
                    ? 'bg-blue-100 text-blue-700 dark:bg-blue-500/20 dark:text-blue-400'
                    : 'bg-secondary text-secondary-foreground'
                )}
              >
                {role === 'admin' ? t('admin') : t('user')}
              </Badge>
            </div>
          );
        },
        meta: {
          label: t('columns.role'),
        },
        minSize: 100,
        size: 120,
      },
      {
        id: 'createdAt',
        accessorKey: 'createdAt',
        header: ({ column }) => (
          <DataTableColumnHeader
            column={column}
            label={t('columns.createdAt')}
          />
        ),
        cell: ({ row }) => {
          const user = row.original;
          return (
            <div className="flex items-center gap-2">
              {formatDate(user.createdAt)}
            </div>
          );
        },
        meta: {
          label: t('columns.createdAt'),
        },
        minSize: 140,
        size: 160,
      },
      {
        id: 'status',
        accessorKey: 'subscriptionStatus',
        enableSorting: false,
        header: ({ column }) => (
          <DataTableColumnHeader
            column={column}
            label={t('columns.subscriptionStatus')}
          />
        ),
        cell: ({ row }) => {
          const status = row.original.subscriptionStatus;
          return (
            <Badge
              variant="outline"
              className={cn(
                'px-1.5 border-transparent',
                status === 'active' || status === 'trialing'
                  ? 'bg-green-100 text-green-700 dark:bg-green-500/20 dark:text-green-400'
                  : 'bg-secondary text-secondary-foreground'
              )}
            >
              {statusFilterOptions.find((option) => option.value === status)
                ?.label ?? status}
            </Badge>
          );
        },
        meta: { label: t('columns.subscriptionStatus') },
      },
      {
        id: 'payment',
        enableSorting: false,
        header: ({ column }) => (
          <DataTableColumnHeader column={column} label={t('columns.payment')} />
        ),
        cell: ({ row }) => (
          <UserOrderCell
            column="payment"
            userId={row.original.id}
            availableCredits={row.original.availableCredits}
            paymentId={selectedPayments[row.original.id]}
            onSelectPayment={(paymentId) =>
              setSelectedPayments((current) => ({
                ...current,
                [row.original.id]: paymentId,
              }))
            }
          />
        ),
        meta: { label: t('columns.payment') },
      },
      {
        id: 'availableCredits',
        accessorKey: 'availableCredits',
        header: ({ column }) => (
          <DataTableColumnHeader
            column={column}
            label={t('columns.availableCredits')}
          />
        ),
        cell: ({ row }) => (
          <UserOrderCell
            column="credits"
            userId={row.original.id}
            availableCredits={row.original.availableCredits}
            paymentId={selectedPayments[row.original.id]}
            onSelectPayment={(paymentId) =>
              setSelectedPayments((current) => ({
                ...current,
                [row.original.id]: paymentId,
              }))
            }
          />
        ),
        meta: { label: t('columns.availableCredits') },
      },
      {
        id: 'refund',
        enableSorting: false,
        header: ({ column }) => (
          <DataTableColumnHeader column={column} label={t('columns.refund')} />
        ),
        cell: ({ row }) => (
          <UserOrderCell
            column="refund"
            userId={row.original.id}
            availableCredits={row.original.availableCredits}
            paymentId={selectedPayments[row.original.id]}
            onSelectPayment={(paymentId) =>
              setSelectedPayments((current) => ({
                ...current,
                [row.original.id]: paymentId,
              }))
            }
          />
        ),
        meta: { label: t('columns.refund') },
      },
    ],
    [t, selectedPayments, statusFilterOptions]
  );

  const table = useReactTable({
    data,
    columns,
    getRowId: (row) => row.id,
    pageCount: Math.ceil(total / pageSize),
    state: {
      sorting,
      columnFilters: filters ?? [],
      columnVisibility,
      pagination: { pageIndex, pageSize },
    },
    onSortingChange: (updater) => {
      const next = typeof updater === 'function' ? updater(sorting) : updater;
      onSortingChange?.(next);
    },
    onColumnFiltersChange: (updater) => {
      const next =
        typeof updater === 'function' ? updater(filters ?? []) : updater;
      onFiltersChange?.(next);
      onPageChange(0);
    },
    onColumnVisibilityChange: setColumnVisibility,
    onPaginationChange: (updater) => {
      const next =
        typeof updater === 'function'
          ? updater({ pageIndex, pageSize })
          : updater;
      if (next.pageSize !== pageSize) {
        onPageSizeChange(next.pageSize);
        if (pageIndex !== 0) onPageChange(0);
      } else if (next.pageIndex !== pageIndex) {
        onPageChange(next.pageIndex);
      }
    },
    getCoreRowModel: getCoreRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    manualPagination: true,
    manualSorting: true,
    manualFiltering: true,
    enableMultiSort: false,
  });

  return (
    <div className="w-full space-y-4">
      <div className="">
        <DataTableAdvancedToolbar table={table}>
          <div className="flex flex-1 flex-wrap items-center gap-2">
            <div className="relative">
              <Input
                placeholder={t('search')}
                value={search}
                onChange={(event) => {
                  onSearch(event.target.value);
                  onPageChange(0);
                }}
                className="h-8 w-[260px] pr-8"
              />
              {search.length > 0 ? (
                <button
                  type="button"
                  aria-label={t('clearSearch')}
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground transition-colors hover:text-foreground"
                  onClick={() => {
                    onSearch('');
                    onPageChange(0);
                  }}
                >
                  <XIcon className="h-3.5 w-3.5" />
                </button>
              ) : null}
            </div>
            <DataTableFacetedFilter
              column={table.getColumn('role')}
              title={t('columns.role')}
              options={roleFilterOptions}
            />
            <DataTableFacetedFilter
              column={table.getColumn('status')}
              title={t('columns.subscriptionStatus')}
              options={statusFilterOptions}
            />
          </div>
        </DataTableAdvancedToolbar>
      </div>
      <div className="relative flex flex-col gap-4 overflow-auto">
        <div className="overflow-hidden rounded-lg border">
          <Table>
            <TableHeader className="bg-muted sticky top-0 z-10">
              {table.getHeaderGroups().map((headerGroup) => (
                <TableRow key={headerGroup.id}>
                  {headerGroup.headers.map((header) => (
                    <TableHead key={header.id}>
                      {header.isPlaceholder
                        ? null
                        : flexRender(
                            header.column.columnDef.header,
                            header.getContext()
                          )}
                    </TableHead>
                  ))}
                </TableRow>
              ))}
            </TableHeader>
            <TableBody>
              {loading ? (
                // show skeleton rows while loading
                Array.from({ length: pageSize }).map((_, index) => (
                  <TableRowSkeleton key={index} columns={columns.length} />
                ))
              ) : table.getRowModel().rows?.length ? (
                table.getRowModel().rows.map((row) => (
                  <TableRow
                    key={row.id}
                    data-state={row.getIsSelected() && 'selected'}
                    className="h-14"
                  >
                    {row.getVisibleCells().map((cell) => (
                      <TableCell key={cell.id} className="py-3">
                        {flexRender(
                          cell.column.columnDef.cell,
                          cell.getContext()
                        )}
                      </TableCell>
                    ))}
                  </TableRow>
                ))
              ) : (
                <TableRow>
                  <TableCell
                    colSpan={columns.length}
                    className="h-24 text-center"
                  >
                    {t('noResults')}
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </div>
        <DataTablePagination table={table} className="px-0" />
      </div>
    </div>
  );
}
