import api from '@/lib/api';
import type { Booking, PaginatedResponse } from '@/types';

export const bookingService = {
  // Admin
  list: (params?: Record<string, any>) =>
    api.get<PaginatedResponse<Booking>>('/admin/bookings', { params }).then(r => r.data),

  get: (id: string) =>
    api.get<Booking>(`/admin/bookings/${id}`).then(r => r.data),

  update: (id: string, data: Partial<Booking>) =>
    api.patch(`/admin/bookings/${id}`, data).then(r => r.data),

  markAttendance: (id: string, status: string) =>
    api.post(`/admin/bookings/${id}/attendance`, { status }).then(r => r.data),

  refund: (id: string) =>
    api.post(`/admin/bookings/${id}/refund`).then(r => r.data),

  resendEmail: (id: string) =>
    api.post(`/admin/bookings/${id}/resend-email`).then(r => r.data),

  export: (workshopId?: string) =>
    api.get('/admin/bookings/export', {
      params: workshopId ? { workshop_id: workshopId } : {},
      responseType: 'blob',
    }).then(r => {
      const url = window.URL.createObjectURL(new Blob([r.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', 'bookings.csv');
      document.body.appendChild(link);
      link.click();
      link.remove();
    }),

  // Public
  initiate: (data: any) =>
    api.post('/bookings/initiate', data).then(r => r.data),

  confirm: (data: any) =>
    api.post('/bookings/confirm', data).then(r => r.data),
};
