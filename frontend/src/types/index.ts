export interface Workshop {
  id: string;
  service_type: string;
  title: string;
  subtitle: string | null;
  slug: string;
  category: string | null;
  short_description: string | null;
  long_description: string | null;
  duration_minutes: number | null;
  price_amount: number;
  currency: string;
  poster_url: string | null;
  max_seats: number | null;
  prerequisites: string | null;
  who_should_attend: string | null;
  curriculum_json: any[] | null;
  faqs_json: any[] | null;
  instructor_name: string | null;
  instructor_bio: string | null;
  recording_enabled: boolean;
  certificate_enabled: boolean;
  visibility_status: string;
  publish_status: string;
  created_at: string;
  updated_at: string;
  sessions_count?: number;
  bookings_count?: number;
}

export interface WorkshopSession {
  id: string;
  workshop_id: string;
  start_at: string;
  end_at: string | null;
  timezone: string;
  capacity: number | null;
  meeting_provider: string | null;
  meeting_link: string | null;
  session_status: string;
  available_seats?: number;
}

export interface Booking {
  id: string;
  workshop_id: string;
  session_id: string;
  attendee_name: string;
  attendee_email: string;
  attendee_phone: string;
  attendee_linkedin: string | null;
  attendee_role: string | null;
  attendee_experience_level: string | null;
  booking_status: string;
  payment_status: string;
  amount_paid: number;
  currency: string;
  attendance_status: string | null;
  admin_notes: string | null;
  booked_at: string;
  workshop_title?: string;
  session_date?: string;
}

export interface Testimonial {
  id: string;
  booking_id: string;
  workshop_id: string;
  rating: number | null;
  content: string;
  is_approved: boolean;
  is_featured: boolean;
  created_at: string;
  attendee_name?: string;
}

export interface Coupon {
  id: string;
  code: string;
  discount_type: 'flat' | 'percentage';
  discount_value: number;
  applies_to_workshop_id: string | null;
  max_redemptions: number | null;
  redemption_count: number;
  is_active: boolean;
  starts_at: string | null;
  ends_at: string | null;
}

export interface AnalyticsOverview {
  lifetime_earning: number;
  lifetime_bookings: number;
  best_month: string;
  top_service_type: string;
  weekly_revenue_growth: number;
  monthly_revenue_growth: number;
  weekly_bookings_growth: number;
  monthly_bookings_growth: number;
  conversion_rate: number;
  repeat_customer_pct: number;
}

export interface PayoutSummary {
  available_balance: number;
  pending_payout: number;
  total_withdrawn: number;
  lifetime_earnings: number;
}

export interface PaginatedResponse<T> {
  items: T[];
  total: number;
  page: number;
  page_size: number;
}

export interface AdminUser {
  id: string;
  name: string;
  email: string;
  role: string;
}
