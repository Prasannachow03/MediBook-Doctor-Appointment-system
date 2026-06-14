# ⚡ MediBook — Quick Start Commands
# Run these in order to get the project running from scratch

# ============================================================
# STEP 1: Prerequisites Check
# ============================================================
# Ensure these are installed on your machine:
node --version         # Should be >= 18
npm --version          # Should be >= 9
psql --version         # PostgreSQL >= 14

# Optional but recommended:
redis-server --version # Redis >= 6

# ============================================================
# STEP 2: Project Setup
# ============================================================

# 2a. Navigate into the project folder
cd MediBook-Doctor-Appointment-System

# 2b. Install backend dependencies
cd backend
npm install

# 2c. Install frontend dependencies
cd ../frontend
npm install

# ============================================================
# STEP 3: Database Setup
# ============================================================

# 3a. Start PostgreSQL (Mac with Homebrew)
brew services start postgresql@14

# 3a. Start PostgreSQL (Ubuntu/Linux)
sudo service postgresql start

# 3a. Start PostgreSQL (Windows)
# Start via Services or pgAdmin

# 3b. Create the database
psql -U postgres -c "CREATE DATABASE medibook;"

# 3c. Run the schema (creates all tables, triggers, seed data)
psql -U postgres -d medibook -f backend/schema.sql

# Verify tables were created:
psql -U postgres -d medibook -c "\dt"

# ============================================================
# STEP 4: Environment Variables
# ============================================================

# 4a. Copy and configure backend env
cd backend
cp .env.example .env
# Now EDIT .env with your actual values:
# - DB_PASSWORD = your postgres password
# - JWT_SECRET = generate a random 64-char string
# - JWT_REFRESH_SECRET = generate another random 64-char string
# (You can use: node -e "console.log(require('crypto').randomBytes(64).toString('hex'))")

# 4b. Copy and configure frontend env
cd ../frontend
cp .env.example .env
# VITE_API_URL=http://localhost:5000/api  (default, no change needed for local dev)

# ============================================================
# STEP 5: Generate Secure JWT Secrets (run in terminal)
# ============================================================
node -e "console.log('JWT_SECRET=' + require('crypto').randomBytes(64).toString('hex'))"
node -e "console.log('JWT_REFRESH_SECRET=' + require('crypto').randomBytes(64).toString('hex'))"
# Copy these values into your backend/.env file

# ============================================================
# STEP 6: Run the Application (2 separate terminals)
# ============================================================

# Terminal 1 — Start Backend
cd backend
npm run dev
# → Backend running at http://localhost:5000
# → API: http://localhost:5000/api
# → Health: http://localhost:5000/api/health

# Terminal 2 — Start Frontend
cd frontend
npm run dev
# → Frontend running at http://localhost:5173

# ============================================================
# STEP 7: Test the App
# ============================================================
# Open browser: http://localhost:5173
#
# Demo logins (seeded in schema.sql):
# Admin:   admin@medibook.com  / Admin@123
# Doctor:  doctor@medibook.com / Doctor@123
# Patient: patient@medibook.com / Patient@123
#
# NOTE: The seeded passwords are bcrypt hashes. If login fails,
# re-hash using: node -e "const b=require('bcrypt'); b.hash('Admin@123',12).then(console.log)"
# and update the hash in the seed section of schema.sql, then re-run it.

# ============================================================
# STEP 8: Optional — Redis Setup
# ============================================================
# Mac
brew install redis
brew services start redis

# Ubuntu
sudo apt-get install redis-server
sudo systemctl start redis-server

# Test Redis
redis-cli ping  # Should return PONG

# ============================================================
# STEP 9: Optional — Stripe Setup
# ============================================================
# 1. Go to https://stripe.com and create a free account
# 2. Get your test keys from Dashboard > Developers > API Keys
# 3. Add to backend/.env:
#    STRIPE_SECRET_KEY=sk_test_...
#    STRIPE_PUBLISHABLE_KEY=pk_test_...
# 4. Add to frontend/.env:
#    VITE_STRIPE_PUBLISHABLE_KEY=pk_test_...

# ============================================================
# STEP 10: Optional — Cloudinary Setup (Profile Photos)
# ============================================================
# 1. Go to https://cloudinary.com and create a free account
# 2. Get your credentials from Dashboard
# 3. Add to backend/.env:
#    CLOUDINARY_CLOUD_NAME=your_cloud_name
#    CLOUDINARY_API_KEY=your_api_key
#    CLOUDINARY_API_SECRET=your_api_secret

# ============================================================
# STEP 11: Optional — Email Setup (Gmail SMTP)
# ============================================================
# 1. Enable 2FA on your Gmail account
# 2. Generate an App Password: Google Account > Security > App Passwords
# 3. Add to backend/.env:
#    EMAIL_USER=your_gmail@gmail.com
#    EMAIL_PASS=your_16_char_app_password
#    EMAIL_FROM=MediBook <your_gmail@gmail.com>

# ============================================================
# DEPLOYMENT
# ============================================================

# --- Frontend → Vercel ---
cd frontend
npm run build
# Push to GitHub
# Connect repo at vercel.com
# Set env: VITE_API_URL=https://your-backend.onrender.com/api
# Deploy!

# --- Backend → Render ---
# 1. Push to GitHub
# 2. Go to render.com > New Web Service
# 3. Connect your repo
# 4. Build command: npm install
# 5. Start command: node server.js
# 6. Set all environment variables from .env
# 7. Deploy!

# --- Database → Supabase (free PostgreSQL) ---
# 1. Go to supabase.com > New Project
# 2. Get connection string from Settings > Database
# 3. Update DB_* variables in backend .env
# 4. Run schema.sql in Supabase SQL Editor

# ============================================================
# USEFUL PSQL COMMANDS
# ============================================================
psql -U postgres -d medibook

# Inside psql:
\dt                                     # List all tables
SELECT * FROM users;                    # View users
SELECT * FROM doctors;                  # View doctors
SELECT * FROM appointments;             # View appointments
SELECT * FROM specializations;          # View specializations
TRUNCATE appointments RESTART IDENTITY; # Clear appointments
\q                                      # Quit

# ============================================================
# TROUBLESHOOTING
# ============================================================

# Issue: "password authentication failed for user postgres"
# Fix: Update DB_PASSWORD in backend/.env to match your postgres password

# Issue: "Cannot connect to database"
# Fix: Make sure PostgreSQL is running and DB_HOST=localhost

# Issue: Frontend shows CORS error
# Fix: Confirm FRONTEND_URL in backend/.env matches your frontend URL exactly

# Issue: Token expired on page refresh
# Fix: The refresh token mechanism handles this automatically.
#      Make sure JWT_SECRET and JWT_REFRESH_SECRET are set.

# Issue: Socket.io not connecting
# Fix: Make sure VITE_SOCKET_URL in frontend/.env matches backend URL

# Issue: npm install fails
# Fix: Make sure Node >= 18. Try: npm install --legacy-peer-deps

# ============================================================
# PROJECT STRUCTURE SUMMARY
# ============================================================
# backend/
#   server.js          → Entry point
#   config/db.js       → PostgreSQL Pool
#   config/redis.js    → Redis client
#   config/cloudinary.js → File uploads
#   routes/            → Express routers
#   controllers/       → HTTP handlers
#   services/          → Business logic
#   middleware/        → Auth, validation
#   utils/             → Helpers
#   socket/socket.js   → Socket.io handlers
#   schema.sql         → DB schema + seed data
#
# frontend/
#   src/
#     api/axios.js     → Axios + interceptors
#     context/         → Auth + Socket providers
#     pages/           → All page components
#     components/      → Reusable UI components
#     App.jsx          → Routes
#     main.jsx         → Entry point
