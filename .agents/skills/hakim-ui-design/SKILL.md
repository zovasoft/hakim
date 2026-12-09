---
name: hakim-ui-design
description: >-
  Enforces the Hakim (حکیم) medical AI platform's visual theme, design tokens,
  layout archetypes, and Persian RTL UI craft rules. Use whenever creating,
  editing, refactoring, or styling any page, dashboard, modal, form, or
  component in the Hakim codebase.
---

# Hakim UI Design System

Hakim's aesthetic is **Minimalist Medical Calm**: crisp pure-white light surfaces and deep obsidian dark surfaces, anchored by a signature emerald/medical-green accent, generous corner radii, flat hairline borders, airy whitespace, and `Vazirmatn` RTL typography with `Noto Nastaliq Urdu` reserved strictly for the «حکیم» brand mark.

## Core Design Principles

1. **Dual-Theme Polarity**: Always support both light mode (`bg-white`, `slate-*`) and dark mode (`dark:bg-[#0a0a0a]` / `bg-background`, `dark:bg-slate-900/50` / `dark:bg-[#0f0f0f]`). Never hardcode light-only or dark-only surfaces.
2. **One Brand Accent**: Use `green-500`/`green-600` and `emerald-500`/`emerald-600` (mapped to `--primary` `#22c55e`) for primary actions, active nav states, icon wells, and focus rings. Reserve `amber`, `blue`/`sky`, `purple`, and `red` strictly for semantic roles (sponsored/pending, labs/checklists, admin/AI chat, destructive/errors).
3. **Flat-First Elevation**: Resting cards use hairline borders (`border-slate-100 dark:border-slate-800` or `border-border`) with `shadow-none`. Apply subtle elevation (`hover:shadow-md` / `hover:shadow-xl dark:hover:shadow-none`) only on interactive hover or floating docks/modals (`backdrop-blur-2xl shadow-2xl`).
4. **No AI-Slop Ornamentation**:
   - **No decorative badges or pills**: Do not add eyebrow tags, category chips, sparkle/lightning pills (e.g., «داشبورد هوشمند»), or ornamental `Badge` components above headings, in hero banners, or on feature cards. Only use status indicators when representing real workflow states (e.g., `در انتظار بررسی` in a review queue), and even then prefer restrained inline text or a minimal functional pill.
   - **No filler chrome**: Avoid decorative pulsing dots on static stats, fake "AI-verified" / version hype footers, gratuitous emojis in UI headings, or oversized background watermark icons. Keep every element functional.
5. **Generous Radii**:
   - Hero containers, empty states, feature cards: `rounded-[2rem]` or `rounded-3xl`
   - List cards, nav buttons, icon wells, inputs, modals: `rounded-2xl`
   - Small avatars, secondary buttons, nested items: `rounded-xl`
   - Circular icon buttons & strictly functional state pills: `rounded-full`
6. **Persian & RTL First**:
   - Root sets `<html lang="fa" dir="rtl">` with `--font-sans` (`Vazirmatn` + emoji fallback).
   - Use **logical Tailwind utilities** in all new/edited code (`ms-`, `me-`, `ps-`, `pe-`, `start-`, `end-`, `text-start`, `border-s`, `rounded-s-`) instead of physical `ml-`/`mr-`/`pl-`/`pr-`/`left-`/`right-`/`text-left`/`text-right`.
   - Use Persian digits (`۰–۹`) and Jalali dates (`toLocaleDateString('fa-IR')`) in visible copy; keep `letter-spacing: 0` (no `tracking-*` or `uppercase` on Persian text).
   - Forward/next RTL icons point left (`ArrowLeft`, `ChevronLeft`).

## Quick Reference: Layout & Component Rules

Read the reference docs when implementing specific UI surfaces:
- **Tokens, colors, typography, radii, icons, motion**: [tokens-and-components.md](./references/tokens-and-components.md)
- **Page shells, cards, chat, modals, wizards, empty states**: [patterns.md](./references/patterns.md)

## Workflow Checklist When Modifying UI

1. **Reuse existing primitives**: Import from `@/components/ui/*` (`Button`, `Card`, `Badge`, `Dialog`, `Input`, `Select`, `Skeleton`, `Tabs`, `Checkbox`) and `cn()` from `@/lib/utils`. Icons come exclusively from `lucide-react` (`stroke-[1.5]` next to body/nav text, `stroke-[2]` in brand/CTA emphasis).
2. **Match the portal shell**:
   - Patient & Doctor pages use the sticky glass sidebar (`w-20 md:w-64` or `md:w-72`) + scrollable `main` (`p-6 md:p-10` or `md:p-12`) with centered `max-w-4xl` / `max-w-5xl` content.
   - Guard theme-dependent icons (`Sun`/`Moon`) with a `mounted` state (`useEffect(() => setMounted(true), [])`) to prevent hydration mismatch.
   - Ensure every tappable control (icon buttons, close buttons, chips) is at least `44×44px` (`h-11`/`w-11` or `min-h-11 min-w-11`).
3. **Keep hierarchy clean**:
   - Start sections and hero areas directly with a strong `h1`/`h2` (`font-black text-slate-900 dark:text-white`) and optional concise subtitle (`text-slate-500 dark:text-slate-400`). Never place eyebrow badges, pills, emojis, or meta-tags above headings.
   - Avoid decorative `Badge` clutter—only show a status indicator when a real operational state demands it (e.g., review queue status).
   - Use `Skeleton` shapes for async loading instead of isolated centered spinners (reserve spinners for full-page auth gates or inline button submit indicators).
4. **Verify before finishing**:
   - Check both light and dark styles on every class added.
   - Check mobile layout (`360px–390px`) for overflow or colliding flex items (`min-w-0`, `truncate`, responsive padding).
   - Run `npm run lint` (or `npx next typegen` / `tsc --noEmit` if available) and inspect the diff for physical LTR classes (`ml-`, `mr-`, `pl-`, `pr-`, `left-`, `right-`, `space-x-`), arbitrary font sizes, or untranslated English strings.
