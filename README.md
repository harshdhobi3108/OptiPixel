 <div align="center">

<img src="https://capsule-render.vercel.app/api?type=rect&color=0:111111,50:191918,100:ff8a50&height=240&section=header&text=OptiPixel&fontSize=76&fontColor=f4f0e8&fontAlignY=42&desc=IMAGE%20MANAGEMENT%20%2F%20CREATIVE%20WORKSPACES&descSize=14&descAlignY=65&descColor=f4f0e8" width="100%" alt="OptiPixel" />

<br/>

**A better space for everything visual.**

Organize your images. Build your workspaces. Collaborate without boundaries.

<br/>

<a href="https://optipixelapp.vercel.app/"><strong>EXPLORE OPTIPIXEL ↗</strong></a>

<br/><br/>

<img src="https://img.shields.io/badge/React-18-20201e?style=flat-square&logo=react&logoColor=ff8a50"/>
<img src="https://img.shields.io/badge/Node.js-Express-20201e?style=flat-square&logo=nodedotjs&logoColor=ff8a50"/>
<img src="https://img.shields.io/badge/MongoDB-20201e?style=flat-square&logo=mongodb&logoColor=ff8a50"/>
<img src="https://img.shields.io/badge/AWS_S3-20201e?style=flat-square&logo=amazons3&logoColor=ff8a50"/>
<img src="https://img.shields.io/badge/Deployed_on-Vercel-20201e?style=flat-square&logo=vercel&logoColor=f4f0e8"/>

</div>

---

## The idea

Images are more than files. They're part of projects, ideas, and creative workflows.

**OptiPixel** brings image management and project collaboration together in one platform.

Upload your visual assets, organize them into dedicated workspaces, protect private projects, and invite others to collaborate — all from one unified interface.

---

## Designed around your workflow

<table>
<tr>
<td width="50%" valign="top">

### 01 / Your images

**Everything organized. Nothing lost.**

- Upload and manage visual assets.
- JPG, PNG and WebP support.
- Cloud-based image storage.
- Track storage consumption.

</td>
<td width="50%" valign="top">

### 02 / Your workspaces

**A dedicated home for every project.**

- Create multiple workspaces.
- Organize project images.
- Password-protect workspaces.
- Control workspace access.

</td>
</tr>
<tr>
<td width="50%" valign="top">

### 03 / Your people

**Better collaboration, built in.**

- Invite members through email.
- Owner, Editor and Viewer roles.
- Manage workspace membership.
- Secure invitation workflows.

</td>
<td width="50%" valign="top">

### 04 / Your control

**Security and subscriptions in one place.**

- Email and Google authentication.
- HTTP-only authentication cookies.
- Protected workspace access.
- Razorpay subscriptions.
- Storage-based plans.

</td>
</tr>
</table>

---

## One platform. Three storage plans.

| | FREE | PRO | BUSINESS |
|:--|--:|--:|--:|
| Storage | 500 MB | 5 GB | 20 GB |
| Billing | Free | Monthly / Yearly | Monthly / Yearly |

<sub>See the live application for current pricing and subscription availability.</sub>

---

## Under the hood

OptiPixel uses a full-stack architecture designed to separate the user interface, application logic, data, and media storage.

```mermaid
flowchart LR
    A[React Application] --> B[Express API]
    B --> C[(MongoDB)]
    B --> D[(AWS S3)]
    B --> E[Razorpay]
    B --> F[Email Service]
    B --> G[Authentication]
```

| Layer | Technology |
|:--|:--|
| Frontend | React 18 |
| Routing | React Router |
| Backend | Node.js, Express |
| Database | MongoDB, Mongoose |
| Authentication | JWT, bcrypt, Google OAuth |
| Image processing | Multer, Sharp |
| Cloud storage | AWS S3 |
| Payments | Razorpay |
| Deployment | Vercel |

---

## Get started

### Requirements

- Node.js and npm
- MongoDB database
- AWS S3 configuration
- Optional Google OAuth, Razorpay and email credentials

### Clone the project

```bash
git clone https://github.com/harshdhobi3108/OptiPixel.git
cd OptiPixel
```

### Backend

```bash
cd Backend
npm install
```

Create `Backend/.env` with the required database, authentication, storage, email, and payment credentials. Use the exact environment variable names from the backend configuration.

Start the API:

```bash
npm run dev
```

### Frontend

Open a second terminal:

```bash
cd frontend
npm install
```

Create `frontend/.env`:

```env
REACT_APP_API_URL=http://localhost:4000
REACT_APP_GOOGLE_CLIENT_ID=your_google_client_id
```

Start the application:

```bash
npm run dev
```

The application will be available at `http://localhost:3000`.

---

## Live application

| Service | Link |
|:--|:--|
| OptiPixel Frontend | [optipixelapp.vercel.app](https://optipixelapp.vercel.app/) |
| Backend API | [optipixel-backend.vercel.app](https://optipixel-backend.vercel.app/) |
| API Health | [Check API status](https://optipixel-backend.vercel.app/health) |

---

## Project structure

```text
OptiPixel/
├── Backend/
│   ├── middleware/
│   ├── routes/
│   ├── schemas/
│   └── index.js
│
├── frontend/
│   ├── public/
│   └── src/
│       ├── components/
│       ├── context/
│       ├── pages/
│       └── App.js
│
└── README.md
```

---

## Security

- HTTP-only authentication cookies.
- Server-side authentication and authorization.
- Role-based workspace access.
- Protected workspace password verification.
- Image upload validation.
- Environment-based secrets and configuration.

Never commit private credentials or production `.env` files.

---

<div align="center">

<img src="https://capsule-render.vercel.app/api?type=rect&color=0:ff8a50,100:191918&height=3&section=header" width="100%" alt=""/>

### Built by Harsh Dhobi

Software Engineer · Full-Stack Developer

[Portfolio](https://harshdhobi.vercel.app/) &nbsp; / &nbsp; [GitHub](https://github.com/harshdhobi3108) &nbsp; / &nbsp; [Live Project](https://optipixelapp.vercel.app/)

<br/>

**OPTIPIXEL**

<sub>Your images. Your workspace. Your creative flow.</sub>

</div>
