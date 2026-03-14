import api from '@/lib/api';
import type { Testimonial, PaginatedResponse } from '@/types';

export const testimonialService = {
  list: (params?: Record<string, any>) =>
    api.get<PaginatedResponse<Testimonial>>('/admin/testimonials', { params }).then(r => r.data),

  update: (id: string, data: Partial<Testimonial>) =>
    api.patch(`/admin/testimonials/${id}`, data).then(r => r.data),

  approve: (id: string) =>
    api.patch(`/admin/testimonials/${id}`, { is_approved: true }).then(r => r.data),

  reject: (id: string) =>
    api.patch(`/admin/testimonials/${id}`, { is_approved: false }).then(r => r.data),

  toggleFeatured: (id: string, featured: boolean) =>
    api.patch(`/admin/testimonials/${id}`, { is_featured: featured }).then(r => r.data),
};
