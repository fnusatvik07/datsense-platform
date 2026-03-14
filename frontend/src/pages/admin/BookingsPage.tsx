import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Download, Eye, Mail, RotateCcw, UserCheck, MoreVertical } from 'lucide-react';
import PageHeader from '@/components/shared/PageHeader';
import StatusBadge from '@/components/shared/StatusBadge';
import DataTable from '@/components/shared/DataTable';
import Modal from '@/components/shared/Modal';
import { bookingService } from '@/services/bookingService';
import type { Booking } from '@/types';

const STATUS_OPTIONS = [
  { value: '', label: 'All Statuses' },
  { value: 'confirmed', label: 'Confirmed' },
  { value: 'pending', label: 'Pending' },
  { value: 'cancelled', label: 'Cancelled' },
  { value: 'refunded', label: 'Refunded' },
];

export default function BookingsPage() {
  const queryClient = useQueryClient();
  const [page, setPage] = useState(1);
  const [statusFilter, setStatusFilter] = useState('');
  const [search, setSearch] = useState('');
  const [searchInput, setSearchInput] = useState('');
  const [selectedBooking, setSelectedBooking] = useState<Booking | null>(null);
  const [actionMenuId, setActionMenuId] = useState<string | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ['bookings', page, statusFilter, search],
    queryFn: () =>
      bookingService.list({
        page,
        page_size: 20,
        ...(statusFilter && { status: statusFilter }),
        ...(search && { search }),
      }),
  });

  const attendanceMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: string }) =>
      bookingService.markAttendance(id, status),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['bookings'] });
      setActionMenuId(null);
    },
  });

  const refundMutation = useMutation({
    mutationFn: (id: string) => bookingService.refund(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['bookings'] });
      setActionMenuId(null);
    },
  });

  const resendMutation = useMutation({
    mutationFn: (id: string) => bookingService.resendEmail(id),
    onSuccess: () => setActionMenuId(null),
  });

  const handleExport = () => {
    bookingService.export();
  };

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    setSearch(searchInput);
    setPage(1);
  };

  const columns = [
    {
      key: 'attendee_name',
      header: 'Attendee',
      render: (booking: Booking) => (
        <div>
          <p className="font-medium text-gray-900">{booking.attendee_name}</p>
          <p className="text-xs text-gray-500">{booking.attendee_email}</p>
        </div>
      ),
    },
    {
      key: 'workshop_title',
      header: 'Workshop',
      render: (booking: Booking) => (
        <span className="text-sm text-gray-900">{booking.workshop_title ?? '-'}</span>
      ),
    },
    {
      key: 'booking_status',
      header: 'Status',
      render: (booking: Booking) => <StatusBadge status={booking.booking_status} />,
    },
    {
      key: 'amount_paid',
      header: 'Amount',
      render: (booking: Booking) => (
        <span className="text-sm font-medium text-gray-900">
          {'\u20B9'}{(booking.amount_paid / 100).toLocaleString()}
        </span>
      ),
    },
    {
      key: 'booked_at',
      header: 'Date',
      render: (booking: Booking) => (
        <span className="text-sm text-gray-500">
          {new Date(booking.booked_at).toLocaleDateString('en-IN', {
            day: 'numeric',
            month: 'short',
            year: 'numeric',
          })}
        </span>
      ),
    },
    {
      key: 'actions',
      header: 'Actions',
      render: (booking: Booking) => (
        <div className="relative">
          <button
            onClick={(e) => {
              e.stopPropagation();
              setActionMenuId(actionMenuId === booking.id ? null : booking.id);
            }}
            className="p-1.5 hover:bg-gray-100 rounded-lg transition-colors"
          >
            <MoreVertical size={16} />
          </button>

          {actionMenuId === booking.id && (
            <div className="absolute right-0 top-8 z-10 bg-white border border-gray-200 rounded-lg shadow-lg py-1 w-48">
              <button
                onClick={() => {
                  setSelectedBooking(booking);
                  setActionMenuId(null);
                }}
                className="flex items-center gap-2 w-full px-4 py-2 text-sm text-gray-700 hover:bg-gray-50"
              >
                <Eye size={14} />
                View Details
              </button>
              <button
                onClick={() => attendanceMutation.mutate({ id: booking.id, status: 'attended' })}
                className="flex items-center gap-2 w-full px-4 py-2 text-sm text-gray-700 hover:bg-gray-50"
              >
                <UserCheck size={14} />
                Mark Attended
              </button>
              <button
                onClick={() => resendMutation.mutate(booking.id)}
                className="flex items-center gap-2 w-full px-4 py-2 text-sm text-gray-700 hover:bg-gray-50"
              >
                <Mail size={14} />
                Resend Email
              </button>
              {booking.booking_status === 'confirmed' && (
                <button
                  onClick={() => refundMutation.mutate(booking.id)}
                  className="flex items-center gap-2 w-full px-4 py-2 text-sm text-red-600 hover:bg-red-50"
                >
                  <RotateCcw size={14} />
                  Refund
                </button>
              )}
            </div>
          )}
        </div>
      ),
    },
  ];

  const totalPages = data ? Math.ceil(data.total / data.page_size) : 0;

  return (
    <div className="p-6 lg:p-8">
      <PageHeader
        title="Bookings"
        subtitle="View and manage all bookings"
        action={
          <button
            onClick={handleExport}
            className="flex items-center gap-2 bg-white border border-gray-300 text-gray-700 px-4 py-2.5 rounded-lg font-medium hover:bg-gray-50 transition-colors"
          >
            <Download size={18} />
            Export CSV
          </button>
        }
      />

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-3 mb-6">
        <form onSubmit={handleSearch} className="flex-1">
          <input
            type="text"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Search by name or email..."
            className="w-full px-4 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none text-sm"
          />
        </form>
        <select
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value);
            setPage(1);
          }}
          className="px-4 py-2.5 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none"
        >
          {STATUS_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
      </div>

      {/* Table */}
      <DataTable columns={columns} data={data?.items ?? []} loading={isLoading} emptyMessage="No bookings found" />

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between mt-4">
          <p className="text-sm text-gray-500">
            Showing page {page} of {totalPages} ({data?.total} total)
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

      {/* Booking Detail Modal */}
      <Modal
        isOpen={selectedBooking !== null}
        onClose={() => setSelectedBooking(null)}
        title="Booking Details"
        size="lg"
      >
        {selectedBooking && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <p className="text-xs font-medium text-gray-500 uppercase">Attendee</p>
                <p className="text-sm font-medium text-gray-900 mt-1">{selectedBooking.attendee_name}</p>
              </div>
              <div>
                <p className="text-xs font-medium text-gray-500 uppercase">Email</p>
                <p className="text-sm text-gray-900 mt-1">{selectedBooking.attendee_email}</p>
              </div>
              <div>
                <p className="text-xs font-medium text-gray-500 uppercase">Phone</p>
                <p className="text-sm text-gray-900 mt-1">{selectedBooking.attendee_phone || '-'}</p>
              </div>
              <div>
                <p className="text-xs font-medium text-gray-500 uppercase">LinkedIn</p>
                <p className="text-sm text-gray-900 mt-1">{selectedBooking.attendee_linkedin || '-'}</p>
              </div>
              <div>
                <p className="text-xs font-medium text-gray-500 uppercase">Role</p>
                <p className="text-sm text-gray-900 mt-1">{selectedBooking.attendee_role || '-'}</p>
              </div>
              <div>
                <p className="text-xs font-medium text-gray-500 uppercase">Experience</p>
                <p className="text-sm text-gray-900 mt-1">{selectedBooking.attendee_experience_level || '-'}</p>
              </div>
              <div>
                <p className="text-xs font-medium text-gray-500 uppercase">Booking Status</p>
                <div className="mt-1">
                  <StatusBadge status={selectedBooking.booking_status} />
                </div>
              </div>
              <div>
                <p className="text-xs font-medium text-gray-500 uppercase">Payment Status</p>
                <div className="mt-1">
                  <StatusBadge status={selectedBooking.payment_status} />
                </div>
              </div>
              <div>
                <p className="text-xs font-medium text-gray-500 uppercase">Amount Paid</p>
                <p className="text-sm font-medium text-gray-900 mt-1">
                  {'\u20B9'}{(selectedBooking.amount_paid / 100).toLocaleString()} {selectedBooking.currency}
                </p>
              </div>
              <div>
                <p className="text-xs font-medium text-gray-500 uppercase">Attendance</p>
                <div className="mt-1">
                  <StatusBadge status={selectedBooking.attendance_status ?? 'pending'} />
                </div>
              </div>
              <div>
                <p className="text-xs font-medium text-gray-500 uppercase">Booked At</p>
                <p className="text-sm text-gray-900 mt-1">
                  {new Date(selectedBooking.booked_at).toLocaleString('en-IN')}
                </p>
              </div>
              <div>
                <p className="text-xs font-medium text-gray-500 uppercase">Workshop</p>
                <p className="text-sm text-gray-900 mt-1">{selectedBooking.workshop_title ?? '-'}</p>
              </div>
            </div>
            {selectedBooking.admin_notes && (
              <div>
                <p className="text-xs font-medium text-gray-500 uppercase">Admin Notes</p>
                <p className="text-sm text-gray-700 mt-1 bg-gray-50 p-3 rounded-lg">{selectedBooking.admin_notes}</p>
              </div>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}
