import api from '@/lib/api';
import type { Workshop, WorkshopSession, PaginatedResponse } from '@/types';

export const workshopService = {
  // Admin
  list: (params?: Record<string, any>) =>
    api.get<PaginatedResponse<Workshop>>('/admin/workshops', { params }).then(r => r.data),

  get: (id: string) =>
    api.get<Workshop & { sessions: WorkshopSession[] }>(`/admin/workshops/${id}`).then(r => r.data),

  create: (data: Partial<Workshop>) =>
    api.post('/admin/workshops', data).then(r => r.data),

  update: (id: string, data: Partial<Workshop>) =>
    api.patch(`/admin/workshops/${id}`, data).then(r => r.data),

  publish: (id: string) =>
    api.post(`/admin/workshops/${id}/publish`).then(r => r.data),

  duplicate: (id: string) =>
    api.post(`/admin/workshops/${id}/duplicate`).then(r => r.data),

  saveAsTemplate: (id: string) =>
    api.post(`/admin/workshops/${id}/template`).then(r => r.data),

  delete: (id: string) =>
    api.delete(`/admin/workshops/${id}`).then(r => r.data),

  // Public
  getBySlug: (slug: string) =>
    api.get(`/public/workshops/${slug}`).then(r => r.data),

  getSessions: (slug: string) =>
    api.get(`/public/workshops/${slug}/sessions`).then(r => r.data),

  // Sessions
  createSession: (workshopId: string, data: Partial<WorkshopSession>) =>
    api.post(`/admin/workshops/${workshopId}/sessions`, data).then(r => r.data),

  updateSession: (sessionId: string, data: Partial<WorkshopSession>) =>
    api.patch(`/admin/sessions/${sessionId}`, data).then(r => r.data),

  deleteSession: (sessionId: string) =>
    api.delete(`/admin/sessions/${sessionId}`).then(r => r.data),

  // Files
  uploadPoster: (file: File) => {
    const formData = new FormData();
    formData.append('file', file);
    return api.post('/files/upload/poster', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    }).then(r => r.data);
  },
};
