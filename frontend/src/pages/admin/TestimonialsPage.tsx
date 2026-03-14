import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Star, CheckCircle, XCircle, Award } from 'lucide-react';
import PageHeader from '@/components/shared/PageHeader';
import DataTable from '@/components/shared/DataTable';
import { testimonialService } from '@/services/testimonialService';
import type { Testimonial } from '@/types';

function StarRating({ rating }: { rating: number | null }) {
  if (rating === null) return <span className="text-sm text-gray-400">No rating</span>;
  return (
    <div className="flex items-center gap-0.5">
      {[1, 2, 3, 4, 5].map((i) => (
        <Star
          key={i}
          size={14}
          className={i <= rating ? 'fill-yellow-400 text-yellow-400' : 'text-gray-300'}
        />
      ))}
    </div>
  );
}

export default function TestimonialsPage() {
  const queryClient = useQueryClient();
  const [page, setPage] = useState(1);

  const { data, isLoading } = useQuery({
    queryKey: ['testimonials', page],
    queryFn: () => testimonialService.list({ page, page_size: 20 }),
  });

  const approveMutation = useMutation({
    mutationFn: (id: string) => testimonialService.approve(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['testimonials'] }),
  });

  const rejectMutation = useMutation({
    mutationFn: (id: string) => testimonialService.reject(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['testimonials'] }),
  });

  const featureMutation = useMutation({
    mutationFn: ({ id, featured }: { id: string; featured: boolean }) =>
      testimonialService.toggleFeatured(id, featured),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['testimonials'] }),
  });

  const columns = [
    {
      key: 'attendee_name',
      header: 'Attendee',
      render: (t: Testimonial) => (
        <span className="text-sm font-medium text-gray-900">{t.attendee_name ?? '-'}</span>
      ),
    },
    {
      key: 'rating',
      header: 'Rating',
      render: (t: Testimonial) => <StarRating rating={t.rating} />,
    },
    {
      key: 'content',
      header: 'Content',
      render: (t: Testimonial) => (
        <p className="text-sm text-gray-700 max-w-xs truncate" title={t.content}>
          {t.content}
        </p>
      ),
    },
    {
      key: 'is_approved',
      header: 'Approved',
      render: (t: Testimonial) => (
        <button
          onClick={() => {
            if (t.is_approved) {
              rejectMutation.mutate(t.id);
            } else {
              approveMutation.mutate(t.id);
            }
          }}
          className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium transition-colors ${
            t.is_approved
              ? 'bg-green-100 text-green-700 hover:bg-green-200'
              : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
          }`}
        >
          {t.is_approved ? <CheckCircle size={12} /> : <XCircle size={12} />}
          {t.is_approved ? 'Approved' : 'Pending'}
        </button>
      ),
    },
    {
      key: 'is_featured',
      header: 'Featured',
      render: (t: Testimonial) => (
        <button
          onClick={() => featureMutation.mutate({ id: t.id, featured: !t.is_featured })}
          className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium transition-colors ${
            t.is_featured
              ? 'bg-indigo-100 text-indigo-700 hover:bg-indigo-200'
              : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
          }`}
        >
          <Award size={12} />
          {t.is_featured ? 'Featured' : 'Not Featured'}
        </button>
      ),
    },
    {
      key: 'created_at',
      header: 'Date',
      render: (t: Testimonial) => (
        <span className="text-sm text-gray-500">
          {new Date(t.created_at).toLocaleDateString('en-IN', {
            day: 'numeric',
            month: 'short',
            year: 'numeric',
          })}
        </span>
      ),
    },
  ];

  const totalPages = data ? Math.ceil(data.total / data.page_size) : 0;

  return (
    <div className="p-6 lg:p-8">
      <PageHeader title="Testimonials" subtitle="Manage and curate customer feedback" />

      {/* Summary Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
        <div className="bg-white rounded-xl border border-gray-200 p-4 text-center">
          <p className="text-2xl font-bold text-gray-900">{data?.total ?? 0}</p>
          <p className="text-sm text-gray-500">Total</p>
        </div>
        <div className="bg-white rounded-xl border border-gray-200 p-4 text-center">
          <p className="text-2xl font-bold text-green-600">
            {data?.items?.filter((t) => t.is_approved).length ?? 0}
          </p>
          <p className="text-sm text-gray-500">Approved (this page)</p>
        </div>
        <div className="bg-white rounded-xl border border-gray-200 p-4 text-center">
          <p className="text-2xl font-bold text-indigo-600">
            {data?.items?.filter((t) => t.is_featured).length ?? 0}
          </p>
          <p className="text-sm text-gray-500">Featured (this page)</p>
        </div>
      </div>

      {/* Table */}
      <DataTable
        columns={columns}
        data={data?.items ?? []}
        loading={isLoading}
        emptyMessage="No testimonials yet"
      />

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between mt-4">
          <p className="text-sm text-gray-500">
            Page {page} of {totalPages} ({data?.total} total)
          </p>
          <div className="flex gap-2">
            <button
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={page <= 1}
              className="px-3 py-1.5 text-sm border border-gray-300 rounded-lg hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            >
              Previous
            </button>
            <button
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              disabled={page >= totalPages}
              className="px-3 py-1.5 text-sm border border-gray-300 rounded-lg hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            >
              Next
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
