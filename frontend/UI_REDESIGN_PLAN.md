# AutoResolve UI Redesign Plan — Linear-Inspired Dark Mode

## Design Direction
**Surface Type:** Monitor (dashboards, status pages) → density & glanceability over marketing hero
**Brand Reference:** Linear.app — near-black canvas, Inter Variable with cv01/ss03, weight 510 signature, indigo-violet accent, semi-transparent white borders, luminance stacking elevation

## Scope
1. **Design System Tokens** — new `src/styles/design-tokens.css` with CSS custom properties
2. **Base Styles Reset** — `src/index.css` overhaul with Linear's dark palette
3. **Core Components** — Card, Button, Input, Badge, Table, Sidebar, Header, Layout
4. **Pages** — Dashboard, Login, NewComplaint, ComplaintList, ComplaintDetail
5. **Charts** — Recharts themed for dark mode (blue-tinted shadows, Linear accent colors)

## File Changes

### New Files
- `src/styles/design-tokens.css` — CSS custom properties (colors, typography, spacing, shadows, radii)
- `src/styles/global.css` — Base resets, font loading, scrollbar styling
- `src/components/ui/DesignSystem.css` — Reusable component classes (optional utility layer)

### Modified Files
- `src/index.css` — Import design tokens, apply base styles
- `src/App.tsx` — Update Layout import path if needed
- `src/components/Layout.tsx` — Complete redesign (Sidebar, Header, Layout)
- `src/components/ui/Card.tsx` — Linear-style card variants
- `src/components/ui/Button.tsx` — New button component (ghost, subtle, primary, icon)
- `src/components/ui/Input.tsx` — Linear-style inputs
- `src/components/ui/Badge.tsx` — Pill badges, status indicators
- `src/components/ui/Table.tsx` — Data table component
- `src/components/ui/Loading.tsx` — Loading states
- `src/pages/DashboardPage.tsx` — Full redesign with Linear aesthetic
- `src/pages/LoginPage.tsx` — Dark mode login page
- `src/pages/NewComplaintPage.tsx` — Form redesign
- `src/pages/ComplaintListPage.tsx` — Table/list redesign
- `src/pages/ComplaintDetailPage.tsx` — Detail view redesign
- `src/components/ComplaintList.tsx` — Component update
- `src/components/ComplaintDetail.tsx` — Component update
- `tailwind.config.js` — Extend with design tokens (optional, for hybrid approach)

## Color Palette (Linear-Inspired)
```css
:root {
  /* Backgrounds */
  --bg-marketing: #08090a;      /* Deep canvas */
  --bg-panel: #0f1011;          /* Sidebar, panels */
  --bg-surface: #191a1b;        /* Cards, elevated */
  --bg-hover: #28282c;          /* Hover states */
  
  /* Text */
  --text-primary: #f7f8f8;      /* Near-white, not pure */
  --text-secondary: #d0d6e0;    /* Silver-gray body */
  --text-tertiary: #8a8f98;     /* Muted, placeholders */
  --text-quaternary: #62666d;   /* Timestamps, disabled */
  
  /* Brand Accent (only chromatic color) */
  --accent-indigo: #5e6ad2;     /* Primary CTA */
  --accent-violet: #7170ff;     /* Interactive */
  --accent-hover: #828fff;      /* Hover */
  
  /* Status Colors (preserve semantic meaning) */
  --status-submitted: #9ca3af;
  --status-assigned: #3b82f6;
  --status-in-progress: #6366f1;
  --status-under-review: #a855f7;
  --status-resolved: #22c55e;
  --status-closed: #6b7280;
  --status-review-requested: #eab308;
  --status-escalated: #ef4444;
  
  /* Borders — semi-transparent white, never solid dark */
  --border-subtle: rgba(255,255,255,0.05);
  --border-standard: rgba(255,255,255,0.08);
  --border-prominent: rgba(255,255,255,0.12);
  
  /* Shadows — dark on dark, use inset for depth */
  --shadow-subtle: rgba(0,0,0,0.03) 0px 1.2px 0px;
  --shadow-surface: rgba(0,0,0,0.2) 0px 0px 0px 1px;
  --shadow-inset: rgba(0,0,0,0.2) 0px 0px 12px 0px inset;
  --shadow-elevated: rgba(0,0,0,0.4) 0px 2px 4px;
  --shadow-dialog: 0 8px 24px rgba(0,0,0,0.15), 0 0 1px rgba(0,0,0,0.3);
  --shadow-focus: rgba(0,0,0,0.1) 0px 4px 12px;
  
  /* Radii */
  --radius-micro: 2px;
  --radius-standard: 4px;
  --radius-comfortable: 6px;
  --radius-card: 8px;
  --radius-panel: 12px;
  --radius-large: 22px;
  --radius-pill: 9999px;
  --radius-circle: 50%;
  
  /* Spacing — 8px base with micro-adjustments */
  --space-1: 1px;
  --space-2: 4px;
  --space-3: 7px;
  --space-4: 8px;
  --space-5: 11px;
  --space-6: 12px;
  --space-8: 16px;
  --space-10: 20px;
  --space-12: 24px;
  --space-16: 32px;
  --space-20: 40px;
  --space-24: 48px;
  --space-28: 56px;
  --space-32: 64px;
  --space-40: 80px;
  --space-48: 96px;
  
  /* Typography */
  --font-primary: 'Inter Variable', 'Inter', system-ui, -apple-system, sans-serif;
  --font-mono: 'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, monospace;
  --font-feature-primary: 'cv01', 'ss03';
  
  /* Weight scale */
  --weight-light: 300;
  --weight-regular: 400;
  --weight-signature: 510;      /* Linear's signature weight */
  --weight-medium: 500;
  --weight-semibold: 590;       /* Linear's max */
  
  /* Display type scale with negative tracking */
  --text-display-xl: clamp(48px, 5vw, 72px) / 1.0 var(--font-primary);
  --text-display-lg: clamp(40px, 4vw, 64px) / 1.0 var(--font-primary);
  --text-display: clamp(36px, 3.5vw, 48px) / 1.0 var(--font-primary);
  --text-h1: 32px / 1.13 var(--font-primary);
  --text-h2: 24px / 1.33 var(--font-primary);
  --text-h3: 20px / 1.33 var(--font-primary);
  --text-body-lg: 18px / 1.6 var(--font-primary);
  --text-body-emphasis: 17px / 1.6 var(--font-primary);
  --text-body: 16px / 1.5 var(--font-primary);
  --text-body-medium: 16px / 1.5 var(--font-primary);
  --text-body-semibold: 16px / 1.5 var(--font-primary);
  --text-small: 15px / 1.6 var(--font-primary);
  --text-caption-lg: 14px / 1.5 var(--font-primary);
  --text-caption: 13px / 1.5 var(--font-primary);
  --text-label: 12px / 1.4 var(--font-primary);
  --text-micro: 11px / 1.4 var(--font-primary);
  --text-tiny: 10px / 1.5 var(--font-primary);
  
  /* Letter-spacing scale */
  --tracking-display-xl: -1.584px;
  --tracking-display-lg: -1.408px;
  --tracking-display: -1.056px;
  --tracking-h1: -0.704px;
  --tracking-h2: -0.288px;
  --tracking-h3: -0.24px;
  --tracking-body-lg: -0.165px;
  --tracking-small: -0.165px;
  --tracking-caption-lg: -0.182px;
  --tracking-caption: -0.13px;
  --tracking-tiny: -0.15px;
}
```

## Component Specifications

### Card
- Background: `rgba(255,255,255,0.02)` to `rgba(255,255,255,0.05)` — never solid
- Border: `1px solid var(--border-standard)` or `var(--border-subtle)`
- Radius: 8px (standard), 12px (featured), 22px (panels)
- Hover: subtle background opacity increase

### Buttons
- **Ghost (default):** `rgba(255,255,255,0.02)` bg, `var(--border-standard)` border, 6px radius
- **Subtle:** `rgba(255,255,255,0.04)` bg, 6px radius, toolbar actions
- **Primary:** `--accent-indigo` bg, white text, 6px radius, `--accent-hover` hover
- **Icon (circle):** `rgba(255,255,255,0.03-0.05)` bg, `var(--border-standard)` border, 50% radius
- **Pill:** transparent bg, `var(--border-prominent)` border, 9999px radius, filter chips
- **Small toolbar:** `rgba(255,255,255,0.05)` bg, 2px radius, 12px weight 510

### Inputs
- Background: `rgba(255,255,255,0.02)`
- Text: `var(--text-secondary)`
- Border: `1px solid var(--border-standard)`
- Padding: 12px 14px, 6px radius
- Focus: `--shadow-focus` + border `--accent-violet`

### Badges
- **Pill (neutral):** transparent bg, `var(--text-secondary)` text, `var(--border-standard)` border, 9999px radius
- **Success:** `--status-resolved` bg, white text, 50% radius (dot), 10px weight 510
- **Subtle:** `rgba(255,255,255,0.05)` bg, `var(--text-primary)` text, 2px radius, `var(--border-subtle)` border, 10px weight 510

### Typography Rules
- **All Inter text:** `font-feature-settings: "cv01", "ss03"`
- **Weight 510** = default emphasis (nav, labels, buttons)
- **Weight 590** = strong emphasis (card titles, headings)
- **Weight 400** = reading text (body)
- **Negative tracking** at display sizes per scale above
- **No weight 700** — max is 590

## Layout
- **Sidebar:** Fixed 256px (16rem), `var(--bg-panel)` bg, `var(--border-standard)` right border
- **Header:** 64px (4rem) sticky, `var(--bg-panel)` bg, `var(--border-subtle)` bottom border
- **Content max-width:** ~1200px centered
- **Section spacing:** 48px–80px between major sections

## Implementation Order
1. Create design-tokens.css + global.css
2. Update index.css imports
3. Redesign Layout.tsx (Sidebar + Header + Layout)
4. Redesign Card.tsx with variants
5. Create Button.tsx, Input.tsx, Badge.tsx, Table.tsx, Loading.tsx
6. Redesign DashboardPage.tsx
7. Redesign LoginPage.tsx
8. Redesign NewComplaintPage.tsx
9. Redesign ComplaintListPage.tsx + ComplaintList.tsx
10. Redesign ComplaintDetailPage.tsx + ComplaintDetail.tsx
11. Test build + Playwright E2E

## Verification
- `npm run build` passes TypeScript
- `npm run preview` serves correctly
- Playwright tests (10/10) still pass
- Visual check: dark mode, Inter Variable with cv01/ss03, weight 510, indigo accent only, semi-transparent borders