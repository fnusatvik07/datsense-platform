# DataSense Workshop Platform

A production-grade workshop booking and creator commerce platform inspired by Topmate. Built for DataSense to create, publish, sell, and manage workshops from one place.

## Tech Stack

### Backend
- **Framework**: FastAPI (Python 3.11+)
- **Database**: PostgreSQL + SQLAlchemy 2.0 (async)
- **Migrations**: Alembic
- **Auth**: JWT (python-jose) + bcrypt
- **Payments**: Razorpay
- **Email**: Resend
- **File Storage**: Cloudinary
- **Background Jobs**: APScheduler
- **Cache/Queue**: Redis

### Frontend
- **Framework**: React 19 + TypeScript
- **Build Tool**: Vite
- **Styling**: TailwindCSS v4
- **Routing**: React Router
- **Data Fetching**: TanStack React Query
- **Forms**: React Hook Form + Zod
- **Icons**: Lucide React
- **Animations**: Framer Motion

---

## Prerequisites

- **Python 3.11+**
- **Node.js 18+** and npm
- **PostgreSQL 14+**
- **Redis** (optional, for background jobs)

---

## Getting Started

### 1. Clone the repository

```bash
git clone https://github.com/fnusatvik07/datsense-platform.git
cd datsense-platform
```

### 2. Set up the database

```bash
# Create a PostgreSQL database
createdb datasense

# Or via psql
psql -c "CREATE DATABASE datasense;"
```

### 3. Set up the backend

```bash
cd backend

# Create and configure environment variables
cp .env.example .env
# Edit .env with your database URL, API keys, etc.
```

**Key `.env` variables to configure:**

| Variable | Description | Example |
|----------|-------------|---------|
| `DATABASE_URL` | PostgreSQL connection string | `postgresql+asyncpg://user@localhost:5432/datasense` |
| `SECRET_KEY` | JWT signing key | Any random string |
| `RAZORPAY_KEY_ID` | Razorpay API key | `rzp_test_xxx` |
| `RAZORPAY_KEY_SECRET` | Razorpay secret | From Razorpay dashboard |
| `RESEND_API_KEY` | Resend email API key | `re_xxx` |
| `CLOUDINARY_CLOUD_NAME` | Cloudinary cloud name | From Cloudinary dashboard |

```bash
# Install Python dependencies
pip install fastapi "uvicorn[standard]" python-multipart "sqlalchemy[asyncio]" asyncpg \
  alembic "python-jose[cryptography]" bcrypt pydantic pydantic-settings email-validator \
  razorpay resend cloudinary redis apscheduler python-slugify httpx

# Seed the database (creates tables + admin user)
python seed.py
```

### 4. Set up the frontend

```bash
cd frontend

# Install dependencies
npm install

# Create frontend env (optional)
echo 'VITE_API_URL=http://localhost:8000/api/v1' > .env.local
```

### 5. Start the servers

**Terminal 1 - Backend:**
```bash
cd backend
uvicorn app.main:app --reload --port 8000
```

**Terminal 2 - Frontend:**
```bash
cd frontend
npm run dev
```

### 6. Open the app

| URL | Description |
|-----|-------------|
| http://localhost:5173 | Public homepage |
| http://localhost:5173/admin/login | Admin login |
| http://localhost:8000/health | Backend health check |
| http://localhost:8000/docs | Swagger API docs |

### 7. Admin credentials

```
Email:    admin@datasense.live
Password: admin123
```

> Change these credentials in production!

---

## Project Structure

```
datsense-platform/
├── backend/
│   ├── app/
│   │   ├── api/routes/        # API endpoints (10 route modules)
│   │   ├── core/              # Config, security, dependencies
│   │   ├── db/                # Database engine & session
│   │   ├── models/            # SQLAlchemy models (11 models)
│   │   ├── schemas/           # Pydantic schemas (30+ schemas)
│   │   ├── services/          # Business logic (email, payments, files)
│   │   ├── workers/           # Background jobs (reminders)
│   │   ├── utils/             # Helpers (slug, CSV export)
│   │   └── main.py            # FastAPI app entry point
│   ├── alembic/               # Database migrations
│   ├── seed.py                # Database seeding script
│   ├── .env.example           # Environment template
│   └── alembic.ini            # Alembic config
├── frontend/
│   ├── src/
│   │   ├── app/               # App root (router setup)
│   │   ├── components/
│   │   │   ├── admin/         # Admin layout (sidebar)
│   │   │   └── shared/        # Reusable components
│   │   ├── pages/
│   │   │   ├── admin/         # Admin dashboard pages (8)
│   │   │   └── public/        # Public-facing pages (4)
│   │   ├── hooks/             # Custom React hooks
│   │   ├── services/          # API service layer
│   │   ├── lib/               # Utilities (API client, cn())
│   │   └── types/             # TypeScript interfaces
│   ├── vite.config.ts
│   └── package.json
├── pyproject.toml
└── README.md
```

---

## Features

### MVP (Current)
- Admin authentication (JWT)
- Workshop CRUD with multi-session support
- Poster image upload (Cloudinary)
- Public workshop landing pages (SEO-friendly)
- Razorpay payment integration
- Booking flow with confirmation
- Email automation (confirmation, 24h/1h reminders, follow-up)
- Admin bookings dashboard with filters & CSV export
- Analytics dashboard (revenue, bookings, trends)
- Payouts summary
- Testimonials collection & management
- Coupon system (flat/percentage, workshop-specific or global)
- Templates for quick workshop creation

### Phase 2 (Planned)
- Course/digital product support
- Packages & priority DM
- Referral system
- Certificate generation
- WhatsApp reminders
- Zoom/Google Meet OAuth
- Creator profile pages
- Affiliate model

---

## API Endpoints

### Auth
- `POST /api/v1/auth/login` - Admin login
- `GET /api/v1/auth/me` - Current admin info

### Workshops
- `POST /api/v1/admin/workshops` - Create workshop
- `GET /api/v1/admin/workshops` - List workshops
- `PATCH /api/v1/admin/workshops/{id}` - Update workshop
- `POST /api/v1/admin/workshops/{id}/publish` - Publish
- `POST /api/v1/admin/workshops/{id}/duplicate` - Duplicate
- `GET /api/v1/public/workshops/{slug}` - Public workshop page

### Sessions
- `POST /api/v1/admin/workshops/{id}/sessions` - Add session
- `PATCH /api/v1/admin/sessions/{id}` - Update session
- `GET /api/v1/public/workshops/{slug}/sessions` - Public sessions

### Bookings
- `POST /api/v1/bookings/initiate` - Start booking
- `POST /api/v1/bookings/confirm` - Confirm payment
- `GET /api/v1/admin/bookings` - List bookings
- `POST /api/v1/admin/bookings/{id}/refund` - Refund
- `GET /api/v1/admin/bookings/export` - CSV export

### Payments
- `POST /api/v1/payments/razorpay/webhook` - Webhook handler
- `GET /api/v1/admin/payments/summary` - Payment stats

### Analytics
- `GET /api/v1/admin/analytics/overview` - Key metrics
- `GET /api/v1/admin/analytics/revenue` - Revenue breakdown
- `GET /api/v1/admin/analytics/bookings` - Booking trends

### Coupons
- `POST /api/v1/admin/coupons` - Create coupon
- `POST /api/v1/coupons/validate` - Validate coupon (public)

### Testimonials
- `POST /api/v1/bookings/{id}/testimonial` - Submit (public)
- `PATCH /api/v1/admin/testimonials/{id}` - Approve/feature

---

## License

Private - DataSense Internal
