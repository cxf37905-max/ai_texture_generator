'use server';

import { adminActionClient } from '@/lib/safe-action';
import { listAdminOrders } from '@/payment/admin/dodo-order-query';
import { z } from 'zod';

export const getAdminOrdersAction = adminActionClient
  .inputSchema(
    z.object({
      pageIndex: z.number().int().min(0).default(0),
      userId: z.string().min(1).optional(),
    })
  )
  .action(async ({ parsedInput }) => ({
    success: true as const,
    ordersPage: await listAdminOrders(parsedInput),
  }));
