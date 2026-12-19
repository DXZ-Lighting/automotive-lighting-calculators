=== DXZ Engineering Calculators ===
Version: 2.0.0
Requires PHP: 7.4
License: GPL-2.0-or-later (plugin code); MIT for the bundled calculation engine

Local-only engineering calculators on page 6465 (LED beam reach and illuminance,
DC voltage drop, LED amp draw, LED beam spread, LED light bar power, excavator
and machine work lighting). No external scripts, network submission, user
accounts, or settings. Assets are served by this site.

The plugin also prints one Dataset JSON-LD block in the document head of the
public measurement database page (slug led-light-measurement-database) from
data/dataset-schema.json. That markup is a description of the published data,
not a new measurement.

Page 6465 content is stored in data/dxz-engineering-tools.raw.html as the
reference copy; the live page is edited in WordPress. Deactivate this plugin to
remove its page template, asset loading and dataset schema. Page content
remains in WordPress. No theme or shared plugin files are changed.

Source: https://github.com/DXZ-Lighting/automotive-lighting-calculators
