import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Wallet, Clock, ArrowDownRight, DollarSign } from 'lucide-react';
import MetricCard from '@/components/shared/MetricCard';
import PageHeader from '@/components/shared/PageHeader';
import StatusBadge from '@/components/shared/StatusBadge';
import DataTable from '@/components/shared/DataTable';
import Modal from '@/components/shared/Modal';
import { payoutService, type PayoutTransaction } from '@/services/payoutService';

export default function PayoutsPage() {
  const queryClient = useQueryClient();
  const [showRequestModal, setShowRequestModal] = useState(false);
  const [requestAmount, setRequestAmount] = useState('');
  const [page, setPage] = useState(1);

  const { data: summary, isLoading: summaryLoading } = useQuery({
    queryKey: ['payout-summary'],
    queryFn: payoutService.summary,
  });

  const { data: transactions, isLoading: txLoading } = useQuery({
    queryKey: ['payout-transactions', page],
    queryFn: () => payoutService.transactions({ page, page_size: 20 }),
  });

  const requestMutation = useMutation({
    mutationFn: (amount: number) => payoutService.requestPayout(amount),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['payout-summary'] });
      queryClient.invalidateQueries({ queryKey: ['payout-transactions'] });
      setShowRequestModal(false);
      setRequestAmount('');
    },
  });

  const handleRequestPayout = (e: React.FormEvent) => {
    e.preventDefault();
    const amountPaise = Math.round(parseFloat(requestAmount) * 100);
    if (amountPaise > 0) {
      requestMutation.mutate(amountPaise);
    }
  };

  const columns = [
    {
      key: 'created_at',
      header: 'Date',
      render: (tx: PayoutTransaction) => (
        <span className="text-sm text-gray-900">
          {new Date(tx.created_at).toLocaleDateString('en-IN', {
            day: 'numeric',
            month: 'short',
            year: 'numeric',
          })}
        </span>
      ),
    },
    {
      key: 'amount',
      header: 'Amount',
      render: (tx: PayoutTransaction) => (
        <span className="text-sm font-medium text-gray-900">
          {'\u20B9'}{(tx.amount / 100).toLocaleString()}
        </span>
      ),
    },
    {
      key: 'method',
      header: 'Method',
      render: (tx: PayoutTransaction) => (
        <span className="text-sm text-gray-700 capitalize">{tx.method?.replace(/_/g, ' ') ?? '-'}</span>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (tx: PayoutTransaction) => <StatusBadge status={tx.status} />,
    },
    {
      key: 'reference',
      header: 'Reference',
      render: (tx: PayoutTransaction) => (
        <span className="text-sm text-gray-500 font-mono">{tx.reference ?? '-'}</span>
      ),
    },
    {
      key: 'completed_at',
      header: 'Completed',
      render: (tx: PayoutTransaction) => (
        <span className="text-sm text-gray-500">
          {tx.completed_at
            ? new Date(tx.completed_at).toLocaleDateString('en-IN', {
                day: 'numeric',
                month: 'short',
                year: 'numeric',
              })
            : '-'}
        </span>
      ),
    },
  ];

  const totalPages = transactions ? Math.ceil(transactions.total / transactions.page_size) : 0;

  return (
    <div className="p-6 lg:p-8">
      <PageHeader
        title="Payouts"
        subtitle="Track your earnings and request payouts"
        action={
          <button
            onClick={() => setShowRequestModal(true)}
            className="flex items-center gap-2 bg-indigo-600 text-white px-4 py-2.5 rounded-lg font-medium hover:bg-indigo-700 transition-colors"
          >
            <ArrowDownRight size={18} />
            Request Payout
          </button>
        }
      />

      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        <MetricCard
          title="Available Balance"
          value={summary ? `\u20B9${(summary.available_balance / 100).toLocaleString()}` : '...'}
          icon={<Wallet size={24} />}
        />
        <MetricCard
          title="Pending Payout"
          value={summary ? `\u20B9${(summary.pending_payout / 100).toLocaleString()}` : '...'}
          icon={<Clock size={24} />}
        />
        <MetricCard
          title="Total Withdrawn"
          value={summary ? `\u20B9${(summary.total_withdrawn / 100).toLocaleString()}` : '...'}
          icon={<ArrowDownRight size={24} />}
        />
        <MetricCard
          title="Lifetime Earnings"
          value={summary ? `\u20B9${(summary.lifetime_earnings / 100).toLocaleString()}` : '...'}
          icon={<DollarSign size={24} />}
        />
      </div>

      {/* Transactions */}
      <div className="mb-4">
        <h2 className="text-lg font-semibold text-gray-900 mb-4">Payout Transactions</h2>
        <DataTable
          columns={columns}
          data={transactions?.items ?? []}
          loading={txLoading}
          emptyMessage="No payout transactions yet"
        />
      </div>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between">
          <p className="text-sm text-gray-500">
            Page {page} of {totalPages}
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

      {/* Request Payout Modal */}
      <Modal isOpen={showRequestModal} onClose={() => setShowRequestModal(false)} title="Request Payout" size="sm">
        <form onSubmit={handleRequestPayout} className="space-y-4">
          <div>
            <p className="text-sm text-gray-500 mb-3">
              Available balance:{' '}
              <span className="font-semibold text-gray-900">
                {'\u20B9'}{summary ? (summary.available_balance / 100).toLocaleString() : '0'}
              </span>
            </p>
            <label className="block text-sm font-medium text-gray-700 mb-1">Amount (in Rupees)</label>
            <div className="relative">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500">{'\u20B9'}</span>
              <input
                type="number"
                step="0.01"
                min="1"
                max={summary ? summary.available_balance / 100 : 0}
                value={requestAmount}
                onChange={(e) => setRequestAmount(e.target.value)}
                className="w-full pl-8 pr-4 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none text-sm"
                placeholder="0.00"
                required
              />
            </div>
          </div>

          {requestMutation.isError && (
            <p className="text-sm text-red-600">Failed to request payout. Please try again.</p>
          )}

          <div className="flex justify-end gap-3">
            <button
              type="button"
              onClick={() => setShowRequestModal(false)}
              className="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={requestMutation.isPending}
              className="px-4 py-2 text-sm font-medium text-white bg-indigo-600 rounded-lg hover:bg-indigo-700 transition-colors disabled:opacity-50"
            >
              {requestMutation.isPending ? 'Processing...' : 'Request Payout'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
