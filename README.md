# ✦ OptiPixel

### Your images. Your workspace. Your creative flow.

<p align="center">
  **A modern image management and collaborative workspace platform.**
  <br />
  Upload, organize, protect, and share your visual assets — all from one beautifully designed space.
</p>

<p align="center">
  <a href="https://optipixelapp.vercel.app/"><strong>↗ Live Application</strong></a>
  &nbsp; · &nbsp;
  <a href="https://optipixel-backend.vercel.app/health">API Status</a>
  &nbsp; · &nbsp;
  <a href="https://github.com/harshdhobi3108/OptiPixel">Source Code</a>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/React-18-61DAFB?style=for-the-badge&logo=react&logoColor=black" alt="React 18" />
  <img src="https://img.shields.io/badge/Node.js-Backend-339933?style=for-the-badge&logo=nodedotjs&logoColor=white" alt="Node.js" />
  <img src="https://img.shields.io/badge/Express.js-API-000000?style=for-the-badge&logo=express&logoColor=white" alt="Express" />
  <img src="https://img.shields.io/badge/MongoDB-Database-47A248?style=for-the-badge&logo=mongodb&logoColor=white" alt="MongoDB" />
  <img src="https://img.shields.io/badge/Deployed-Vercel-000000?style=for-the-badge&logo=vercel&logoColor=white" alt="Vercel" />
</p>

---

## ◈ The idea

Managing visual assets shouldn't feel like managing files.

**OptiPixel** brings image storage, workspace organization, access protection, and collaboration together in one platform. It is designed to make working with images simpler, more organized, and more secure.

Whether you're managing personal uploads or collaborating with a team, OptiPixel gives your assets a dedicated place to live.

## ✦ What you can do

<table>
<tr>
<td width="50%" valign="top">

### ◉ Image Management

Upload and manage your visual assets with a streamlined workflow.

- Upload JPG, PNG, and WebP images
- View and organize uploaded images
- Track image metadata and storage usage
- Secure cloud-based image storage

</td>
<td width="50%" valign="top">

### ▦ Workspace Organization

Keep projects and images organized in dedicated workspaces.

- Create and manage workspaces
- Organize images by project
- Password-protect workspaces
- Control access to protected spaces

</td>
</tr>
<tr>
<td width="50%" valign="top">

### ⇄ Team Collaboration

Share workspaces and collaborate with other users.

- Invite members through email
- Owner, Editor, and Viewer roles
- Manage workspace membership
- Invitation-based access

</td>
<td width="50%" valign="top">

### ◈ Authentication & Security

Built with secure authentication and access control.

- Email and password authentication
- Google OAuth integration
- JWT-based authentication
- HTTP-only authentication cookies
- Protected workspace access

</td>
</tr>
<tr>
<td width="50%" valign="top">

### ✧ Subscription Plans

Flexible storage options for different needs.

- Free, Pro, and Business plans
- Monthly and yearly billing
- Razorpay subscription integration
- Subscription and storage tracking

</td>
<td width="50%" valign="top">

### ◫ Dashboard

A centralized overview of your creative workspace.

- Image and workspace statistics
- Recent uploads
- Storage consumption
- Subscription information

</td>
</tr>
</table>

## ◈ Storage plans

| Plan | Storage | Billing |
|:---|:---:|:---|
| Free | 500 MB | Free |
| Pro | 5 GB | Monthly / Yearly |
| Business | 20 GB | Monthly / Yearly |

*Plan availability and pricing are managed by the application.*

## ✦ Technology

OptiPixel uses a modern full-stack JavaScript architecture.

| Layer | Technologies |
|:---|:---|
| Frontend | React 18, React Router, Axios |
| UI | Material UI Icons, Lucide, React Toastify |
| Backend | Node.js, Express.js |
| Database | MongoDB, Mongoose |
| Authentication | JWT, bcrypt, Google OAuth |
| Image Processing | Multer, Sharp |
| Cloud Storage | AWS S3 |
| Payments | Razorpay |
| Email | Nodemailer |
| Deployment | Vercel |

## ◈ How it works

```mermaid
flowchart TD
    A["User"] --> B["React Frontend"]
    B --> C["Express API"]
    C --> D[("MongoDB")]
    C --> E["AWS S3"]
    C --> F["Authentication & Access Control"]
    C --> G["Razorpay"]
    C --> H["Email Service"]
```

The frontend communicates with the Express API. The backend manages user authentication, workspace permissions, image metadata, subscriptions, and integrations with cloud services.

## ✧ Project structure

```text
OptiPixel/
│
├── Backend/
│   ├── middleware/       # Authentication and access middleware
│   ├── routes/           # API endpoints
│   ├── schemas/          # Mongoose models
│   ├── uploads/          # Temporary upload handling
│   └── index.js          # Express application entry point
│
├── frontend/
│   ├── public/
│   └── src/
│       ├── components/   # Reusable UI components
│       ├── context/      # Application context
│       ├── pages/        # Application pages
│       └── App.js
│
├── .gitignore
└── README.md
```

## ◈ Run it locally

### 1. Clone the repository

```bash
git clone https://github.com/harshdhobi3108/OptiPixel.git
cd OptiPixel
```

### 2. Configure the backend

```bash
cd Backend
npm install
```

Create a `.env` file inside `Backend/`:

```env
PORT=4000
MONGODB_URI=your_mongodb_connection_string

ACCESS_TOKEN_SECRET=your_access_token_secret
REFRESH_TOKEN_SECRET=your_refresh_token_secret

FRONTEND_URL=http://localhost:3000

GOOGLE_CLIENT_ID=your_google_client_id

SMTP_HOST=your_smtp_host
SMTP_PORT=your_smtp_port
SMTP_SECURE=false
SMTP_USER=your_smtp_username
SMTP_PASS=your_smtp_password
SMTP_FROM=your_sender_email

AWS_ACCESS_KEY_ID=your_aws_access_key
AWS_SECRET_ACCESS_KEY=your_aws_secret_key
AWS_REGION=your_aws_region

RAZORPAY_KEY_ID=your_razorpay_key_id
RAZORPAY_KEY_SECRET=your_razorpay_key_secret
RAZORPAY_WEBHOOK_SECRET=your_razorpay_webhook_secret
```

> Configure the AWS S3 and other environment variable names according to the backend configuration in your deployment.

Start the backend:

```bash
npm run dev
```

The backend runs at `http://localhost:4000`.

### 3. Configure the frontend

Open a new terminal:

```bash
cd frontend
npm install
```

Create `.env` inside `frontend/`:

```env
REACT_APP_API_URL=http://localhost:4000
REACT_APP_GOOGLE_CLIENT_ID=your_google_client_id
```

Start the frontend:

```bash
npm run dev
```

The frontend runs at `http://localhost:3000`.

## ✦ Deployment

| Application | Platform | URL |
|:---|:---|:---|
| Frontend | Vercel | [optipixelapp.vercel.app](https://optipixelapp.vercel.app/) |
| Backend | Vercel | [optipixel-backend.vercel.app](https://optipixel-backend.vercel.app/) |
| API Health | Vercel | [Check API](https://optipixel-backend.vercel.app/health) |

Make sure the frontend API URL, backend CORS origin, OAuth configuration, database credentials, and third-party service credentials are configured correctly in production.

## ◈ Security notes

- Never commit `.env` files or cloud credentials.
- Keep authentication secrets on the backend.
- Use HTTPS for production deployments.
- Configure OAuth redirect origins correctly.
- Restrict cloud storage permissions to the required operations.
- Validate uploaded files before processing or storing them.

## ✧ Future possibilities

- Advanced image search and filtering
- Image optimization and transformation tools
- More granular workspace permissions
- Activity history and audit logs
- Expanded collaboration workflows

## ◈ Contributing

Contributions, ideas, and suggestions are welcome.

1. Fork the repository.
2. Create a feature branch.
3. Make your changes.
4. Test your changes.
5. Submit a pull request.

## ✦ About the developer

**Harsh Dhobi**  
Software Engineer · Full-Stack Developer

- Portfolio: [harshdhobi.vercel.app](https://harshdhobi.vercel.app)
- GitHub: [@harshdhobi3108](https://github.com/harshdhobi3108)

---

<p align="center">
  <strong>Built with creativity, curiosity, and code. ✦</strong>
  <br />
  <sub>OptiPixel — Give your visual assets a better workspace.</sub>
</p>
