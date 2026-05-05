# Setup Guide

End-to-end setup for the **Bulk Create Stories — Set Release** widget — auth, dev harness,
and deploy. Adapted from the shared `wsjf-grid` setup guide.

## Prerequisites

- Node 18+ and npm
- A Rally workspace and project you can access
- A Rally API key (instructions below)

> **Warning:** This widget creates real Rally artifacts in live mode. Use a test project
> during development to avoid polluting your production backlog.

## 1. Generate a Rally API key

1. Sign in to Rally.
2. Open the API key page: **<https://rally1.rallydev.com/#/api_key>** (or click your avatar → API Keys).
3. Click **Create**, give the key a name (e.g. `widget-dev`), pick the workspaces it can access, and copy the full key. It starts with `_` and is ~43 chars long.
4. Treat it like a password — don't paste it into anything that gets committed.

## 2. Configure auth (pick one)

The Vite dev server proxies `/slm/*` (WSAPI) to Rally. It needs a server URL and an API key.
You have two options — they are read in this order, first non-empty wins:

### Option A — `auth.json` (per-widget, gitignored)

Create `auth.json` in the widget folder:

```json
{
  "server": "https://rally1.rallydev.com",
  "apiKey": "_xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx"
}
```

`auth.json` is in the root `.gitignore`, so it never gets committed. The auto-deploy CLI
(`widget-ai deploy`) also reads from this file.

### Option B — environment variables / `.env.local`

```bash
export RALLY_SERVER=https://rally1.rallydev.com
export RALLY_API_KEY=_xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx
```

…or drop a gitignored `.env.local` in the widget folder:

```dotenv
RALLY_SERVER=https://rally1.rallydev.com
RALLY_API_KEY=_xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx
```

> **Restart `npm run dev` after changing either source.** Vite reads them at startup.

## 3. Run the dev server

```bash
npm run dev
```

The terminal prints `http://localhost:5175`. Open it in any browser.

### Mock mode vs. live mode

| Mode | URL | Data |
|------|-----|------|
| Mock | `http://localhost:5175` (default) | Static test data — no Rally connection needed |
| Live | `http://localhost:5175?live=true` | Real Rally API calls via proxy |

In **mock mode**, clicking Create Stories simulates creation without writing anything to Rally.
In **live mode**, clicking Create Stories **creates real stories** in your Rally workspace.

### What the DevHarness shows you

When you load from `localhost`, the SDK wraps your widget in `<DevHarness>` automatically.
It renders a thin toolbar:

- **Project picker** — choose which project to scope the releases and new stories to.
- **Gear (settings)** — toggles `isEditMode` so you can exercise the settings panel without
  deploying to Rally.

The toolbar is never shown outside `localhost`.

## 4. Deploy to Rally

```bash
npx widget-ai deploy
```

What it does, in order:

1. Runs `vite build` — emits `dist/app.js` (IIFE, styles inlined).
2. Wraps it in a minimal HTML doc that loads React from a CDN.
3. Reads `rally.config.json` for the widget name and target workspace.
4. Reads `auth.json` for credentials.
5. Hits the WSAPI Custom HTML Widget catalog and creates or updates the Custom View.
6. Prints the Rally URL where the deployed widget can be opened.

The created/updated view ID is written back into `rally.config.json` so subsequent deploys
hit the same target.

## 5. Iterate

| Task | Command / action |
|------|------------------|
| Edit a component | `src/App.tsx` — Vite hot-reloads on save |
| Switch to a different project | DevHarness → Project picker |
| Open the settings UI | DevHarness → Gear button |
| Production build | `npm run build` |
| Mock-only build | `npm run build:mock` |
| Deploy to Rally | `npx widget-ai deploy` |

---

## Reference

- [Widget README](../README.md) — feature summary and mock scenario
- [wsjf-grid setup guide](../../wsjf-grid/docs/setup-guide.md) — shared pattern reference
