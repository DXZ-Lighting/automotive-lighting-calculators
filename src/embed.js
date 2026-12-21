/* DXZ embeddable single-tool calculator. Reads ?tool=<key>; all maths comes from window.DXZCalc. */
(function () {
  'use strict';
  var Calc = window.DXZCalc;
  var mount = document.getElementById('dxze');
  if (!Calc || !mount) return;

  var fmt = function (value, digits) {
    if (!Number.isFinite(value)) return '—';
    var abs = Math.abs(value);
    if (abs !== 0 && (abs >= 1e8 || abs < 1e-4)) return value.toExponential(2);
    return value.toLocaleString('en-US', { maximumFractionDigits: digits === undefined ? 2 : digits });
  };
  var num = function (values, key) {
    var raw = String(values[key] === undefined ? '' : values[key]).trim();
    if (raw === '') throw new Error('Enter a value for ' + key + '.');
    var n = Number(raw);
    if (!Number.isFinite(n) || n <= 0) throw new Error('Value must be greater than 0.');
    return n;
  };
  var optional = function (values, key) {
    var raw = String(values[key] === undefined ? '' : values[key]).trim();
    if (raw === '') return null;
    var n = Number(raw);
    if (!Number.isFinite(n) || n <= 0) throw new Error('Optional value must be greater than 0, or left empty.');
    return n;
  };
  var need = function (values, key, n) {
    var raw = String(values[key] === undefined ? '' : values[key]).trim();
    if (raw === '') throw new Error('Enter a value.');
    var v = Number(raw);
    if (!Number.isFinite(v) || v < 1 || Math.floor(v) !== v) throw new Error(n + ' must be a whole number of 1 or more.');
    return v;
  };

  /* ---------------------------------------------------------------- *
   * Tool configuration                                                *
   * ---------------------------------------------------------------- */
  var TOOLS = {
    'voltage-drop': {
      name: 'LED Voltage Drop',
      intro: 'Estimate the resistive drop in a two-wire DC branch from supply to load.',
      fields: [
        { key: 'basis', label: 'Current from', type: 'select', value: 'power', options: [['power', 'Input power (W)'], ['current', 'Direct current (A)']] },
        { key: 'supply', label: 'Supply voltage (V)', value: 12 },
        { key: 'power', label: 'Input power (W)', value: 46, when: ['basis', 'power'] },
        { key: 'current', label: 'Current (A)', value: 3.833, when: ['basis', 'current'] },
        { key: 'length', label: 'One-way length (m)', value: 5 },
        { key: 'area', label: 'Conductor area (mm²)', value: 2.5 },
        { key: 'material', label: 'Conductor', type: 'select', value: 'copper', options: [['copper', 'Copper'], ['aluminium', 'Aluminium']] },
        { key: 'temp', label: 'Conductor temp (°C)', value: 20 }
      ],
      compute: function (v) {
        var opts = { voltage: num(v, 'supply'), oneWayLengthM: num(v, 'length'), areaMm2: num(v, 'area'), material: v.material === 'aluminium' ? 'aluminium' : 'copper', temperatureC: Number(v.temp), conductorPairs: 1 };
        if (!Number.isFinite(opts.temperatureC)) throw new Error('Enter a conductor temperature.');
        if (opts.temperatureC < -40 || opts.temperatureC > 125) throw new Error('Conductor temperature must be between −40 and 125 °C.');
        var r;
        if (v.basis === 'current') { opts.currentA = num(v, 'current'); r = Calc.electrical.voltageDrop(opts); }
        else { opts.powerW = num(v, 'power'); r = Calc.electrical.voltageDrop(opts); }
        return {
          label: 'Estimated voltage drop',
          value: r.voltageDropV.toFixed(3) + ' V',
          detail: r.voltageDropPercent.toFixed(2) + '% of supply · receiving ' + r.receivingVoltageV.toFixed(3) + ' V',
          metrics: [
            ['Current', r.currentA.toFixed(3) + ' A'],
            ['Loop resistance', r.resistanceOhm.toFixed(5) + ' Ω'],
            ['Wire power loss', r.wirePowerLossW.toFixed(3) + ' W'],
            ['Conductor length', fmt(r.totalConductorLengthM, 2) + ' m']
          ]
        };
      },
      note: 'Conductor resistance only: no connectors, fuses, contacts, inrush or battery resistance. It does not select a cable or fuse.'
    },
    'amp-draw': {
      name: 'LED Amp Draw',
      intro: 'Estimate steady-state DC current from input power and voltage, or resistance and voltage.',
      fields: [
        { key: 'basis', label: 'Known', type: 'select', value: 'power', options: [['power', 'Input power and voltage'], ['resistance', 'Resistance and voltage']] },
        { key: 'voltage', label: 'Voltage (V)', value: 12 },
        { key: 'power', label: 'Input power (W)', value: 46, when: ['basis', 'power'] },
        { key: 'resistance', label: 'Load resistance (Ω)', value: 6, when: ['basis', 'resistance'] }
      ],
      compute: function (v) {
        var r;
        if (v.basis === 'resistance') { r = Calc.electrical.ampDraw({ voltage: num(v, 'voltage'), resistanceOhm: num(v, 'resistance') }); }
        else { r = Calc.electrical.ampDraw({ voltage: num(v, 'voltage'), powerW: num(v, 'power') }); }
        return {
          label: 'Estimated DC current draw',
          value: r.currentA.toFixed(3) + ' A',
          detail: v.basis === 'resistance' ? 'I = V ÷ R = ' + fmt(r.voltage, 3) + ' V ÷ ' + fmt(v.resistance, 3) + ' Ω' : 'I = P ÷ V = ' + fmt(r.powerW, 3) + ' W ÷ ' + fmt(r.voltage, 3) + ' V',
          metrics: [['Voltage', fmt(r.voltage, 3) + ' V'], ['Power at the load', fmt(r.powerW, 3) + ' W']]
        };
      },
      note: 'I = P ÷ V is a steady-state constant-power estimate. Real LED drivers vary with voltage and temperature; resistance mode is for resistive loads only. Not a fuse, relay or cable selection.'
    },
    'candela-lux': {
      name: 'Candela to Lux',
      intro: 'Convert peak intensity to illuminance at a distance, or find the distance for a target lux.',
      fields: [
        { key: 'cd', label: 'Peak intensity (cd)', value: 12000 },
        { key: 'lux', label: 'Target illuminance (lx)', value: 5 },
        { key: 'dist', label: 'Distance (m)', value: 10 },
        { key: 'angle', label: 'Incidence angle (°)', value: 0 }
      ],
      compute: function (v) {
        var cd = num(v, 'cd'); var lux = num(v, 'lux'); var dist = num(v, 'dist');
        var angle = Number(v.angle); if (!Number.isFinite(angle) || angle < 0 || angle >= 90) throw new Error('Incidence angle must be 0° up to, but not including, 90°.');
        var d = Calc.photometry.distanceForLux(cd, lux, angle);
        var e = Calc.photometry.luxAtDistance(cd, dist, angle);
        return {
          label: 'Distance for ' + fmt(lux, 2) + ' lx',
          value: fmt(d, 2) + ' m',
          detail: 'd = √(I × cos α ÷ E) = √(' + fmt(cd, 1) + ' × cos ' + fmt(angle, 2) + '° ÷ ' + fmt(lux, 2) + ')',
          metrics: [['Illuminance at ' + fmt(dist, 2) + ' m', fmt(e, 2) + ' lx'], ['Peak intensity', fmt(cd, 1) + ' cd'], ['At distance', fmt(dist, 2) + ' m'], ['Incidence angle', fmt(angle, 2) + '°']]
        };
      },
      note: 'Inverse-square estimate for a point source with no losses. Not a guaranteed visibility range or a product specification.'
    },
    'beam-spread': {
      name: 'LED Beam Spread',
      intro: 'Convert a full beam angle to the width it covers at a distance, or the reverse, for a symmetric cone.',
      fields: [
        { key: 'mode', label: 'Calculate', type: 'select', value: 'width', options: [['width', 'Width from beam angle'], ['angle', 'Beam angle from width']] },
        { key: 'dist', label: 'Distance (m)', value: 10 },
        { key: 'angle', label: 'Full beam angle (°)', value: 60, when: ['mode', 'width'] },
        { key: 'width', label: 'Measured width (m)', value: 10, when: ['mode', 'angle'] },
        { key: 'flux', label: 'Luminous flux (lm, optional)', value: 10000, optional: true }
      ],
      compute: function (v) {
        var dist = num(v, 'dist'); var angle; var r;
        if (v.mode === 'angle') {
          angle = Calc.beam.beamAngleFromWidth(dist, num(v, 'width'));
          r = Calc.beam.beamSpread(dist, angle);
          var fluxA = optional(v, 'flux');
          var metricsA = [['Width at ' + fmt(dist, 2) + ' m', fmt(r.widthM, 2) + ' m'], ['Radius', fmt(r.radiusM, 2) + ' m'], ['Circular area', fmt(r.areaM2, 2) + ' m²'], ['Solid angle', fmt(r.solidAngleSr, 3) + ' sr']];
          if (fluxA !== null) { metricsA.push(['Average candela (uniform cone)', fmt(Calc.beam.averageCandelaFromLumens(fluxA, angle), 1) + ' cd']); }
          return { label: 'Full beam angle for a ' + fmt(v.width, 2) + ' m width', value: fmt(angle, 2) + '°', detail: 'θ = 2 × atan(W ÷ (2 × d)) = 2 × atan(' + fmt(v.width, 2) + ' ÷ ' + fmt(2 * dist, 2) + ')', metrics: metricsA };
        }
        angle = num(v, 'angle');
        r = Calc.beam.beamSpread(dist, angle);
        var flux = optional(v, 'flux');
        var metrics = [['Radius', fmt(r.radiusM, 2) + ' m'], ['Circular area', fmt(r.areaM2, 2) + ' m²'], ['Solid angle', fmt(r.solidAngleSr, 3) + ' sr']];
        if (flux !== null) { metrics.push(['Average candela (uniform cone)', fmt(Calc.beam.averageCandelaFromLumens(flux, angle), 1) + ' cd']); }
        return { label: 'Beam width at ' + fmt(dist, 2) + ' m', value: fmt(r.widthM, 2) + ' m', detail: 'W = 2 × d × tan(θ ÷ 2) = 2 × ' + fmt(dist, 2) + ' m × tan(' + fmt(angle, 2) + '° ÷ 2)', metrics: metrics };
      },
      note: 'Symmetric circular cone only; angle 0° < θ < 180°. Real beams are not perfect cones, and average candela from flux is not measured peak intensity.'
    },
    'light-bar-power': {
      name: 'LED Light Bar Power',
      intro: 'Estimate the input power and DC current of one bar or a set of identical bars.',
      fields: [
        { key: 'basis', label: 'Rated by', type: 'select', value: 'perMetre', options: [['perMetre', 'Power per metre (W/m)'], ['rated', 'Power per bar (W)']] },
        { key: 'length', label: 'Bar length (m)', value: 5 },
        { key: 'voltage', label: 'Supply voltage (V)', value: 12 },
        { key: 'perMetre', label: 'Rated power (W/m)', value: 20, when: ['basis', 'perMetre'] },
        { key: 'rated', label: 'Rated power per bar (W)', value: 100, when: ['basis', 'rated'] },
        { key: 'quantity', label: 'Number of bars', value: 1, whole: true }
      ],
      compute: function (v) {
        var opts = { lengthM: num(v, 'length'), voltage: num(v, 'voltage'), quantity: need(v, 'quantity', 'Number of bars') };
        if (v.basis === 'rated') { opts.totalPowerW = num(v, 'rated'); } else { opts.powerPerMeterW = num(v, 'perMetre'); }
        var r = Calc.lightBar.lightBarPower(opts);
        return {
          label: 'Estimated total input power of ' + r.quantity + (r.quantity === 1 ? ' bar' : ' bars'),
          value: fmt(r.totalPowerW, 2) + ' W',
          detail: (v.basis === 'rated' ? 'Rated ' + fmt(r.powerPerBarW, 2) + ' W per bar × ' + r.quantity : 'P = ' + fmt(r.powerPerMetreW, 2) + ' W/m × ' + fmt(r.lengthM, 2) + ' m × ' + r.quantity + ' bar' + (r.quantity === 1 ? '' : 's')) + ' = ' + fmt(r.totalPowerW, 2) + ' W',
          metrics: [['Power per bar', fmt(r.powerPerBarW, 2) + ' W'], ['Power density', fmt(r.powerPerMetreW, 2) + ' W/m'], ['Total power', fmt(r.totalPowerW, 2) + ' W'], ['Current at ' + fmt(r.voltage, 2) + ' V', fmt(r.currentA, 3) + ' A']]
        };
      },
      note: 'Nominal input power, not luminous flux. Current = total power ÷ supply voltage; inrush, driver behaviour, voltage drop and temperature derating are not modelled.'
    },
    'excavator': {
      name: 'Excavator Lighting',
      intro: 'Estimate how many identical work lamps a rectangular area needs from a target lux and a utilisation factor.',
      fields: [
        { key: 'target', label: 'Target illuminance (lx)', value: 100 },
        { key: 'length', label: 'Area length (m)', value: 20 },
        { key: 'width', label: 'Area width (m)', value: 10 },
        { key: 'lumens', label: 'Flux per lamp (lm)', value: 10000 },
        { key: 'draw', label: 'Power per lamp (W)', value: 50 },
        { key: 'voltage', label: 'Supply voltage (V)', value: 24 },
        { key: 'uf', label: 'Utilisation factor (0–1)', value: 0.7 },
        { key: 'beam', label: 'Beam angle (°, optional)', value: 60, optional: true },
        { key: 'height', label: 'Mounting height (m, optional)', value: 6, optional: true }
      ],
      compute: function (v) {
        var uf = Number(v.uf); if (!Number.isFinite(uf) || uf <= 0 || uf > 1) throw new Error('Utilisation factor must be greater than 0 and at most 1.');
        var beam = optional(v, 'beam'); var height = optional(v, 'height');
        if ((beam === null) !== (height === null)) throw new Error('Enter both beam angle and mounting height, or leave both empty.');
        var opts = { targetLux: num(v, 'target'), areaLengthM: num(v, 'length'), areaWidthM: num(v, 'width'), lampLumens: num(v, 'lumens'), lampDrawW: num(v, 'draw'), voltage: num(v, 'voltage'), utilizationFactor: uf };
        if (beam === null) { opts.beamAngleDeg = null; opts.mountingHeightM = null; } else { opts.beamAngleDeg = beam; opts.mountingHeightM = height; }
        var r = Calc.excavator.excavatorLighting(opts);
        var metrics = [['Installed flux', fmt(r.installedLumens, 0) + ' lm'], ['Total input power', fmt(r.totalPowerW, 2) + ' W'], ['Total current', fmt(r.currentA, 3) + ' A'], ['Utilisation factor', fmt(r.utilizationFactor, 2)]];
        if (r.mountingHeightM !== null) {
          metrics.push(['Coverage diameter (diagnostic)', fmt(r.coverageDiameterM, 2) + ' m']);
          metrics.push(['Axis lux at ' + fmt(r.mountingHeightM, 2) + ' m (diagnostic)', fmt(r.estimatedAxisLuxLx, 1) + ' lx']);
        }
        return {
          label: 'Lamps required for a ' + fmt(r.areaM2, 1) + ' m² working area',
          value: r.lampsRequired + (r.lampsRequired === 1 ? ' lamp' : ' lamps'),
          detail: 'Required flux = ' + fmt(r.areaM2, 1) + ' m² × ' + fmt(r.targetLux, 1) + ' lx ÷ ' + fmt(r.utilizationFactor, 2) + ' = ' + fmt(r.requiredLumens, 0) + ' lm → ' + r.lampsRequired + ' × ' + fmt(r.lampLumens, 0) + ' lm',
          metrics: metrics
        };
      },
      note: 'Lumen-method scoping estimate with a user-supplied utilisation factor; not a layout, uniformity check or lighting design. Beam and height only add diagnostics.'
    }
  };

  var ALIASES = { 'led-voltage-drop': 'voltage-drop', 'led-amp-draw': 'amp-draw', 'candela-to-lux': 'candela-lux', 'led-beam-spread': 'beam-spread', 'led-light-bar-power': 'light-bar-power', 'excavator-lighting': 'excavator', 'voltage_drop': 'voltage-drop', 'amp_draw': 'amp-draw', 'light_bar_power': 'light-bar-power' };
  var params = new URLSearchParams(window.location.search);
  var requested = (params.get('tool') || '').toLowerCase();
  var key = Object.prototype.hasOwnProperty.call(TOOLS, requested) ? requested : (ALIASES[requested] || 'voltage-drop');
  var rawTheme = (params.get('theme') || 'dark').toLowerCase();
  var theme = (rawTheme === 'light' || rawTheme === 'auto' || rawTheme === 'dark') ? rawTheme : 'dark';
  var tool = TOOLS[key];
  var OFFICIAL = 'https://dxzchina.com/resources/led-throw-distance-and-voltage-drop-calculator/';

  if (theme === 'light') { document.body.style.background = '#f8fafc'; }
  else if (theme === 'auto') { document.body.style.background = 'transparent'; }
  else { document.body.style.background = '#0f1318'; }

  function el(tag, attrs, text) {
    var node = document.createElement(tag);
    if (attrs) { Object.keys(attrs).forEach(function (k) { if (k === 'class') node.className = attrs[k]; else if (k === 'text') node.textContent = attrs[k]; else node.setAttribute(k, attrs[k]); }); }
    if (text !== undefined) node.textContent = text;
    return node;
  }

  document.title = tool.name + ' calculator (embed) | DXZ Lighting';

  var root = el('div', { class: 'dxze', id: 'dxze-root', 'data-theme': theme });
  var top = el('div', { class: 'dxze-top' });
  top.appendChild(el('p', { class: 'dxze-brand' }, 'DXZ Lighting · Free engineering tool'));
  var open = el('a', { href: OFFICIAL + '?utm_source=embed&utm_medium=iframe&utm_campaign=' + encodeURIComponent(key) + '#eng-' + ({ 'voltage-drop': 'vd', 'amp-draw': 'amp', 'candela-lux': 'photo', 'beam-spread': 'beam', 'light-bar-power': 'bar', 'excavator': 'exc' }[key]) }, 'Open in full page ↗');
  open.setAttribute('target', '_top'); open.setAttribute('rel', 'noopener');
  top.appendChild(open);
  root.appendChild(top);

  var nav = el('nav', { class: 'dxze-switch', 'aria-label': 'Choose a calculator' });
  Object.keys(TOOLS).forEach(function (k) {
    var href = '?tool=' + k + (theme !== 'dark' ? '&theme=' + encodeURIComponent(theme) : '');
    var a = el('a', { href: href, text: TOOLS[k].name });
    if (k === key) a.setAttribute('aria-current', 'true');
    nav.appendChild(a);
  });
  root.appendChild(nav);

  var card = el('section', { class: 'dxze-card', 'aria-labelledby': 'dxze-title' });
  var head = el('div', { class: 'dxze-head' });
  head.appendChild(el('p', { class: 'dxze-kicker' }, 'Embeddable calculator · ' + key));
  head.appendChild(el('h2', { id: 'dxze-title' }, tool.name));
  head.appendChild(el('p', { class: 'dxze-intro' }, tool.intro));
  card.appendChild(head);

  var form = el('form', { class: 'dxze-form', id: 'dxze-form', novalidate: 'novalidate' });
  var grid = el('div', { class: 'dxze-grid' });
  tool.fields.forEach(function (field) {
    var wrap = el('div', { class: 'dxze-field', 'data-field': field.key });
    wrap.appendChild(el('label', { for: 'dxze-' + field.key }, field.label));
    var input;
    if (field.type === 'select') {
      input = el('select', { id: 'dxze-' + field.key, 'data-key': field.key });
      field.options.forEach(function (pair) { var o = el('option', { value: pair[0] }, pair[1]); if (pair[0] === field.value) o.selected = true; input.appendChild(o); });
    } else {
      input = el('input', { id: 'dxze-' + field.key, 'data-key': field.key, type: 'number', inputmode: 'decimal', step: 'any', autocomplete: 'off' });
      if (field.optional) input.setAttribute('placeholder', 'optional');
      else input.setAttribute('required', 'required');
      if (field.key === 'uf') { input.setAttribute('min', '0'); input.setAttribute('max', '1'); }
      input.value = field.value === undefined ? '' : String(field.value);
    }
    if (field.when) wrap.setAttribute('data-when-key', field.when[0]);
    if (field.when) wrap.setAttribute('data-when-value', field.when[1]);
    wrap.appendChild(input);
    grid.appendChild(wrap);
  });
  form.appendChild(grid);
  var error = el('p', { class: 'dxze-error', id: 'dxze-error', role: 'alert' });
  error.hidden = true;
  form.appendChild(error);
  var actions = el('div', { class: 'dxze-actions' });
  var submit = el('button', { type: 'submit', class: 'dxze-btn-primary' }, 'Calculate');
  var reset = el('button', { type: 'button', class: 'dxze-btn-quiet', id: 'dxze-reset' }, 'Reset example');
  actions.appendChild(submit); actions.appendChild(reset);
  form.appendChild(actions);
  card.appendChild(form);

  var result = el('div', { class: 'dxze-result', 'aria-live': 'polite' });
  var rk = el('p', { class: 'dxze-result-kicker', id: 'dxze-label' }); rk.textContent = ' ';
  var rv = el('output', { class: 'dxze-result-value', id: 'dxze-value', 'aria-live': 'polite' }); rv.textContent = '—';
  var rd = el('p', { class: 'dxze-result-detail', id: 'dxze-detail' });
  var rm = el('dl', { class: 'dxze-metrics', id: 'dxze-metrics' });
  result.appendChild(rk); result.appendChild(rv); result.appendChild(rd); result.appendChild(rm);
  card.appendChild(result);
  card.appendChild(el('p', { class: 'dxze-note' }, tool.note));
  root.appendChild(card);

  var foot = el('div', { class: 'dxze-foot' });
  var brand = el('a', { class: 'dxze-foot-brand', href: OFFICIAL + '?utm_source=embed&utm_medium=iframe&utm_campaign=' + encodeURIComponent(key), target: '_top', rel: 'noopener' }, 'DXZ Lighting — free lighting & DC power calculators');
  brand.setAttribute('aria-label', 'Calculator by DXZ Lighting (opens dxzchina.com)');
  foot.appendChild(brand);
  foot.appendChild(el('span', {}, 'Runs in your browser · inputs are not sent or stored'));
  root.appendChild(foot);
  var noscript = el('noscript'); noscript.appendChild(el('p', { class: 'dxze-noscript' }, 'This calculator needs JavaScript. The official tool is at dxzchina.com.'));
  root.appendChild(noscript);

  mount.replaceWith(root);

  function collect() {
    var values = {};
    tool.fields.forEach(function (field) {
      var input = document.getElementById('dxze-' + field.key);
      if (input && !input.disabled) values[field.key] = input.value;
    });
    return values;
  }
  function syncFields() {
    tool.fields.forEach(function (field) {
      if (!field.when) return;
      var input = document.getElementById('dxze-' + field.key);
      var wrap = input.parentNode;
      var active = String(document.getElementById('dxze-' + field.when[0]).value) === field.when[1];
      wrap.hidden = !active; input.disabled = !active;
    });
  }
  function clear() {
    document.getElementById('dxze-label').textContent = 'Check the inputs';
    document.getElementById('dxze-value').textContent = '—';
    document.getElementById('dxze-detail').textContent = 'Correct the highlighted input to update this estimate.';
    document.getElementById('dxze-metrics').textContent = '';
  }
  function run() {
    var err = document.getElementById('dxze-error');
    err.hidden = true; err.textContent = '';
    try {
      var out = tool.compute(collect());
      document.getElementById('dxze-label').textContent = out.label;
      document.getElementById('dxze-value').textContent = out.value;
      document.getElementById('dxze-detail').textContent = out.detail;
      var dl = document.getElementById('dxze-metrics');
      dl.textContent = '';
      out.metrics.forEach(function (pair) {
        var box = el('div'); box.appendChild(el('dt', {}, pair[0])); box.appendChild(el('dd', {}, pair[1])); dl.appendChild(box);
      });
    } catch (e) {
      clear();
      err.textContent = e && e.message ? e.message : 'Check the inputs.';
      err.hidden = false;
      err.setAttribute('data-invalid', 'true');
    }
  }

  form.addEventListener('submit', function (event) { event.preventDefault(); run(); });
  form.addEventListener('input', function () { run(); });
  form.addEventListener('change', function () { syncFields(); run(); });
  reset.addEventListener('click', function () {
    tool.fields.forEach(function (field) {
      var input = document.getElementById('dxze-' + field.key);
      input.value = field.value === undefined ? '' : String(field.value);
    });
    syncFields(); run();
  });
  syncFields();
  run();

  /* Let an embedding page size the iframe to the content; harmless when unused. */
  function announceHeight() {
    try { if (window.parent && window.parent !== window) { window.parent.postMessage({ type: 'dxz-embed-height', tool: key, height: Math.ceil(document.documentElement.scrollHeight) }, '*'); } } catch (e) { /* ignore */ }
  }
  announceHeight();
  window.addEventListener('load', announceHeight);
  window.addEventListener('resize', announceHeight);
  if (window.ResizeObserver) { new window.ResizeObserver(announceHeight).observe(root); }
})();
