import type { User } from '@/db/types';

export type AdminUser = User & {
  subscriptionStatus: string;
  availableCredits: number;
};
