# MindVault AI

**Your Knowledge. Organized. Connected. Intelligent.**

MindVault AI is a personal knowledge management web app. It keeps your notes, documents and saved links in one workspace, organized with collections and tags and searchable in one place. An AI assistant that answers questions from your own knowledge, with source references, is in progress.

The app works fully without AI. AI is an extra layer on top.

> **Status:** early development. The core (non-AI) MVP is built. The AI assistant is next. See [Roadmap](#roadmap).

---

## Features

| Area | What you can do |
|---|---|
| **Accounts** | Register, log in and out, edit your profile, change your password, see and sign out other devices, delete your account (all data and files are removed) |
| **Notes** | Create, edit, delete, pin, favorite, archive and search notes |
| **Documents** | Upload PDF, TXT and Markdown files. Their text is extracted so you can search inside them. View the text or download the original. |
| **Bookmarks** | Save links with a title, description, collection and tags. Filter by website. |
| **Collections & Tags** | Put each item in one collection and give it any number of tags. Click a collection or tag to see everything in it. |
| **Knowledge Library** | Every note, document and link in one list. Filter by type, collection, tag or archived state, and sort it. |
| **Favorites & Activity** | See your starred items and a history of what you created, changed or deleted |
| **Dashboard** | Counts, recently updated items, recent activity, favorites, top collections, and storage and AI usage |
| **Plan limits** | Storage and upload size limits per plan (Free / Pro), enforced on the server |

## Tech stack

**Frontend:** React 19, TypeScript, Vite, Tailwind CSS 4, React Router, TanStack Query, React Hook Form, Zod

**Backend:** Node.js, Express 5, TypeScript, Prisma 7, Zod

**Database:** PostgreSQL with pgvector (developed against [Neon](https://neon.tech)), HNSW vector index ready for retrieval

**AI (planned):** Gemini / OpenRouter-compatible models behind a provider abstraction, RAG over your saved knowledge

## Project structure

```
.
├── src/                      # React frontend
│   ├── pages/                # One file per route (code-split)
│   ├── features/             # Feature modules: API hooks, modals, cards
│   ├── components/           # Layout (sidebar, top bar) and shared UI
│   ├── hooks/                # Reusable hooks
│   └── lib/                  # API client, formatting, colors
├── server/                   # Express API
│   ├── prisma/               # Schema and migrations
│   └── src/
│       ├── modules/          # auth, notes, bookmarks, documents, collections,
│       │                     # tags, library, dashboard, activity, account
│       ├── middleware/       # Auth, origin check, error handling
│       ├── lib/              # Prisma client, sessions, storage, plan limits
│       └── config/           # Validated environment variables
└── MindVault-AI.txt          # Product requirements (V1)
```

## Getting started

### Prerequisites

- **Node.js** 22 or newer (developed on Node 26)
- A **PostgreSQL** database that has the **pgvector** extension. A free [Neon](https://neon.tech) project works and includes pgvector.

### 1. Install dependencies

```bash
npm install            # frontend
cd server && npm install
```

`npm install` in `server/` also generates the Prisma client.

### 2. Configure the backend

```bash
cd server
cp .env.example .env
```

Edit `server/.env`:

| Variable | Description |
|---|---|
| `DATABASE_URL` | PostgreSQL connection string. On Neon, use the **pooled** connection (the host contains `-pooler`). |
| `DATABASE_URL_UNPOOLED` | Optional. Direct connection, used for migrations. If it is left empty on Neon, it is derived from `DATABASE_URL` by removing `-pooler`. |
| `SESSION_SECRET` | A random string of at least 32 characters. Generate one with `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"` |
| `CLIENT_URL` | Frontend origin. Default: `http://localhost:5173` |
| `PORT` | API port. Default: `4000` |
| `STORAGE_DIR` | Folder for uploaded files. Default: `storage`. It must not be publicly served. |

Never commit `.env`. It is already listed in `.gitignore`.

### 3. Create the database tables

```bash
cd server
npm run db:deploy
```

### 4. Run the app

Use two terminals:

```bash
# Terminal 1: API on http://localhost:4000
cd server && npm run dev

# Terminal 2: frontend on http://localhost:5173
npm run dev
```

Open http://localhost:5173 and create an account. In development, Vite proxies `/api` to the backend, so the session cookie stays first-party.

## Scripts

| Where | Command | What it does |
|---|---|---|
| root | `npm run dev` | Start the frontend dev server |
| root | `npm run build` | Type-check and build the frontend |
| root | `npm run lint` | Lint the frontend |
| server | `npm run dev` | Start the API with auto-reload |
| server | `npm run build` / `npm start` | Compile and run the API |
| server | `npm run typecheck` | Type-check the API |
| server | `npm run db:deploy` | Apply database migrations |
| server | `npm run db:studio` | Open Prisma Studio to browse the data |

## Security

- Passwords are hashed with **argon2id**.
- Sessions use random tokens in `httpOnly`, `SameSite=Lax` cookies. The database stores only a **SHA-256 hash** of each token.
- Every query is scoped to the signed-in user. Requests for another user's data return `404`, so the response does not reveal whether that data exists.
- Login and password endpoints are rate-limited. State-changing requests from other origins are rejected.
- Uploads are capped in size. Their file type is checked from the file's bytes, not its name. Files are stored outside any public directory and always served as downloads.
- Bookmarks accept only `http`/`https` URLs.

## Roadmap

- [x] Authentication and account management
- [x] Notes, collections, tags
- [x] Bookmarks and document upload with text extraction
- [x] Knowledge library, favorites, dashboard, activity
- [ ] AI knowledge assistant: chat with your own notes and documents (RAG), answers with sources
- [ ] AI note tools: summarize, rewrite, extract key points, generate questions
- [ ] Semantic search and related-note suggestions
- [ ] Email verification and password reset
- [ ] S3-compatible file storage for production
- [ ] Tests (unit, integration, end-to-end)
- [ ] Deployment: Docker, Nginx, HTTPS, CI, monitoring, backups
