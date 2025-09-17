This is a [Next.js](https://nextjs.org/) project bootstrapped with [`create-next-app`](https://github.com/vercel/next.js/tree/canary/packages/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/basic-features/font-optimization) to automatically optimize and load Inter, a custom Google Font.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js/) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/deployment) for more details.

## Pipeline Log Analyzer Additions

This project has been extended with a log analysis UI that lets you upload an Azure DevOps exported pipeline log ZIP and inspect:

- Parsed agent log files
- Extracted error lines (with optional AI explanation button)
- Pipeline YAML (when present)
- Timeline visualization (navigate to /timeline after upload)

### Compare (Dual ZIP) Mode

From the Upload page you can switch between Single and Compare modes using the Mode toggle. In Compare mode:

1. Two independent dropzones appear (Log A and Log B).
2. Each ZIP is parsed separately; you can switch tabs (Agents, Errors, YAML) for each side.
3. AI error analysis works independently per panel.
4. A future enhancement will add side‑by‑side / overlaid timeline comparison (placeholder note is shown currently).

Switching back to Single mode clears the secondary (Log B) state automatically.

### Timeline & Task Logs Views

After uploading you can pivot to two deeper analysis views:

1. Timeline (`/timeline`): Relative Gantt-style visualization of task or stage durations for the selected log (A, B, or Both stacked).
2. Task Logs (`/tasklogs`): Tabular per-task list with filtering, search, and expandable raw log excerpts.

#### Task Logs Features

- Mode Toggle: In compare mode you can choose A, B, or Both (aligned rows by `task_path`).
- Filters: Stage dropdown, free-text search (matches within task_path), and an "Only Failed" checkbox.
- Expansion: Click "View" (single) or "View A / View B" (Both) to fetch that task's log on demand.
- Truncation Safety: Initial fetch returns up to 3000 characters. If truncated, a "Load full" button appears (hard cap 200KB) to avoid loading huge logs accidentally.
- Side-by-Side: In Both mode expanded content renders in two columns to quickly contrast failures or timing differences.
- Caching: Once a task log (truncated or full) is loaded it is cached client-side—subsequent expansions are instant.

#### Environment Configuration

The frontend uses a configurable backend base URL. Set an environment variable before running the dev server if the FastAPI backend is not at the default:

```bash
set NEXT_PUBLIC_BACKEND_URL=http://localhost:8000   # Windows PowerShell example
npm run dev
```

If unset it falls back to `http://localhost:8000`.

### Backend Endpoints Summary

| Endpoint | Method | Purpose |
|----------|--------|---------|
| `/api/upload` | POST | Accept ZIP, extract, parse metadata, return keys & file paths |
| `/api/timeline` | GET | Return structured task & stage timing data (requires redis_key / filename / extracted dir) |
| `/api/tasklog` | GET | Stream (truncated/full) raw log content for a given task path |

### Potential Next Enhancements

- Highlight duration deltas between A & B in Both mode.
- Diff view inside expanded task logs (A vs B) for textual differences.
- Aggregate summary (count of added/removed/changed tasks).
- Export selected task logs as a zip bundle with applied filters.


### Tech Notes

- State is managed via a React context (`UploadApiContext`) which tracks both primary and secondary log metadata plus the current mode.
- Compare mode is purely client side; uploads call the same backend endpoint twice.
- Secondary state is reset when mode returns to single to avoid stale comparisons.

---

Feel free to extend this further with duration deltas, status diff summaries, and timeline overlay comparisons.
