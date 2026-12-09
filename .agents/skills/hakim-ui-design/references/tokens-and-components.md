# Hakim Design Tokens & Component Styling

Derived from `src/app/globals.css`, `src/app/layout.tsx`, and `src/components/ui/*`.
Note: `src/app/globals.css` is the active stylesheet (`src/styles/globals.css` is unused).

## 1. CSS Theme Variables (`src/app/globals.css`)

| Token | Light (`:root`) | Dark (`.dark`) | Role |
| :--- | :--- | :--- | :--- |
| `--background` | `#ffffff` | `#0a0a0a` | Page canvas |
| `--foreground` | `#0a0a0a` | `#ffffff` | Primary text |
| `--card` | `#f8fafc` | `#0f0f0f` | Card & elevated block surface |
| `--card-foreground` | `#0a0a0a` | `#ffffff` | Card text |
| `--popover` | `#ffffff` | `#0f0f0f` | Menus, popovers, dropdowns |
| `--primary` | `#22c55e` | `#22c55e` | Brand green CTA & active accent |
| `--primary-foreground` | `#ffffff` | `#000000` | Text on primary fill |
| `--secondary` | `#f0fdf4` | `#166534` | Soft green tinted surface |
| `--secondary-foreground` | `#166534` | `#ffffff` | Text on secondary fill |
| `--muted` | `#f1f5f9` | `#1a1a1a` | Subtle container / skeleton track |
| `--muted-foreground` | `#64748b` | `#a3a3a3` | Meta, helper, timestamps only |
| `--accent` | `#22c55e` | `#22c55e` | Focus / interactive highlight |
| `--destructive` | `#ef4444` | `#ef4444` | Errors & sign-out / delete |
| `--border` | `#e2e8f0` | `#1a1a1a` | Hairline borders & dividers |
| `--input` | `#f8fafc` | `#0f0f0f` | Form input fill |
| `--ring` | `#22c55e` | `#22c55e` | Focus ring |
| `--sidebar` | `#f8fafc` | `#050505` | Sidebar / drawer surface |
| `--radius` | `0.75rem` | `0.75rem` | Base radius (`sm`: -4px, `md`: -2px, `xl`: +4px) |

## 2. Tailwind Utility Palette Used Across Portals

Prefer semantic tokens (`bg-background`, `text-foreground`, `text-muted-foreground`, `border-border`) for new shared primitives, and match these portal conventions when extending existing screens:

- **Main Canvas**: `bg-white dark:bg-[#0a0a0a]` (or `bg-background`)
- **Glass Sidebar**: `bg-slate-50/50 dark:bg-[#0c0c0c]/50 backdrop-blur-2xl border-s border-slate-200/60 dark:border-white/5`
- **Chat Drawer**: `bg-slate-50 dark:bg-[#050505] border-s border-slate-200 dark:border-[#1a1a1a]`
- **Cards**:
  - Standard portal card: `rounded-[2rem] border border-slate-100 dark:border-slate-800 bg-white dark:bg-slate-900/50 shadow-none`
  - Hero / soft tinted card: `bg-slate-50 dark:bg-slate-900/40 border border-slate-100 dark:border-slate-800`
  - Hoverable card: `hover:border-green-200 dark:hover:border-green-900/50 transition-all duration-300` (or `duration-500` with `hover:shadow-xl dark:hover:shadow-none`)
  - Chat / input surface: `bg-slate-50 dark:bg-[#0f0f0f] border border-slate-200 dark:border-[#1a1a1a]`
- **Brand Mark Gradient**: `bg-gradient-to-br from-green-500 to-emerald-600 text-white shadow-lg shadow-green-500/20 dark:shadow-none`
- **Primary Button**: `bg-green-600 hover:bg-green-700 text-white font-bold rounded-xl` (or `rounded-2xl h-14` for main wizard submit, with `shadow-lg shadow-green-500/20 dark:shadow-none`)
- **Active Nav Pill**: `bg-green-50 dark:bg-green-900/20 text-green-600 dark:text-green-400` (or `bg-emerald-50 dark:bg-emerald-900/20 text-emerald-600 dark:text-emerald-400`)
- **Functional Status Indicators (use sparingly — no decorative badges)**:
  - Reserve status pills strictly for real workflow states (never for section eyebrows, feature labels, or decorative tags); prefer plain muted text when a pill isn't needed:
  - Approved / Active: `bg-emerald-100 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-400`
  - Pending review: `bg-amber-100 dark:bg-amber-900/30 text-amber-700 dark:text-amber-400`
  - Info / Medical Checklists / Labs: `bg-blue-50 dark:bg-blue-900/20 text-blue-600`
  - Error / Danger: `bg-red-50 dark:bg-red-900/20 text-red-600 dark:text-red-400`
  - Admin Accent (`/admin/*` only): `purple-600` / `from-purple-500 to-indigo-600`

## 3. Typography (`src/app/layout.tsx` & `globals.css`)

- **Body & UI Font**: `--font-sans` (`Vazirmatn` weights `400`, `500`, `600`, `700` + `--font-emoji` fallback). Applied via `font-sans antialiased` on `<body>`.
- **Brand Wordmark Font**: `font-nastaliq` / `.noto-nastaliq-urdu-custom` (`Noto Nastaliq Urdu`). **Only** use for the «حکیم» logo text (`text-3xl` in sidebars, `text-base` in compact chat header). Never use for body copy or headings.
- **Type Scale & Weights**:
  - Hero greeting (`h1`): `text-4xl md:text-6xl font-black leading-tight text-slate-900 dark:text-white`
  - Page title (`h1`): `text-3xl md:text-4xl font-black text-slate-900 dark:text-white`
  - Section title (`h2`): `text-xl` to `text-3xl font-black text-slate-900 dark:text-white`
  - Card title / entity name: `text-base font-black` or `font-bold text-slate-900 dark:text-white`
  - Subtitle / lead: `text-base` to `text-lg text-slate-500 dark:text-slate-400`
  - Body / chat markdown: `text-base leading-[1.8]` (or `prose dark:prose-invert prose-slate max-w-none`)
  - Meta / timestamps: `text-xs text-slate-500 dark:text-slate-400` (avoid sub-12px except tiny secondary sub-labels when necessary, and avoid `uppercase`/`tracking-*` on Persian text).

## 4. Iconography (`lucide-react`)

- Single icon library: `lucide-react`. Never hand-draw SVGs for UI icons.
- **Stroke weight**: `stroke-[1.5]` next to regular/medium text (`h-5 w-5` in nav, `h-7 w-7`–`h-8 w-8` in icon wells); `stroke-[2]` in solid brand badges or bold buttons.
- **Icon Wells**: Square containers with `rounded-2xl` (or `rounded-xl` for compact items):
  - Large feature card well: `h-16 w-16 rounded-2xl bg-green-50 dark:bg-green-900/20 text-green-600 flex items-center justify-center`
  - Section / header well: `h-11 w-11` or `h-14 w-14 rounded-2xl`
  - Compact row avatar/well: `h-10 w-10` or `h-12 w-12 rounded-xl`

## 5. Motion & Animation

- Built-in utilities in `src/app/globals.css`:
  - `.animate-slide-up` (`0.4s ease-out`, `translateY(10px) -> 0`)
  - `.animate-fade-in` (`0.3s ease-out`)
  - `.animate-slide-in` (`0.4s ease-out`, `translateX(-10px) -> 0`)
  - `.animate-pulse-soft` (`2s infinite` subtle opacity pulse)
- `tw-animate-css` classes for entrances: `animate-in fade-in duration-500` (or `duration-700`).
- Hover micro-interactions: `transition-all duration-300`, `group-hover:scale-110` on card icon wells, `group-hover:rotate-90` / `-rotate-12` on `Sun`/`Moon` theme toggle.
