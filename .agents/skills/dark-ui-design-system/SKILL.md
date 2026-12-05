---
name: dark-ui-design-system
description: >-
  Enforces the mandatory dark-mode-only visual design system, obsidian/ember palette,
  shadcn/ui customization, Lucide icon usage, and restrained Framer Motion patterns for
  AI Roast Battle. Use when building layouts, pages, or UI components.
---

# Dark UI Design System

**AI Roast Battle is strictly dark-mode only.**

## Mandatory Theme Rules

1. **No Light Mode / No Theme Toggle**: Never install `next-themes`, never add a theme switcher, and never ship light-mode overrides. Set `className="dark"` permanently on `<html>`.
2. **Surface & Accent Palette**:
   - Canvas: Obsidian `#09090B`
   - Cards / Elevated panels: Charcoal `#111114` and `#18181B` with subtle `1px` `rgba(255,255,255,0.08)` borders
   - Primary Flame Accent: Ember Orange `#F97316` -> Crimson Red `#EF4444` (reserve gradients for primary CTAs, active battle meters, and top rank indicators)
   - Reactions: Fire (`#F97316`), Mid (`#EAB308`), Trash (`#71717A` / `#DC2626`)
3. **Icons & Components**:
   - Use **shadcn/ui** primitives customized in `src/components/ui/` as the single source of truth.
   - Use **Lucide** (`lucide-react`) for all icons. Never use raw emojis as UI icons or status badges.
4. **Layout & Restraint**:
   - Maintain shared `AppShell` navigation across `(app)` routes (desktop top/side nav, mobile bottom bar).
   - Design explicit loading skeletons, empty states, error states, and optimistic feedback for every async view.
   - Keep Framer Motion subtle (fast micro-transitions `150–250ms`, respect `prefers-reduced-motion`). No gratuitous blur-glass or decorative particle bloat.
   - Ensure WCAG AA contrast (`>= 4.5:1`) and full keyboard focus visibility.
