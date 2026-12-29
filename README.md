# OptiPixel — Creative Image Management Platform

<p align="center">
  <strong>Organize. Collaborate. Create.</strong>
</p>

<p align="center">
  A modern image management platform that brings personal image libraries, collaborative workspaces, secure access, and cloud storage together in one place.
</p>

<p align="center">
  <a href="https://optipixelapp.vercel.app/">Live Application</a> ·
  <a href="https://optipixel-backend.vercel.app/health">Backend Status</a> ·
  <a href="https://github.com/harshdhobi3108/OptiPixel">Source Code</a>
</p>

---

## Overview

**OptiPixel** is a full-stack image management and workspace platform designed to simplify how individuals and teams store, organize, and manage their visual assets.

The platform provides a centralized environment where users can upload and manage images, organize projects into workspaces, protect private collections, and collaborate with other users through role-based access.

Built with React, Node.js, Express, and MongoDB, OptiPixel combines a responsive user experience with secure authentication, cloud-based image storage, and subscription-based storage management.

## Key Features

### Image Management
- Upload and manage image assets.
- View recently uploaded images.
- Access image information and storage usage.
- Secure image loading and deletion.
- Image processing and validation using Sharp.
- Support for JPG, PNG, and WebP formats.
- Configurable upload size limits.

### Workspace Management
- Create and manage multiple workspaces.
- Organize images into separate project spaces.
- Rename and manage workspaces.
- Password-protect private workspaces.
- Require workspace unlocking before accessing protected content.

### Collaboration & Sharing
- Invite other users to collaborate on workspaces.
- Support for Owner, Editor, and Viewer roles.
- Manage workspace membership.
- Time-limited invitations with secure invitation tokens.
- Control access to shared workspace resources.

### Authentication & Security
- Email and password authentication.
- Google OAuth 2.0 sign-in.
- JWT-based authentication.
- HTTP-only authentication cookies.
- Protected API endpoints.
- Password hashing with bcrypt.
- Secure workspace password verification.
- Workspace unlock expiration and failed-attempt protection.

### Subscription & Storage Management
- Free, Pro, and Business subscription plans.
- Monthly and yearly billing options.
- Razorpay subscription integration.
- Subscription verification and synchronization.
- Webhook-based subscription event handling.
- Storage usage tracking and plan-based limits.

| Plan | Storage |
|---|---:|
| Free | 500 MB |
| Pro | 5 GB |
| Business | 20 GB |

### User Dashboard
- Overview of image and workspace activity.
- Recent uploads.
- Storage consumption and available capacity.
- Subscription information.
- Account and profile management.

## Technology Stack

### Frontend
- React 18
- React Router DOM
- Axios
- Material UI
- Lucide React
- React Toastify
- Google OAuth

### Backend
- Node.js
- Express.js
- MongoDB
- Mongoose
- JSON Web Tokens (JWT)
- bcrypt
- Multer
- Sharp
- Nodemailer
- Razorpay SDK
- AWS SDK

### Cloud & Deployment
- Vercel — Frontend and Backend deployment
- MongoDB — Database
- Amazon S3 — Image storage
- Razorpay — Subscription payments
- Google OAuth — Authentication

## Architecture

OptiPixel follows a client-server architecture.

```text
                   ┌──────────────────────┐
                   │     React Frontend   │
                   │   User Interface     │
                   └──────────┬───────────┘
                              │
                         Axios / HTTP
                              │
                   ┌──────────▼───────────┐
                   │    Express Backend   │
                   │     REST APIs        │
                   └──────────┬───────────┘
                              │
              ┌───────────────┼────────────────┐
              │               │                │
       ┌──────▼──────┐ ┌──────▼──────┐ ┌───────▼───────┐
       │   MongoDB   │ │  Amazon S3  │ │   Razorpay    │
       │  Database   │ │ Image Store │ │  Payments     │
       └─────────────┘ └─────────────┘ └───────────────┘
```

## Project Structure

```text
OptiPixel/
│
├── Backend/
│   ├── middleware/
│   ├── routes/
│   ├── schemas/
│   ├── index.js
│   └── package.json
│
├── frontend/
│   ├── public/
│   ├── src/
│   │   ├── components/
│   │   ├── context/
│   │   ├── pages/
│   │   ├── App.js
│   │   └── index.js
│   └── package.json
│
├── .gitignore
└── README.md
```

## Getting Started

Follow these instructions to run OptiPixel locally.

### Prerequisites

Make sure you have installed:

- Node.js (LTS recommended)
- npm
- MongoDB database
- Git
- AWS S3 credentials
- Google OAuth credentials
- Razorpay test credentials (for payment testing)

### 1. Clone the Repository

```bash
git clone https://github.com/harshdhobi3108/OptiPixel.git

cd OptiPixel
```

### 2. Configure the Backend

Navigate to the backend directory:

```bash
cd Backend
npm install
```

Create a `.env` file inside the `Backend` directory.

Configure the following environment variables:

```env
PORT=4000
NODE_ENV=development

MONGODB_URI=your_mongodb_connection_string

ACCESS_TOKEN_SECRET=your_access_token_secret
REFRESH_TOKEN_SECRET=your_refresh_token_secret

FRONTEND_URL=http://localhost:3000

GOOGLE_CLIENT_ID=your_google_oauth_client_id

AWS_ACCESS_KEY_ID=your_aws_access_key
AWS_SECRET_ACCESS_KEY=your_aws_secret_key
AWS_REGION=your_aws_region
AWS_BUCKET_NAME=your_s3_bucket_name

RAZORPAY_KEY_ID=your_razorpay_key_id
RAZORPAY_KEY_SECRET=your_razorpay_key_secret
RAZORPAY_WEBHOOK_SECRET=your_razorpay_webhook_secret

SMTP_HOST=your_smtp_host
SMTP_PORT=your_smtp_port
SMTP_SECURE=false
SMTP_USER=your_smtp_username
SMTP_PASS=your_smtp_password
SMTP_FROM=your_sender_email
```

Use the exact variable names referenced by your backend configuration. Never commit real credentials or secret values.

Start the backend:

```bash
npm run dev
```

The backend will run at:

```text
http://localhost:4000
```

### 3. Configure the Frontend

Open another terminal and navigate to the frontend:

```bash
cd frontend
npm install
```

Create a `.env` file inside the `frontend` directory:

```env
REACT_APP_API_URL=http://localhost:4000
REACT_APP_GOOGLE_CLIENT_ID=your_google_oauth_client_id
```

Start the frontend:

```bash
npm run dev
```

The application will be available at:

```text
http://localhost:3000
```

## Environment & Security Notes

- Keep `.env` files out of version control.
- Never expose backend secrets in frontend environment variables.
- Configure Google OAuth authorized origins and redirect settings appropriately.
- Configure AWS S3 permissions for the required application operations.
- Configure Razorpay webhooks using the deployed backend webhook endpoint.
- In production, use HTTPS and configure frontend/backend origins correctly.
- Use separate test and production payment credentials.

## Deployment

OptiPixel is deployed using Vercel.

| Component | Deployment |
|---|---|
| Frontend | [optipixelapp.vercel.app](https://optipixelapp.vercel.app/) |
| Backend | [optipixel-backend.vercel.app](https://optipixel-backend.vercel.app/) |
| Backend Health | [Health Check](https://optipixel-backend.vercel.app/health) |

For production deployment, configure the required environment variables in the Vercel project settings and ensure that the frontend API URL and backend CORS origin match the deployed domains.

## Future Enhancements

Potential improvements for future releases include:

- Advanced image search and filtering.
- Image tagging and categorization.
- Activity history and audit logs.
- Real-time collaboration updates.
- Additional image transformation tools.
- Expanded analytics and storage insights.

## Contributing

Contributions, suggestions, and bug reports are welcome.

1. Fork the repository.
2. Create a feature branch.
3. Implement your changes.
4. Commit your changes with a descriptive message.
5. Open a pull request.

## Author

**Harsh Dhobi**

Software Engineer | Full-Stack Developer

- GitHub: [@harshdhobi3108](https://github.com/harshdhobi3108)
- Portfolio: [harshdhobi.vercel.app](https://harshdhobi.vercel.app)

---

<p align="center">
  Built with dedication by Harsh Dhobi.
</p>
