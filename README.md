# Shree Ambika Beauty Parlour — Full-Stack Web Application

A full-stack web application for **Shree Ambika Beauty Parlour**, featuring dynamic treatment packages, online appointment scheduling, interactive beauty gallery, contact inquiry handling, an AI beauty consultant widget, and a dedicated **Owner-Only Admin Management Panel**.

The frontend visual design, aesthetic, color palette, typography, responsive layouts, and existing components have been strictly preserved, with full dynamic database connectivity and security engineered into the application.

---

## 🚀 Key Features

### 🌟 Public Customer Features
- **Hero & Story**: Introducing Shree Ambika parlour services and natural glow treatments.
- **Dynamic Treatments & Packages (`/content`)**:
  - Live packages grouped by category: Skin Care, Hair Treatments, Spa & Relaxation, and Bridal Specials.
  - Duration, price, detailed description, and service breakdown.
  - Interactive FAQ accordion.
- **Online Booking System (`/book`)**:
  - Schedule appointments with preferred date, time slot, and special consultation notes.
  - Seamless customer autofill if signed in, or guest checkout.
  - Payment method simulation (UPI and Card) with booking confirmation.
- **Dynamic Photo Gallery (`/gallery`)**:
  - Live gallery backed by real database records.
  - Category filters: Bridal, Facial, Hair, Spa, and General.
  - Full-screen high-resolution lightbox image preview.
- **Contact Inquiries (`/contact`)**:
  - Real database-backed contact form with server-side validation.
- **AI Beauty Consultant Widget**:
  - Interactive floating widget for personalized skincare consultations and advice.
- **User Authentication**:
  - Registration and Login modal.
  - Secure bcrypt password hashing.
  - JWT session token management with auto-login on revisit.

### 🛡️ Owner-Only Admin Panel (`/admin`)
- **Restricted Access**: Exclusively accessible to the legitimate parlour owner and administrator.
- **Real-Time Analytics Dashboard**:
  - Total registered users, active packages, bookings count, and calculated revenues.
  - Live feeds of recent appointments and new contact inquiries.
- **User Management (Full CRUD)**:
  - Search and filter by account status (`Active`, `Inactive`, `Suspended`).
  - Add new user accounts directly.
  - Edit user profiles, contact numbers, and status.
  - Delete user accounts with safety checks (Owner account cannot be deleted or disabled).
- **Package & Treatment Management (Full CRUD)**:
  - Create new packages with price, duration, category, description, includes, and images.
  - Edit existing packages with instant live updates on the public site.
  - Quick toggle to Activate / Deactivate packages.
  - Delete package safeguard: automatically deactivates packages referenced by existing bookings to protect historical customer records.
- **Gallery Management (Full CRUD)**:
  - Upload photos with title and category tags.
  - Validation: image format verification and 10MB file size limit.
  - Delete and organize gallery images.
- **Appointments Manager**:
  - Filter bookings by status: `Pending`, `Confirmed`, `Completed`, `Cancelled`.
  - Update booking status in real-time.
  - View customer phone, email, date, time, and special requests.
- **Customer Inquiries Manager**:
  - Review messages sent via the contact form.
  - Mark messages as `Read` or `Replied`.
  - Delete inquiries.

---

## 🛠️ Technology Stack

| Layer | Technologies |
|---|---|
| **Frontend** | React 19, TypeScript, Vite, Tailwind CSS, Lucide React, React Hot Toast, React Router DOM v7 |
| **Backend** | Node.js, Express 5, Mongoose |
| **Database** | MongoDB with high-reliability persistent JSON storage fallback |
| **Security** | JWT (JSON Web Tokens), bcryptjs (salt rounds = 10), Express Rate Limit, Role-Based Access Control (RBAC), Input Sanitization |

---

## 📂 Project Architecture

```
parlour/
├── .gitignore                     # Repository-level ignore file
├── README.md                      # Comprehensive project documentation
├── backend/                       # Node.js + Express API server
│   ├── .env.example               # Environment template with placeholders
│   ├── .env                       # Local environment variables
│   ├── .gitignore                 # Backend-specific ignore
│   ├── server.js                  # Main server entry point & CORS configuration
│   ├── db.js                      # Unified DB connector (MongoDB + persistent fallback engine)
│   ├── seed.js                    # Database seeder (Owner, Packages, Gallery, Bookings)
│   ├── test_api.js                # 21 automated backend security & CRUD tests
│   ├── middleware/
│   │   ├── auth.js                # JWT verification & RBAC authorization
│   │   └── rateLimiter.js         # Brute-force attack prevention
│   ├── models/
│   │   ├── User.js                # User model with bcrypt hashing & role support
│   │   ├── Package.js             # Treatment & package schema
│   │   ├── Appointment.js         # Appointment booking schema
│   │   ├── GalleryImage.js        # Gallery photos schema with category metadata
│   │   ├── Contact.js             # Customer inquiries schema
│   │   └── TreatmentImage.js      # Compatibility image store
│   └── routes/
│       ├── api.js                 # Primary API router
│       ├── auth.js                # Register, Login, Profile (/api/auth)
│       ├── users.js               # User management CRUD (/api/users)
│       ├── packages.js            # Package management CRUD (/api/packages)
│       ├── gallery.js             # Gallery photos CRUD (/api/gallery)
│       ├── appointments.js        # Appointment bookings (/api/appointments)
│       ├── contacts.js            # Contact submissions (/api/contacts)
│       └── stats.js               # Dashboard metrics (/api/stats/dashboard)
└── parlour/                       # Frontend application
    ├── index.html                 # App HTML root
    ├── package.json               # Frontend dependencies & scripts
    ├── vite.config.ts             # Vite configuration
    ├── tailwind.config.js         # Tailwind styling tokens
    └── src/
        ├── App.tsx                # App root with routes and AuthProvider
        ├── main.tsx               # React DOM entry
        ├── context/
        │   └── AuthContext.tsx    # Global session & authentication state
        ├── utils/
        │   └── api.ts             # API client with token injection & error handling
        └── components/
            ├── Navbar.tsx         # Responsive header with auth status
            ├── Hero.tsx           # Hero section with booking trigger
            ├── About.tsx          # About parlour story
            ├── Services.tsx       # Dynamic featured services
            ├── ContentPage.tsx    # Treatments & Packages catalog
            ├── CheckoutModal.tsx  # Dynamic appointment booking & receipt
            ├── Gallary.tsx        # Dynamic photo gallery with lightbox
            ├── Contect.tsx        # Contact form with backend persistence
            ├── AdminDashboard.tsx # Owner-Only Admin Management Panel
            ├── AuthModal.tsx      # Sign In & Account Creation modal
            └── AIAssistantWidget.tsx # Floating beauty consultant widget
```

---

## ⚙️ Environment Variables

Create `backend/.env` based on `backend/.env.example`:

```ini
# Server Configuration
PORT=5000

# Database Configuration (Connects to MongoDB Atlas or local daemon; falls back cleanly if offline)
MONGODB_URI=mongodb://127.0.0.1:27017/parlour

# Security & Authentication
JWT_SECRET=your_jwt_secret_change_in_production_min32chars
JWT_EXPIRES_IN=7d

# Initial Owner / Administrator Account (Seeded securely)
OWNER_NAME=Admin Owner
OWNER_EMAIL=owner@parlour.com
OWNER_PASSWORD=Owner@Parlour123
```

---

## 🚀 Installation & Local Setup

### 1. Prerequisites
- **Node.js** v18+ or v20+ (`node -v`)
- **npm** v9+ (`npm -v`)
- *(Optional)* **MongoDB** running locally or a MongoDB Atlas URI. If MongoDB is not running, the application automatically uses its built-in persistent storage engine without crashing.

### 2. Backend Setup
```bash
cd backend
npm install
npm run seed       # Seeds owner account, packages, gallery images, and appointments
npm start          # Starts server on http://localhost:5000
```

### 3. Frontend Setup
In a new terminal window:
```bash
cd parlour
npm install
npm run dev        # Starts Vite dev server (e.g. http://localhost:5175/)
```

### 4. Build Frontend for Production
```bash
cd parlour
npm run build      # Type checks and bundles into dist/
```

---

## 🛡️ Accessing the Owner Admin Panel

1. Open your browser and navigate to `http://localhost:5175/admin` (or click **Admin** in the Navbar).
2. If unauthenticated, the **Owner Access Portal** will be presented.
3. Sign in using the owner credentials:
   - **Email**: `owner@parlour.com`
   - **Password**: `Owner@Parlour123` *(configured in your `.env`)*
4. Once authenticated, the full management panel unlocks:
   - View real-time database metrics and revenues.
   - Manage packages, upload treatment images, and toggle package visibility.
   - Manage customer accounts and view booking histories.
   - Review and update appointment statuses (`Pending` ➔ `Confirmed` ➔ `Completed`).
   - Review incoming inquiries and mark them as replied.

---

## 🧪 Automated Testing

A test suite verifying all 21 security and CRUD requirements is included:

```bash
cd backend
npm test
```

### Tested Capabilities:
1. Public User Registration
2. Duplicate Email Prevention (409 Conflict)
3. Invalid Credentials Rejection (401 Unauthorized)
4. Valid User Login (Returns valid JWT token)
5. Owner Login (Verified Owner role)
6. Authenticated Profile Verification (`/api/auth/me`)
7. Broken Access Control: Ordinary users blocked from `/api/users` (403 Forbidden)
8. Unauthenticated access blocked from administrative endpoints (401 Unauthorized)
9. Owner access to all users
10. Owner Account Safeguard: Self-deletion and owner account deletion blocked
11. Public dynamic package listing
12. Package CRUD: Create new package (Owner)
13. Package CRUD: Non-admin blocked from creating packages (403 Forbidden)
14. Package CRUD: Update existing package (Owner)
15. Package CRUD: Safe package deletion / deactivation (Owner)
16. Public appointment booking stored in database
17. Owner appointment status update (`Pending` ➔ `Completed`)
18. Public contact inquiry submission stored in database
19. Gallery CRUD: Image upload (Owner)
20. Gallery CRUD: Non-admin blocked from uploading images (403 Forbidden)
21. Real database dashboard metrics calculation

---

## 🔒 Security Best Practices Implemented

- **Password Security**: Passwords are never stored in plain text; salted and hashed with `bcryptjs` (salt rounds = 10). Password hashes are excluded from all query outputs and API responses.
- **Separation of Auth & Authz**: Registration is strictly restricted to the `user` role; admin and owner privileges cannot be granted through request manipulation.
- **Owner Account Safeguards**: The owner account cannot be deleted, deactivated, or demoted through user management endpoints.
- **Brute-Force Protection**: IP-based rate limiting on `/api/auth/login` and `/api/auth/register` endpoints.
- **Strict File Upload Validation**: Image uploads validate base64 headers, mime types, and enforce maximum 10MB payloads.
- **No Hardcoded Secrets**: Secrets and credentials are managed through `.env` variables; `.env` is omitted from version control with `.env.example` provided.
