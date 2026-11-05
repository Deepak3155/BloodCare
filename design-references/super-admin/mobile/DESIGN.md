---
name: Clinical Integrity
colors:
  surface: '#f8f9ff'
  surface-dim: '#cbdbf5'
  surface-bright: '#f8f9ff'
  surface-container-lowest: '#ffffff'
  surface-container-low: '#eff4ff'
  surface-container: '#e5eeff'
  surface-container-high: '#dce9ff'
  surface-container-highest: '#d3e4fe'
  on-surface: '#0b1c30'
  on-surface-variant: '#44474e'
  inverse-surface: '#213145'
  inverse-on-surface: '#eaf1ff'
  outline: '#74777e'
  outline-variant: '#c4c6ce'
  surface-tint: '#4a5f81'
  primary: '#001632'
  on-primary: '#ffffff'
  primary-container: '#142b4a'
  on-primary-container: '#7d93b7'
  inverse-primary: '#b2c7ee'
  secondary: '#006a61'
  on-secondary: '#ffffff'
  secondary-container: '#86f2e4'
  on-secondary-container: '#006f66'
  tertiary: '#360004'
  on-tertiary: '#ffffff'
  tertiary-container: '#5d000c'
  on-tertiary-container: '#f06464'
  error: '#ba1a1a'
  on-error: '#ffffff'
  error-container: '#ffdad6'
  on-error-container: '#93000a'
  primary-fixed: '#d5e3ff'
  primary-fixed-dim: '#b2c7ee'
  on-primary-fixed: '#021c3a'
  on-primary-fixed-variant: '#324768'
  secondary-fixed: '#89f5e7'
  secondary-fixed-dim: '#6bd8cb'
  on-secondary-fixed: '#00201d'
  on-secondary-fixed-variant: '#005049'
  tertiary-fixed: '#ffdad8'
  tertiary-fixed-dim: '#ffb3b0'
  on-tertiary-fixed: '#410006'
  on-tertiary-fixed-variant: '#8b1921'
  background: '#f8f9ff'
  on-background: '#0b1c30'
  surface-variant: '#d3e4fe'
typography:
  display-lg:
    fontFamily: Inter
    fontSize: 40px
    fontWeight: '700'
    lineHeight: 48px
    letterSpacing: -0.02em
  display-lg-mobile:
    fontFamily: Inter
    fontSize: 30px
    fontWeight: '700'
    lineHeight: 38px
    letterSpacing: -0.015em
  headline-lg:
    fontFamily: Inter
    fontSize: 28px
    fontWeight: '600'
    lineHeight: 36px
    letterSpacing: -0.015em
  headline-md:
    fontFamily: Inter
    fontSize: 22px
    fontWeight: '600'
    lineHeight: 30px
    letterSpacing: -0.01em
  headline-sm:
    fontFamily: Inter
    fontSize: 18px
    fontWeight: '600'
    lineHeight: 26px
    letterSpacing: -0.005em
  body-lg:
    fontFamily: Inter
    fontSize: 16px
    fontWeight: '400'
    lineHeight: 24px
  body-md:
    fontFamily: Inter
    fontSize: 14px
    fontWeight: '400'
    lineHeight: 20px
  body-sm:
    fontFamily: Inter
    fontSize: 12px
    fontWeight: '400'
    lineHeight: 18px
  label-lg:
    fontFamily: Inter
    fontSize: 14px
    fontWeight: '600'
    lineHeight: 20px
    letterSpacing: 0.01em
  label-md:
    fontFamily: Inter
    fontSize: 12px
    fontWeight: '600'
    lineHeight: 16px
    letterSpacing: 0.02em
  label-sm:
    fontFamily: Inter
    fontSize: 11px
    fontWeight: '700'
    lineHeight: 14px
    letterSpacing: 0.04em
  metric-num:
    fontFamily: Inter
    fontSize: 32px
    fontWeight: '700'
    lineHeight: 36px
    letterSpacing: -0.02em
rounded:
  sm: 0.25rem
  DEFAULT: 0.5rem
  md: 0.75rem
  lg: 1rem
  xl: 1.5rem
  full: 9999px
spacing:
  gutter: 1.5rem
  gutter-sm: 1rem
  gutter-lg: 2rem
  margin: 2rem
  margin-mobile: 1rem
  space-xs: 0.25rem
  space-sm: 0.5rem
  space-md: 1rem
  space-lg: 1.5rem
  space-xl: 2rem
---

## Brand & Style

This design system establishes an institutional, precision-driven interface tailored for mission-critical medical logistics and blood bank inventory management. The aesthetic is modern, disciplined, and calm—prioritizing absolute clarity, high contrast, and error prevention under urgent clinical conditions.

### Target Audience & Emotional Intent
- **Audience:** Phlebotomists, blood bank directors, hospital triage teams, laboratory technicians, and voluntary donors.
- **Emotional Resonance:** Trustworthy, reassuring, methodical, and immediate. The visual atmosphere removes operational anxiety while maintaining distinct visual gravity for emergency blood stock shortages.

### Design Principles
1. **Clinical Legibility First:** Dense inventory tables and cross-matching matrices use tabular numerical precision and zero visual ambiguity.
2. **Deterministic Hierarchy:** High-contrast clinical navy commands operational workflows, while strategic blood coral signals vital urgency and teal indicates verified biological safety.
3. **Structured Restraint:** Generous negative space, disciplined 1px borders, and ultra-subtle elevation create an immaculate, enterprise-grade medical workbench.

## Colors

The palette balances institutional authority with actionable clinical indicators. Color is never purely decorative; every accent maps directly to medical status, inventory thresholds, or regulatory validation.

### Core Roles
- **Primary Navy (`#142B4A`):** The institutional anchor. Used for primary navigation, critical interactive buttons, high-priority headings, and persistent structural chrome.
- **Secondary Teal (`#0D9488`):** Signifies clinical precision, validated biological compatibility, healthy inventory thresholds, and supportive medical actions.
- **Tertiary Coral Red (`#F06464`):** Dedicated to life-critical calls-to-action, blood requests, acute shortage alerts, and donor scheduling prompts.
- **Neutral Cool Slate (`#64748B`):** Governs secondary metadata, auxiliary labels, table headers, and structural icons.

### Surface & Border Palette
- **Canvas Background (`#F5F7FA`):** An eye-calming, clinical gray-white foundation that prevents eye strain during prolonged screen exposure in hospital environments.
- **Card / Surface White (`#FFFFFF`):** High-purity white surfaces for discrete data cards, diagnostic modals, and data grids.
- **Structural Border (`#E2E8F0`):** Crisp 1px division line used across all cards, table rows, and input enclosures.

### Clinical Status Accents
- **Success (`#10B981`):** Verified testing, compatible batch match, donor clearance.
- **Warning (`#F59E0B`):** Approaching expiration, pending serology screening.
- **Critical / Emergency (`#E11D48`):** Extreme blood group deficit, immediate emergency dispatch needed.

## Typography

Inter serves as the single typographic voice across all roles to maintain mechanical consistency and maximum cross-platform legibility. 

### Typographic Directives
- **Tabular Figures (`tnum`):** All inventory units (e.g., `450 mL`, `32 Units A+`, `Platelets: 4.2x10^11/L`) and data tables must utilize OpenType tabular figures (`font-feature-settings: "tnum" 1`) to guarantee columnar vertical alignment.
- **Letter Spacing:** Headlines utilize tight negative tracking (`-0.01em` to `-0.02em`) for institutional compactness, whereas micro-labels and status badges feature deliberate wide tracking (`+0.02em` to `+0.04em`) to ensure instant recognition at low scan times.
- **Hierarchical Discipline:** Reserve bold weights strictly for categorical anchors, units of measure, and actionable imperatives. General instructional copy remains at regular (`400`) weight to mitigate cognitive fatigue.

## Layout & Spacing

The layout is built upon an 8-point base grid system, delivering rigorous spatial alignment suited for high-density information displays.

### Layout System
- **12-Column Responsive Grid:** Dashboards and inventory consoles use a flexible 12-column layout. Metric summary panels occupy 3 columns (desktop), triage priority queues occupy 8 columns, and status summaries consume the remaining 4 columns.
- **Responsive Adaptations:**
  - **Desktop (>=1280px):** Permanent 260px navigation rail, 32px canvas margins, 24px column gutters. High-density data views permitted.
  - **Tablet (768px - 1279px):** Collapsible rail to a 64px icon bar, 24px margins, 16px gutters. Metric cards collapse to a 2x2 grid.
  - **Mobile (<768px):** Single-column flow with 16px horizontal margins. Multi-column tables collapse into vertical triage cards.

### Spatial Rhythm
Padding within cards and modals adheres strictly to:
- `space-xs` (4px): Inline icon-to-label offsets and metric trend indicators.
- `space-sm` (8px): Form input inner vertical padding, badge padding, compact list gaps.
- `space-md` (16px): Standard form element separation, card interior padding.
- `space-lg` (24px): Card module padding, section headers, modal interior padding.
- `space-xl` (32px): Primary section separation and operational canvas grouping.

## Elevation & Depth

Visual depth avoids dramatic drop shadows or heavy blur physics, opting for controlled, clinical surface separation via 1px architectural lines supplemented by diffuse ambient light.

### Elevation Tiers
1. **Base Layer (Level 0):** Canvas backdrop (`#F5F7FA`). Completely un-elevated, absorbs high screen glare.
2. **Surface Layer (Level 1 - Rest):** Cards, metric modules, tabular rows (`#FFFFFF`). Defined by a crisp `1px solid #E2E8F0` border and an ultra-subtle ambient shadow: `box-shadow: 0 1px 3px 0 rgba(20, 43, 74, 0.04), 0 1px 2px -1px rgba(20, 43, 74, 0.02)`.
3. **Interactive Surface (Level 2 - Hover/Active):** Lifted interactive cards or hovered table records: `box-shadow: 0 4px 6px -1px rgba(20, 43, 74, 0.06), 0 2px 4px -2px rgba(20, 43, 74, 0.04)`. The border shifts to `#CBD5E1`.
4. **Floating Overlays (Level 3 - Popovers, Dropdowns, Tooltips):** `box-shadow: 0 10px 15px -3px rgba(20, 43, 74, 0.08), 0 4px 6px -4px rgba(20, 43, 74, 0.04)` wrapped with `1px solid #E2E8F0`.
5. **Modal & Urgent Clinical Overlays (Level 4):** Central diagnostic dialogs and emergency cross-match prompts: `box-shadow: 0 20px 25px -5px rgba(20, 43, 74, 0.12), 0 8px 10px -6px rgba(20, 43, 74, 0.06)`. Backdrops use `#0F172A` with a 45% opacity and a backdrop blur of `2px` to gently subdue ambient distractions.

## Shapes

The design system employs a disciplined, balanced geometry (Level 2 roundedness) to balance modern softness with clinical seriousness.

### Corner Radius Standards
- **Buttons, Form Inputs, Segmented Controls:** `0.5rem` (8px). Delivers a dependable, tactile hit area.
- **Cards, Clinical Data Containers, Panels (`rounded-lg`):** `0.75rem` (12px) to `1rem` (16px). Encapsulates complex patient and blood unit datasets within soft, defined boundaries.
- **Modals & Flyouts (`rounded-xl`):** `1rem` (16px).
- **Status Pills, Blood Group Badges, Donor Tags:** `9999px` (Full Pill). Full pill geometry is reserved strictly for non-interactive and micro-interactive indicators, preventing confusion with rectilinear action buttons.

## Components

### Buttons
- **Primary Institutional CTA:** Solid Deep Navy (`#142B4A`), text `#FFFFFF`, 8px corner radius. Used for standard administrative saves, report generation, and record confirmation.
- **Urgent Action CTA:** Solid Coral Red (`#F06464`), text `#FFFFFF`, 8px corner radius. Used strictly for "Dispatch Blood", "Emergency Match", and "Trigger Shortage Alert". Hover state darkens to `#DC4C4C`.
- **Secondary / Ghost Teal:** Border `1px solid #0D9488`, background transparent or `#0D9488` with 8% opacity, text `#0D9488`. Used for donor check-in and inventory filters.
- **Height & Padding:** Standard height is 40px (`padding: 0 16px`), compact table-action button height is 32px (`padding: 0 12px`).

### Blood Group & Status Badges (Pills)
- **Geometry:** 24px height, full pill radius (`9999px`), `font-size: 12px`, `font-weight: 600`, letter-spacing `0.02em`.
- **Variants:**
  - *A+ / O- / B+ Available:* Background `#ECFDF5`, text `#065F46`, border `1px solid #A7F3D0`.
  - *Critical Demand:* Background `#FEF2F2`, text `#991B1B`, border `1px solid #FECACA`. Contains a pulsing 6px warning dot.
  - *Verified Donor:* Background `#F0FDFA`, text `#115E59`, border `1px solid #99F6E4`.

### Input Fields & Search Bars
- **Medical Search Enclosures:** Minimum 44px height, background `#FFFFFF`, border `1px solid #E2E8F0`, rounded 8px. Prefix icon in `#64748B`. Placeholder text in `#94A3B8`.
- **Active / Focus State:** Crisp focus ring: `outline: 2px solid #0D9488`, `outline-offset: 1px`, border `#0D9488`. Never display standard browser-native blue rings.

### Segmented Controls
- Background `#F1F5F9`, border `1px solid #E2E8F0`, 8px radius, 4px interior padding.
- Active item features pure `#FFFFFF` background, text `#142B4A`, font weight `600`, and a soft shadow (`0 1px 2px rgba(0,0,0,0.06)`).

### Metric Cards (Inventory & Vital Statistics)
- Surface `#FFFFFF`, border `1px solid #E2E8F0`, 12px radius, 20px padding.
- Header row contains the metric title (`12px`, uppercase, tracking `0.04em`, `#64748B`) paired with a categorical blood icon.
- Central value displayed in bold tabular figures (`32px`, `#142B4A`).
- Sub-row features a micro-trend badge (`+14% vs last week` in `#10B981` or `-8% Critical` in `#E11D48`) and secondary text denoting reserve thresholds.

### Emergency Blood Locator Widget
- Prominent module with an inset border in Coral Red (`#F06464`) at top edge (3px).
- Incorporates real-time geo-radius filters, immediate blood-group type selectors (A+, A-, B+, B-, AB+, AB-, O+, O-), and a dual action: "Broadcast Alert" vs. "Reserve Units".