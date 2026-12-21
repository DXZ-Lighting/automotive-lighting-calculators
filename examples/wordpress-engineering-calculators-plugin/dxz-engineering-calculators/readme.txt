=== DXZ Engineering Calculators ===
Version: 2.1.2
Requires at least: 6.0
Requires PHP: 7.4
License: GPL-2.0-or-later (plugin code); MIT for the bundled calculation engine

Embeddable LED lighting and DC power calculators for WordPress:
- LED Voltage Drop (voltage-drop)
- LED Amp Draw (amp-draw)
- Candela to Lux (candela-lux)
- LED Beam Spread (beam-spread)
- LED Light Bar Power (light-bar-power)
- Excavator Lighting (excavator)

Third-party WordPress sites can install this plugin and embed any calculator
with the shortcode:

  [dxz_calculator tool="voltage-drop" theme="light" height="1320"]

Supported attributes: tool, theme (light|dark|auto), height, max_width,
attribution (yes|no; voluntary credit link). The alias
[dxz_lighting_calculator] is also registered.

On dxzchina.com, the plugin also serves the local-only six-tool page on
page 6465, prints one Dataset JSON-LD block in the document head of the public
measurement database page (slug led-light-measurement-database) from
data/dataset-schema.json, and loads measurement-database.css/js on that page.
No theme or shared plugin files are changed.

Source: https://github.com/DXZ-Lighting/automotive-lighting-calculators
