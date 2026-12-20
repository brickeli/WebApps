# CSS conventions

## Naming (BEM, kebab-case)

| Pattern | Meaning | Example |
| --- | --- | --- |
| `block` | A standalone component | `card`, `metric`, `funnel` |
| `block__element` | A part that only makes sense inside its block | `card__header`, `funnel__trigger` |
| `block--modifier` | A variant of a block or element | `btn--primary`, `metric--fail`, `delta--good` |
| `is-state` | Runtime state set by JS | `is-open`, `is-selected` |
| `u-name` | Single-purpose utility | `u-sr-only` |

- Put the block class on the element as well as the modifier: `class="btn btn--primary"`.
- Do not nest element names (`a__b__c`); use a new block or a longer element name (`identity__priority-label`).
- No feature prefixes (`an-`, `fx-`, `sb-`). A class is named for what it is, not the screen it appears on.
- Style state with ARIA or `data-` attributes where one exists (`[aria-selected="true"]`, `[aria-pressed="true"]`, `[data-active="true"]`); use `is-*` only when there is no attribute.
- JS finds elements by `id`, never by class, so renaming a class never breaks behavior.

## Shared components

`card`, `btn`, `pill`, `metric`, `eyebrow`, `note` (`note--panel` for the boxed, `sources`-style variant), `field`, `check`, `delta`, `data-table`, `meter`, `swatch`, `tabs`, `bar`, `legend`, `avatar`, `quote`, `callout`. Reuse these before writing a new class.

## Tokens (`tokens.css`)

Never hard-code a value that has a token.

- Type: `--text-2xs` … `--text-3xl`
- Spacing (padding, margin, gap): `--space-0` … `--space-10`
- Radius: `--radius-xs` … `--radius-lg`, `--radius-pill`, `--radius-round`
- Colour: `rgb(var(--token))`, with `/ alpha` for transparency; themes only change token values
- Sizing and motion: `--control-h`, `--control-h-sm`, `--page-max`, `--transition-fast`, `--transition-base`
- Breakpoints (cannot be variables in `@media`): `768px` tablet, `640px` phone

Intentional literals: 1px hairline offsets, the `10px` / `-10px` pair on `.persona-tabs__row` (they cancel each other), SVG text size, and the badge reserve on `.scenario-card.is-selected`.

## Layers

`@layer tokens, base, components, layout, utilities`. Shared components live in `components`; page and feature layout in `layout`. Do not use `!important`.

## Chart hover

Anything that should show a tooltip carries `data-tip="text"`, `tabindex="0"` and an `aria-label` with the same text (the `tip()` helper in `js/ui/analytics.js` writes all three) plus the `chart__hit` class for the hover/focus style. One shared bubble (`chart-tip`) is driven by delegated listeners, so new charts only need the attributes.
