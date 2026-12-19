
# WareFlow — Warehouse Management System

WareFlow is a modern, web-based Warehouse Management System (WMS) designed to simplify warehouse operations, manage inventory, track stock movements, and monitor business activities through an intuitive dashboard.

Built with Next.js and Firebase, WareFlow provides role-based access for administrators and staff, secure authentication, inventory management, purchase order processing, and reporting tools.

## Live Demo

**Live Application:** https://wareflow-five.vercel.app

## Features

### Authentication & Authorization
- Firebase Authentication with email and password.
- Google authentication.
- Email verification.
- Password reset functionality.
- Staff password setup through email.
- Role-based access control for Admin and Staff.
- Protected routes and API endpoints.
- Account activation and deactivation.

### Dashboard
- Overview of warehouse operations.
- Inventory statistics.
- Low-stock and out-of-stock indicators.
- Stock activity summaries.

### Warehouse Management
- Create and manage warehouses.
- Activate and deactivate warehouses.
- View warehouse information.

### Inventory Management
- Add and manage products.
- Organize products by categories.
- Manage suppliers.
- Track inventory across warehouses.
- Set reorder levels.
- Monitor low-stock and out-of-stock products.
- Prevent duplicate product and warehouse inventory records.

### Stock Operations
- Receive stock.
- Issue stock.
- Adjust inventory quantities.
- Maintain stock transaction records.

### Purchase Order Management
- Create purchase orders.
- Manage draft and ordered purchase orders.
- Receive purchased items.
- Track partially received and completed orders.
- Cancel eligible purchase orders.

### Reports & Analytics
- View inventory reports.
- Monitor received, issued, and adjusted stock.
- Filter reports by date.
- Export reports to CSV.

### Staff Management
- Create staff accounts.
- Send password setup emails.
- View staff information.
- Activate and deactivate staff accounts.
- Monitor email verification status.

### Audit Logs
- Track important administrative and staff activities.
- Record the user responsible for an action.
- Maintain timestamps for recorded activities.

### User Interface
- Modern dashboard design.
- Responsive layouts.
- Light and dark themes.
- Reusable UI components.
- Sidebar navigation.
- Search and filtering functionality.

## Technology Stack

| Technology | Purpose |
|---|---|
| Next.js | React framework and application routing |
| React | Frontend development |
| JavaScript | Application logic |
| Tailwind CSS | Styling and responsive UI |
| Firebase Authentication | User authentication |
| Cloud Firestore | Database |
| Firebase Admin SDK | Secure server-side Firebase operations |
| Lucide React | Icons |
| Vercel | Deployment |

## Project Structure

```text
wareflow/
│
├── app/
│   ├── admin/
│   ├── api/
│   ├── login/
│   ├── unauthorized/
│   ├── layout.js
│   └── page.js
│
├── components/
│   ├── auth/
│   ├── layout/
│   ├── purchase-orders/
│   └── ...
│
├── context/
│
├── lib/
│
├── public/
│
├── .gitignore
├── jsconfig.json
├── next.config.js
├── package.json
└── README.md
```

## Getting Started

### 1. Clone the Repository

```bash
git clone YOUR_GITHUB_REPOSITORY_URL
```

### 2. Navigate to the Project

```bash
cd wareflow
```

### 3. Install Dependencies

```bash
npm install
```

### 4. Configure Environment Variables

Create a `.env.local` file in the project root.

Add your Firebase configuration:

```env
NEXT_PUBLIC_FIREBASE_API_KEY=
NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=
NEXT_PUBLIC_FIREBASE_PROJECT_ID=
NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET=
NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=
NEXT_PUBLIC_FIREBASE_APP_ID=

FIREBASE_ADMIN_PROJECT_ID=
FIREBASE_ADMIN_CLIENT_EMAIL=
FIREBASE_ADMIN_PRIVATE_KEY=
```

Use your own Firebase project credentials. Never commit `.env.local` or private service-account credentials to GitHub.

### 5. Run the Development Server

```bash
npm run dev
```

Open:

```text
http://localhost:3000
```

### 6. Build for Production

```bash
npm run build
```

Start the production server locally:

```bash
npm start
```

## Firebase Configuration

WareFlow uses Firebase for authentication and database operations.

To configure Firebase:

1. Create a Firebase project.
2. Enable Email/Password authentication.
3. Enable Google authentication.
4. Configure your Firestore database.
5. Set up Firebase Admin SDK credentials.
6. Configure the required environment variables.
7. Apply the project's Firestore security rules.

## User Roles

| Role | Permissions |
|---|---|
| Admin | Manage warehouses, products, categories, suppliers, inventory, staff, purchase orders, reports, and audit logs. |
| Staff | Access permitted operational features, including inventory, stock operations, purchase orders, and reports. |

Access to protected features is controlled through authentication and role-based authorization.

## Deployment

WareFlow is deployed using Vercel.

**Deployment URL:** https://wareflow-five.vercel.app

To deploy your own instance:

1. Push the project to GitHub.
2. Import the repository into Vercel.
3. Configure the required environment variables.
4. Deploy the application.
5. Verify authentication, database access, and protected routes in production.

## Security

- Firebase Authentication.
- Server-side authentication verification.
- Role-based authorization.
- Protected API routes.
- Firestore security rules.
- Active-account verification.
- Email verification checks.
- Server-side Firebase Admin SDK operations.

## Future Improvements

Potential future enhancements include:

- Advanced analytics and visual dashboards.
- PDF report generation.
- Barcode and QR code integration.
- Automated inventory notifications.
- Multi-warehouse operational enhancements.

## Author

**Areej Fatima**

GitHub: [Areej39](https://github.com/Areej39)

---

If you find this project useful, consider giving the repository a star!
