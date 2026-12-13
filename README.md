# Car Maintenance Tracker

A small local web app for tracking vehicles, service history, and maintenance reminders. Everything runs on your computer and stores data in a local SQLite database — no cloud account required.

**Repo:** https://github.com/ifallallthetime-cloud/car-maintenance-tracker

---

## What you need

Install these first:

1. **Node.js 20 or newer** (includes `npm`)
   - Download: https://nodejs.org/
   - Check versions:
     ```bash
     node -v
     npm -v
     ```
2. **Git**
   - Download: https://git-scm.com/
   - Check:
     ```bash
     git --version
     ```

### Extra note for Windows / some Macs

This app uses `better-sqlite3`, which compiles a native module on install. You may need build tools:

- **macOS:** Xcode Command Line Tools  
  ```bash
  xcode-select --install
  ```
- **Windows:** [Visual Studio Build Tools](https://visualstudio.microsoft.com/visual-cpp-build-tools/) with the “Desktop development with C++” workload  
- **Linux:** build essentials, e.g. `sudo apt install build-essential python3`

---

## Run it (first time)

In a terminal:

```bash
git clone https://github.com/ifallallthetime-cloud/car-maintenance-tracker.git
cd car-maintenance-tracker
npm install
npm run dev
```

Then open **http://localhost:3000** in your browser.

Stop the server anytime with `Ctrl+C` in the terminal.

---

## Run it again later

```bash
cd car-maintenance-tracker
npm run dev
```

Open http://localhost:3000 again.

---

## How data works

- Your garage data is saved locally in:
  ```
  data/car-maintenance.db
  ```
- That file is created automatically the first time you use the app.
- It is **not** uploaded to GitHub (it’s gitignored), so each computer has its own database.
- To back up: copy `data/car-maintenance.db` somewhere safe.
- To reset: quit the app, delete `data/car-maintenance.db`, and start `npm run dev` again.

---

## Features (quick tour)

- Add vehicles and log service history
- Maintenance schedules with **overdue / due soon** reminders
- Reminders use **miles or months, whichever comes first**
- Classic-car friendly defaults for year ≤ 1995
- When you add a vehicle (especially with a VIN), the app can look up:
  - Year / make / model via NHTSA
  - Open recalls via NHTSA
  - A starter maintenance schedule
- Light / dark mode toggle in the header

Internet is only needed for those optional lookups (and for `npm install`). The core tracker works offline once installed.

---

## Optional: factory OEM schedules

By default, schedules use built-in OEM-style intervals. For richer factory schedules by VIN, you can set:

```bash
export VEHICLE_DATABASES_API_KEY=your_key_here
npm run dev
```

This is optional — the app works fine without it.

---

## Useful commands

| Command | What it does |
| --- | --- |
| `npm run dev` | Start the local development server |
| `npm run build` | Build for production |
| `npm start` | Run the production build (after `npm run build`) |
| `npm run lint` | Run the linter |

---

## Troubleshooting

**`npm install` fails on better-sqlite3**  
Install the build tools listed above, then run `npm install` again.

**Port 3000 is already in use**  
Either stop the other app using that port, or start with:
```bash
npx next dev -p 3001
```
Then open http://localhost:3001.

**Page won’t load**  
Make sure `npm run dev` is still running and check the terminal for errors.

**Want the latest code**  
```bash
cd car-maintenance-tracker
git pull
npm install
npm run dev
```

---

## Stack

- Next.js (App Router)
- TypeScript
- Tailwind CSS
- SQLite via `better-sqlite3`
