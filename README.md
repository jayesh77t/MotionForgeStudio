# MotionForge Studio

A browser-based 2D/3D motion design editor. Pick one of 74 procedural 3D motion templates, add your own images and videos, tune the scene, add text and logos, shape the timing with keyframes, preview live, and export a real MP4 or WebM video — all inside the browser.

Media files never leave your device. With Google sign-in, only project settings, metadata and export history are stored in MongoDB Atlas.

## Quick start

```bash
npm install
cp .env.example .env.local   # optional: the app runs without cloud config
npm run dev                  # http://localhost:3000
```

The editor and template library work without any environment variables. Google sign-in, cloud projects, favorites sync and export history need the variables below.

## Environment variables

| Variable | Purpose |
| --- | --- |
| `MONGODB_URI` | MongoDB Atlas connection string. Include the database name in the path, e.g. `mongodb+srv://user:pass@cluster.mongodb.net/motionforge`. |
| `AUTH_SECRET` | Random secret for Auth.js sessions. Generate with `npx auth secret` or `openssl rand -base64 32`. |
| `AUTH_GOOGLE_ID` | Google OAuth client ID. |
| `AUTH_GOOGLE_SECRET` | Google OAuth client secret. |
| `AUTH_URL` | Public URL of the app, e.g. `http://localhost:3000` or your production URL. |
| `NEXT_PUBLIC_APP_URL` | Same public URL, used by the client. |
| `NEXT_PUBLIC_MAX_UPLOAD_MB` | Optional client-side upload limit in MB. Default 200, capped at 1024. |

Without `MONGODB_URI` or the Google variables, cloud API routes answer with `503` / `401` and the editor keeps saving locally.

### Google OAuth setup

1. Open the Google Cloud Console → APIs & Services → Credentials.
2. Create an OAuth client ID of type "Web application".
3. Add the authorised redirect URI: `http://localhost:3000/api/auth/callback/google` (and the same path on your production domain).
4. Put the client ID and secret into `AUTH_GOOGLE_ID` and `AUTH_GOOGLE_SECRET`.

### MongoDB Atlas setup

1. Create a free cluster and a database user.
2. Allow your network (or `0.0.0.0/0` for development).
3. Copy the connection string into `MONGODB_URI`.
4. Collections (`users`, `projects`, `templates`, `favorites`, `exports`) are created on first use, indexes included. Templates are seeded lazily when `GET /api/templates?source=db` runs.

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Start the development server. |
| `npm run build` | Production build. |
| `npm run start` | Serve the production build. |
| `npm run typecheck` | Run TypeScript with `--noEmit`. |
| `npm test` | Run the Node unit tests (`tests/*.test.mjs`). Requires Node 22.6+ with TypeScript type stripping (Node 23+ works out of the box). |

## How it works

- **Templates** (`src/engine/templates/*`): 74 procedural definitions in 9 categories (3D & Perspective, Multiscene, Isometric, Orbit, Carousel & Flow, Grid, Spotlight & Focus, Reveal & Wipe, Stack & Scatter). Each one has its own `update(ctx)` motion function and its own controls.
- **Scene renderer** (`src/engine/renderer/scene-renderer.ts`): a single Three.js renderer shared by the editor preview, hover previews, thumbnails and video export, so frames stay consistent.
- **Keyframes** (`src/engine/keyframes.ts`): tracks target template params, scene transform, camera, background, or individual text/logo layer properties. Six easing modes including a cubic Bezier curve and step. Hidden tracks are muted.
- **Text and logo layers**: rendered as an HTML overlay in the preview (`src/components/canvas/LayerOverlay.tsx`) and with Canvas 2D during export (`src/engine/export/overlay2d.ts`), using the shared `evaluateTextAnim` function.
- **Export** (`src/engine/export/export-video.ts`): renders each frame offscreen, composites overlays and encodes with WebCodecs through Mediabunny into MP4 (H.264/AV1) or WebM (VP9/VP8/AV1). If WebCodecs cannot encode the chosen format, a real-time MediaRecorder capture is used as fallback. Preflight reports which encoder will be used before you start.
- **Local data** (`src/lib/indexeddb.ts`, `src/stores/media-store.ts`): media blobs and project autosaves live in IndexedDB. Files are checked by magic bytes, SVG logos are sanitised, and a thumbnail is generated at upload time.
- **Cloud** (`src/app/api/*`, `src/models/*`): Auth.js with Google OAuth and JWT sessions, Mongoose models for users, projects, templates, favorites and export jobs. Every route derives the user from the server session and scopes queries by `userId`; client-supplied user ids are never accepted.
- **State** (`src/stores/*`): Zustand stores for the editor (with a 50-step undo/redo snapshot history that coalesces rapid edits), timeline UI and media library.

### Pages

| Route | Purpose |
| --- | --- |
| `/` | Landing page with live hero previews, featured templates and workflow. |
| `/templates` | All 74 templates with search, category filters and favorites; hover for live previews. |
| `/templates/[id]` | Template detail with a large live preview, controls list and related templates. |
| `/editor` | Editor. `?template=<id>` starts a new project from a template. |
| `/projects/[id]` | Opens an existing local or cloud project in the editor. |
| `/dashboard` | Local and cloud projects, folders, favorites, duplicate/delete, export history. |
| `/account` | Profile, editor defaults, sign out, account deletion. |
| `/auth/signin` | Google sign-in. |
| `/privacy`, `/terms` | Legal pages. |

### Keyboard shortcuts (editor)

| Keys | Action |
| --- | --- |
| `Ctrl/Cmd + S` | Save now (local + cloud when signed in). |
| `Ctrl/Cmd + Z` / `Ctrl/Cmd + Shift + Z` / `Ctrl/Cmd + Y` | Undo / redo. |
| `Space` | Play / pause. |
| `Delete` / `Backspace` | Delete selected keyframes, otherwise the selected layer. |
| `Ctrl/Cmd + D` | Duplicate the selected layer. |
| `Left` / `Right` | Step one frame. |
| `Home` / `End` | Jump to start / end. |
| `+` / `-` | Zoom the preview. |
| `Escape` | Deselect the layer. |

## Browser requirements

- WebGL 2 for the preview (recent Chrome, Edge, Firefox or Safari).
- WebCodecs (Chrome, Edge, recent Safari/Firefox) for fast frame-accurate export. Other browsers fall back to MediaRecorder where available.
- IndexedDB for local projects and media.

## Notes and limits

- **Rendering stack**: preview, thumbnails and export use a plain Three.js `SceneRenderer` rather than React Three Fiber/Drei. This gives deterministic per-frame rendering for video export without React render timing. `three` is the only 3D dependency.
- **GSAP** is used for the landing page motion (scroll reveals, floating badges, magnetic buttons). The editor timeline uses its own keyframe engine.
- **FFmpeg.wasm** is not bundled. It would add a large multi-megabyte download; WebCodecs + Mediabunny cover MP4/WebM export and MediaRecorder covers fallback cases.
- **Cloud storage does not hold media files.** A project opened on another device shows placeholders until you upload the files there again. Media references store only ids, names and kinds.
- **Export history** records only that an export finished and with which settings. The video file itself is downloaded to your device and never uploaded.
- **Unit tests** cover pure engine logic (keyframes, easing, time mapping, text animation, aspect/resolution math) and the template registry (74 templates, unique ids, valid controls, per-category motion logic). UI flows and encoding are not covered by automated tests; verify them in a browser.
