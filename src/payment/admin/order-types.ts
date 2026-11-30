export interface AdminOrder {
  paymentId: string;
  userId: string | null;
  customerName: string;
  customerEmail: string;
  createdAt: string;
  currency: string;
  amount: number;
  refundedAmount: number;
  fullRefundAmount: number;
  partialRefundAmount: number;
  grantedCredits: number;
  purchasedCredits: number;
  consumedCredits: number;
  remainingCredits: number;
  usedOrExpiredCredits: number;
  reclaimedCredits: number;
  subscriptionStatus: string | null;
  refundStatus: 'none' | 'partial' | 'full' | 'processing';
  refundDisabledReason: string | null;
  error: string | null;
}

export interface AdminOrdersPage {
  orders: AdminOrder[];
  pageIndex: number;
  hasMore: boolean;
  customerName: string | null;
  testMode: boolean;
}

export type AdminRefundMode = 'full' | 'remaining';
