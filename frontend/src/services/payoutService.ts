import api from '@/lib/api';
import type { PayoutSummary, PaginatedResponse } from '@/types';

export interface PayoutTransaction {
  id: string;
  amount: number;
  currency: string;
  status: string;
  method: string;
  reference: string | null;
  created_at: string;
  completed_at: string | null;
}

export const payoutService = {
  summary: () =>
    api.get<PayoutSummary>('/admin/payouts/summary').then(r => r.data),

  transactions: (params?: Record<string, any>) =>
    api.get<PaginatedResponse<PayoutTransaction>>('/admin/payouts/transactions', { params }).then(r => r.data),

  requestPayout: (amount: number) =>
    api.post<PayoutTransaction>('/admin/payouts/request', { amount }).then(r => r.data),
};
