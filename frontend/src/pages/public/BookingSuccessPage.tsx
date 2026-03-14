import { Link, useLocation } from 'react-router-dom';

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

function buildGoogleCalendarUrl(title: string, startAt: string, endAt: string | null, timezone?: string) {
  const fmt = (d: string) => new Date(d).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
  const start = fmt(startAt);
  const end = endAt ? fmt(endAt) : fmt(new Date(new Date(startAt).getTime() + 2 * 60 * 60 * 1000).toISOString());

  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text: title,
    dates: `${start}/${end}`,
    details: `You're registered for ${title} via DataSense.`,
  });
  if (timezone) params.set('ctz', timezone);

  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

export default function BookingSuccessPage() {
  const location = useLocation();
  const state = location.state as {
    workshop_title?: string;
    session_start?: string;
    session_end?: string | null;
    session_timezone?: string;
    booking_id?: string;
  } | null;

  const workshopTitle = state?.workshop_title || 'Your Workshop';
  const sessionStart = state?.session_start;
  const sessionEnd = state?.session_end;
  const sessionTimezone = state?.session_timezone;

  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
      <div className="max-w-md w-full">
        <div className="bg-white rounded-2xl border border-gray-200 shadow-sm p-8 text-center">
          {/* Animated Checkmark */}
          <div className="mx-auto w-20 h-20 bg-green-100 rounded-full flex items-center justify-center mb-6 animate-[scaleIn_0.5s_ease-out]">
            <svg className="w-10 h-10 text-green-600 animate-[drawCheck_0.4s_ease-out_0.3s_both]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
            </svg>
          </div>

          <h1 className="text-2xl font-bold text-gray-900 mb-2">Booking Confirmed!</h1>
          <p className="text-gray-500 mb-6">You're all set for the workshop.</p>

          {/* Workshop Details */}
          <div className="bg-gray-50 rounded-xl p-5 mb-6 text-left">
            <h3 className="font-semibold text-gray-900 mb-3">{workshopTitle}</h3>
            {sessionStart && (
              <div className="space-y-1.5 text-sm">
                <div className="flex items-center gap-2 text-gray-600">
                  <svg className="w-4 h-4 text-gray-400 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                  </svg>
                  {formatDate(sessionStart)}
                </div>
                <div className="flex items-center gap-2 text-gray-600">
                  <svg className="w-4 h-4 text-gray-400 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                  {formatTime(sessionStart, sessionTimezone)}
                  {sessionEnd && ` - ${formatTime(sessionEnd, sessionTimezone)}`}
                  {sessionTimezone && ` (${sessionTimezone})`}
                </div>
              </div>
            )}
            {state?.booking_id && (
              <p className="text-xs text-gray-400 mt-3">Booking ID: {state.booking_id}</p>
            )}
          </div>

          {/* Email Notice */}
          <div className="flex items-start gap-3 bg-indigo-50 rounded-lg p-4 mb-6 text-left">
            <svg className="w-5 h-5 text-indigo-600 shrink-0 mt-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
            </svg>
            <p className="text-sm text-indigo-800">
              You'll receive a confirmation email shortly with all the details and joining link.
            </p>
          </div>

          {/* Actions */}
          <div className="space-y-3">
            {sessionStart && (
              <a
                href={buildGoogleCalendarUrl(workshopTitle, sessionStart, sessionEnd || null, sessionTimezone)}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full inline-flex items-center justify-center gap-2 py-3 bg-white border border-gray-200 rounded-lg text-sm font-medium text-gray-700 hover:bg-gray-50 transition-colors"
              >
                <svg className="w-5 h-5 text-gray-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                </svg>
                Add to Google Calendar
              </a>
            )}

            <Link
              to="/"
              className="w-full inline-flex items-center justify-center py-3 bg-indigo-600 text-white rounded-lg text-sm font-semibold hover:bg-indigo-700 transition-colors"
            >
              Browse More Workshops
            </Link>
          </div>
        </div>

        {/* Footer text */}
        <p className="text-center text-xs text-gray-400 mt-6">
          Need help? Reach out to us at support@datasense.com
        </p>
      </div>
    </div>
  );
}
