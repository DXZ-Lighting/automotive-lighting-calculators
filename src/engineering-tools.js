(function () {
  'use strict';
  var root = document.getElementById('eng-tools');
  if (!root || !window.DXZCalc) return;
  var Calc = window.DXZCalc;
  var byId = function (id) { return document.getElementById(id); };
  var setText = function (id, text) { var el = byId(id); if (el) el.textContent = text; };
  var showError = function (element, message) { element.textContent = message; element.hidden = false; };
  var clearError = function (element) { element.textContent = ''; element.hidden = true; };
  var fmt = function (value, digits) {
    if (!Number.isFinite(value)) return '—';
    var abs = Math.abs(value);
    if (abs !== 0 && (abs >= 1e8 || abs < 1e-4)) return value.toExponential(3);
    return value.toLocaleString('en-US', { maximumFractionDigits: digits });
  };
  var fmtFixed = function (value, digits) {
    if (!Number.isFinite(value)) return '—';
    var abs = Math.abs(value);
    if (abs >= 1e8) return value.toExponential(3);
    return value.toLocaleString('en-US', { minimumFractionDigits: digits, maximumFractionDigits: digits });
  };
  var amp = function (value) { return fmtFixed(value, 3) + ' A'; };
  var fillList = function (id, items) {
    var list = byId(id);
    if (!list) return;
    while (list.firstChild) list.removeChild(list.firstChild);
    if (!items || !items.length) { list.hidden = true; return; }
    items.forEach(function (text) { var li = document.createElement('li'); li.textContent = text; list.appendChild(li); });
    list.hidden = false;
  };
  var toggle = function (id, show) { var el = byId(id); if (el) el.hidden = !show; };
  var readPositive = function (id, label) {
    var raw = byId(id).value.trim();
    if (raw === '') throw new Error('Enter ' + label + ' greater than 0.');
    var value = Number(raw);
    if (!Number.isFinite(value) || value <= 0) throw new Error('Enter ' + label + ' greater than 0.');
    return value;
  };
  var readOptionalPositive = function (id, label) {
    var raw = byId(id).value.trim();
    if (raw === '') return null;
    var value = Number(raw);
    if (!Number.isFinite(value) || value <= 0) throw new Error(label + ' must be greater than 0, or left empty.');
    return value;
  };
  var readWhole = function (id, label) {
    var raw = byId(id).value.trim();
    if (raw === '') throw new Error('Enter ' + label + ' as a whole number of 1 or more.');
    var value = Number(raw);
    if (!Number.isFinite(value) || value < 1 || Math.floor(value) !== value) throw new Error('Enter ' + label + ' as a whole number of 1 or more.');
    return value;
  };
  var setValue = function () {
    var ids = Array.prototype.slice.call(arguments, 0, 1)[0];
    var value = arguments[1];
    ids.forEach(function (id) { setText(id, value); });
  };
  var wireReset = function (buttonId, formId, reset) {
    var button = byId(buttonId);
    if (!button) return;
    button.addEventListener('click', function () {
      var el = byId(formId);
      if (el && el.reset) el.reset();
      reset();
    });
  };

  /* ------------------------------------------------------------------ *
   * 01 Beam reach and illuminance (candela <-> lux)                   *
   * ------------------------------------------------------------------ */
  (function () {
    var form = byId('eng-photo-form');
    if (!form) return;
    var errorEl = byId('eng-photo-error');
    var getMode = function () { return root.querySelector('input[name="eng-photo-mode"]:checked').value; };
    var sync = function () {
      var distanceMode = getMode() === 'distance';
      toggle('eng-lux-wrap', distanceMode);
      byId('eng-lux').disabled = !distanceMode;
      toggle('eng-dist-wrap', !distanceMode);
      byId('eng-dist').disabled = distanceMode;
    };
    var reset = function () {
      byId('eng-cd').value = '12000';
      byId('eng-angle').value = '0';
      byId('eng-lux').value = '5';
      byId('eng-dist').value = '10';
      var radio = root.querySelector('input[name="eng-photo-mode"][value="distance"]');
      if (radio) radio.checked = true;
      sync();
      calculate();
    };
    var calculate = function () {
      clearError(errorEl);
      try {
        var cd = readPositive('eng-cd', 'a peak intensity in cd');
        var angleRaw = byId('eng-angle').value.trim();
        if (angleRaw === '') throw new Error('Enter an incidence angle from 0° to less than 90°.');
        var angle = Number(angleRaw);
        if (!Number.isFinite(angle) || angle < 0 || angle >= 90) throw new Error('Enter an incidence angle from 0° to less than 90°.');
        var mode = getMode();
        var value;
        var output;
        var label;
        var detail;
        if (mode === 'distance') {
          var targetLux = readPositive('eng-lux', 'a target illuminance in lx');
          value = Calc.photometry.distanceForLux(cd, targetLux, angle);
          output = fmt(value, value < 1 ? 4 : 2) + ' m';
          label = 'Estimated distance to ' + fmt(targetLux, 3) + ' lx';
          detail = 'd = √(' + fmt(cd, 2) + ' × cos ' + fmt(angle, 2) + '° ÷ ' + fmt(targetLux, 3) + ') = ' + output;
        } else {
          var distance = readPositive('eng-dist', 'a distance in m');
          value = Calc.photometry.luxAtDistance(cd, distance, angle);
          output = fmt(value, 3) + ' lx';
          label = 'Estimated illuminance at ' + fmt(distance, 3) + ' m';
          detail = 'E = ' + fmt(cd, 2) + ' × cos ' + fmt(angle, 2) + '° ÷ ' + fmt(distance, 3) + '² = ' + output;
        }
        setText('eng-photo-label', label);
        setText('eng-photo-value', output);
        setText('eng-photo-detail', detail);
      } catch (error) {
        setText('eng-photo-label', 'Check the inputs');
        setText('eng-photo-value', '—');
        setText('eng-photo-detail', 'Correct the highlighted calculation input to update this estimate.');
        showError(errorEl, error.message);
      }
    };
    form.addEventListener('submit', function (event) { event.preventDefault(); calculate(); });
    form.addEventListener('input', function (event) { if (event.target.name === 'eng-photo-mode') sync(); calculate(); });
    wireReset('eng-photo-reset', 'eng-photo-form', reset);
    sync();
    calculate();
  })();

  /* ------------------------------------------------------------------ *
   * 02 DC harness voltage drop                                        *
   * ------------------------------------------------------------------ */
  (function () {
    var form = byId('eng-vd-form');
    if (!form) return;
    var errorEl = byId('eng-vd-error');
    var warningEl = byId('eng-vd-warning');
    var getMode = function () { return root.querySelector('input[name="eng-vd-mode"]:checked').value; };
    var sync = function () {
      var powerMode = getMode() === 'power';
      toggle('eng-power-wrap', powerMode);
      byId('eng-power').disabled = !powerMode;
      toggle('eng-current-wrap', !powerMode);
      byId('eng-current').disabled = powerMode;
    };
    var clearOutput = function () {
      setText('eng-vd-result-label', 'Check the inputs');
      ['eng-vd-value', 'eng-vd-percent', 'eng-vd-current', 'eng-vd-receiving', 'eng-vd-resistance', 'eng-vd-loss'].forEach(function (id) { setText(id, '—'); });
      setText('eng-vd-context', 'Correct the calculation input to update this estimate.');
    };
    var calculate = function () {
      clearError(errorEl);
      if (warningEl) { warningEl.hidden = true; warningEl.textContent = ''; }
      try {
        var voltage = readPositive('eng-supply', 'a supply voltage in V');
        var powerW = null;
        var currentA = null;
        if (getMode() === 'current') {
          currentA = readPositive('eng-current', 'a load current in A');
        } else {
          powerW = readPositive('eng-power', 'an input power in W');
        }
        var length = readPositive('eng-length', 'a one-way length in m');
        var area = readPositive('eng-area', 'a conductor area in mm²');
        var material = byId('eng-material').value;
        if (material !== 'copper' && material !== 'aluminium') throw new Error('Choose copper or aluminium as the conductor material.');
        var tempRaw = byId('eng-temp').value.trim();
        if (tempRaw === '') throw new Error('Enter a conductor temperature between −40 and 125 °C.');
        var temp = Number(tempRaw);
        if (!Number.isFinite(temp) || temp < -40 || temp > 125) throw new Error('Enter a conductor temperature between −40 and 125 °C.');
        var options = {
          voltage: voltage,
          oneWayLengthM: length,
          areaMm2: area,
          material: material,
          temperatureC: temp,
          conductorPairs: 1
        };
        if (currentA !== null) { options.currentA = currentA; } else { options.powerW = powerW; }
        var r = Calc.electrical.voltageDrop(options);
        setText('eng-vd-result-label', 'Estimated voltage drop');
        setText('eng-vd-value', fmtFixed(r.voltageDropV, 3) + ' V');
        setText('eng-vd-percent', fmtFixed(r.voltageDropPercent, 2) + '%');
        setText('eng-vd-current', amp(r.currentA));
        setText('eng-vd-receiving', fmtFixed(r.receivingVoltageV, 3) + ' V');
        setText('eng-vd-resistance', fmtFixed(r.resistanceOhm, 5) + ' Ω');
        setText('eng-vd-loss', fmtFixed(r.wirePowerLossW, 3) + ' W');
        setText('eng-vd-context', fmt(voltage, 3) + ' V · ' + (currentA !== null ? amp(currentA) + ' entered' : fmt(powerW, 3) + ' W') + ' · ' + fmt(length, 3) + ' m one-way · ' + fmt(area, 3) + ' mm² ' + (material === 'copper' ? 'Cu' : 'Al') + ' · ' + fmt(temp, 2) + ' °C · ' + fmt(r.totalConductorLengthM, 3) + ' m total conductor length');
        if (r.receivingVoltageV < 0) {
          showError(errorEl, 'The model predicts a negative receiving voltage: the requested drop exceeds the supply voltage. This is outside the useful range of the model.');
        }
      } catch (error) {
        clearOutput();
        showError(errorEl, error.message);
      }
    };
    var reset = function () {
      byId('eng-supply').value = '12';
      byId('eng-power').value = '46';
      byId('eng-current').value = '3.833';
      byId('eng-length').value = '5';
      byId('eng-area').value = '2.5';
      byId('eng-material').value = 'copper';
      byId('eng-temp').value = '20';
      var radio = root.querySelector('input[name="eng-vd-mode"][value="power"]');
      if (radio) radio.checked = true;
      sync();
      calculate();
    };
    form.addEventListener('submit', function (event) { event.preventDefault(); calculate(); });
    form.addEventListener('input', function (event) { if (event.target.name === 'eng-vd-mode') sync(); calculate(); });
    form.addEventListener('change', function (event) { if (event.target.id === 'eng-material') calculate(); });
    wireReset('eng-vd-reset', 'eng-vd-form', reset);
    sync();
    calculate();
  })();

  /* ------------------------------------------------------------------ *
   * 03 LED amp draw                                                    *
   * ------------------------------------------------------------------ */
  (function () {
    var form = byId('eng-amp-form');
    if (!form) return;
    var errorEl = byId('eng-amp-error');
    var getMode = function () { return root.querySelector('input[name="eng-amp-mode"]:checked').value; };
    var sync = function () {
      var powerMode = getMode() === 'power';
      toggle('eng-amp-power-wrap', powerMode);
      byId('eng-amp-power').disabled = !powerMode;
      toggle('eng-amp-resistance-wrap', !powerMode);
      byId('eng-amp-resistance').disabled = powerMode;
    };
    var calculate = function () {
      clearError(errorEl);
      try {
        var voltage = readPositive('eng-amp-voltage', 'a supply voltage in V');
        var mode = getMode();
        var r;
        if (mode === 'resistance') {
          var resistanceOhm = readPositive('eng-amp-resistance', 'a resistance in Ω');
          r = Calc.electrical.ampDraw({ voltage: voltage, resistanceOhm: resistanceOhm });
          setText('eng-amp-label', 'Estimated current for a resistive load');
          setText('eng-amp-detail', 'I = V ÷ R = ' + fmt(voltage, 3) + ' V ÷ ' + fmt(resistanceOhm, 4) + ' Ω = ' + amp(r.currentA));
        } else {
          var powerW = readPositive('eng-amp-power', 'an input power in W');
          r = Calc.electrical.ampDraw({ voltage: voltage, powerW: powerW });
          setText('eng-amp-label', 'Estimated DC current draw');
          setText('eng-amp-detail', 'I = P ÷ V = ' + fmt(powerW, 3) + ' W ÷ ' + fmt(voltage, 3) + ' V = ' + amp(r.currentA));
        }
        setText('eng-amp-value', amp(r.currentA));
        setText('eng-amp-voltage-out', fmt(voltage, 3) + ' V');
        setText('eng-amp-power-out', fmt(r.powerW, 3) + ' W');
      } catch (error) {
        setText('eng-amp-label', 'Check the inputs');
        setText('eng-amp-value', '—');
        setText('eng-amp-detail', 'Correct the highlighted input to update this estimate.');
        setText('eng-amp-voltage-out', '—');
        setText('eng-amp-power-out', '—');
        showError(errorEl, error.message);
      }
    };
    var reset = function () {
      byId('eng-amp-voltage').value = '12';
      byId('eng-amp-power').value = '46';
      byId('eng-amp-resistance').value = '6';
      var radio = root.querySelector('input[name="eng-amp-mode"][value="power"]');
      if (radio) radio.checked = true;
      sync();
      calculate();
    };
    form.addEventListener('submit', function (event) { event.preventDefault(); calculate(); });
    form.addEventListener('input', function (event) { if (event.target.name === 'eng-amp-mode') sync(); calculate(); });
    wireReset('eng-amp-reset', 'eng-amp-form', reset);
    sync();
    calculate();
  })();

  /* ------------------------------------------------------------------ *
   * 04 LED beam spread                                                 *
   * ------------------------------------------------------------------ */
  (function () {
    var form = byId('eng-beam-form');
    if (!form) return;
    var errorEl = byId('eng-beam-error');
    var getMode = function () { return root.querySelector('input[name="eng-beam-mode"]:checked').value; };
    var sync = function () {
      var widthMode = getMode() === 'width';
      toggle('eng-beam-angle-wrap', widthMode);
      byId('eng-beam-angle').disabled = !widthMode;
      toggle('eng-beam-width-wrap', !widthMode);
      byId('eng-beam-width').disabled = widthMode;
    };
    var calculate = function () {
      clearError(errorEl);
      try {
        var distance = readPositive('eng-beam-distance', 'a distance in m');
        var mode = getMode();
        var angleDeg;
        if (mode === 'width') {
          angleDeg = readPositive('eng-beam-angle', 'a beam angle in degrees');
          if (angleDeg >= 180) throw new Error('Enter a beam angle greater than 0° and less than 180°.');
          setText('eng-beam-label', 'Estimated beam width at ' + fmt(distance, 3) + ' m');
          setText('eng-beam-detail', 'W = 2 × d × tan(θ ÷ 2) = 2 × ' + fmt(distance, 3) + ' m × tan(' + fmt(angleDeg, 2) + '° ÷ 2) = ' + fmt(Calc.beam.widthFromBeamAngle(distance, angleDeg), 2) + ' m');
        } else {
          var width = readPositive('eng-beam-width', 'a beam width in m');
          angleDeg = Calc.beam.beamAngleFromWidth(distance, width);
          setText('eng-beam-label', 'Estimated full included beam angle');
          setText('eng-beam-detail', 'θ = 2 × atan(W ÷ (2 × d)) = 2 × atan(' + fmt(width, 3) + ' m ÷ (2 × ' + fmt(distance, 3) + ' m)) = ' + fmt(angleDeg, 2) + '°');
        }
        var geometry = Calc.beam.beamSpread(distance, angleDeg);
        setText('eng-beam-value', (mode === 'width' ? fmt(geometry.widthM, 2) + ' m' : fmt(angleDeg, 2) + '°'));
        setText('eng-beam-radius', fmt(geometry.radiusM, 2) + ' m');
        setText('eng-beam-area', fmt(geometry.areaM2, 2) + ' m²');
        setText('eng-beam-solid', fmt(geometry.solidAngleSr, 3) + ' sr');
        var lumens = readOptionalPositive('eng-beam-flux', 'Luminous flux');
        if (lumens !== null) {
          if (lumens < 0.001 || lumens > 1e9) throw new Error('Luminous flux must be between 0.001 and 1,000,000,000 lm, or left empty.');
          var cd = Calc.photometry.averageCandelaFromLumens(lumens, angleDeg);
          toggle('eng-beam-flux-wrap', true);
          setText('eng-beam-cd', fmt(cd, 2) + ' cd');
        } else {
          toggle('eng-beam-flux-wrap', false);
          setText('eng-beam-cd', '—');
        }
      } catch (error) {
        setText('eng-beam-label', 'Check the inputs');
        setText('eng-beam-value', '—');
        setText('eng-beam-detail', 'Correct the highlighted input to update this estimate.');
        ['eng-beam-radius', 'eng-beam-area', 'eng-beam-solid', 'eng-beam-cd'].forEach(function (id) { setText(id, '—'); });
        showError(errorEl, error.message);
      }
    };
    var reset = function () {
      byId('eng-beam-distance').value = '10';
      byId('eng-beam-angle').value = '60';
      byId('eng-beam-width').value = '10';
      byId('eng-beam-flux').value = '10000';
      var radio = root.querySelector('input[name="eng-beam-mode"][value="width"]');
      if (radio) radio.checked = true;
      sync();
      calculate();
    };
    form.addEventListener('submit', function (event) { event.preventDefault(); calculate(); });
    form.addEventListener('input', function (event) { if (event.target.name === 'eng-beam-mode') sync(); calculate(); });
    wireReset('eng-beam-reset', 'eng-beam-form', reset);
    sync();
    calculate();
  })();

  /* ------------------------------------------------------------------ *
   * 05 LED light bar power                                             *
   * ------------------------------------------------------------------ */
  (function () {
    var form = byId('eng-bar-form');
    if (!form) return;
    var errorEl = byId('eng-bar-error');
    var getMode = function () { return root.querySelector('input[name="eng-bar-mode"]:checked').value; };
    var sync = function () {
      var perMetre = getMode() === 'perMetre';
      toggle('eng-bar-per-metre-wrap', perMetre);
      byId('eng-bar-per-metre').disabled = !perMetre;
      toggle('eng-bar-rated-wrap', !perMetre);
      byId('eng-bar-rated').disabled = perMetre;
    };
    var clearOutput = function () {
      setText('eng-bar-label', 'Check the inputs');
      ['eng-bar-value', 'eng-bar-detail', 'eng-bar-per-bar', 'eng-bar-per-metre-out', 'eng-bar-total', 'eng-bar-current'].forEach(function (id) { setText(id, '—'); });
      fillList('eng-bar-warnings-list', []);
      fillList('eng-bar-assumptions-list', []);
      toggle('eng-bar-warnings', false);
      toggle('eng-bar-assumptions', false);
    };
    var calculate = function () {
      clearError(errorEl);
      try {
        var length = readPositive('eng-bar-length', 'a bar length in m');
        var voltage = readPositive('eng-bar-voltage', 'a supply voltage in V');
        var quantity = readWhole('eng-bar-quantity', 'the number of bars');
        var options = { lengthM: length, voltage: voltage, quantity: quantity };
        var mode = getMode();
        var detail;
        if (mode === 'rated') {
          var rated = readPositive('eng-bar-rated', 'rated input power of one bar in W');
          options.totalPowerW = rated;
          detail = 'P(total) = ' + fmt(rated, 3) + ' W per bar × ' + quantity + ' ' + (quantity === 1 ? 'bar' : 'bars') + ' = ' + fmt(rated * quantity, 3) + ' W';
        } else {
          var perMetre = readPositive('eng-bar-per-metre', 'rated input power per metre in W/m');
          options.powerPerMeterW = perMetre;
          detail = 'P = ' + fmt(perMetre, 3) + ' W/m × ' + fmt(length, 3) + ' m × ' + quantity + ' ' + (quantity === 1 ? 'bar' : 'bars') + ' = ' + fmt(perMetre * length * quantity, 3) + ' W';
        }
        var r = Calc.lightBar.lightBarPower(options);
        setText('eng-bar-label', 'Estimated total input power of ' + quantity + ' ' + (quantity === 1 ? 'bar' : 'bars'));
        setText('eng-bar-value', fmt(r.totalPowerW, 2) + ' W');
        setText('eng-bar-detail', detail);
        setText('eng-bar-per-bar', fmt(r.powerPerBarW, 2) + ' W');
        setText('eng-bar-per-metre-out', fmt(r.powerPerMetreW, 2) + ' W/m');
        setText('eng-bar-total', fmt(r.totalPowerW, 2) + ' W');
        setText('eng-bar-current', amp(r.currentA));
        fillList('eng-bar-warnings-list', r.warnings);
        fillList('eng-bar-assumptions-list', r.assumptions);
        toggle('eng-bar-warnings', true);
        toggle('eng-bar-assumptions', true);
      } catch (error) {
        clearOutput();
        showError(errorEl, error.message);
      }
    };
    var reset = function () {
      byId('eng-bar-length').value = '5';
      byId('eng-bar-voltage').value = '12';
      byId('eng-bar-per-metre').value = '20';
      byId('eng-bar-rated').value = '100';
      byId('eng-bar-quantity').value = '1';
      var radio = root.querySelector('input[name="eng-bar-mode"][value="perMetre"]');
      if (radio) radio.checked = true;
      sync();
      calculate();
    };
    form.addEventListener('submit', function (event) { event.preventDefault(); calculate(); });
    form.addEventListener('input', function (event) { if (event.target.name === 'eng-bar-mode') sync(); calculate(); });
    wireReset('eng-bar-reset', 'eng-bar-form', reset);
    sync();
    calculate();
  })();

  /* ------------------------------------------------------------------ *
   * 06 Excavator / machine work lighting                               *
   * ------------------------------------------------------------------ */
  (function () {
    var form = byId('eng-exc-form');
    if (!form) return;
    var errorEl = byId('eng-exc-error');
    var clearOutput = function () {
      setText('eng-exc-label', 'Check the inputs');
      ['eng-exc-value', 'eng-exc-detail', 'eng-exc-installed', 'eng-exc-power', 'eng-exc-current', 'eng-exc-uf-out', 'eng-exc-diameter', 'eng-exc-coverage', 'eng-exc-cd', 'eng-exc-axis'].forEach(function (id) { setText(id, '—'); });
      toggle('eng-exc-diagnostics', false);
      fillList('eng-exc-warnings-list', []);
      fillList('eng-exc-assumptions-list', []);
      toggle('eng-exc-warnings', false);
      toggle('eng-exc-assumptions', false);
    };
    var calculate = function () {
      clearError(errorEl);
      try {
        var targetLux = readPositive('eng-exc-target', 'a target illuminance in lx');
        var length = readPositive('eng-exc-length', 'a working area length in m');
        var width = readPositive('eng-exc-width', 'a working area width in m');
        var lumens = readPositive('eng-exc-lumens', 'a lamp luminous flux in lm');
        var draw = readPositive('eng-exc-draw', 'a lamp input power in W');
        var voltage = readPositive('eng-exc-voltage', 'a supply voltage in V');
        var ufRaw = byId('eng-exc-uf').value.trim();
        if (ufRaw === '') throw new Error('Enter a utilisation factor greater than 0 and at most 1.');
        var uf = Number(ufRaw);
        if (!Number.isFinite(uf) || uf <= 0 || uf > 1) throw new Error('Utilisation factor must be greater than 0 and at most 1 (for example 0.7).');
        var beamRaw = byId('eng-exc-beam').value.trim();
        var heightRaw = byId('eng-exc-height').value.trim();
        var options = {
          targetLux: targetLux, areaLengthM: length, areaWidthM: width,
          lampLumens: lumens, lampDrawW: draw, voltage: voltage, utilizationFactor: uf
        };
        var hasBeam = beamRaw !== '';
        var hasHeight = heightRaw !== '';
        if (hasBeam !== hasHeight) throw new Error('Enter both a beam angle and a mounting height, or leave both empty.');
        if (hasBeam) {
          var beam = Number(beamRaw);
          if (!Number.isFinite(beam) || beam <= 0 || beam >= 180) throw new Error('Beam angle must be greater than 0° and less than 180°.');
          var height = Number(heightRaw);
          if (!Number.isFinite(height) || height <= 0) throw new Error('Mounting height must be greater than 0 m.');
          options.beamAngleDeg = beam;
          options.mountingHeightM = height;
        }
        var r = Calc.excavator.excavatorLighting(options);
        setText('eng-exc-label', 'Lamps required for a ' + fmt(length, 3) + ' × ' + fmt(width, 3) + ' m working area');
        setText('eng-exc-value', fmt(r.lampsRequired, 0) + (r.lampsRequired === 1 ? ' lamp' : ' lamps'));
        setText('eng-exc-detail', 'Required flux = ' + fmt(r.areaM2, 3) + ' m² × ' + fmt(targetLux, 3) + ' lx ÷ ' + fmt(uf, 2) + ' = ' + fmt(r.requiredLumens, 0) + ' lm → ' + fmt(r.lampsRequired, 0) + ' × ' + fmt(lumens, 3) + ' lm = ' + fmt(r.installedLumens, 0) + ' lm installed.');
        setText('eng-exc-installed', fmt(r.installedLumens, 0) + ' lm');
        setText('eng-exc-power', fmt(r.totalPowerW, 2) + ' W');
        setText('eng-exc-current', fmt(r.currentA, 2) + ' A');
        setText('eng-exc-uf-out', fmtFixed(uf, 2));
        if (r.beamAngleDeg !== null) {
          toggle('eng-exc-diagnostics', true);
          setText('eng-exc-diameter', fmt(r.coverageDiameterM, 2) + ' m');
          setText('eng-exc-coverage', fmt(r.coverageAreaM2, 2) + ' m²');
          setText('eng-exc-cd', fmt(r.averageCandelaCd, 2) + ' cd');
          setText('eng-exc-axis', fmt(r.estimatedAxisLuxLx, 2) + ' lx');
        } else {
          toggle('eng-exc-diagnostics', false);
        }
        fillList('eng-exc-warnings-list', r.warnings);
        fillList('eng-exc-assumptions-list', r.assumptions);
        toggle('eng-exc-warnings', true);
        toggle('eng-exc-assumptions', true);
      } catch (error) {
        clearOutput();
        showError(errorEl, error.message);
      }
    };
    var reset = function () {
      byId('eng-exc-target').value = '100';
      byId('eng-exc-length').value = '20';
      byId('eng-exc-width').value = '10';
      byId('eng-exc-lumens').value = '10000';
      byId('eng-exc-draw').value = '50';
      byId('eng-exc-voltage').value = '24';
      byId('eng-exc-uf').value = '0.7';
      byId('eng-exc-beam').value = '60';
      byId('eng-exc-height').value = '6';
      calculate();
    };
    form.addEventListener('submit', function (event) { event.preventDefault(); calculate(); });
    form.addEventListener('input', calculate);
    wireReset('eng-exc-reset', 'eng-exc-form', reset);
    calculate();
  })();

  /* ------------------------------------------------------------------ *
   * 07 Interactive embed snippet generator (iframe + WP shortcode)     *
   * ------------------------------------------------------------------ */
  (function () {
    var toolSel = byId('eng-embed-tool');
    var themeSel = byId('eng-embed-theme');
    var attribChk = byId('eng-embed-attrib');
    var iframeBox = byId('eng-embed-iframe-code');
    var shortBox = byId('eng-embed-shortcode');
    var previewLink = byId('eng-embed-preview');
    var copyIframe = byId('eng-embed-copy-iframe');
    var copyShort = byId('eng-embed-copy-shortcode');
    if (!toolSel || !themeSel || !iframeBox || !shortBox) return;

    var LABELS = {
      'voltage-drop': ['LED Voltage Drop', 1320],
      'amp-draw': ['LED Amp Draw', 1180],
      'candela-lux': ['Candela to Lux', 1180],
      'beam-spread': ['LED Beam Spread', 1180],
      'light-bar-power': ['LED Light Bar Power', 1180],
      'excavator': ['Excavator Lighting', 1620]
    };
    var EMBED_BASE = 'https://dxz-lighting.github.io/automotive-lighting-calculators/examples/embed.html';
    var OFFICIAL_PAGE = 'https://dxzchina.com/resources/led-throw-distance-and-voltage-drop-calculator/';

    var update = function () {
      var key = LABELS[toolSel.value] ? toolSel.value : 'voltage-drop';
      var theme = (themeSel.value === 'dark' || themeSel.value === 'auto') ? themeSel.value : 'light';
      var withAttrib = attribChk ? attribChk.checked : true;
      var meta = LABELS[key];
      var src = EMBED_BASE + '?tool=' + encodeURIComponent(key) + '&theme=' + encodeURIComponent(theme);
      var iframe = '<iframe src="' + src + '" title="' + meta[0] + ' calculator by DXZ Lighting" style="width:100%;max-width:760px;height:' + meta[1] + 'px;border:0;border-radius:12px" loading="lazy"></iframe>';
      if (withAttrib) {
        iframe += '\n<p><small>Calculator by <a href="' + OFFICIAL_PAGE + '" rel="noopener">DXZ Lighting</a></small></p>';
      }
      iframeBox.value = iframe;
      var sc = '[dxz_calculator tool="' + key + '" theme="' + theme + '" height="' + meta[1] + '"' + (withAttrib ? '' : ' attribution="no"') + ']';
      shortBox.value = sc;
      if (previewLink) previewLink.href = src;
    };

    var wireCopy = function (btn, target) {
      if (!btn || !target) return;
      btn.addEventListener('click', function () {
        var text = target.value;
        var flash = function () {
          var orig = btn.getAttribute('data-label') || btn.textContent;
          btn.setAttribute('data-label', orig);
          btn.textContent = 'Copied!';
          window.setTimeout(function () { btn.textContent = orig; }, 1800);
        };
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(text).then(flash, function () { /* ignore */ });
        } else {
          target.focus();
          target.select();
          try { document.execCommand('copy'); flash(); } catch (e) { /* ignore */ }
        }
      });
    };

    toolSel.addEventListener('change', update);
    themeSel.addEventListener('change', update);
    if (attribChk) attribChk.addEventListener('change', update);
    wireCopy(copyIframe, iframeBox);
    wireCopy(copyShort, shortBox);
    update();
  })();
})();
