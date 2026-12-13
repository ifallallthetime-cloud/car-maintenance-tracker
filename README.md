# Car Maintenance Tracker

Small local web app for tracking vehicles, service history, and maintenance reminders. Data lives in SQLite at `data/car-maintenance.db`.

## Stack

- Next.js (App Router)
- TypeScript
- Tailwind CSS
- better-sqlite3

## Features

- Log vehicles and service history locally
- Maintenance scheduler with overdue / due-soon reminders
- Intervals use **miles or months, whichever comes first** (Carfax-style)
- Classic profile by default for year ≤ 1995 (time-heavy intervals for low-mileage cars)
- On vehicle create (or refresh), the app looks up:
  - NHTSA vPIC VIN decode for year/make/model
  - NHTSA recalls for that vehicle
  - Built-in OEM-style schedules (Carfax public intervals + common make tweaks)
  - Optional factory schedules via Vehicle Databases if `VEHICLE_DATABASES_API_KEY` is set

## Getting started

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

### Optional OEM API key

```bash
export VEHICLE_DATABASES_API_KEY=your_key
npm run dev
```

## GitHub

Repo: https://github.com/ifallallthetime-cloud/car-maintenance-tracker

Local git identity for this project:

```bash
git config user.name
git config user.email
```
