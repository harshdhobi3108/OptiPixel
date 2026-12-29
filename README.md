 <div align="center">

# ✦ OptiPixel

### Your images. Your workspace. Your creative flow.

**A modern image management and collaborative workspace platform.**

Upload, organize, protect, and share your visual assets — all from one beautifully designed workspace.

[**↗ Launch OptiPixel**](https://optipixelapp.vercel.app/) · [API Health](https://optipixel-backend.vercel.app/health) · [GitHub Repository](https://github.com/harshdhobi3108/OptiPixel)

![React](https://img.shields.io/badge/React-18-61DAFB?style=for-the-badge&logo=react&logoColor=111111)
![Node.js](https://img.shields.io/badge/Node.js-339933?style=for-the-badge&logo=nodedotjs&logoColor=white)
![Express](https://img.shields.io/badge/Express-000000?style=for-the-badge&logo=express&logoColor=white)
![MongoDB](https://img.shields.io/badge/MongoDB-47A248?style=for-the-badge&logo=mongodb&logoColor=white)
![AWS S3](https://img.shields.io/badge/AWS_S3-232F3E?style=for-the-badge&logo=amazons3&logoColor=white)
![Vercel](https://img.shields.io/badge/Deployed_on-Vercel-000000?style=for-the-badge&logo=vercel&logoColor=white)

</div>

---

## ✦ The Vision

Managing visual assets shouldn't feel like managing files.

**OptiPixel** is a full-stack image management platform designed to make storing, organizing, and collaborating on visual content effortless.

Whether you're managing personal images or working on team projects, OptiPixel gives your assets a structured, secure, and collaborative environment.

Built with React, Node.js, Express, and MongoDB, with cloud storage and integrated subscription management.

## ◈ Inside OptiPixel

### 01 — Image Management

Keep your visual assets organized and accessible.

- Upload JPG, PNG, and WebP images.
- Secure cloud-based image storage using AWS S3.
- Image metadata and upload tracking.
- Storage usage monitoring.
- Image management and deletion.

### 02 — Creative Workspaces

Every project deserves its own space.

- Create and manage multiple workspaces.
- Organize images by project.
- Password-protected workspaces.
- Controlled access to private workspaces.
- Workspace-specific image management.

### 03 — Team Collaboration

Work together without losing control.

- Invite members through email.
- Role-based access control.
- Owner, Editor, and Viewer roles.
- Invitation acceptance workflow.
- Workspace member management.

### 04 — Authentication & Security

Security is built into the application.

- Email and password authentication.
- Google OAuth integration.
- JWT-based authentication.
- HTTP-only authentication cookies.
- Protected API routes.
- Workspace password protection.
- Failed unlock attempt protection.

### 05 — Subscription Management

Storage that scales with your needs.

- Free, Pro, and Business plans.
- Monthly and yearly billing.
- Razorpay subscription integration.
- Subscription verification and synchronization.
- Plan-based storage limits.

### 06 — Dashboard Experience

Everything important, in one place.

- Image and workspace summaries.
- Recent uploads.
- Storage consumption.
- Subscription information.
- Account and profile management.

---

## ✧ Storage Plans

| Plan | Storage | Billing |
|---|---:|---|
| Free | 500 MB | Free |
| Pro | 5 GB | Monthly / Yearly |
| Business | 20 GB | Monthly / Yearly |

*Visit the live application for current subscription pricing and availability.*

## ◈ Technology Stack

| Layer | Technologies |
|---|---|
| Frontend | React 18, React Router |
| UI & Styling | CSS, Material UI Icons, Lucide |
| API | Node.js, Express.js |
| Database | MongoDB, Mongoose |
| Authentication | JWT, bcrypt, Google OAuth |
| Image Processing | Multer, Sharp |
| Cloud Storage | AWS S3 |
| Payments | Razorpay |
| Email | Nodemailer and configured email services |
| Deployment | Vercel |

## ✦ System Architecture

The application follows a client-server architecture. The React frontend communicates with the Express backend, which handles authentication, business logic, database operations, image storage, and third-party integrations.

\`\`\`mermaid
flowchart TD
    U([User]) --> FE[React Frontend]
    FE --> API[Express Backend API]

    API --> AUTH[Authentication & Authorization]
    AUTH --> DB[(MongoDB)]

    API --> DB
    API --> S3[(AWS S3 Storage)]
    API --> PAY[Razorpay]
    API --> EMAIL[Email Service]

    style U fill:#ff8a50,color:#111
    style FE fill:#20201e,color:#f4f0e8
    style API fill:#20201e,color:#f4f0e8
    style DB fill:#20201e,color:#f4f0e8
    style S3 fill:#20201e,color:#f4f0e8
    style AUTH fill:#20201e,color:#f4f0e8
    style PAY fill:#20201e,color:#f4f0e8
    style EMAIL fill:#20201e,color:#f4f0e8
\`\`\`

## ◫ Project Structure

\`\`\`text
OptiPixel/
│
├── Backend/
│   ├── middleware/
│   │   └── Authentication & access control
│   │
│   ├── routes/
│   │   └── API endpoints
│   │
│   ├── schemas/
│   │   └── MongoDB data models
│   │
│   ├── index.js
│   └── package.json
│
├── frontend/
│   ├── public/
│   │
│   ├── src/
│   │   ├── components/
│   │   ├── context/
│   │   ├── pages/
│   │   ├── App.js
│   │   └── ...
│   │
│   └── package.json
│
├── .gitignore
└── README.md
\`\`\`

## ⚡ Getting Started

Follow these steps to run OptiPixel locally.

### Prerequisites

- Node.js and npm.
- MongoDB database.
- AWS S3 bucket and credentials.
- Google OAuth credentials (optional).
- Razorpay credentials (for payment testing).
- Email service credentials (for invitations and email workflows).

### 1. Clone the repository

\`\`\`bash
git clone https://github.com/harshdhobi3108/OptiPixel.git
cd OptiPixel
\`\`\`

### 2. Configure the backend

\`\`\`bash
cd Backend
npm install
\`\`\`

Create a `.env` file inside the `Backend` directory.

\`\`\`env
PORT=4000

MONGODB_URI=your_mongodb_connection_string

ACCESS_TOKEN_SECRET=your_access_token_secret
REFRESH_TOKEN_SECRET=your_refresh_token_secret

FRONTEND_URL=http://localhost:3000

GOOGLE_CLIENT_ID=your_google_client_id

# Email configuration
SMTP_HOST=your_smtp_host
SMTP_PORT=your_smtp_port
SMTP_SECURE=false
SMTP_USER=your_smtp_username
SMTP_PASS=your_smtp_password
SMTP_FROM=your_sender_email

# Razorpay configuration
RAZORPAY_KEY_ID=your_razorpay_key_id
RAZORPAY_KEY_SECRET=your_razorpay_key_secret
RAZORPAY_WEBHOOK_SECRET=your_webhook_secret

# Add AWS S3 credentials using the exact
# environment variable names expected by the backend.
\`\`\`

Start the backend:

\`\`\`bash
npm run dev
\`\`\`

Backend runs at:

`http://localhost:4000`

### 3. Configure the frontend

Open another terminal:

\`\`\`bash
cd frontend
npm install
\`\`\`

Create a `.env` file inside the `frontend` directory.

\`\`\`env
REACT_APP_API_URL=http://localhost:4000
REACT_APP_GOOGLE_CLIENT_ID=your_google_client_id
\`\`\`

Start the frontend:

\`\`\`bash
npm run dev
\`\`\`

Frontend runs at:

`http://localhost:3000`

> **Note:** Use the exact AWS and email environment variable names defined in the backend configuration. Never commit real credentials or `.env` files.

## ☁ Deployment

OptiPixel is deployed using Vercel.

| Component | Platform | URL |
|---|---|---|
| Frontend | Vercel | [optipixelapp.vercel.app](https://optipixelapp.vercel.app/) |
| Backend | Vercel | [optipixel-backend.vercel.app](https://optipixel-backend.vercel.app/) |
| API Health | Vercel | [Health Check](https://optipixel-backend.vercel.app/health) |

Production deployment requires correctly configured environment variables, CORS origins, database access, cloud storage permissions, OAuth settings, and payment credentials.

## 🔐 Security Considerations

- Authentication credentials are handled using secure server-side mechanisms.
- HTTP-only cookies are used for authentication.
- Protected API endpoints enforce authentication and authorization.
- Workspace access is controlled by membership and role permissions.
- Password-protected workspaces use server-side password verification.
- Image uploads are validated before processing.
- Production credentials must remain outside source control.

## ✧ Future Improvements

Some areas that could make OptiPixel even better:

- Advanced image search and filtering.
- Image optimization and transformation tools.
- Workspace activity history.
- More granular collaboration permissions.
- Enhanced media preview capabilities.
- Additional productivity features.

## ◈ Contributing

Contributions, suggestions, and bug reports are welcome.

1. Fork the repository.
2. Create a feature branch.
3. Implement your changes.
4. Test your changes locally.
5. Submit a pull request with a clear description.

## ✦ Developer

<div align="center">

### Harsh Dhobi

**Software Engineer | Full-Stack Developer**

Building practical digital products with creativity and code.

[Portfolio](https://harshdhobi.vercel.app/) · [GitHub](https://github.com/harshdhobi3108)

---

**Made with creativity, curiosity, and code. ✦**

*OptiPixel — Give your visual assets a better workspace.*

</div>
