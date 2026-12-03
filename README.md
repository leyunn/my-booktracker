# My Booktracker

A full-stack reading tracker built on the Google Books API. You can search books, organize them on shelves, and track your reading progress, notes and reviews.

**Demo:** [YouTube walkthrough](https://www.youtube.com/watch?v=busUHFWhIAw&t=156s)

## Features

- Search the Google Books catalog and view book details, with no sign-in required
- Sign in with Google to manage four shelves: Favorites, Reading now, To read, Have read
- Add notes, write reviews and rate any book on your shelves (1–5)
- Pin a "home book" to track page progress and log thoughts after each reading session

## Tech Stack

| Layer    | Technology                                  |
| -------- | ------------------------------------------- |
| Frontend | React, Redux, React Router, Ant Design, MUI, Vite |
| Backend  | Node.js, Express                            |
| Database | MongoDB (Mongoose)                          |
| External | Google Books API, Google OAuth              |

## Getting Started

### Prerequisites

- Node.js 18+
- A MongoDB connection string (local or MongoDB Atlas)
- A Google Cloud OAuth client ID (with your site's URL as an authorized JavaScript origin) and a Google Books API key

### Environment

Create `app/.env`:

| Variable               | Description                                     | Default |
| ---------------------- | ----------------------------------------------- | ------- |
| `MONGO_URL`            | MongoDB connection string (required)            | —       |
| `GOOGLE_CLIENT_ID`     | Google OAuth client ID (required)               | —       |
| `GOOGLE_BOOKS_API_KEY` | Books API key; without it searches share Google's anonymous quota | — |
| `PORT`                 | Server port                                     | `8080`  |
| `ALLOWED_ORIGINS`      | Comma-separated origins allowed by CORS         | none (same-origin only) |
| `TRUST_PROXY`          | Proxy hops to trust, e.g. `1` behind a load balancer | `0` |

The frontend reads the client ID at build time from `REACT_APP_GOOGLE_CLIENT_ID` (see `app/frontend/.env.example`).

### Run with Docker

```bash
cd app
docker compose -f docker-compose.dev.yml up --build
```

### Run locally

```bash
git clone https://github.com/leyunn/my-booktracker.git
cd my-booktracker/app
npm install
npm install --prefix frontend
REACT_APP_GOOGLE_CLIENT_ID=<your-client-id> npm run build --prefix frontend
npm start
```

The app runs at `http://localhost:8080`.

For frontend development with hot reload, run `npm start` (API on 8080) and, in another terminal, `npm start --prefix frontend` (Vite on 3000, proxying `/api` and `/db` to 8080).

### Tests

```bash
cd app
npm test
npm test --prefix frontend
```

End-to-end tests run the real server and a production build in Chrome, against an in-memory MongoDB and a fake Google (no network or Google account needed):

```bash
cd app
npm run build:e2e
npm run e2e
```

They use your installed Google Chrome; set `PW_CHANNEL=chromium` after `npx playwright install chromium` to use Playwright's bundled browser instead.

## Project Structure

```
app/
├── index.js        # Express server entry
├── mongo.js        # MongoDB connection
├── lib/            # Auth (Google token verification) and error helpers
├── routes/
│   ├── api.js      # Google Books API proxy (/api)
│   └── db.js       # User data: notes, reviews, progress (/db)
├── test/           # Backend tests
└── frontend/       # React app (Vite)
```
