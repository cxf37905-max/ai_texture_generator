'use server';

import { adminActionClient } from '@/lib/safe-action';
import { refundAdminOrder } from '@/payment/admin/dodo-order-refund';
import { z } from 'zod';

export const refundAdminOrderAction = adminActionClient
  .inputSchema(
    z.object({
      paymentId: z.string().min(1),
      mode: z.enum(['full', 'remaining']),
      expectedAmount: z.number().int().positive(),
      expectedRemainingCredits: z.number().int().nonnegative(),
    })
  )
  .action(async ({ parsedInput, ctx }) => ({
    success: true as const,
    refund: await refundAdminOrder({
      ...parsedInput,
      adminUserId: ctx.user.id,
    }),
  }));
