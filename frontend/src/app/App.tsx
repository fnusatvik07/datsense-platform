import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

// Public pages
import HomePage from '@/pages/public/HomePage';
import WorkshopPage from '@/pages/public/WorkshopPage';
import CheckoutPage from '@/pages/public/CheckoutPage';
import BookingSuccessPage from '@/pages/public/BookingSuccessPage';

// Admin pages
import AdminLoginPage from '@/pages/admin/LoginPage';
import AdminDashboard from '@/pages/admin/DashboardPage';
import AdminServicesPage from '@/pages/admin/ServicesPage';
import AdminCreateServicePage from '@/pages/admin/CreateServicePage';
import AdminBookingsPage from '@/pages/admin/BookingsPage';
import AdminAnalyticsPage from '@/pages/admin/AnalyticsPage';
import AdminPayoutsPage from '@/pages/admin/PayoutsPage';
import AdminTestimonialsPage from '@/pages/admin/TestimonialsPage';

// Layouts
import AdminLayout from '@/components/admin/AdminLayout';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 5 * 60 * 1000,
      retry: 1,
    },
  },
});

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <Routes>
          {/* Public routes */}
          <Route path="/" element={<HomePage />} />
          <Route path="/workshop/:slug" element={<WorkshopPage />} />
          <Route path="/checkout/:slug" element={<CheckoutPage />} />
          <Route path="/booking/success" element={<BookingSuccessPage />} />

          {/* Admin routes */}
          <Route path="/admin/login" element={<AdminLoginPage />} />
          <Route path="/admin" element={<AdminLayout />}>
            <Route index element={<Navigate to="/admin/dashboard" replace />} />
            <Route path="dashboard" element={<AdminDashboard />} />
            <Route path="services" element={<AdminServicesPage />} />
            <Route path="services/create" element={<AdminCreateServicePage />} />
            <Route path="services/:id/edit" element={<AdminCreateServicePage />} />
            <Route path="bookings" element={<AdminBookingsPage />} />
            <Route path="analytics" element={<AdminAnalyticsPage />} />
            <Route path="payouts" element={<AdminPayoutsPage />} />
            <Route path="testimonials" element={<AdminTestimonialsPage />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </QueryClientProvider>
  );
}

export default App;
