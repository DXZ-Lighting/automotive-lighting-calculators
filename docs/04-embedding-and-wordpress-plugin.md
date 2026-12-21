# Embedding the calculators and the WordPress plugin

This page explains how to put one DXZ calculator on another website, how the WordPress plugin
delivers the six-tool page, and what the embed does and does not do. No account, API key or
server-side calculation is involved.

## 1. Choose a tool key

The embeddable page is one self-contained HTML file, `examples/embed.html`, served over HTTPS
by GitHub Pages at:

`https://dxz-lighting.github.io/automotive-lighting-calculators/examples/embed.html`

Append `?tool=<key>` to show a single tool, and optionally `&theme=light|dark|auto` (default `dark`). Without a tool parameter (or with an unknown value) the
page falls back to `voltage-drop`. Use `theme=light` on white-background websites.

| Tool key | Tool | Default example | Default result |
|---|---|---|---|
| `voltage-drop` | LED Voltage Drop | 12 V, 46 W, 5 m one-way, 2.5 mm² copper, 20 °C | 0.264 V, 2.20 %, 11.736 V at the load |
| `amp-draw` | LED Amp Draw | 46 W at 12 V | 3.833 A |
| `candela-lux` | Candela to Lux | 12,000 cd, 5 lx, 0° | 48.99 m to 5 lx; 120 lx at 10 m |
| `beam-spread` | LED Beam Spread | 10 m, 60° full angle, 10,000 lm | 11.55 m wide; 104.72 m²; 11,879.5 cd uniform-cone average |
| `light-bar-power` | LED Light Bar Power | 5 m, 20 W/m, 12 V, 1 bar | 100 W, 8.333 A |
| `excavator` | Excavator Lighting | 100 lx over 20 × 10 m, 10,000 lm, 50 W, 24 V, UF 0.70, 60° beam at 6 m | 3 lamps, 30,000 lm, 150 W, 6.25 A |

The table values are the output of `src/engine.js` for the form's default inputs; the browser
page uses the same engine file inlined into the embed.

## 2. iframe snippet

```html
<iframe
  src="https://dxz-lighting.github.io/automotive-lighting-calculators/examples/embed.html?tool=voltage-drop&theme=light"
  title="LED Voltage Drop calculator by DXZ Lighting"
  style="width:100%;max-width:760px;height:1320px;border:0;border-radius:12px"
  loading="lazy"></iframe>
<p><small>Calculator by <a href="https://dxzchina.com/resources/led-throw-distance-and-voltage-drop-calculator/">DXZ Lighting</a> (voluntary attribution; not required by the MIT licence).</small></p>
```

Practical notes:

- Pick a fixed `height` that fits the tool at the narrowest width you expect. The rendered
  document heights measured on 2026-12-19 (default inputs) were: `voltage-drop` 1,304 px at
  390 px wide and 1,018 px at 760 px; `excavator` 1,582 px and 1,196 px; `amp-draw`,
  `candela-lux`, `beam-spread` and `light-bar-power` fall between 1,000 and 1,153 px at
  390 px. An error message adds a line, so leave some slack (the 1,320 px in the snippet
  suits `voltage-drop`; use about 1,620 px for `excavator` at narrow widths).
  The page also sends `window.parent.postMessage({ type: 'dxz-embed-height', tool, height })`
  on load, on resize and when its content changes, so a host page may listen and resize the
  iframe. The message is optional; ignoring it only leaves scroll bars.
- The page is fully self-contained: CSS, engine and UI are inline. It makes no network request
  apart from its own document. Inputs stay in the browser and are never sent or stored.
- Links in the top bar and footer open the full six-tool page on dxzchina.com in the top-level
  window (`target="_top"` when embedded) with `utm_source=embed&utm_medium=iframe`.
- The tool pills switch tools by navigating to `?tool=<other key>` inside the iframe.
- Attribution is a voluntary courtesy. The code is MIT licensed; keep the copyright notice as
  the licence requires, but you are not obliged to display a visible "Powered by DXZ" link.
  If you do, use a plain link to the official page and do not imply endorsement.
- Do not edit the embedded copy to remove the formula limits, and do not present its
  estimates as measured product data. The defaults are worked examples, not specifications.

## 3. WordPress

### 3.1 Six-tool page via the plugin (official site)

`examples/wordpress-engineering-calculators-plugin/dxz-engineering-calculators/` is the plugin
source; `dxz-engineering-calculators-2.1.2.zip` (also available via the [v2.1.2 GitHub Release](https://github.com/DXZ-Lighting/automotive-lighting-calculators/releases/download/v2.1.2/dxz-engineering-calculators-2.1.2.zip)) is the installable
archive. Install with *Plugins → Add New → Upload Plugin*, or overwrite the earlier version
when WordPress offers "Replace current with uploaded".

- Version 2.1.0 registers `[dxz_calculator]` and `[dxz_lighting_calculator]` shortcodes usable on **any** WordPress site, with `tool`, `theme` (`light`|`dark`|`auto`, default `light`), `height`, `max_width` and `attribution` (`yes`|`no`, default `yes`).
- On DXZChina.com page ID 6465 it loads three local files only: `assets/engineering-tools.css`,
  `assets/engine.js` and `assets/engineering-tools.js`. No CDN, font or analytics request.
- `templates/engineering-tools.php` is used only for that page. The theme prints the single
  `<h1>` (`the_title()`), the block content is rendered with `do_blocks( get_the_content() )`,
  and the JSON-LD graph from `data/schema.json` is printed in the page.
- Page content is `data/dxz-engineering-tools.raw.html`. It contains markup inside
  `<!-- wp:html -->` only; no `<style>`, `<script>` or `<h1>`, because WordPress KSES strips
  inline scripts and a second template would duplicate the heading.
- The page's SEO title and meta description come from page meta (Yoast fields
  `_dxz_seo_title` / `_dxz_meta_description`), not from this plugin. If the site renames the
  page away from the six-tool scope, update those fields as well.
- On the page with slug `led-light-measurement-database` the same plugin prints the Dataset
  JSON-LD from `data/dataset-schema.json` in `wp_head` and enqueues `assets/measurement-database.css` and `assets/measurement-database.js`. It prints nothing on other pages.

To rebuild after editing anything under `src/`:

```text
python scripts/build_widget.py          # writes preview, plugin assets, raw content and zip
python scripts/build_widget.py --check  # tells you whether generated files are stale
python -m unittest discover -s tests    # includes byte-for-byte packaging tests
```

`src/engineering-tools.css`, `src/engineering-tools.js`, `src/engine.js`, `src/schema.json` and
`src/engineering-tools.body.html` are the canonical sources. Never edit only the generated copy
in `examples/`.

### 3.2 Embedding on another WordPress site

Two ways, both fine:

1. **Custom HTML block** — paste the iframe snippet from section 2 into a Custom HTML block.
   Most themes allow iframes in post content; if yours does not, use option 2.
2. **Shortcode in a child theme or small site-specific plugin**:

```php
add_shortcode( 'dxz_calculator', function ( $atts ) {
    $atts = shortcode_atts( array( 'tool' => 'voltage-drop', 'height' => '1320' ), $atts );
    $allowed = array( 'voltage-drop', 'amp-draw', 'candela-lux', 'beam-spread', 'light-bar-power', 'excavator' );
    $tool = in_array( $atts['tool'], $allowed, true ) ? $atts['tool'] : 'voltage-drop';
    $height = absint( $atts['height'] );
    return sprintf(
        '<iframe src="https://dxz-lighting.github.io/automotive-lighting-calculators/examples/embed.html?tool=%1$s" title="DXZ Lighting calculator" style="width:100%%;max-width:760px;height:%2$dpx;border:0;border-radius:12px" loading="lazy"></iframe>',
        esc_attr( $tool ),
        $height ? $height : 1320
    );
} );
```

Then use `[dxz_calculator tool="beam-spread" height="1200"]`. The DXZ plugin in this repository
is *not* required for the embed; it only exists to serve the official page.

## 4. What the six tools calculate (and do not)

Formulas, worked numbers and limits are in
[the six-calculator model notes](05-six-calculators-and-model-limits.md). In short:

| Tool | Model | Not modelled |
|---|---|---|
| Candela to Lux | point source, inverse square, cosine incidence | beam pattern, glare, atmospheric or lens losses; it is not a visibility range |
| LED Voltage Drop | two-wire resistive loop, temperature-adjusted ρ | connectors, fuses, contacts, inrush, battery resistance, ampacity or code compliance |
| LED Amp Draw | constant-power `I = P / V` or resistive `I = V / R` | driver efficiency variation with voltage and temperature, inrush |
| LED Beam Spread | symmetric circular cone, uniform average candela from flux | real beam distribution, hot spots, asymmetric optics |
| LED Light Bar Power | nominal power per metre × length × quantity, or per-bar rating | inrush, driver behaviour, voltage drop, thermal derating |
| Excavator Lighting | lumen method with user-supplied utilisation factor, ceiling to whole lamps | layout, uniformity, glare, shadows, compliance; beam/height only give diagnostics |

All tools run offline in the browser and do not submit or store inputs. They are estimates
for scoping; a measured photometric report or an electrical design remains the authority.
