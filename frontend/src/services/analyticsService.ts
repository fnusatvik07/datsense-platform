import api from '@/lib/api';
import type { AnalyticsOverview, PayoutSummary } from '@/types';

export const analyticsService = {
  overview: () =>
    api.get<AnalyticsOverview>('/admin/analytics/overview').then(r => r.data),

  revenue: () =>
    api.get('/admin/analytics/revenue').then(r => r.data),

  bookingTrends: (days = 30) =>
    api.get('/admin/analytics/bookings', { params: { days } }).then(r => r.data),

  workshops: () =>
    api.get('/admin/analytics/workshops').then(r => r.data),

  payoutSummary: () =>
    api.get<PayoutSummary>('/admin/payouts/summary').then(r => r.data),

  payoutTransactions: (params?: Record<string, any>) =>
    api.get('/admin/payouts/transactions', { params }).then(r => r.data),
};
