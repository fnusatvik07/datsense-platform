import { useQuery } from '@tanstack/react-query';
import { DollarSign, Users, TrendingUp, Calendar } from 'lucide-react';
import MetricCard from '@/components/shared/MetricCard';
import PageHeader from '@/components/shared/PageHeader';
import StatusBadge from '@/components/shared/StatusBadge';
import { analyticsService } from '@/services/analyticsService';
import { bookingService } from '@/services/bookingService';
import type { Booking } from '@/types';

export default function DashboardPage() {
  const { data: overview, isLoading: overviewLoading } = useQuery({
    queryKey: ['analytics-overview'],
    queryFn: analyticsService.overview,
  });

  const { data: recentBookings } = useQuery({
    queryKey: ['recent-bookings'],
    queryFn: () => bookingService.list({ page: 1, page_size: 5 }),
  });

  return (
    <div className="p-6 lg:p-8">
      <PageHeader title="Dashboard" subtitle="Welcome back to DataSense" />

      {/* Metrics */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        <MetricCard
          title="Lifetime Earnings"
          value={overview ? `\u20B9${(overview.lifetime_earning / 100).toLocaleString()}` : '...'}
          icon={<DollarSign size={24} />}
          trend={overview?.monthly_revenue_growth}
        />
        <MetricCard
          title="Total Bookings"
          value={overview?.lifetime_bookings ?? '...'}
          icon={<Users size={24} />}
          trend={overview?.weekly_bookings_growth}
        />
        <MetricCard
          title="Best Month"
          value={overview?.best_month ?? '...'}
          icon={<TrendingUp size={24} />}
        />
        <MetricCard
          title="Top Service"
          value={overview?.top_service_type ?? '...'}
          icon={<Calendar size={24} />}
        />
      </div>

      {/* Recent Bookings */}
      <div className="bg-white rounded-xl border border-gray-200">
        <div className="px-6 py-4 border-b border-gray-200">
          <h2 className="text-lg font-semibold text-gray-900">Recent Bookings</h2>
        </div>
        <div className="divide-y divide-gray-200">
          {recentBookings?.items?.length === 0 && (
            <div className="px-6 py-12 text-center text-gray-500">No bookings yet</div>
          )}
          {recentBookings?.items?.map((booking: Booking) => (
            <div key={booking.id} className="px-6 py-4 flex items-center justify-between">
              <div>
                <p className="font-medium text-gray-900">{booking.attendee_name}</p>
                <p className="text-sm text-gray-500">{booking.attendee_email}</p>
              </div>
              <div className="flex items-center gap-4">
                <span className="text-sm font-medium text-gray-900">
                  {'\u20B9'}{(booking.amount_paid / 100).toLocaleString()}
                </span>
                <StatusBadge status={booking.booking_status} />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
