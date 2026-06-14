# 🏥 MediBook — Doctor Appointment System

> Production-ready, full-stack Doctor Appointment System with real-time features, role-based access, analytics, and a world-class UI.

---

## 🚀 Tech Stack

| Layer | Technology |
|---|---|
| Frontend | React.js + Tailwind CSS + Framer Motion |
| Backend | Node.js + Express.js (MVC Architecture) |
| Database | PostgreSQL (via pg / node-postgres) |
| Auth | JWT + Refresh Tokens + RBAC |
| Realtime | Socket.io |
| Email | Nodemailer (Gmail SMTP) |
| Payments | Stripe (mock/live) |
| File Uploads | Cloudinary |
| Caching | Redis |
| Charts | Recharts |

---

## 📁 Project Structure

```
medibook/
├── backend/
│   ├── config/
│   │   ├── db.js
│   │   ├── redis.js
│   │   └── cloudinary.js
│   ├── controllers/
│   │   ├── auth.controller.js
│   │   ├── patient.controller.js
│   │   ├── doctor.controller.js
│   │   ├── appointment.controller.js
│   │   ├── admin.controller.js
│   │   └── review.controller.js
│   ├── middleware/
│   │   ├── auth.middleware.js
│   │   ├── role.middleware.js
│   │   ├── validate.middleware.js
│   │   └── rateLimit.middleware.js
│   ├── models/
│   │   ├── user.model.js
│   │   ├── doctor.model.js
│   │   ├── appointment.model.js
│   │   └── review.model.js
│   ├── routes/
│   │   ├── auth.routes.js
│   │   ├── patient.routes.js
│   │   ├── doctor.routes.js
│   │   ├── appointment.routes.js
│   │   ├── admin.routes.js
│   │   └── review.routes.js
│   ├── services/
│   │   ├── auth.service.js
│   │   ├── appointment.service.js
│   │   ├── email.service.js
│   │   ├── payment.service.js
│   │   └── socket.service.js
│   ├── utils/
│   │   ├── apiResponse.js
│   │   ├── asyncHandler.js
│   │   ├── generateToken.js
│   │   └── validators.js
│   ├── socket/
│   │   └── socket.js
│   ├── schema.sql
│   ├── .env.example
│   ├── server.js
│   └── package.json
├── frontend/
│   ├── public/
│   ├── src/
│   │   ├── api/
│   │   │   └── axios.js
│   │   ├── components/
│   │   │   ├── common/
│   │   │   │   ├── Navbar.jsx
│   │   │   │   ├── Sidebar.jsx
│   │   │   │   ├── LoadingSpinner.jsx
│   │   │   │   ├── ProtectedRoute.jsx
│   │   │   │   └── NotificationBell.jsx
│   │   │   ├── patient/
│   │   │   │   ├── DoctorCard.jsx
│   │   │   │   ├── BookingModal.jsx
│   │   │   │   └── AppointmentCard.jsx
│   │   │   ├── doctor/
│   │   │   │   ├── AvailabilityCalendar.jsx
│   │   │   │   └── AppointmentRow.jsx
│   │   │   └── admin/
│   │   │       ├── StatsCard.jsx
│   │   │       └── UserTable.jsx
│   │   ├── context/
│   │   │   ├── AuthContext.jsx
│   │   │   └── SocketContext.jsx
│   │   ├── hooks/
│   │   │   ├── useAuth.js
│   │   │   └── useSocket.js
│   │   ├── pages/
│   │   │   ├── Landing.jsx
│   │   │   ├── auth/
│   │   │   │   ├── Login.jsx
│   │   │   │   └── Register.jsx
│   │   │   ├── patient/
│   │   │   │   ├── PatientDashboard.jsx
│   │   │   │   ├── SearchDoctors.jsx
│   │   │   │   └── MyAppointments.jsx
│   │   │   ├── doctor/
│   │   │   │   ├── DoctorDashboard.jsx
│   │   │   │   └── ManageAvailability.jsx
│   │   │   └── admin/
│   │   │       └── AdminDashboard.jsx
│   │   ├── store/
│   │   │   └── useStore.js
│   │   ├── utils/
│   │   │   └── helpers.js
│   │   ├── App.jsx
│   │   ├── main.jsx
│   │   └── index.css
│   ├── tailwind.config.js
│   ├── vite.config.js
│   └── package.json
└── README.md
```

---

## ⚙️ Setup Instructions

### Prerequisites
- Node.js >= 18
- PostgreSQL >= 14
- Redis (optional but recommended)
- A Cloudinary account (optional)
- A Stripe account (optional for payments)

---

### 1. Clone & Install

```bash
# Clone the repo
git clone https://github.com/yourusername/medibook.git
cd medibook

# Backend
cd backend
npm install

# Frontend
cd ../frontend
npm install
```

---

### 2. Database Setup

```bash
# Create the PostgreSQL database
psql -U postgres
CREATE DATABASE medibook;
\q

# Run schema
psql -U postgres -d medibook -f backend/schema.sql
```

---

### 3. Environment Variables

Copy `backend/.env.example` to `backend/.env` and fill in your values.

```bash
cp backend/.env.example backend/.env
```

---

### 4. Run the App

```bash
# Terminal 1 — Backend
cd backend
npm run dev

# Terminal 2 — Frontend
cd frontend
npm run dev
```

- Backend: http://localhost:5000
- Frontend: http://localhost:5173

---

## 🔐 Default Test Credentials

| Role | Email | Password |
|---|---|---|
| Admin | admin@medibook.com | Admin@123 |
| Doctor | doctor@medibook.com | Doctor@123 |
| Patient | patient@medibook.com | Patient@123 |

(These are seeded by the schema.sql file)

---

## 📡 Sample API Endpoints

```
POST   /api/auth/register
POST   /api/auth/login
POST   /api/auth/refresh-token

GET    /api/doctors?specialization=&location=&rating=&page=
GET    /api/doctors/:id
GET    /api/doctors/:id/availability

POST   /api/appointments
GET    /api/appointments/my
PUT    /api/appointments/:id/cancel
PUT    /api/appointments/:id/reschedule

GET    /api/admin/users
GET    /api/admin/analytics
PUT    /api/admin/doctors/:id/approve

POST   /api/reviews
GET    /api/reviews/doctor/:doctorId
```

---

## 🔥 Key Features

- JWT Auth + Refresh Token rotation
- Role-based access (Admin / Doctor / Patient)
- Real-time appointment status via Socket.io
- Live notifications bell
- Interactive calendar booking
- Stripe payment integration
- Email notifications via Nodemailer
- Analytics dashboard with Recharts
- Cloudinary profile photo uploads
- Redis caching for doctor search
- Dark mode
- Fully responsive mobile UI

---

## 🚀 Deployment

### Frontend → Vercel
```bash
cd frontend
npm run build
# Push to GitHub, connect to Vercel, set VITE_API_URL env var
```

### Backend → Render
- Create a new Web Service on render.com
- Connect your GitHub repo
- Set environment variables
- Build command: `npm install`
- Start command: `node server.js`

### Database → Supabase or Railway (PostgreSQL)
- Create a free PostgreSQL instance
- Run schema.sql via the SQL editor

---

## 🔒 Security Best Practices Implemented

- Helmet.js for HTTP headers
- Rate limiting on auth routes
- Input validation via express-validator
- SQL injection prevention (parameterized queries)
- CORS configured for specific origins
- Bcrypt password hashing (12 rounds)
- Refresh token rotation
- Role-based middleware on all protected routes
