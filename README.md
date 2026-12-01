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
| Frontend | React, Redux, React Router, Ant Design, MUI |
| Backend  | Node.js, Express                            |
| Database | MongoDB (Mongoose)                          |
| External | Google Books API, Google OAuth              |

## Getting Started

### Prerequisites

- Node.js 15+
- A MongoDB connection string (local or MongoDB Atlas)

### Environment

Create `app/.env`:

| Variable    | Description               | Default |
| ----------- | ------------------------- | ------- |
| `MONGO_URL` | MongoDB connection string | —       |
| `PORT`      | Server port               | `8080`  |

### Install and run

```bash
git clone https://github.com/leyunn/my-booktracker.git
cd my-booktracker/app
npm install
npm install --prefix frontend
npm run build --prefix frontend
npm start
```

The Express server serves both the API and the built frontend at `http://localhost:8080`.

> The Google OAuth client ID is currently hardcoded in `frontend/src/components/SignInForm.js`. Replace it with your own client ID, and add `http://localhost:8080` as an authorized origin.

## Project Structure

```
app/
├── index.js        # Express server entry
├── mongo.js        # MongoDB connection
├── routes/
│   ├── api.js      # Google Books API proxy (/api)
│   └── db.js       # User data: notes, reviews, progress (/db)
└── frontend/       # React app (Create React App)
```
