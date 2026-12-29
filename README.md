# MindVault AI

**Your Knowledge. Organized. Connected. Intelligent.**

MindVault AI is a personal knowledge management web app. It keeps your notes, documents and saved links in one workspace, organized with collections and tags and searchable in one place. An AI assistant answers questions from your own knowledge and shows the notes, documents and pages each answer came from.

The app works fully without AI. AI is an extra layer on top: without an API key, the AI features are simply switched off.

> **Status:** early development. The MVP features, including the AI assistant, are built. Tests and deployment are next. See [Roadmap](#roadmap).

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
| **AI Assistant** | Ask questions in plain language and get answers drawn from your own notes, documents and links, with numbered source references (including PDF page numbers). Conversations are saved. Limit a question to one collection. |
| **AI summaries & search** | Summarize any note or document. Search by meaning, so results match even when the words differ. |
| **Plan limits** | Storage, upload size and daily AI request limits per plan (Free / Pro), enforced on the server |
| **Insights** | Activity heatmap for the past year, current and longest streak, how your vault grows month by month, your busiest weekdays, words written and top tags |
| **Daily Rediscover** | Each day the dashboard brings back one item you saved a while ago, with related items from your vault |
| **Admin panel** | Admins see all users and overall usage, search accounts, change a plan, give or remove admin access, disable an account (signs it out everywhere and blocks login) or delete it. Admins see counts and activity types, never the content of anyone's notes. |

## Tech stack

**Frontend:** React 19, TypeScript, Vite, Tailwind CSS 4, React Router, TanStack Query, React Hook Form, Zod

**Backend:** Node.js, Express 5, TypeScript, Prisma 7, Zod

**Database:** PostgreSQL with pgvector (developed against [Neon](https://neon.tech)), HNSW vector index ready for retrieval

**AI:** Google Gemini (chat and `gemini-embedding-001` embeddings) behind a provider abstraction, retrieval-augmented generation over your saved knowledge with pgvector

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
| `STORAGE_DRIVER` | `local` (default) keeps files in `STORAGE_DIR`. `database` keeps them in PostgreSQL, for hosts whose disk is wiped on restart. |
| `GEMINI_API_KEY` | Optional. Enables the AI features. Get a key at [Google AI Studio](https://aistudio.google.com/apikey). Without it the app runs with AI switched off. |
| `GEMINI_MODEL` | Chat model. Default: `gemini-3.5-flash-lite`. Google retires older models for new keys; if chat returns a model error, set a current one here. |
| `GEMINI_EMBEDDING_MODEL` | Embedding model. Default: `gemini-embedding-001` (stored at 768 dimensions) |
| `AI_PROVIDER` | `gemini` (default), or `mock` for offline development and tests. `mock` is refused in production. |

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
| server | `npm run typecheck` | Type-check the API and its tests |
| server | `npm test` | Run the API test suite |
| server | `npm run db:deploy` | Apply database migrations |
| server | `npm run db:studio` | Open Prisma Studio to browse the data |

## Password reset email

"Forgot password?" emails a one-time link that works for one hour. Using it sets the new password and signs the account out on every device. Only a hash of the link's token is stored. The endpoint answers the same way whether or not an email has an account.

The app sends mail over SMTP. With Gmail:

1. Turn on 2-Step Verification for the Google account.
2. Create an App Password at <https://myaccount.google.com/apppasswords>.
3. Set `SMTP_USER` to the Gmail address and `SMTP_PASS` to the 16-character App Password. Spaces in it are ignored.

Other providers work too: set `SMTP_HOST`, `SMTP_PORT` (465 for TLS, 587 for STARTTLS) and, optionally, `MAIL_FROM`. Without `SMTP_USER` and `SMTP_PASS`, the "Forgot password" page says that email is not set up.

## Admin access

Every new account is a regular user. To make an existing account an admin, run this from `server/` (it uses the `DATABASE_URL` in `server/.env`):

```bash
npm run admin:grant -- someone@example.com            # make admin
npm run admin:grant -- someone@example.com --revoke   # remove admin
```

Admins then see **Admin Panel** in the sidebar (`/admin`). The server refuses changes that would leave no active admin, and an admin cannot disable or demote their own account.

## Tests

The API has integration tests ([Vitest](https://vitest.dev) + [Supertest](https://github.com/ladjs/supertest)) in `server/tests/`. They call the real Express app and database:

| File | Covers |
|---|---|
| `isolation.test.ts` | One user can never read, change, delete, link to or search another user's notes, collections, tags, bookmarks, documents, files, sessions or AI conversations |
| `auth.test.ts` | Registration, login, logout, hashed session tokens, argon2id passwords, expired and forged sessions, sign-out on password change, cross-origin protection |
| `rate-limit.test.ts` | Login attempts are blocked after 10 failures |
| `resources.test.ts` | Notes, collections, tags, bookmarks, library and dashboard behaviour |
| `documents.test.ts` | PDF/TXT/Markdown extraction, byte-level file type checks, download integrity, storage limit, file removal |
| `ai.test.ts` | Answers with sources and PDF pages, conversations, collection scope, summaries, semantic search, re-indexing, daily AI limit |
| `chunking.test.ts` | How text is split for AI retrieval |

```bash
cd server
npm test
```

- AI tests use the offline `mock` provider, so they spend no AI quota and need no API key.
- Test users have `@test.mindvault.local` emails and are deleted before and after each run.
- To keep test data out of your development database, create `server/.env.test` with a `DATABASE_URL` for a separate database (for example a Neon branch). Apply the migrations to that database once before the first run. `.env.test` is gitignored.

GitHub Actions ([`.github/workflows/ci.yml`](.github/workflows/ci.yml)) lints, type-checks and builds both apps on every push. It also runs the integration tests if the repository has a `TEST_DATABASE_URL` secret pointing at a separate database.

## Deployment

The app deploys as **one web service**: in production the Express API also serves the built React app, so everything shares one origin. The [`Dockerfile`](Dockerfile) builds that service for any container host. The image runs pending database migrations on start, listens on port `8000`, and never contains `.env` files.

### Netlify (free plan, no container)

[`netlify.toml`](netlify.toml) deploys the app without Docker. Netlify's CDN serves the React build. The Express API runs unchanged as one Netlify Function at `/api/*` ([`server/netlify/functions/api.mts`](server/netlify/functions/api.mts)), so the frontend and API share one origin.

1. Push this repository to GitHub.
2. On [Netlify](https://app.netlify.com), choose **Add new project → Import an existing project** and select the repository. The build settings come from `netlify.toml`, so leave them as they are.
3. Before the first deploy, add these environment variables under **Site configuration → Environment variables**:

   | Variable | Value |
   |---|---|
   | `DATABASE_URL` | Neon pooled connection string (the build also uses it to apply migrations) |
   | `SESSION_SECRET` | A random string of at least 32 characters |
   | `GEMINI_API_KEY` | Optional; enables AI |
   | `SMTP_USER` | Optional; the Gmail address that sends password reset emails |
   | `SMTP_PASS` | Optional; a Google App Password for that address (not the Gmail password) |

4. Deploy. Netlify provides HTTPS at `https://<name>.netlify.app`. Do not set `CLIENT_URL`: the function reads the site address from Netlify's `URL` variable.

How it differs from the container:

- The function sets `NODE_ENV=production`, `STORAGE_DRIVER=database` and `SERVE_FRONTEND=false` itself. It also sets `MAX_UPLOAD_MB=4`, because Netlify limits request bodies to about 4.5 MB. Every plan's file limit is capped at 4 MB.
- AI indexing runs after the response, through `context.waitUntil`, within the function's time limit.
- On the free plan, each production deploy costs 15 of the 300 monthly credits, and requests use a few more. When the credits run out, the site pauses until the next month. Nothing is charged.

### Koyeb (free instance)

1. Push this repository to GitHub.
2. On [Koyeb](https://app.koyeb.com), create a **Web Service** from the GitHub repository and choose the **Dockerfile** builder.
3. Pick the free instance and the **Frankfurt** region, near the Neon database. The exposed port is `8000` and the health check path is `/api/health`.
4. Add environment variables. Store `DATABASE_URL`, `SESSION_SECRET` and `GEMINI_API_KEY` as Koyeb secrets.

   | Variable | Value |
   |---|---|
   | `DATABASE_URL` | Neon pooled connection string |
   | `SESSION_SECRET` | A random string of at least 32 characters |
   | `STORAGE_DRIVER` | `database` (the container's disk does not persist) |
   | `GEMINI_API_KEY` | Optional; enables AI |

5. Deploy. Koyeb provides HTTPS at `https://<app>-<org>.koyeb.app`. `CLIENT_URL` is not needed, because the server accepts requests from its own host.

### Render

[`render.yaml`](render.yaml) describes the same service for [Render](https://render.com)'s free plan:

1. Push this repository to GitHub.
2. On Render, choose **New → Blueprint** and select the repository.
3. Fill in the values Render asks for:
   - `DATABASE_URL`: your Neon pooled connection string
   - `GEMINI_API_KEY`: optional; leave it empty to run without AI
4. Deploy. The start command applies database migrations, then starts the server. Render provides HTTPS and an `https://<name>.onrender.com` address. `CLIENT_URL` is taken from that address automatically.

Notes on the free plan:

- The service sleeps after 15 minutes without traffic, so the first request afterwards takes about 30 seconds. An uptime monitor that calls `/api/health` every few minutes keeps it awake and alerts you when it goes down. The free plan's monthly hours cover one service running all month.
- The disk is wiped on every deploy and restart, so `render.yaml` sets `STORAGE_DRIVER=database` and uploaded files are stored in PostgreSQL. This suits a beta. Move files to S3-compatible storage as they grow.
- Neon keeps a short point-in-time restore window on its free plan. Check your project's history retention, and take regular `pg_dump` backups for anything you can't lose.

## Security

- Passwords are hashed with **argon2id**.
- Sessions use random tokens in `httpOnly`, `SameSite=Lax` cookies. The database stores only a **SHA-256 hash** of each token.
- Every query is scoped to the signed-in user. Requests for another user's data return `404`, so the response does not reveal whether that data exists.
- Login and password endpoints are rate-limited. State-changing requests from other origins are rejected.
- Uploads are capped in size. Their file type is checked from the file's bytes, not its name. Files are stored outside any public directory and always served as downloads.
- Bookmarks accept only `http`/`https` URLs.
- AI retrieval filters by owner inside the vector query, so one user's content never reaches another user's answers. Daily AI limits are counted on the server, and failed AI calls are not charged.
- Saved content is sent to the AI provider only to embed it for search or when you use an AI feature. AI answers are rendered as text, never as raw HTML.

## Roadmap

- [x] Authentication and account management
- [x] Notes, collections, tags
- [x] Bookmarks and document upload with text extraction
- [x] Knowledge library, favorites, dashboard, activity
- [x] AI knowledge assistant: chat with your own notes and documents (RAG), answers with sources
- [x] AI summaries, semantic search, daily AI usage limits
- [ ] More AI note tools: rewrite, extract key points, generate questions, related-note suggestions
- [ ] Streaming AI answers
- [ ] Email verification and password reset
- [x] API integration tests (security, isolation, resources, documents, AI)
- [x] One-service deployment on Render with HTTPS, CI on GitHub Actions
- [ ] S3-compatible file storage
- [ ] Error tracking and automated database backups
- [ ] Frontend and end-to-end browser tests
