(function () {
  'use strict';
  var root = document.getElementById('eng-tools');
  if (!root) return;
  var byId = function (id) { return document.getElementById(id); };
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
  var readPositive = function (id, message) {
    var raw = byId(id).value.trim();
    if (raw === '') throw new Error(message);
    var value = Number(raw);
    if (!Number.isFinite(value) || value <= 0) throw new Error(message);
    return value;
  };

  var photoForm = byId('eng-photo-form');
  var photoError = byId('eng-photo-error');
  var photoModes = root.querySelectorAll('input[name="eng-photo-mode"]');
  var photoMode = function () { return root.querySelector('input[name="eng-photo-mode"]:checked').value; };
  var syncPhotoMode = function () {
    var distanceMode = photoMode() === 'distance';
    byId('eng-lux-wrap').hidden = !distanceMode;
    byId('eng-lux').disabled = !distanceMode;
    byId('eng-dist-wrap').hidden = distanceMode;
    byId('eng-dist').disabled = distanceMode;
  };
  var calculatePhoto = function () {
    clearError(photoError);
    try {
      var cd = readPositive('eng-cd', 'Enter a peak luminous intensity greater than 0 cd.');
      var angleRaw = byId('eng-angle').value.trim();
      if (angleRaw === '') throw new Error('Enter an incidence angle from 0° to less than 90°.');
      var angle = Number(angleRaw);
      if (!Number.isFinite(angle) || angle < 0 || angle >= 90) throw new Error('Enter an incidence angle from 0° to less than 90°.');
      var cosine = Math.cos(angle * Math.PI / 180);
      var mode = photoMode();
      var value;
      var output;
      var label;
      var detail;
      if (mode === 'distance') {
        var targetLux = readPositive('eng-lux', 'Enter a target illuminance greater than 0 lx.');
        value = Math.sqrt((cd * cosine) / targetLux);
        output = fmt(value, value < 1 ? 4 : 2) + ' m';
        label = 'Estimated distance to ' + fmt(targetLux, 3) + ' lx';
        detail = 'd = √(' + fmt(cd, 2) + ' × cos ' + fmt(angle, 2) + '° ÷ ' + fmt(targetLux, 3) + ') = ' + output;
      } else {
        var distance = readPositive('eng-dist', 'Enter a distance to the surface greater than 0 m.');
        value = (cd * cosine) / (distance * distance);
        output = fmt(value, 3) + ' lx';
        label = 'Estimated illuminance at ' + fmt(distance, 3) + ' m';
        detail = 'E = ' + fmt(cd, 2) + ' × cos ' + fmt(angle, 2) + '° ÷ ' + fmt(distance, 3) + '² = ' + output;
      }
      byId('eng-photo-label').textContent = label;
      byId('eng-photo-value').textContent = output;
      byId('eng-photo-detail').textContent = detail;
    } catch (error) {
      byId('eng-photo-label').textContent = 'Check the inputs';
      byId('eng-photo-value').textContent = '—';
      byId('eng-photo-detail').textContent = 'Correct the highlighted calculation input to update this estimate.';
      showError(photoError, error.message);
    }
  };
  photoForm.addEventListener('submit', function (event) { event.preventDefault(); calculatePhoto(); });
  photoForm.addEventListener('input', function (event) {
    if (event.target.name === 'eng-photo-mode') syncPhotoMode();
    calculatePhoto();
  });
  byId('eng-photo-reset').addEventListener('click', function () {
    photoForm.reset();
    byId('eng-cd').value = '12000';
    byId('eng-lux').value = '5';
    byId('eng-dist').value = '10';
    byId('eng-angle').value = '0';
    syncPhotoMode();
    calculatePhoto();
  });

  var vdForm = byId('eng-vd-form');
  var vdError = byId('eng-vd-error');
  var vdWarning = byId('eng-vd-warning');
  var vdModes = root.querySelectorAll('input[name="eng-vd-mode"]');
  var vdMode = function () { return root.querySelector('input[name="eng-vd-mode"]:checked').value; };
  var syncVdMode = function () {
    var powerMode = vdMode() === 'power';
    byId('eng-power-wrap').hidden = !powerMode;
    byId('eng-power').disabled = !powerMode;
    byId('eng-current-wrap').hidden = powerMode;
    byId('eng-current').disabled = powerMode;
  };
  var calculateVd = function () {
    clearError(vdError);
    vdWarning.hidden = true;
    vdWarning.textContent = '';
    try {
      var voltage = readPositive('eng-supply', 'Enter a supply voltage greater than 0 V.');
      var current;
      var power = null;
      if (vdMode() === 'power') {
        power = readPositive('eng-power', 'Enter an input power greater than 0 W.');
        current = power / voltage;
      } else {
        current = readPositive('eng-current', 'Enter a current greater than 0 A.');
      }
      var length = readPositive('eng-length', 'Enter a one-way cable length greater than 0 m.');
      var area = readPositive('eng-area', 'Enter a conductor cross-section greater than 0 mm².');
      var tempRaw = byId('eng-temp').value.trim();
      if (tempRaw === '') throw new Error('Enter a conductor temperature from −40 to 125 °C.');
      var temp = Number(tempRaw);
      if (!Number.isFinite(temp) || temp < -40 || temp > 125) throw new Error('Enter a conductor temperature from −40 to 125 °C.');
      var material = byId('eng-material').value;
      var materials = {
        copper: { name: 'Cu', rho20: 0.01724, alpha: 0.00393 },
        aluminium: { name: 'Al', rho20: 0.02826, alpha: 0.00403 }
      };
      if (!Object.prototype.hasOwnProperty.call(materials, material)) throw new Error('Choose copper or aluminium.');
      var props = materials[material];
      var rho = props.rho20 * (1 + props.alpha * (temp - 20));
      var loopLength = 2 * length;
      var resistance = (rho * loopLength) / area;
      var drop = current * resistance;
      var percent = (100 * drop) / voltage;
      var receiving = voltage - drop;
      var wireLoss = current * current * resistance;
      byId('eng-vd-value').textContent = fmt(drop, drop < 1 ? 3 : 2) + ' V';
      byId('eng-vd-percent').textContent = fmtFixed(percent, 2) + '%';
      byId('eng-vd-current').textContent = fmt(current, 3) + ' A';
      byId('eng-vd-receiving').textContent = fmt(receiving, 3) + ' V';
      byId('eng-vd-resistance').textContent = fmt(resistance, 5) + ' Ω';
      byId('eng-vd-loss').textContent = fmt(wireLoss, 3) + ' W';
      byId('eng-vd-context').textContent = fmt(voltage, 2) + ' V · ' + (power === null ? fmt(current, 3) + ' A' : fmt(power, 2) + ' W') + ' · ' + fmt(length, 3) + ' m one-way · ' + fmt(area, 3) + ' mm² ' + props.name + ' · ' + fmt(temp, 1) + ' °C · ' + fmt(loopLength, 3) + ' m total conductor length';
      byId('eng-vd-value').setAttribute('for', 'eng-supply ' + (power === null ? 'eng-current' : 'eng-power') + ' eng-length eng-area eng-material eng-temp');
      if (receiving <= 0) {
        vdWarning.textContent = 'The estimated drop is at least the supply voltage, so the receiving voltage is zero or negative. Check the current, length and conductor area; this resistive estimate is not meaningful for selecting that circuit.';
        vdWarning.hidden = false;
      }
    } catch (error) {
      byId('eng-vd-value').textContent = '—';
      byId('eng-vd-percent').textContent = '—';
      byId('eng-vd-current').textContent = '—';
      byId('eng-vd-receiving').textContent = '—';
      byId('eng-vd-resistance').textContent = '—';
      byId('eng-vd-loss').textContent = '—';
      byId('eng-vd-context').textContent = 'Correct the calculation input to update this estimate.';
      showError(vdError, error.message);
    }
  };
  vdForm.addEventListener('submit', function (event) { event.preventDefault(); calculateVd(); });
  vdForm.addEventListener('input', function (event) {
    if (event.target.name === 'eng-vd-mode') syncVdMode();
    calculateVd();
  });
  byId('eng-vd-reset').addEventListener('click', function () {
    vdForm.reset();
    byId('eng-supply').value = '12';
    byId('eng-power').value = '46';
    byId('eng-current').value = '3.833';
    byId('eng-length').value = '5';
    byId('eng-area').value = '2.5';
    byId('eng-material').value = 'copper';
    byId('eng-temp').value = '20';
    syncVdMode();
    calculateVd();
  });
  syncPhotoMode();
  syncVdMode();
  calculatePhoto();
  calculateVd();
})();
