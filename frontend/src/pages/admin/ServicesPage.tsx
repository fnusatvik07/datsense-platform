import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { Plus, Copy, Edit2 } from 'lucide-react';
import PageHeader from '@/components/shared/PageHeader';
import StatusBadge from '@/components/shared/StatusBadge';
import { workshopService } from '@/services/workshopService';
import type { Workshop } from '@/types';

export default function ServicesPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const { data, isLoading } = useQuery({
    queryKey: ['workshops'],
    queryFn: () => workshopService.list(),
  });

  const handleDuplicate = async (id: string) => {
    await workshopService.duplicate(id);
    queryClient.invalidateQueries({ queryKey: ['workshops'] });
  };

  return (
    <div className="p-6 lg:p-8">
      <PageHeader
        title="Services"
        subtitle="Manage your workshops and services"
        action={
          <button
            onClick={() => navigate('/admin/services/create')}
            className="flex items-center gap-2 bg-indigo-600 text-white px-4 py-2.5 rounded-lg font-medium hover:bg-indigo-700 transition-colors"
          >
            <Plus size={20} />
            Create Service
          </button>
        }
      />

      {isLoading ? (
        <div className="text-center py-12 text-gray-500">Loading...</div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {data?.items?.map((workshop: Workshop) => (
            <div
              key={workshop.id}
              className="bg-white rounded-xl border border-gray-200 overflow-hidden hover:shadow-md transition-shadow"
            >
              {workshop.poster_url ? (
                <img
                  src={workshop.poster_url}
                  alt={workshop.title}
                  className="w-full h-40 object-cover"
                />
              ) : (
                <div className="w-full h-40 bg-gradient-to-br from-indigo-100 to-purple-100 flex items-center justify-center">
                  <span className="text-4xl">📚</span>
                </div>
              )}
              <div className="p-4">
                <div className="flex items-start justify-between mb-2">
                  <div>
                    <span className="text-xs font-medium text-indigo-600 uppercase">
                      {workshop.service_type}
                    </span>
                    <h3 className="font-semibold text-gray-900 mt-1">{workshop.title}</h3>
                  </div>
                  <StatusBadge status={workshop.visibility_status} />
                </div>
                <p className="text-sm text-gray-500 line-clamp-2 mb-3">
                  {workshop.short_description}
                </p>
                <div className="flex items-center justify-between">
                  <span className="font-bold text-gray-900">
                    {'\u20B9'}{(workshop.price_amount / 100).toLocaleString()}
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => navigate(`/admin/services/${workshop.id}/edit`)}
                      className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
                      title="Edit"
                    >
                      <Edit2 size={16} />
                    </button>
                    <button
                      onClick={() => handleDuplicate(workshop.id)}
                      className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
                      title="Duplicate"
                    >
                      <Copy size={16} />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
