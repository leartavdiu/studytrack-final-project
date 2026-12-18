# StudyTrack

A college assignment tracker built with React, Vite, Express, SQLite, and Tailwind CSS.

## Run locally

Use Node.js 22.13 or newer (Node 22 LTS or 24 LTS recommended).

```sh
npm install
```

In one terminal:

```sh
npm run server
```

In a second terminal in the same folder:

```sh
npm run dev
```

Open the local URL shown by Vite (usually http://localhost:5173). Keep both terminals running. No API key is required. The database is created automatically in `server/data/` and starts empty.

## Features

- Add, view, edit, complete, and delete assignments
- Search by title or course
- Filter by course, status, priority, and category
- Sort by due date, priority, newest, course, or title
- Add and remove custom categories (removing a category keeps its assignments)
- Reuse previously entered course names
- Pending, upcoming, overdue, and completed assignment counts
- Course labels, deadline indicators, and saved light/dark mode preference
- Responsive layout

## Tests

Run `npm test` to check database CRUD, categories, validation, and persistence.

For a browser check, create a category and an assignment, refresh, edit it, mark it completed, try the filters and sorting, and delete it. Check a narrow mobile viewport too.

## Production build (optional)

```sh
npm run build
npm start
```

Open http://localhost:3001. This is a local, single-user project; no authentication or external notification service is included.
