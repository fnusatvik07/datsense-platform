import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import api from '@/lib/api';

export default function HomePage() {
  const { data: workshops, isLoading } = useQuery({
    queryKey: ['public-workshops'],
    queryFn: () => api.get('/public/workshops').then(r => r.data),
  });

  return (
    <div className="min-h-screen bg-white">
      {/* Header */}
      <header className="border-b border-gray-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <Link to="/" className="text-2xl font-bold text-indigo-600">DataSense</Link>
          <nav className="flex items-center gap-6">
            <Link to="/admin/login" className="text-sm text-gray-600 hover:text-gray-900">Admin</Link>
          </nav>
        </div>
      </header>

      {/* Hero */}
      <section className="bg-gradient-to-br from-indigo-600 via-purple-600 to-pink-500 text-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20 lg:py-28 text-center">
          <h1 className="text-4xl lg:text-6xl font-bold mb-6">
            Learn from Industry Experts
          </h1>
          <p className="text-lg lg:text-xl text-indigo-100 max-w-2xl mx-auto mb-8">
            Join hands-on workshops on Data Science, Machine Learning, System Design, and more.
            Build real skills with live, interactive sessions.
          </p>
          <a href="#workshops" className="inline-block bg-white text-indigo-600 px-8 py-3 rounded-lg font-semibold hover:bg-indigo-50 transition-colors">
            Browse Workshops
          </a>
        </div>
      </section>

      {/* Workshops Grid */}
      <section id="workshops" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <h2 className="text-3xl font-bold text-gray-900 mb-8">Upcoming Workshops</h2>

        {isLoading ? (
          <div className="text-center py-12 text-gray-500">Loading workshops...</div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {(workshops || []).map((workshop: any) => (
              <Link
                key={workshop.id || workshop.slug}
                to={`/workshop/${workshop.slug}`}
                className="bg-white rounded-xl border border-gray-200 overflow-hidden hover:shadow-lg transition-shadow group"
              >
                {workshop.poster_url ? (
                  <img src={workshop.poster_url} alt={workshop.title} className="w-full h-48 object-cover group-hover:scale-105 transition-transform duration-300" />
                ) : (
                  <div className="w-full h-48 bg-gradient-to-br from-indigo-100 to-purple-100 flex items-center justify-center">
                    <span className="text-5xl">📚</span>
                  </div>
                )}
                <div className="p-5">
                  <span className="text-xs font-semibold text-indigo-600 uppercase tracking-wide">{workshop.service_type || 'Workshop'}</span>
                  <h3 className="text-lg font-semibold text-gray-900 mt-2 mb-2">{workshop.title}</h3>
                  <p className="text-sm text-gray-500 line-clamp-2 mb-4">{workshop.short_description}</p>
                  <div className="flex items-center justify-between">
                    <span className="text-xl font-bold text-gray-900">
                      {workshop.price_amount === 0 ? 'Free' : `₹${(workshop.price_amount / 100).toLocaleString()}`}
                    </span>
                    {workshop.instructor_name && (
                      <span className="text-sm text-gray-500">by {workshop.instructor_name}</span>
                    )}
                  </div>
                </div>
              </Link>
            ))}
          </div>
        )}

        {!isLoading && (!workshops || workshops.length === 0) && (
          <div className="text-center py-16">
            <p className="text-xl text-gray-500">No workshops available right now.</p>
            <p className="text-gray-400 mt-2">Check back soon!</p>
          </div>
        )}
      </section>

      {/* Footer */}
      <footer className="bg-gray-900 text-gray-400 py-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <p className="text-2xl font-bold text-white mb-2">DataSense</p>
          <p className="text-sm">Empowering learners through expert-led workshops</p>
          <p className="text-xs mt-4">&copy; 2024 DataSense. All rights reserved.</p>
        </div>
      </footer>
    </div>
  );
}
