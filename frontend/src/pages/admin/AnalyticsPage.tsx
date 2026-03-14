import { useQuery } from '@tanstack/react-query';
import { DollarSign, Users, TrendingUp, Repeat, BarChart3, Target } from 'lucide-react';
import MetricCard from '@/components/shared/MetricCard';
import PageHeader from '@/components/shared/PageHeader';
import DataTable from '@/components/shared/DataTable';
import { analyticsService } from '@/services/analyticsService';

export default function AnalyticsPage() {
  const { data: overview, isLoading: overviewLoading } = useQuery({
    queryKey: ['analytics-overview'],
    queryFn: analyticsService.overview,
  });

  const { data: revenueData, isLoading: revenueLoading } = useQuery({
    queryKey: ['analytics-revenue'],
    queryFn: analyticsService.revenue,
  });

  const { data: trends, isLoading: trendsLoading } = useQuery({
    queryKey: ['analytics-trends'],
    queryFn: () => analyticsService.bookingTrends(30),
  });

  const { data: workshopStats, isLoading: workshopStatsLoading } = useQuery({
    queryKey: ['analytics-workshops'],
    queryFn: analyticsService.workshops,
  });

  const revenueColumns = [
    {
      key: 'title',
      header: 'Workshop',
      render: (row: any) => <span className="font-medium text-gray-900">{row.title}</span>,
    },
    {
      key: 'bookings_count',
      header: 'Bookings',
      render: (row: any) => <span className="text-sm text-gray-700">{row.bookings_count}</span>,
    },
    {
      key: 'total_revenue',
      header: 'Revenue',
      render: (row: any) => (
        <span className="text-sm font-medium text-gray-900">
          {'\u20B9'}{((row.total_revenue ?? 0) / 100).toLocaleString()}
        </span>
      ),
    },
    {
      key: 'avg_ticket',
      header: 'Avg. Ticket',
      render: (row: any) => {
        const avg = row.bookings_count > 0 ? (row.total_revenue ?? 0) / row.bookings_count : 0;
        return (
          <span className="text-sm text-gray-700">
            {'\u20B9'}{(avg / 100).toLocaleString(undefined, { maximumFractionDigits: 0 })}
          </span>
        );
      },
    },
  ];

  const trendColumns = [
    {
      key: 'date',
      header: 'Period',
      render: (row: any) => (
        <span className="text-sm text-gray-900">
          {new Date(row.date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}
        </span>
      ),
    },
    {
      key: 'bookings',
      header: 'Bookings',
      render: (row: any) => <span className="text-sm text-gray-700">{row.bookings}</span>,
    },
    {
      key: 'revenue',
      header: 'Revenue',
      render: (row: any) => (
        <span className="text-sm font-medium text-gray-900">
          {'\u20B9'}{((row.revenue ?? 0) / 100).toLocaleString()}
        </span>
      ),
    },
  ];

  return (
    <div className="p-6 lg:p-8">
      <PageHeader title="Analytics" subtitle="Track your performance and revenue" />

      {/* Key Metrics */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 mb-8">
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
          title="Weekly Revenue Growth"
          value={overview ? `${overview.weekly_revenue_growth >= 0 ? '+' : ''}${overview.weekly_revenue_growth.toFixed(1)}%` : '...'}
          icon={<TrendingUp size={24} />}
        />
        <MetricCard
          title="Conversion Rate"
          value={overview ? `${overview.conversion_rate.toFixed(1)}%` : '...'}
          icon={<Target size={24} />}
        />
        <MetricCard
          title="Repeat Customers"
          value={overview ? `${overview.repeat_customer_pct.toFixed(1)}%` : '...'}
          icon={<Repeat size={24} />}
        />
        <MetricCard
          title="Best Month"
          value={overview?.best_month ?? '...'}
          icon={<BarChart3 size={24} />}
          subtitle={overview?.top_service_type ? `Top: ${overview.top_service_type}` : undefined}
        />
      </div>

      {/* Revenue by Workshop */}
      <div className="mb-8">
        <h2 className="text-lg font-semibold text-gray-900 mb-4">Revenue by Workshop</h2>
        <DataTable
          columns={revenueColumns}
          data={workshopStats ?? []}
          loading={workshopStatsLoading}
          emptyMessage="No workshop data available"
        />
      </div>

      {/* Booking Trends */}
      <div>
        <h2 className="text-lg font-semibold text-gray-900 mb-4">Booking Trends (Last 30 Days)</h2>
        <DataTable
          columns={trendColumns}
          data={trends ?? []}
          loading={trendsLoading}
          emptyMessage="No trend data available"
        />
      </div>
    </div>
  );
}
