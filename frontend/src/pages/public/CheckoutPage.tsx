import { useState, useEffect, useCallback } from 'react';
import { useParams, useSearchParams, useNavigate, Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import api from '@/lib/api';
import type { Workshop, WorkshopSession } from '@/types';

declare global {
  interface Window {
    Razorpay: any;
  }
}

function loadRazorpayScript(): Promise<boolean> {
  return new Promise((resolve) => {
    if (window.Razorpay) {
      resolve(true);
      return;
    }
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

function formatDate(dateStr: string) {
  return new Date(dateStr).toLocaleDateString('en-IN', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });
}

function formatTime(dateStr: string, tz?: string) {
  return new Date(dateStr).toLocaleTimeString('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
    timeZone: tz || undefined,
  });
}

function formatPrice(amount: number) {
  if (amount === 0) return 'Free';
  return `₹${(amount / 100).toLocaleString('en-IN')}`;
}

interface BookingForm {
  name: string;
  email: string;
  phone: string;
  linkedin: string;
  role: string;
  company: string;
  experience_level: string;
}

export default function CheckoutPage() {
  const { slug } = useParams<{ slug: string }>();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  const sessionId = searchParams.get('session');
  const initialCoupon = searchParams.get('coupon') || '';

  const [form, setForm] = useState<BookingForm>({
    name: '',
    email: '',
    phone: '',
    linkedin: '',
    role: '',
    company: '',
    experience_level: '',
  });

  const [couponCode, setCouponCode] = useState(initialCoupon);
  const [couponApplied, setCouponApplied] = useState(false);
  const [couponError, setCouponError] = useState('');
  const [discount, setDiscount] = useState(0);
  const [couponLoading, setCouponLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const { data: workshop, isLoading: workshopLoading } = useQuery<Workshop>({
    queryKey: ['public-workshop', slug],
    queryFn: () => api.get(`/public/workshops/${slug}`).then(r => r.data),
    enabled: !!slug,
  });

  const { data: sessions = [] } = useQuery<WorkshopSession[]>({
    queryKey: ['public-workshop-sessions', slug],
    queryFn: () => api.get(`/public/workshops/${slug}/sessions`).then(r => r.data),
    enabled: !!slug,
  });

  const selectedSession = sessions.find(s => s.id === sessionId) || sessions[0];

  useEffect(() => {
    loadRazorpayScript();
  }, []);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    setForm(prev => ({ ...prev, [name]: value }));
    if (errors[name]) {
      setErrors(prev => {
        const next = { ...prev };
        delete next[name];
        return next;
      });
    }
  };

  const applyCoupon = useCallback(async () => {
    if (!couponCode.trim() || !slug) return;
    setCouponLoading(true);
    setCouponError('');
    setCouponApplied(false);
    setDiscount(0);

    try {
      const res = await api.post('/public/coupons/validate', {
        code: couponCode.trim(),
        workshop_slug: slug,
      });
      const data = res.data;
      setDiscount(data.discount_amount || 0);
      setCouponApplied(true);
    } catch (err: any) {
      setCouponError(err.response?.data?.detail || 'Invalid coupon code');
    } finally {
      setCouponLoading(false);
    }
  }, [couponCode, slug]);

  const validate = (): boolean => {
    const newErrors: Record<string, string> = {};
    if (!form.name.trim()) newErrors.name = 'Name is required';
    if (!form.email.trim()) newErrors.email = 'Email is required';
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) newErrors.email = 'Invalid email format';
    if (!form.phone.trim()) newErrors.phone = 'Phone number is required';
    else if (!/^[+]?\d{10,15}$/.test(form.phone.replace(/\s/g, ''))) newErrors.phone = 'Invalid phone number';
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const originalPrice = workshop?.price_amount || 0;
  const finalPrice = Math.max(0, originalPrice - discount);

  const handlePayment = async () => {
    if (!validate() || !workshop || !selectedSession) return;
    setSubmitting(true);

    try {
      // Step 1: Initiate booking
      const initiateRes = await api.post('/bookings/initiate', {
        workshop_slug: slug,
        session_id: selectedSession.id,
        attendee_name: form.name.trim(),
        attendee_email: form.email.trim(),
        attendee_phone: form.phone.trim(),
        attendee_linkedin: form.linkedin.trim() || null,
        attendee_role: form.role.trim() || null,
        attendee_company: form.company.trim() || null,
        attendee_experience_level: form.experience_level || null,
        coupon_code: couponApplied ? couponCode.trim() : null,
      });

      const { booking_id, razorpay_order_id, razorpay_key, amount, currency } = initiateRes.data;

      // For free workshops, skip Razorpay
      if (amount === 0 || finalPrice === 0) {
        await api.post('/bookings/confirm', {
          booking_id,
          payment_method: 'free',
        });
        navigate('/booking/success', {
          state: {
            workshop_title: workshop.title,
            session_start: selectedSession.start_at,
            session_end: selectedSession.end_at,
            session_timezone: selectedSession.timezone,
            booking_id,
          },
        });
        return;
      }

      // Step 2: Open Razorpay modal
      const scriptLoaded = await loadRazorpayScript();
      if (!scriptLoaded) {
        throw new Error('Failed to load payment gateway. Please try again.');
      }

      const options = {
        key: razorpay_key,
        amount,
        currency: currency || 'INR',
        name: 'DataSense',
        description: workshop.title,
        order_id: razorpay_order_id,
        prefill: {
          name: form.name,
          email: form.email,
          contact: form.phone,
        },
        theme: {
          color: '#4f46e5',
        },
        handler: async (response: any) => {
          try {
            // Step 3: Confirm booking
            await api.post('/bookings/confirm', {
              booking_id,
              razorpay_order_id: response.razorpay_order_id,
              razorpay_payment_id: response.razorpay_payment_id,
              razorpay_signature: response.razorpay_signature,
            });

            navigate('/booking/success', {
              state: {
                workshop_title: workshop.title,
                session_start: selectedSession.start_at,
                session_end: selectedSession.end_at,
                session_timezone: selectedSession.timezone,
                booking_id,
              },
            });
          } catch {
            alert('Payment received but booking confirmation failed. Please contact support.');
          }
        },
        modal: {
          ondismiss: () => {
            setSubmitting(false);
          },
        },
      };

      const rzp = new window.Razorpay(options);
      rzp.open();
    } catch (err: any) {
      alert(err.response?.data?.detail || err.message || 'Something went wrong. Please try again.');
      setSubmitting(false);
    }
  };

  if (workshopLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="w-10 h-10 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin"></div>
      </div>
    );
  }

  if (!workshop) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="text-center">
          <h2 className="text-2xl font-bold text-gray-900 mb-2">Workshop Not Found</h2>
          <Link to="/" className="text-indigo-600 hover:text-indigo-700 font-medium">Back to Home</Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-white border-b border-gray-200">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center">
          <Link to={`/workshop/${slug}`} className="flex items-center gap-2 text-sm text-gray-600 hover:text-gray-900">
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
            </svg>
            Back to workshop
          </Link>
        </div>
      </header>

      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
        <h1 className="text-2xl font-bold text-gray-900 mb-8">Complete Your Booking</h1>

        <div className="grid grid-cols-1 lg:grid-cols-5 gap-8">
          {/* Form - Left */}
          <div className="lg:col-span-3 space-y-6">
            {/* Booking Form */}
            <div className="bg-white rounded-xl border border-gray-200 p-6">
              <h2 className="text-lg font-semibold text-gray-900 mb-5">Your Details</h2>
              <div className="space-y-4">
                {/* Name */}
                <div>
                  <label htmlFor="name" className="block text-sm font-medium text-gray-700 mb-1">Full Name *</label>
                  <input
                    id="name"
                    name="name"
                    type="text"
                    value={form.name}
                    onChange={handleChange}
                    className={`w-full px-3 py-2.5 border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent ${
                      errors.name ? 'border-red-300 bg-red-50' : 'border-gray-300'
                    }`}
                    placeholder="Enter your full name"
                  />
                  {errors.name && <p className="text-xs text-red-600 mt-1">{errors.name}</p>}
                </div>

                {/* Email */}
                <div>
                  <label htmlFor="email" className="block text-sm font-medium text-gray-700 mb-1">Email Address *</label>
                  <input
                    id="email"
                    name="email"
                    type="email"
                    value={form.email}
                    onChange={handleChange}
                    className={`w-full px-3 py-2.5 border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent ${
                      errors.email ? 'border-red-300 bg-red-50' : 'border-gray-300'
                    }`}
                    placeholder="you@example.com"
                  />
                  {errors.email && <p className="text-xs text-red-600 mt-1">{errors.email}</p>}
                </div>

                {/* Phone */}
                <div>
                  <label htmlFor="phone" className="block text-sm font-medium text-gray-700 mb-1">Phone Number *</label>
                  <input
                    id="phone"
                    name="phone"
                    type="tel"
                    value={form.phone}
                    onChange={handleChange}
                    className={`w-full px-3 py-2.5 border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent ${
                      errors.phone ? 'border-red-300 bg-red-50' : 'border-gray-300'
                    }`}
                    placeholder="+91 9876543210"
                  />
                  {errors.phone && <p className="text-xs text-red-600 mt-1">{errors.phone}</p>}
                </div>

                {/* LinkedIn */}
                <div>
                  <label htmlFor="linkedin" className="block text-sm font-medium text-gray-700 mb-1">LinkedIn Profile <span className="text-gray-400">(optional)</span></label>
                  <input
                    id="linkedin"
                    name="linkedin"
                    type="url"
                    value={form.linkedin}
                    onChange={handleChange}
                    className="w-full px-3 py-2.5 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                    placeholder="https://linkedin.com/in/yourprofile"
                  />
                </div>

                {/* Role */}
                <div>
                  <label htmlFor="role" className="block text-sm font-medium text-gray-700 mb-1">Current Role <span className="text-gray-400">(optional)</span></label>
                  <input
                    id="role"
                    name="role"
                    type="text"
                    value={form.role}
                    onChange={handleChange}
                    className="w-full px-3 py-2.5 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                    placeholder="e.g. Software Engineer"
                  />
                </div>

                {/* Company */}
                <div>
                  <label htmlFor="company" className="block text-sm font-medium text-gray-700 mb-1">Company <span className="text-gray-400">(optional)</span></label>
                  <input
                    id="company"
                    name="company"
                    type="text"
                    value={form.company}
                    onChange={handleChange}
                    className="w-full px-3 py-2.5 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                    placeholder="e.g. Google"
                  />
                </div>

                {/* Experience Level */}
                <div>
                  <label htmlFor="experience_level" className="block text-sm font-medium text-gray-700 mb-1">Experience Level</label>
                  <select
                    id="experience_level"
                    name="experience_level"
                    value={form.experience_level}
                    onChange={handleChange}
                    className="w-full px-3 py-2.5 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent bg-white"
                  >
                    <option value="">Select your level</option>
                    <option value="beginner">Beginner</option>
                    <option value="intermediate">Intermediate</option>
                    <option value="advanced">Advanced</option>
                    <option value="expert">Expert</option>
                  </select>
                </div>
              </div>
            </div>

            {/* Coupon */}
            <div className="bg-white rounded-xl border border-gray-200 p-6">
              <h2 className="text-lg font-semibold text-gray-900 mb-4">Have a Coupon Code?</h2>
              <div className="flex gap-3">
                <input
                  type="text"
                  value={couponCode}
                  onChange={(e) => {
                    setCouponCode(e.target.value.toUpperCase());
                    setCouponApplied(false);
                    setCouponError('');
                    setDiscount(0);
                  }}
                  placeholder="Enter coupon code"
                  className="flex-1 px-3 py-2.5 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                />
                <button
                  onClick={applyCoupon}
                  disabled={couponLoading || !couponCode.trim()}
                  className="px-5 py-2.5 bg-gray-900 text-white rounded-lg text-sm font-medium hover:bg-gray-800 transition-colors disabled:bg-gray-300 disabled:cursor-not-allowed"
                >
                  {couponLoading ? 'Applying...' : 'Apply'}
                </button>
              </div>
              {couponApplied && (
                <p className="text-sm text-green-600 mt-2 flex items-center gap-1.5">
                  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" /></svg>
                  Coupon applied! You save {formatPrice(discount)}
                </p>
              )}
              {couponError && (
                <p className="text-sm text-red-600 mt-2">{couponError}</p>
              )}
            </div>
          </div>

          {/* Order Summary - Right */}
          <div className="lg:col-span-2">
            <div className="sticky top-8 space-y-6">
              <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
                {/* Workshop Preview */}
                {workshop.poster_url ? (
                  <img src={workshop.poster_url} alt={workshop.title} className="w-full h-40 object-cover" />
                ) : (
                  <div className="w-full h-40 bg-gradient-to-br from-indigo-100 to-purple-100 flex items-center justify-center">
                    <span className="text-5xl">📚</span>
                  </div>
                )}
                <div className="p-5">
                  <span className="text-xs font-semibold text-indigo-600 uppercase tracking-wide">{workshop.service_type || 'Workshop'}</span>
                  <h3 className="text-lg font-semibold text-gray-900 mt-1">{workshop.title}</h3>

                  {selectedSession && (
                    <div className="mt-4 bg-indigo-50 rounded-lg p-3">
                      <p className="text-sm font-medium text-indigo-900">{formatDate(selectedSession.start_at)}</p>
                      <p className="text-xs text-indigo-700 mt-0.5">
                        {formatTime(selectedSession.start_at, selectedSession.timezone)}
                        {selectedSession.end_at && ` - ${formatTime(selectedSession.end_at, selectedSession.timezone)}`}
                      </p>
                    </div>
                  )}

                  {/* Price Breakdown */}
                  <div className="mt-5 space-y-2 pt-4 border-t border-gray-100">
                    <div className="flex justify-between text-sm">
                      <span className="text-gray-600">Workshop Price</span>
                      <span className="text-gray-900">{formatPrice(originalPrice)}</span>
                    </div>
                    {discount > 0 && (
                      <div className="flex justify-between text-sm">
                        <span className="text-green-600">Discount</span>
                        <span className="text-green-600">-{formatPrice(discount)}</span>
                      </div>
                    )}
                    <div className="flex justify-between text-base font-bold pt-2 border-t border-gray-100">
                      <span className="text-gray-900">Total</span>
                      <span className="text-gray-900">{formatPrice(finalPrice)}</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Pay Button */}
              <button
                onClick={handlePayment}
                disabled={submitting}
                className="w-full py-3.5 bg-indigo-600 text-white rounded-xl font-semibold hover:bg-indigo-700 transition-colors disabled:bg-indigo-400 disabled:cursor-not-allowed flex items-center justify-center gap-2"
              >
                {submitting ? (
                  <>
                    <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                    Processing...
                  </>
                ) : finalPrice === 0 ? (
                  'Register for Free'
                ) : (
                  <>
                    <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                    </svg>
                    Pay {formatPrice(finalPrice)} with Razorpay
                  </>
                )}
              </button>

              <p className="text-xs text-center text-gray-400">
                Payments are securely processed by Razorpay. By proceeding you agree to our Terms of Service.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
