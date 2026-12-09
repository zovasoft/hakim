# Hakim Layout & Component Patterns

Concrete layout patterns extracted from Hakim's patient, doctor, chat, and auth routes. When adding new screens, follow these shells so every route feels cohesive.

> Note: Some older files in `src/` still contain physical classes (`border-l`, `right-0`, `text-right`). In all **new or updated** code, convert those to logical RTL equivalents (`border-s`, `start-0`, `text-start`, `ms-`, `me-`, `ps-`, `pe-`).

## 1. Portal Shell (Patient & Doctor Dashboards)

Used in `/patient/*` and `/doctor/*`:

```tsx
<div className="min-h-screen bg-white dark:bg-[#0a0a0a] flex" dir="rtl">
  <aside className="w-20 md:w-64 bg-slate-50/50 dark:bg-[#0c0c0c]/50 backdrop-blur-2xl border-s border-slate-200/60 dark:border-white/5 flex flex-col sticky top-0 h-screen z-50">
    <div className="p-4 md:p-6 flex flex-col h-full">
      {/* Brand mark + Nastaliq wordmark */}
      <div className="flex items-center justify-center md:justify-start gap-3 mb-10 px-2">
        <div className="h-14 w-14 rounded-2xl bg-gradient-to-br from-green-500 to-emerald-600 flex items-center justify-center text-white shadow-lg shadow-green-500/20 dark:shadow-none shrink-0">
          <Activity className="h-7 w-7 stroke-[2]" />
        </div>
        <span className="hidden md:block font-nastaliq text-3xl text-slate-900 dark:text-white drop-shadow-sm">
          حکیم
        </span>
      </div>

      {/* Navigation items (h-14 rounded-2xl, start-edge indicator bar) */}
      <nav className="flex-1 space-y-2">
        {/* Active item: bg-green-50 dark:bg-green-900/20 text-green-600 dark:text-green-400 */}
        {/* Inactive item: text-slate-600 dark:text-slate-400 hover:bg-white dark:hover:bg-white/5 hover:text-green-600 dark:hover:text-green-400 */}
        {/* Theme toggle with mounted guard */}
      </nav>

      {/* User profile pill + Logout button at bottom */}
      <div className="mt-auto pt-6 border-t border-slate-200/60 dark:border-white/5 space-y-3">
        {/* User summary card + red-500 logout button */}
      </div>
    </div>
  </aside>

  <main className="flex-1 p-6 md:p-10 overflow-auto">
    <div className="max-w-4xl mx-auto space-y-10">
      {/* Page content */}
    </div>
  </main>
</div>
```

- Doctor portal uses `md:w-72` and `max-w-5xl` when displaying multi-column feature grids (`grid-cols-1 md:grid-cols-3 gap-8`).
- Sidebar collapses to icon-only `w-20` on mobile (`< md`), hiding text labels with `hidden md:inline`.

## 2. Hero Welcome Banner (Doctor Dashboard)

- Container: `relative py-12 rounded-[2.5rem] bg-slate-50 dark:bg-slate-900/40 border border-slate-100 dark:border-slate-800`
- Start side: start directly with a bold `h1` (`text-4xl md:text-6xl font-black`) + concise subtitle (`text-slate-500 dark:text-slate-400 text-lg md:text-xl`). Do **not** add an eyebrow badge, sparkle tag, or emoji above/inside the heading.
- End side: clean KPI card (`bg-white dark:bg-slate-800 p-8 rounded-[2rem] border border-slate-100 dark:border-slate-700 min-w-[240px]`) showing the metric label and value without decorative pulsing dots or background watermarks.

## 3. Feature Cards & Quick-Action Tiles

- **3-Column Doctor Feature Cards**:
  - `Card` with `rounded-[2rem] border border-slate-100 dark:border-slate-800 bg-white dark:bg-slate-900/50 hover:border-green-200 dark:hover:border-green-900/50 shadow-none hover:shadow-xl dark:hover:shadow-none transition-all duration-500`
  - `CardContent className="p-10 space-y-8"` -> `h-16 w-16` green icon well (`group-hover:scale-110`) -> `h2` (`text-3xl font-black`) + 2-line muted description (`line-clamp-2`) -> full-width `h-14 rounded-xl bg-green-600 hover:bg-green-700 text-white` button with `ArrowLeft`.
- **Patient Quick-Action Gradient Tiles**:
  - `grid grid-cols-2 md:grid-cols-4 gap-3`
  - `rounded-3xl bg-gradient-to-br p-5 text-start text-white shadow-lg hover:shadow-xl hover:-translate-y-0.5 transition-all`
  - Distinct semantic gradients: Emerald (`from-emerald-500 to-green-600`), Sky (`from-sky-500 to-blue-600`), Violet (`from-violet-500 to-purple-600`), Slate (`from-slate-600 to-slate-800`).

## 4. List Rows, Empty States & Skeletons

- **Clickable List Row**:
  - `w-full text-start rounded-2xl border border-slate-100 dark:border-slate-800 bg-white dark:bg-slate-900/50 hover:border-green-200 dark:hover:border-green-900/50 hover:shadow-md transition-all duration-300 p-5 flex items-center gap-5`
  - Leading avatar/icon well + primary title (`font-bold`/`font-black`) + Jalali date (`text-xs text-slate-400`) + trailing `ChevronLeft` (add a compact status indicator only if the row represents a real workflow queue state).
- **Empty State**:
  - Either dashed (`py-14 rounded-3xl border-2 border-dashed border-slate-200 dark:border-slate-800 text-slate-400 text-center`) or soft panel (`rounded-[2rem] border border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/40 p-16 text-center`) with a muted `h-10 w-10`–`h-12 w-12` Lucide icon above one clear Persian sentence.
- **Loading State**:
  - Match the target card/list layout using `<Skeleton />` or `animate-pulse` rounded blocks (`rounded-2xl` / `rounded-3xl bg-slate-100 dark:bg-slate-800`).

## 5. AI Chat Interface (`src/app/page.tsx`, `src/components/chat-*`)

- Full-viewport flex shell: `h-screen bg-white dark:bg-[#0a0a0a] overflow-hidden`
- Slide-over `ChatHistory` drawer: `w-64 bg-slate-50 dark:bg-[#050505] border-s border-slate-200 dark:border-[#1a1a1a] shadow-2xl`
- Sticky header: `bg-white/80 dark:bg-[#0a0a0a]/80 backdrop-blur-md border-b border-slate-200 dark:border-[#1a1a1a]` with `44×44px` (`min-h-11 min-w-11`) icon buttons.
- Centered stream (`max-w-3xl mx-auto pb-32`):
  - Empty state: centered prompt heading + `grid-cols-1 sm:grid-cols-2 gap-3` suggestion pills (`rounded-2xl bg-slate-50 dark:bg-[#0f0f0f] border hover:border-green-500/30`).
  - Assistant bubble: `w-8 h-8 rounded-full` `Leaf` avatar + optional collapsible `BrainCircuit` reasoning card (`rounded-2xl bg-slate-50 dark:bg-white/5`) + `ReactMarkdown` (`prose dark:prose-invert prose-slate max-w-none`) + rich `DietPlan` card grid when JSON diet data is present.
  - User bubble: `bg-green-600 dark:bg-[#0f0f0f] text-white px-5 py-3 rounded-2xl border border-white/10 shadow-sm`.
- Floating bottom composer: gradient fade (`bg-gradient-to-t from-white dark:from-[#0a0a0a] via-white dark:via-[#0a0a0a] to-transparent`) framing `rounded-[24px] shadow-2xl bg-slate-50 dark:bg-[#0f0f0f] border focus-within:border-green-500/50` with upload (`Paperclip`), voice (`Mic`), and circular send button.

## 6. Modals, Wizards & Forms

- **Backdrop Overlay**: `fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm` (or use `@/components/ui/dialog`).
- **Triage / Screening Selection Chips**:
  - Selected: `bg-green-600 text-white border-green-600 shadow-md shadow-green-500/20`
  - Unselected: `bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-green-300`
  - Ensure minimum `min-h-11` (`44px`) height for touch accessibility.
- **Form Fields**:
  - Label above input (`text-sm`/`text-base font-bold text-slate-900 dark:text-white`).
  - Inputs/textareas: `rounded-2xl` (or `rounded-xl`), `h-12`–`h-14`, `focus:ring-2 focus:ring-green-500/50`.
  - LTR only for phone, email, OTP, IBAN, card, URL (`dir="ltr"`).
- **Auth Page (`/login`)**:
  - Centered `max-w-[440px]` translucent glass card (`bg-white/70 dark:bg-[#0f172a]/80 backdrop-blur-2xl p-10 rounded-[2rem] border border-black/5 dark:border-white/5 shadow-[0_32px_64px_-16px_rgba(0,0,0,0.1)]`) over subtle emerald/blue blurred ambient orbs and radial dot grid.
