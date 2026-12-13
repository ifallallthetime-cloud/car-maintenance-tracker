# Car Maintenance Tracker

Small local web app for tracking vehicles and service history. Data is stored in a SQLite database at `data/car-maintenance.db`.

## Stack

- Next.js (App Router)
- TypeScript
- Tailwind CSS
- better-sqlite3

## Getting started

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## GitHub account

This repo is configured locally for GitHub user `ifallallthetime-cloud`:

```bash
git config user.name
git config user.email
```

`gh` is currently signed in as a different account on this machine. Before creating the remote, switch accounts:

```bash
gh auth login
# or, if already added:
gh auth switch --user ifallallthetime-cloud
```

Then create the repo:

```bash
gh repo create car-maintenance-tracker --private --source=. --remote=origin --push
```
