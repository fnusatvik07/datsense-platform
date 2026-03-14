import { useState, useEffect, useMemo, useCallback } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import api from '@/lib/api';
import type { Workshop, WorkshopSession, Testimonial } from '@/types';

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

function useCountdown(targetDate: string | null) {
  const [now, setNow] = useState(Date.now());

  useEffect(() => {
    if (!targetDate) return;
    const interval = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(interval);
  }, [targetDate]);

  if (!targetDate) return null;

  const diff = new Date(targetDate).getTime() - now;
  if (diff <= 0) return null;

  const days = Math.floor(diff / (1000 * 60 * 60 * 24));
  const hours = Math.floor((diff / (1000 * 60 * 60)) % 24);
  const minutes = Math.floor((diff / (1000 * 60)) % 60);
  const seconds = Math.floor((diff / 1000) % 60);

  return { days, hours, minutes, seconds };
}

function AccordionItem({ title, children, defaultOpen = false }: { title: string; children: React.ReactNode; defaultOpen?: boolean }) {
  const [open, setOpen] = useState(defaultOpen);

  return (
    <div className="border border-gray-200 rounded-lg overflow-hidden">
      <button
        onClick={() => setOpen(!open)}
        className="w-full flex items-center justify-between px-5 py-4 text-left bg-white hover:bg-gray-50 transition-colors"
      >
        <span className="font-medium text-gray-900">{title}</span>
        <svg
          className={`w-5 h-5 text-gray-500 transition-transform duration-200 ${open ? 'rotate-180' : ''}`}
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
        >
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
        </svg>
      </button>
      {open && (
        <div className="px-5 py-4 border-t border-gray-200 bg-gray-50 text-sm text-gray-700 leading-relaxed">
          {children}
        </div>
      )}
    </div>
  );
}

function SeatBadge({ session }: { session: WorkshopSession }) {
  const available = session.available_seats;
  const capacity = session.capacity;

  if (session.session_status === 'cancelled') {
    return <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-red-100 text-red-800">Cancelled</span>;
  }

  if (available !== undefined && available !== null) {
    if (available <= 0) {
      return <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-orange-100 text-orange-800">Sold Out - Waitlist</span>;
    }
    if (capacity && available <= Math.ceil(capacity * 0.2)) {
      return <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-yellow-100 text-yellow-800">{available} seats left</span>;
    }
    return <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-800">{available} seats available</span>;
  }

  return <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-800">Available</span>;
}

export default function WorkshopPage() {
  const { slug } = useParams<{ slug: string }>();
  const navigate = useNavigate();
  const [selectedSessionId, setSelectedSessionId] = useState<string | null>(null);
  const [couponCode, setCouponCode] = useState('');
  const [copied, setCopied] = useState(false);

  const { data: workshop, isLoading: workshopLoading, error: workshopError } = useQuery<Workshop>({
    queryKey: ['public-workshop', slug],
    queryFn: () => api.get(`/public/workshops/${slug}`).then(r => r.data),
    enabled: !!slug,
  });

  const { data: sessions = [], isLoading: sessionsLoading } = useQuery<WorkshopSession[]>({
    queryKey: ['public-workshop-sessions', slug],
    queryFn: () => api.get(`/public/workshops/${slug}/sessions`).then(r => r.data),
    enabled: !!slug,
  });

  const { data: testimonials = [] } = useQuery<Testimonial[]>({
    queryKey: ['public-workshop-testimonials', slug],
    queryFn: () => api.get(`/public/workshops/${slug}/testimonials`).then(r => r.data).catch(() => []),
    enabled: !!slug,
  });

  const upcomingSessions = useMemo(
    () => sessions.filter(s => s.session_status !== 'cancelled' && new Date(s.start_at) > new Date()),
    [sessions]
  );

  const nextSession = upcomingSessions.length > 0 ? upcomingSessions[0] : null;
  const countdown = useCountdown(nextSession?.start_at || null);

  useEffect(() => {
    if (upcomingSessions.length > 0 && !selectedSessionId) {
      setSelectedSessionId(upcomingSessions[0].id);
    }
  }, [upcomingSessions, selectedSessionId]);

  const handleBookNow = useCallback(() => {
    if (!slug) return;
    const params = new URLSearchParams();
    if (selectedSessionId) params.set('session', selectedSessionId);
    if (couponCode.trim()) params.set('coupon', couponCode.trim());
    navigate(`/checkout/${slug}?${params.toString()}`);
  }, [slug, selectedSessionId, couponCode, navigate]);

  const handleCopyLink = useCallback(() => {
    navigator.clipboard.writeText(window.location.href).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  }, []);

  const curriculum = workshop?.curriculum_json || [];
  const faqs = workshop?.faqs_json || [];

  if (workshopLoading || sessionsLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-white">
        <div className="text-center">
          <div className="w-10 h-10 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
          <p className="text-gray-500">Loading workshop details...</p>
        </div>
      </div>
    );
  }

  if (workshopError || !workshop) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-white">
        <div className="text-center">
          <h2 className="text-2xl font-bold text-gray-900 mb-2">Workshop Not Found</h2>
          <p className="text-gray-500 mb-6">The workshop you're looking for doesn't exist or has been removed.</p>
          <Link to="/" className="text-indigo-600 hover:text-indigo-700 font-medium">Back to Home</Link>
        </div>
      </div>
    );
  }

  const selectedSession = sessions.find(s => s.id === selectedSessionId);
  const isBookable = selectedSession && selectedSession.session_status !== 'cancelled' && (selectedSession.available_seats === undefined || selectedSession.available_seats === null || selectedSession.available_seats > 0);

  return (
    <div className="min-h-screen bg-white pb-24 lg:pb-0">
      {/* Header */}
      <header className="border-b border-gray-200 bg-white sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <Link to="/" className="text-2xl font-bold text-indigo-600">DataSense</Link>
          <nav className="flex items-center gap-6">
            <Link to="/" className="text-sm text-gray-600 hover:text-gray-900">All Workshops</Link>
          </nav>
        </div>
      </header>

      {/* Hero Section */}
      <section className="bg-gradient-to-br from-indigo-600 via-purple-600 to-pink-500 text-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-20">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-10 items-center">
            <div>
              <span className="inline-block px-3 py-1 bg-white/20 rounded-full text-sm font-medium mb-4">
                {workshop.service_type || 'Workshop'}
              </span>
              <h1 className="text-3xl lg:text-5xl font-bold mb-4">{workshop.title}</h1>
              {workshop.subtitle && (
                <p className="text-lg text-indigo-100 mb-6">{workshop.subtitle}</p>
              )}
              {workshop.instructor_name && (
                <div className="flex items-center gap-3 mb-6">
                  <div className="w-10 h-10 rounded-full bg-white/20 flex items-center justify-center text-lg font-bold">
                    {workshop.instructor_name.charAt(0)}
                  </div>
                  <div>
                    <p className="font-medium">{workshop.instructor_name}</p>
                    {workshop.instructor_bio && <p className="text-sm text-indigo-200 line-clamp-1">{workshop.instructor_bio}</p>}
                  </div>
                </div>
              )}
              <div className="flex flex-wrap gap-4 text-sm text-indigo-100">
                {workshop.duration_minutes && (
                  <span className="flex items-center gap-1.5">
                    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
                    {workshop.duration_minutes} min
                  </span>
                )}
                {workshop.recording_enabled && (
                  <span className="flex items-center gap-1.5">
                    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 10l4.553-2.276A1 1 0 0121 8.618v6.764a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z" /></svg>
                    Recording Included
                  </span>
                )}
                {workshop.certificate_enabled && (
                  <span className="flex items-center gap-1.5">
                    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4M7.835 4.697a3.42 3.42 0 001.946-.806 3.42 3.42 0 014.438 0 3.42 3.42 0 001.946.806 3.42 3.42 0 013.138 3.138 3.42 3.42 0 00.806 1.946 3.42 3.42 0 010 4.438 3.42 3.42 0 00-.806 1.946 3.42 3.42 0 01-3.138 3.138 3.42 3.42 0 00-1.946.806 3.42 3.42 0 01-4.438 0 3.42 3.42 0 00-1.946-.806 3.42 3.42 0 01-3.138-3.138 3.42 3.42 0 00-.806-1.946 3.42 3.42 0 010-4.438 3.42 3.42 0 00.806-1.946 3.42 3.42 0 013.138-3.138z" /></svg>
                    Certificate
                  </span>
                )}
              </div>
            </div>
            {workshop.poster_url ? (
              <div className="rounded-xl overflow-hidden shadow-2xl">
                <img src={workshop.poster_url} alt={workshop.title} className="w-full h-auto" />
              </div>
            ) : (
              <div className="hidden lg:flex items-center justify-center rounded-xl bg-white/10 h-72">
                <span className="text-8xl">📚</span>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Countdown Timer */}
      {countdown && nextSession && (
        <div className="bg-indigo-50 border-b border-indigo-100">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
            <div className="flex flex-col sm:flex-row items-center justify-center gap-4 text-center">
              <p className="text-sm font-medium text-indigo-700">Next session starts in:</p>
              <div className="flex gap-3">
                {[
                  { label: 'Days', value: countdown.days },
                  { label: 'Hours', value: countdown.hours },
                  { label: 'Min', value: countdown.minutes },
                  { label: 'Sec', value: countdown.seconds },
                ].map(item => (
                  <div key={item.label} className="bg-white rounded-lg px-3 py-2 shadow-sm min-w-[56px]">
                    <p className="text-xl font-bold text-indigo-700">{String(item.value).padStart(2, '0')}</p>
                    <p className="text-xs text-gray-500">{item.label}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Main Content */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-10">
          {/* Left Column - Content */}
          <div className="lg:col-span-2 space-y-12">
            {/* Description */}
            {workshop.long_description && (
              <section>
                <h2 className="text-2xl font-bold text-gray-900 mb-4">About This Workshop</h2>
                <div className="prose prose-gray max-w-none text-gray-600 leading-relaxed whitespace-pre-line">
                  {workshop.long_description}
                </div>
              </section>
            )}

            {/* Curriculum */}
            {curriculum.length > 0 && (
              <section>
                <h2 className="text-2xl font-bold text-gray-900 mb-4">Curriculum / Agenda</h2>
                <div className="space-y-3">
                  {curriculum.map((item: any, idx: number) => (
                    <AccordionItem key={idx} title={item.title || `Module ${idx + 1}`} defaultOpen={idx === 0}>
                      <p>{item.description || item.content || 'Details coming soon.'}</p>
                      {item.topics && Array.isArray(item.topics) && (
                        <ul className="mt-3 space-y-1.5">
                          {item.topics.map((topic: string, tIdx: number) => (
                            <li key={tIdx} className="flex items-start gap-2">
                              <svg className="w-4 h-4 text-indigo-500 mt-0.5 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                              </svg>
                              {topic}
                            </li>
                          ))}
                        </ul>
                      )}
                    </AccordionItem>
                  ))}
                </div>
              </section>
            )}

            {/* Prerequisites */}
            {workshop.prerequisites && (
              <section>
                <h2 className="text-2xl font-bold text-gray-900 mb-4">Prerequisites</h2>
                <div className="bg-amber-50 border border-amber-200 rounded-lg p-5 text-sm text-amber-900 whitespace-pre-line leading-relaxed">
                  {workshop.prerequisites}
                </div>
              </section>
            )}

            {/* Who Should Attend */}
            {workshop.who_should_attend && (
              <section>
                <h2 className="text-2xl font-bold text-gray-900 mb-4">Who Should Attend</h2>
                <div className="bg-indigo-50 border border-indigo-200 rounded-lg p-5 text-sm text-indigo-900 whitespace-pre-line leading-relaxed">
                  {workshop.who_should_attend}
                </div>
              </section>
            )}

            {/* FAQs */}
            {faqs.length > 0 && (
              <section>
                <h2 className="text-2xl font-bold text-gray-900 mb-4">Frequently Asked Questions</h2>
                <div className="space-y-3">
                  {faqs.map((faq: any, idx: number) => (
                    <AccordionItem key={idx} title={faq.question || faq.q || `Question ${idx + 1}`}>
                      <p>{faq.answer || faq.a || 'Answer coming soon.'}</p>
                    </AccordionItem>
                  ))}
                </div>
              </section>
            )}

            {/* Testimonials */}
            {testimonials.length > 0 && (
              <section>
                <h2 className="text-2xl font-bold text-gray-900 mb-4">What Past Attendees Say</h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {testimonials.map((t) => (
                    <div key={t.id} className="bg-gray-50 rounded-lg p-5 border border-gray-200">
                      {t.rating && (
                        <div className="flex gap-0.5 mb-2">
                          {Array.from({ length: 5 }).map((_, i) => (
                            <svg key={i} className={`w-4 h-4 ${i < t.rating! ? 'text-yellow-400' : 'text-gray-300'}`} fill="currentColor" viewBox="0 0 20 20">
                              <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z" />
                            </svg>
                          ))}
                        </div>
                      )}
                      <p className="text-sm text-gray-700 leading-relaxed mb-3">"{t.content}"</p>
                      {t.attendee_name && (
                        <p className="text-xs font-medium text-gray-500">- {t.attendee_name}</p>
                      )}
                    </div>
                  ))}
                </div>
              </section>
            )}
          </div>

          {/* Right Column - Sidebar */}
          <div className="lg:col-span-1">
            <div className="sticky top-24 space-y-6">
              {/* Pricing Card */}
              <div className="bg-white border border-gray-200 rounded-xl p-6 shadow-sm">
                <div className="text-center mb-6">
                  <p className="text-3xl font-bold text-gray-900">{formatPrice(workshop.price_amount)}</p>
                  {workshop.price_amount > 0 && <p className="text-sm text-gray-500 mt-1">per person</p>}
                </div>

                {/* Session Selector */}
                {upcomingSessions.length > 0 && (
                  <div className="mb-6">
                    <label className="block text-sm font-medium text-gray-700 mb-2">Select Session</label>
                    <div className="space-y-2">
                      {upcomingSessions.map(session => (
                        <button
                          key={session.id}
                          onClick={() => setSelectedSessionId(session.id)}
                          className={`w-full text-left px-4 py-3 rounded-lg border-2 transition-colors ${
                            selectedSessionId === session.id
                              ? 'border-indigo-600 bg-indigo-50'
                              : 'border-gray-200 hover:border-gray-300'
                          }`}
                        >
                          <p className="text-sm font-medium text-gray-900">{formatDate(session.start_at)}</p>
                          <p className="text-xs text-gray-500 mt-0.5">
                            {formatTime(session.start_at, session.timezone)}
                            {session.end_at && ` - ${formatTime(session.end_at, session.timezone)}`}
                            {session.timezone && ` (${session.timezone})`}
                          </p>
                          <div className="mt-1.5">
                            <SeatBadge session={session} />
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {upcomingSessions.length === 0 && (
                  <div className="mb-6 text-center py-4">
                    <p className="text-sm text-gray-500">No upcoming sessions scheduled.</p>
                    <p className="text-xs text-gray-400 mt-1">Check back soon for new dates.</p>
                  </div>
                )}

                {/* Coupon Input */}
                <div className="mb-6">
                  <label className="block text-sm font-medium text-gray-700 mb-2">Have a coupon?</label>
                  <input
                    type="text"
                    value={couponCode}
                    onChange={(e) => setCouponCode(e.target.value.toUpperCase())}
                    placeholder="Enter code"
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                  />
                </div>

                {/* Book Now Button */}
                <button
                  onClick={handleBookNow}
                  disabled={!isBookable}
                  className={`w-full py-3 rounded-lg font-semibold text-white transition-colors ${
                    isBookable
                      ? 'bg-indigo-600 hover:bg-indigo-700'
                      : 'bg-gray-300 cursor-not-allowed'
                  }`}
                >
                  {selectedSession?.available_seats !== undefined && selectedSession.available_seats <= 0
                    ? 'Join Waitlist'
                    : 'Book Now'}
                </button>

                {/* Share */}
                <button
                  onClick={handleCopyLink}
                  className="w-full mt-3 py-2.5 rounded-lg border border-gray-200 text-sm text-gray-600 hover:bg-gray-50 transition-colors flex items-center justify-center gap-2"
                >
                  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8.684 13.342C8.886 12.938 9 12.482 9 12c0-.482-.114-.938-.316-1.342m0 2.684a3 3 0 110-2.684m0 2.684l6.632 3.316m-6.632-6l6.632-3.316m0 0a3 3 0 105.367-2.684 3 3 0 00-5.367 2.684zm0 9.316a3 3 0 105.368 2.684 3 3 0 00-5.368-2.684z" />
                  </svg>
                  {copied ? 'Link Copied!' : 'Share this Workshop'}
                </button>
              </div>

              {/* Quick Info */}
              <div className="bg-gray-50 rounded-xl p-5 space-y-3 text-sm">
                {workshop.duration_minutes && (
                  <div className="flex items-center gap-3">
                    <svg className="w-5 h-5 text-gray-400 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
                    <span className="text-gray-700">Duration: {workshop.duration_minutes} minutes</span>
                  </div>
                )}
                {workshop.recording_enabled && (
                  <div className="flex items-center gap-3">
                    <svg className="w-5 h-5 text-gray-400 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 10l4.553-2.276A1 1 0 0121 8.618v6.764a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z" /></svg>
                    <span className="text-gray-700">Recording access included</span>
                  </div>
                )}
                {workshop.certificate_enabled && (
                  <div className="flex items-center gap-3">
                    <svg className="w-5 h-5 text-gray-400 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4M7.835 4.697a3.42 3.42 0 001.946-.806 3.42 3.42 0 014.438 0 3.42 3.42 0 001.946.806 3.42 3.42 0 013.138 3.138 3.42 3.42 0 00.806 1.946 3.42 3.42 0 010 4.438 3.42 3.42 0 00-.806 1.946 3.42 3.42 0 01-3.138 3.138 3.42 3.42 0 00-1.946.806 3.42 3.42 0 01-4.438 0 3.42 3.42 0 00-1.946-.806 3.42 3.42 0 01-3.138-3.138 3.42 3.42 0 00-.806-1.946 3.42 3.42 0 010-4.438 3.42 3.42 0 00.806-1.946 3.42 3.42 0 013.138-3.138z" /></svg>
                    <span className="text-gray-700">Certificate of completion</span>
                  </div>
                )}
                {workshop.max_seats && (
                  <div className="flex items-center gap-3">
                    <svg className="w-5 h-5 text-gray-400 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z" /></svg>
                    <span className="text-gray-700">Limited to {workshop.max_seats} seats</span>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Sticky Mobile Bottom Bar */}
      <div className="fixed bottom-0 left-0 right-0 bg-white border-t border-gray-200 p-4 lg:hidden z-40">
        <div className="flex items-center justify-between gap-4 max-w-7xl mx-auto">
          <div>
            <p className="text-xl font-bold text-gray-900">{formatPrice(workshop.price_amount)}</p>
            {selectedSession && (
              <p className="text-xs text-gray-500">{formatDate(selectedSession.start_at)}</p>
            )}
          </div>
          <button
            onClick={handleBookNow}
            disabled={!isBookable}
            className={`px-6 py-3 rounded-lg font-semibold text-white transition-colors ${
              isBookable
                ? 'bg-indigo-600 hover:bg-indigo-700'
                : 'bg-gray-300 cursor-not-allowed'
            }`}
          >
            {selectedSession?.available_seats !== undefined && selectedSession.available_seats <= 0
              ? 'Join Waitlist'
              : 'Book Now'}
          </button>
        </div>
      </div>
    </div>
  );
}
