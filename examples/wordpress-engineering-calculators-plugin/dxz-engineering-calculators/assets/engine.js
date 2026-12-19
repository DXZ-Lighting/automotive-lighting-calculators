/**
 * DXZCalc - DXZ Lighting embedded calculator engine, version 1.1.0.
 *
 * Dependency-free UMD build for third-party embedding:
 *   Browser  : <script src="engine.js"></script> then window.DXZCalc (also globalThis.DXZCalc)
 *   Node CJS : const DXZCalc = require('./engine.js')
 *   AMD      : define([], function () { return DXZCalc; })
 * No network requests, no DOM access, no dynamic code execution, no dependencies.
 * Every exported function is pure: its result depends only on its arguments.
 * src/calculators.py mirrors these calculations for Python users.
 *
 * WHAT THIS ENGINE IS
 *   First-order DC / low-frequency estimates built only from the nominal values
 *   supplied by the caller. Inputs and outputs are SI units unless a name says
 *   otherwise (W, V, A, ohm, m, mm2, cd, lx, lm, degrees). Angles are in degrees.
 *
 * WHAT IT DOES NOT MODEL
 *   - Wiring: voltageDrop/resistivityAtTemperature cover only the resistive drop
 *     of the described two-wire DC loop using a linear temperature coefficient
 *     (alpha) for copper or aluminium. Conductor ampacity, fusing, insulation
 *     temperature rating, connector and crimp resistance, AC impedance and any
 *     regulatory voltage-drop compliance are NOT assessed or decided here.
 *   - Power: ampDraw and the other current helpers apply the constant-power
 *     assumption I = P / V to a stated nominal input power. They do not model
 *     inrush current, constant-current driver behaviour, driver efficiency,
 *     power factor, cable loss, or temperature derating of the lamp. The only
 *     temperature term anywhere in this engine is the copper/aluminium
 *     resistivity alpha inside voltageDrop/resistivityAtTemperature.
 *   - Photometry: luxAtDistance, distanceForLux and luxToIntensity assume
 *     free-space inverse-square propagation from a point source onto a flat
 *     perpendicular or angled plane, with no atmospheric, reflection, glare or
 *     optical loss. They are formula estimates, not product specifications.
 *   - Beam: beamAngleFromWidth, widthFromBeamAngle and beamSpread treat the
 *     beam as a symmetric point-source cone. Beam spread is the FULL included
 *     angle recovered from a centred width at a given range; the illuminated
 *     area is circular-cone geometry, not a measured beam pattern. A real
 *     luminaire needs goniophotometric data. averageCandelaFromLumens is a
 *     uniform-cone ESTIMATE only and must never be presented as a measured
 *     intensity or used to turn lumens into a beam angle.
 *   - Excavator lighting: excavatorLighting is a first-order scoping estimate
 *     of how many identical work lights and how much nominal DC load a machine
 *     might carry. It is NOT a lighting design, layout, uniformity study or
 *     compliance assessment; read its assumptions and warnings arrays.
 *
 * None of these results is a product claim, a statement of suitability for an
 * installation, or a substitute for measured data and a qualified review.
 */

(function (root, factory) {
  'use strict';
  if (typeof module === 'object' && module && typeof module.exports === 'object') {
    module.exports = factory();
  } else if (typeof define === 'function' && define.amd) {
    define([], factory);
  } else {
    var api = factory();
    root.DXZCalc = api;
    if (typeof window !== 'undefined' && window && window !== root) {
      window.DXZCalc = api;
    }
  }
})(typeof globalThis !== 'undefined' ? globalThis : typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var VERSION = '1.1.0';
  var DEG_TO_RAD = Math.PI / 180;

  function toRadians(degrees) {
    return degrees * DEG_TO_RAD;
  }

  function finite(value, name) {
    if (typeof value !== 'number' || !Number.isFinite(value)) {
      throw new RangeError(name + ' must be a finite number');
    }
    return value;
  }

  function positive(value, name) {
    if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0) {
      throw new RangeError(name + ' must be a finite positive number');
    }
    return value;
  }

  function nonNegative(value, name) {
    if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) {
      throw new RangeError(name + ' must be a finite non-negative number');
    }
    return value;
  }

  // An input counts as supplied only when it is neither undefined nor null;
  // for the metre/per-unit aliases the British spelling is honoured when the
  // American one is absent.
  function isGiven(value) {
    return value !== undefined && value !== null;
  }

  function powerPerMetreInput(options) {
    if (options.powerPerMeterW !== undefined && options.powerPerMetreW !== undefined) {
      throw new TypeError('Provide only one of powerPerMeterW or powerPerMetreW');
    }
    var value = options.powerPerMeterW !== undefined ? options.powerPerMeterW : options.powerPerMetreW;
    if (value === null) {
      throw new TypeError('powerPerMeterW must be a number (W/m), not null');
    }
    return value;
  }

  /* ------------------------------------------------------------------ *
   * Photometry: inverse-square illuminance, candela, lux and distance. *
   * ------------------------------------------------------------------ */

  /**
   * Illuminance on a flat plane from a point source: E = I * cos(incidence) / d^2.
   *
   * @param {number} intensityCd  Luminous intensity at the target, in candela (> 0).
   * @param {number} distanceM    Straight-line distance from source to point, in metres (> 0).
   * @param {number} [incidenceDeg=0]  Angle between the beam axis and the plane normal,
   *   in degrees, in [0, 90). 0 = perpendicular plane, 60 = 60 degrees off normal.
   * @returns {number} Illuminance in lux.
   * @throws {RangeError} For non-finite or non-positive intensity/distance, or incidence outside [0, 90).
   *
   * Assumptions: free-space inverse-square law, point source, flat receiving plane,
   * no atmospheric or optical loss. Stricter than the legacy src/photometry.js helper:
   * incidence >= 90 is rejected here, matching the Python reference.
   *
   * @example DXZCalc.photometry.luxAtDistance(632275.44, 10) // 6322.7544 lx
   * @example DXZCalc.photometry.luxAtDistance(1000, 10, 60)  // 5 lx
   */
  function luxAtDistance(intensityCd, distanceM, incidenceDeg) {
    var angle = incidenceDeg === undefined ? 0 : incidenceDeg;
    var intensity = positive(intensityCd, 'intensityCd');
    var distance = positive(distanceM, 'distanceM');
    angle = nonNegative(angle, 'incidenceDeg');
    if (angle >= 90) throw new RangeError('incidenceDeg must be in [0, 90)');
    return (intensity * Math.cos(toRadians(angle))) / (distance * distance);
  }

  /**
   * Throw distance that reaches a target illuminance: d = sqrt(I * cos(incidence) / E).
   *
   * @param {number} intensityCd  Luminous intensity at the target, in candela (> 0).
   * @param {number} targetLux    Target illuminance on the plane, in lux (> 0).
   * @param {number} [incidenceDeg=0]  Incidence angle in degrees, in [0, 90).
   * @returns {number} Distance in metres.
   * @throws {RangeError} For invalid inputs or incidence outside [0, 90).
   *
   * Assumptions: free-space inverse-square law, point source, flat plane, no
   * atmospheric or optical loss. At incidence >= 90 the cosine is zero and no
   * finite distance can reach a positive target, so such angles are rejected.
   *
   * @example DXZCalc.photometry.distanceForLux(12000, 5) // 48.9898 m
   */
  function distanceForLux(intensityCd, targetLux, incidenceDeg) {
    var angle = incidenceDeg === undefined ? 0 : incidenceDeg;
    var intensity = positive(intensityCd, 'intensityCd');
    var target = positive(targetLux, 'targetLux');
    angle = nonNegative(angle, 'incidenceDeg');
    if (angle >= 90) throw new RangeError('incidenceDeg must be in [0, 90)');
    return Math.sqrt((intensity * Math.cos(toRadians(angle))) / target);
  }

  /**
   * Inverse of luxAtDistance: luminous intensity needed for a lux level at a distance.
   * I = E * d^2 / cos(incidence).
   *
   * @param {number} lux          Illuminance on the plane, in lux (> 0).
   * @param {number} distanceM    Distance from the source to the point, in metres (> 0).
   * @param {number} [incidenceDeg=0]  Incidence angle in degrees, in [0, 90).
   * @returns {number} Required luminous intensity in candela.
   * @throws {RangeError} For invalid inputs or incidence outside [0, 90).
   *
   * Assumptions: the same free-space point-source inverse-square model as
   * luxAtDistance. The result is the intensity that must be directed at the
   * point; it is not a lamp's rated peak or average intensity.
   *
   * @example DXZCalc.photometry.luxToIntensity(50, 4) // 800 cd
   * @example DXZCalc.photometry.luxToIntensity(5, 10, 60) // 1000 cd
   */
  function luxToIntensity(lux, distanceM, incidenceDeg) {
    var angle = incidenceDeg === undefined ? 0 : incidenceDeg;
    var illuminance = positive(lux, 'lux');
    var distance = positive(distanceM, 'distanceM');
    angle = nonNegative(angle, 'incidenceDeg');
    if (angle >= 90) throw new RangeError('incidenceDeg must be in [0, 90)');
    return (illuminance * distance * distance) / Math.cos(toRadians(angle));
  }

  /**
   * Uniform-cone ESTIMATE of mean luminous intensity from total lamp flux.
   * I_avg = lumens / solidAngle, solidAngle = 2*pi*(1 - cos(beamAngle/2)).
   *
   * @param {number} lumens        Total luminous flux in the beam, in lumens (> 0).
   * @param {number} beamAngleDeg  FULL included beam angle in degrees, in (0, 180).
   * @returns {number} Estimated average intensity in candela.
   * @throws {RangeError} For non-positive/NaN inputs or beam angle >= 180.
   *
   * This is an estimate only. It assumes the flux is spread uniformly over a
   * symmetric cone of the stated full angle. Real fixtures are not uniform and
   * lumens alone cannot determine a beam angle or an intensity distribution.
   * Never present this value as a measured intensity or as a product claim.
   *
   * @example DXZCalc.photometry.averageCandelaFromLumens(10000, 60) // ~11879.49 cd (estimate)
   */
  function averageCandelaFromLumens(lumens, beamAngleDeg) {
    var flux = positive(lumens, 'lumens');
    var angle = positive(beamAngleDeg, 'beamAngleDeg');
    if (angle >= 180) throw new RangeError('beamAngleDeg must be below 180');
    var solidAngle = 2 * Math.PI * (1 - Math.cos(toRadians(angle / 2)));
    return flux / solidAngle;
  }

  /* ------------------------------------------------------------------ *
   * Beam geometry: full included angle, width, circular-cone spread.   *
   * ------------------------------------------------------------------ */

  /**
   * Full included beam angle from a centred beam width at a range:
   * theta = 2 * atan(width / (2 * distance)).
   *
   * @param {number} distanceM  Distance from the lamp to the measured width, in metres (> 0).
   * @param {number} widthM     Full width of the beam at that distance, in metres (> 0).
   * @returns {number} Full included beam angle in degrees.
   * @throws {RangeError} For non-positive or non-finite inputs.
   *
   * Assumption: a symmetric cone whose axis is centred on the width. The result
   * is a full included angle (not a half angle). A real beam profile may not be
   * symmetric and its edge is a convention, not a sharp boundary.
   *
   * @example DXZCalc.beam.beamAngleFromWidth(10, 2) // 11.4212 degrees
   * @example DXZCalc.beam.beamAngleFromWidth(10, 10) // 53.1301 degrees
   */
  function beamAngleFromWidth(distanceM, widthM) {
    var distance = positive(distanceM, 'distanceM');
    var width = positive(widthM, 'widthM');
    return 2 * Math.atan(width / (2 * distance)) * (180 / Math.PI);
  }

  /**
   * Full beam width at a distance for a symmetric cone of a full included angle:
   * width = 2 * distance * tan(beamAngle / 2).
   *
   * @param {number} distanceM     Distance from the lamp, in metres (> 0).
   * @param {number} beamAngleDeg  FULL included beam angle in degrees, in (0, 180).
   * @returns {number} Full beam width (diameter) at that distance, in metres.
   * @throws {RangeError} For non-positive/NaN inputs or beam angle >= 180.
   *
   * Assumption: symmetric point-source cone measured perpendicular to the beam
   * axis at the stated distance. It is a geometric width, not a measured
   * photometric boundary.
   *
   * @example DXZCalc.beam.widthFromBeamAngle(10, 60) // 11.547 m
   */
  function widthFromBeamAngle(distanceM, beamAngleDeg) {
    var distance = positive(distanceM, 'distanceM');
    var angle = positive(beamAngleDeg, 'beamAngleDeg');
    if (angle >= 180) throw new RangeError('beamAngleDeg must be below 180');
    return 2 * distance * Math.tan(toRadians(angle / 2));
  }

  /**
   * Beam spread geometry for a symmetric round cone at a given distance: full
   * included angle, beam width (diameter), radius (half width), the area of the
   * circular cross-section, and the cone's solid angle.
   *
   * @param {number} distanceM     Distance from the lamp, in metres (> 0).
   * @param {number} beamAngleDeg  FULL included beam angle in degrees, in (0, 180).
   * @returns {{distanceM: number, beamAngleDeg: number, widthM: number, radiusM: number,
   *   areaM2: number, solidAngleSr: number}} All lengths in metres, area in m2,
   *   solid angle in steradians.
   * @throws {RangeError} For non-positive/NaN inputs or beam angle >= 180.
   *
   * Geometry estimate only: a symmetric, sharp-edged cone from a point source.
   * widthM is the diameter at `distanceM` perpendicular to the beam axis; radiusM
   * is half of it; areaM2 = pi * radiusM^2 is the area of that flat circular
   * cross-section; solidAngleSr = 2*pi*(1 - cos(beamAngle/2)). This is not an
   * ellipse on a tilted ground plane, not a photometric beam profile, and not a
   * lighting-design coverage result. (beamGeometry is an alias.)
   *
   * @example DXZCalc.beam.beamSpread(10, 60)
   * // { distanceM: 10, beamAngleDeg: 60, widthM: 11.547005383792515,
   * //   radiusM: 5.773502691896258, areaM2: 104.71975511965975, solidAngleSr: 0.8417872144769325 }
   */
  function beamSpread(distanceM, beamAngleDeg) {
    var distance = positive(distanceM, 'distanceM');
    var angle = positive(beamAngleDeg, 'beamAngleDeg');
    if (angle >= 180) throw new RangeError('beamAngleDeg must be below 180');
    var half = toRadians(angle / 2);
    var radiusM = distance * Math.tan(half);
    var widthM = 2 * radiusM;
    var areaM2 = Math.PI * radiusM * radiusM;
    var solidAngleSr = 2 * Math.PI * (1 - Math.cos(half));
    return {
      distanceM: distance,
      beamAngleDeg: angle,
      widthM: widthM,
      radiusM: radiusM,
      areaM2: areaM2,
      solidAngleSr: solidAngleSr,
    };
  }

  /* ------------------------------------------------------------------ *
   * Electrical: DC voltage drop and nominal DC power/current helpers.  *
   * ------------------------------------------------------------------ */

  var MATERIAL_RESISTIVITY_20C = Object.freeze({
    copper: 0.01724,
    aluminium: 0.02826,
  });

  var TEMPERATURE_COEFFICIENT = Object.freeze({
    copper: 0.00393,
    aluminium: 0.00403,
  });

  /**
   * Linear temperature correction of conductor resistivity:
   * rho(T) = rho(20 C) * (1 + alpha * (T - 20)).
   *
   * @param {string} [material='copper']  'copper' or 'aluminium' (case-insensitive).
   * @param {number} [temperatureC=20]    Conductor temperature in degrees Celsius (finite).
   * @returns {number} Resistivity in ohm*mm2/m.
   * @throws {RangeError} For an unsupported material or a non-finite temperature.
   *
   * Constants: copper rho20 = 0.01724 ohm*mm2/m, alpha = 0.00393 /C;
   * aluminium rho20 = 0.02826 ohm*mm2/m, alpha = 0.00403 /C. This linear
   * approximation is no substitution for conductor data at extreme temperatures.
   *
   * @example DXZCalc.electrical.resistivityAtTemperature('copper', 60) // 0.019950128
   */
  function resistivityAtTemperature(material, temperatureC) {
    if (material === undefined) material = 'copper';
    if (temperatureC === undefined) temperatureC = 20;
    var key = String(material).toLowerCase();
    if (!Object.prototype.hasOwnProperty.call(MATERIAL_RESISTIVITY_20C, key)) {
      throw new RangeError('Unsupported material: ' + material);
    }
    var base = MATERIAL_RESISTIVITY_20C[key];
    var alpha = TEMPERATURE_COEFFICIENT[key];
    return base * (1 + alpha * (finite(temperatureC, 'temperatureC') - 20));
  }

  /**
   * Resistive voltage drop for one two-wire DC loop (same behaviour and return
   * keys as the existing src/voltage_drop.js voltageDrop).
   *
   * @param {object} options
   * @param {number} options.voltage        Supply voltage in V (> 0).
   * @param {number} [options.powerW]       Load power in W (> 0). Used when currentA is absent.
   * @param {number} [options.currentA]     Load current in A (> 0). Takes precedence over powerW.
   * @param {number} options.oneWayLengthM  One-way run length in m (> 0).
   * @param {number} options.areaMm2        Conductor cross-section in mm2 (> 0).
   * @param {string} [options.material='copper']   'copper' or 'aluminium'.
   * @param {number} [options.temperatureC=20]     Conductor temperature in C.
   * @param {number} [options.conductorPairs=1]    Number of parallel conductor pairs (> 0).
   * @returns {{currentA: number, resistivityOhmMm2PerM: number, totalConductorLengthM: number,
   *   resistanceOhm: number, voltageDropV: number, voltageDropPercent: number,
   *   wirePowerLossW: number, receivingVoltageV: number}}
   * @throws {RangeError} For non-finite or non-positive numeric inputs or an unsupported material.
   * @throws {TypeError} When neither powerW nor currentA is provided.
   *
   * Model: I = powerW / voltage (constant-power nominal input current) or the
   * supplied currentA; R = rho(T) * (2 * oneWayLengthM * conductorPairs) / areaMm2;
   * Vdrop = I * R; Vdrop% = 100 * Vdrop / voltage; wire loss = I^2 * R;
   * receiving voltage = voltage - Vdrop. The loop is assumed to be two wires of
   * equal length and cross-section. Conductor ampacity, fusing, insulation
   * rating, connectors, AC effects and any voltage-drop compliance limit are
   * NOT checked. A negative receivingVoltageV means the model has been pushed
   * beyond a sensible operating point.
   *
   * @example DXZCalc.electrical.voltageDrop({ voltage: 12, powerW: 46, oneWayLengthM: 5, areaMm2: 2.5 })
   * // voltageDropV 0.2643467, voltageDropPercent 2.202889, receivingVoltageV 11.735653
   */
  function voltageDrop(options) {
    if (options === null || typeof options !== 'object' || Array.isArray(options)) {
      throw new TypeError('voltageDrop expects an options object');
    }
    var supply = positive(options.voltage, 'voltage');
    var powerW = options.powerW;
    var currentA = options.currentA;
    var oneWayLengthM = options.oneWayLengthM;
    var areaMm2 = options.areaMm2;
    var material = options.material === undefined ? 'copper' : options.material;
    var temperatureC = options.temperatureC === undefined ? 20 : options.temperatureC;
    var conductorPairs = options.conductorPairs === undefined ? 1 : options.conductorPairs;

    var length = positive(oneWayLengthM, 'oneWayLengthM');
    var area = positive(areaMm2, 'areaMm2');
    var pairs = positive(conductorPairs, 'conductorPairs');
    var current;
    // undefined means "not supplied" and falls through to the alternative;
    // any other value, including null, is validated as a number and therefore
    // rejected with RangeError when it is not a finite positive number.
    var suppliedCurrentA = currentA !== undefined;
    var suppliedPowerW = powerW !== undefined;

    if (suppliedCurrentA) {
      current = positive(currentA, 'currentA');
    } else if (suppliedPowerW) {
      current = positive(powerW, 'powerW') / supply;
    } else {
      throw new TypeError('Provide either powerW or currentA');
    }

    var resistivity = resistivityAtTemperature(material, temperatureC);
    var totalLength = 2 * length * pairs;
    var resistance = (resistivity * totalLength) / area;
    var drop = current * resistance;
    var percent = (100 * drop) / supply;
    var wirePowerLoss = current * current * resistance;

    return {
      currentA: current,
      resistivityOhmMm2PerM: resistivity,
      totalConductorLengthM: totalLength,
      resistanceOhm: resistance,
      voltageDropV: drop,
      voltageDropPercent: percent,
      wirePowerLossW: wirePowerLoss,
      receivingVoltageV: supply - drop,
    };
  }

  /**
   * Minimum conductor cross-section that keeps the modelled drop at or below a
   * percentage limit (same behaviour as src/voltage_drop.js minimumAreaForDrop).
   *
   * @param {object} options
   * @param {number} options.voltage        Supply voltage in V (> 0).
   * @param {number} [options.powerW]       Load power in W (> 0).
   * @param {number} [options.currentA]     Load current in A (> 0); takes precedence over powerW.
   * @param {number} options.oneWayLengthM  One-way run length in m (> 0).
   * @param {number} options.maxDropPercent Allowed drop as a percentage of supply (> 0).
   * @param {string} [options.material='copper']   'copper' or 'aluminium'.
   * @param {number} [options.temperatureC=20]     Conductor temperature in C.
   * @param {number} [options.conductorPairs=1]    Parallel conductor pairs (> 0).
   * @returns {number} Minimum area in mm2 (A = I * rho * L_total / (maxDrop% / 100 * V)).
   * @throws {RangeError} For invalid numeric inputs or an unsupported material.
   * @throws {TypeError} When neither powerW nor currentA is provided.
   *
   * This only inverts the resistive-drop formula; it is not a cable selection
   * tool and does not check ampacity, fusing, insulation or standard sizes.
   * Always round a practical conductor up and verify it against the relevant
   * installation rules.
   *
   * @example DXZCalc.electrical.minimumAreaForDrop({ voltage: 12, powerW: 46, oneWayLengthM: 5, maxDropPercent: 2.5 }) // ~2.2029 mm2
   */
  function minimumAreaForDrop(options) {
    if (options === null || typeof options !== 'object' || Array.isArray(options)) {
      throw new TypeError('minimumAreaForDrop expects an options object');
    }
    var supply = positive(options.voltage, 'voltage');
    var powerW = options.powerW;
    var currentA = options.currentA;
    var oneWayLengthM = options.oneWayLengthM;
    var maxDropPercent = options.maxDropPercent;
    var material = options.material === undefined ? 'copper' : options.material;
    var temperatureC = options.temperatureC === undefined ? 20 : options.temperatureC;
    var conductorPairs = options.conductorPairs === undefined ? 1 : options.conductorPairs;

    var maxPercent = positive(maxDropPercent, 'maxDropPercent');
    var length = positive(oneWayLengthM, 'oneWayLengthM');
    var pairs = positive(conductorPairs, 'conductorPairs');
    var current;
    // Same convention as voltageDrop: undefined is "not supplied", null is a
    // supplied value that fails numeric validation with RangeError.
    var suppliedCurrentA = currentA !== undefined;
    var suppliedPowerW = powerW !== undefined;

    if (suppliedCurrentA) {
      current = positive(currentA, 'currentA');
    } else if (suppliedPowerW) {
      current = positive(powerW, 'powerW') / supply;
    } else {
      throw new TypeError('Provide either powerW or currentA');
    }

    var resistivity = resistivityAtTemperature(material, temperatureC);
    var totalLength = 2 * length * pairs;
    var maxDropV = (maxPercent / 100) * supply;
    return (current * resistivity * totalLength) / maxDropV;
  }

  /**
   * Nominal DC current draw and input power for a load: I = P / V.
   *
   * Call as ampDraw({ voltage, powerW }) or ampDraw(powerW, voltage).
   * Alternatively pass a linear resistance instead of power: ampDraw({ voltage, resistanceOhm }),
   * which computes I = V / R and P = V * I = V^2 / R. Exactly one of powerW and
   * resistanceOhm must be supplied in options form.
   *
   * @param {number|object} input  Power in W (> 0) when called positionally, or an options object.
   * @param {number} [maybeVoltage]  Supply voltage in V (> 0); required for the positional form.
   * @param {object} [options.voltage]        Supply voltage in V (> 0). Required in options form.
   * @param {number} [options.powerW]         Nominal load power in W (> 0).
   * @param {number} [options.resistanceOhm]  Linear resistance in ohm (> 0).
   * @returns {{voltage: number, powerW: number, currentA: number}}
   * @throws {RangeError} For non-finite or non-positive inputs, or when both or neither of
   *   powerW and resistanceOhm is provided in options form.
   *
   * Simple nominal relationship only: constant-power assumption for the power
   * path; no inrush, constant-current driver behaviour, driver efficiency,
   * power factor or temperature effect is modelled. The resistance path assumes
   * a linear, constant, purely resistive load and does not describe a regulated LED.
   * At 46 W: 3.8333 A at 12 V, 1.9167 A at 24 V, 0.9583 A at 48 V.
   *
   * @example DXZCalc.electrical.ampDraw(46, 12)                 // { voltage: 12, powerW: 46, currentA: 3.8333333333333335 }
   * @example DXZCalc.electrical.ampDraw({ voltage: 12, powerW: 46 })
   * @example DXZCalc.electrical.ampDraw({ voltage: 12, resistanceOhm: 6 }) // { voltage: 12, powerW: 24, currentA: 2 }
   */
  function ampDraw(input, maybeVoltage) {
    var voltage;
    var powerW;
    var resistanceOhm;
    var currentA;

    if (input !== null && typeof input === 'object') {
      voltage = positive(input.voltage, 'voltage');
      powerW = input.powerW;
      resistanceOhm = input.resistanceOhm;
      var hasPower = isGiven(powerW);
      var hasResistance = isGiven(resistanceOhm);
      if (hasPower && hasResistance) {
        throw new RangeError('Provide only one of powerW or resistanceOhm');
      }
      if (!hasPower && !hasResistance) {
        throw new RangeError('Provide one of powerW or resistanceOhm');
      }
      if (hasPower) {
        powerW = positive(powerW, 'powerW');
        currentA = powerW / voltage;
      } else {
        resistanceOhm = positive(resistanceOhm, 'resistanceOhm');
        currentA = voltage / resistanceOhm;
        powerW = voltage * currentA;
      }
    } else {
      powerW = positive(input, 'powerW');
      voltage = positive(maybeVoltage, 'voltage');
      currentA = powerW / voltage;
    }

    return { voltage: voltage, powerW: powerW, currentA: currentA };
  }

  /**
   * Current through a purely resistive DC load: I = V / R.
   *
   * @param {number} voltage       DC voltage across the resistance in V (> 0).
   * @param {number} resistanceOhm Resistance in ohm (> 0).
   * @returns {number} Current in amperes.
   * @throws {RangeError} For non-finite or non-positive inputs.
   *
   * Applies only to a linear resistance. It is not a model of an LED driver or
   * of a lamp whose current is regulated; the lamp's own V-I curve is required
   * for that. No temperature change of the resistance is modelled here.
   * resistanceCurrent is an alias.
   *
   * @example DXZCalc.electrical.currentFromResistance(12, 4) // 3 A
   */
  function currentFromResistance(voltage, resistanceOhm) {
    var v = positive(voltage, 'voltage');
    var r = positive(resistanceOhm, 'resistanceOhm');
    return v / r;
  }

  /**
   * Nominal DC power from current and voltage: P = I * V (watts from amps).
   *
   * @param {number} currentA  Nominal DC current in A (> 0).
   * @param {number} voltage   Nominal DC supply voltage in V (> 0).
   * @returns {number} Power in watts.
   * @throws {RangeError} For non-finite or non-positive inputs.
   *
   * Simple nominal relationship only; no efficiency, inrush or driver model.
   *
   * @example DXZCalc.electrical.wattsFromAmps(10, 24) // 240 W
   */
  function wattsFromAmps(currentA, voltage) {
    var current = positive(currentA, 'currentA');
    var v = positive(voltage, 'voltage');
    return current * v;
  }

  /* ------------------------------------------------------------------ *
   * Light bar power: nominal input power and current for bar loads.    *
   * ------------------------------------------------------------------ */

  function positiveInteger(value, name) {
    if (typeof value !== 'number' || !Number.isFinite(value) || value < 1 || Math.floor(value) !== value) {
      throw new RangeError(name + ' must be a positive integer');
    }
    return value;
  }

  var LIGHT_BAR_ASSUMPTIONS = Object.freeze([
    'Input power is the stated nominal DC input power of ONE bar: either powerPerMeterW multiplied by that bar\'s lengthM, or totalPowerW entered as the rated power of one bar. It is not a measured value.',
    'Identical bars are assumed, each drawing the same nominal power at the stated supply voltage. quantity multiplies the per-bar power: aggregate totalPowerW = powerPerBarW * quantity.',
    'powerPerMetreW = powerPerBarW / lengthM is the per-bar power density; it does not change with quantity. currentA = totalPowerW / voltage applies the constant-power nominal relationship I = P / V.',
  ]);

  var LIGHT_BAR_WARNINGS = Object.freeze([
    'Electrical input-power estimate only: nominal input power is not light output and no luminous efficacy, optical or power-conversion efficiency is modelled.',
    'Actual draw depends on the driver, supply voltage and temperature and may differ from the nominal figure; confirm it on the actual bar, driver and supply.',
    'Inrush current, constant-current driver behaviour, cable voltage drop, connector losses, fusing, conductor sizing and temperature derating are not modelled.',
  ]);

  /**
   * Estimate nominal DC input power and current for one or more identical light
   * bars from their rated electrical input power. This is a load estimate, not
   * light output and not a wiring or fuse selection tool.
   *
   * Exactly one power input must be given:
   *   - powerPerMeterW (W/m) : per-bar power = powerPerMeterW * lengthM
   *   - totalPowerW (W)      : the nominal rated power of ONE bar
   * In both cases the per-bar power is multiplied by quantity for the aggregate
   * totalPowerW, and powerPerMetreW = powerPerBarW / lengthM.
   *
   * @param {object} options
   * @param {number} options.lengthM       Length of ONE bar in m (> 0).
   * @param {number} options.voltage       Nominal DC supply voltage in V (> 0).
   * @param {number} [options.powerPerMeterW]  Rated input power per metre of one bar in W/m (> 0).
   * @param {number} [options.totalPowerW]     Rated input power of ONE bar in W (> 0).
   * @param {number} [options.quantity=1]      Number of identical bars, a positive integer.
   * @returns {{lengthM: number, quantity: number, voltage: number, powerPerBarW: number,
   *   powerPerMetreW: number, totalPowerW: number, currentA: number,
   *   assumptions: string[], warnings: string[]}}
   *   totalPowerW is the aggregate of all `quantity` bars; powerPerBarW is for one bar.
   * @throws {TypeError} When options is not an object, or zero or both of powerPerMeterW and totalPowerW are given.
   * @throws {RangeError} For non-finite, non-positive, or non-integer (quantity) values.
   *
   * Model: powerPerBarW = powerPerMeterW * lengthM (or the stated totalPowerW);
   * totalPowerW = powerPerBarW * quantity; currentA = totalPowerW / voltage.
   * The figures are stated nominal input power: light output, efficiency, driver
   * losses, inrush, constant-current behaviour, cable voltage drop, fusing and
   * temperature derating are NOT modelled. Measured draw will differ; confirm it
   * on the actual bar, driver and supply voltage.
   *
   * @example DXZCalc.lightBar.lightBarPower({ lengthM: 5, voltage: 12, powerPerMeterW: 20 })
   * // powerPerBarW 100, powerPerMetreW 20, totalPowerW 100, currentA 8.333333333333334
   * @example DXZCalc.lightBar.lightBarPower({ lengthM: 5, voltage: 12, powerPerMeterW: 20, quantity: 2 })
   * // powerPerBarW 100, powerPerMetreW 20, totalPowerW 200, currentA 16.666666666666668
   * @example DXZCalc.lightBar.lightBarPower({ lengthM: 5, voltage: 24, totalPowerW: 100, quantity: 3 })
   * // powerPerBarW 100, powerPerMetreW 20, totalPowerW 300, currentA 12.5
   */
  function lightBarPower(options) {
    if (options === null || typeof options !== 'object' || Array.isArray(options)) {
      throw new TypeError('lightBarPower expects an options object');
    }

    var lengthM = positive(options.lengthM, 'lengthM');
    var voltage = positive(options.voltage, 'voltage');
    var quantity = options.quantity === undefined ? 1 : positiveInteger(options.quantity, 'quantity');
    var hasPerMeter = isGiven(options.powerPerMeterW) || isGiven(options.powerPerMetreW);
    var hasPerBar = isGiven(options.totalPowerW);
    if (hasPerMeter && hasPerBar) {
      throw new TypeError('Provide only one of powerPerMeterW or totalPowerW');
    }
    if (!hasPerMeter && !hasPerBar) {
      throw new TypeError('Provide one of powerPerMeterW or totalPowerW');
    }

    var powerPerBarW;
    if (hasPerMeter) {
      powerPerBarW = positive(powerPerMetreInput(options), 'powerPerMeterW') * lengthM;
    } else {
      powerPerBarW = positive(options.totalPowerW, 'totalPowerW (rated power of ONE bar)');
    }
    var powerPerMetreW = powerPerBarW / lengthM;
    var aggregateTotalPowerW = powerPerBarW * quantity;

    return {
      lengthM: lengthM,
      quantity: quantity,
      voltage: voltage,
      powerPerBarW: powerPerBarW,
      powerPerMetreW: powerPerMetreW,
      totalPowerW: aggregateTotalPowerW,
      currentA: aggregateTotalPowerW / voltage,
      assumptions: LIGHT_BAR_ASSUMPTIONS.slice(),
      warnings: LIGHT_BAR_WARNINGS.slice(),
    };
  }

  /* ------------------------------------------------------------------ *
   * Excavator work lighting: first-order utilisation-factor lamp count. *
   * ------------------------------------------------------------------ */

  function ceilCount(value) {
    // Snap a near-integer quotient to that integer so an exact-arithmetic
    // boundary (e.g. 200 m2 * 210 lx / 0.7 = 60,000 lm) does not spill to the
    // next lamp through binary floating-point rounding.
    var nearest = Math.round(value);
    if (nearest >= 1 && Math.abs(value - nearest) <= 1e-9 * nearest) return nearest;
    return Math.max(1, Math.ceil(value));
  }

  var EXCAVATOR_ASSUMPTIONS = Object.freeze([
    'Lumen method: requiredLumens = areaM2 * targetLux / utilizationFactor; lampsRequired = max(1, ceil(requiredLumens / lampLumens)); installedLumens = lampsRequired * lampLumens; totalPowerW = lampsRequired * lampDrawW; currentA = totalPowerW / voltage.',
    'The utilization factor is a user-supplied allowance for light that does not reach or is not usable on the working plane (spill, overlap, mounting and maintenance losses). The default 0.7 is an illustrative starting value, not a measured coefficient.',
    'Identical lamps are assumed to be uniformly distributed over the area and aimed perpendicular to the working plane so that their flux overlaps to cover the whole area.',
    'Electrical load uses each lamp\'s nominal DC input power at the stated supply voltage and the constant-power relationship I = P / V.',
    'The circular coverage footprint is the geometric cross-section of a symmetric point-source cone: coverageRadiusM = mountingHeightM * tan(beamAngleDeg / 2), coverageDiameterM = 2 * coverageRadiusM, coverageAreaM2 = pi * coverageRadiusM^2.',
    'averageCandelaCd is the uniform-cone estimate lampLumens / (2*pi*(1 - cos(beamAngleDeg / 2))); estimatedAxisLuxLx = averageCandelaCd / mountingHeightM^2 assumes the beam axis is vertical. These coverage and axis-illuminance values are optional diagnostics only and are NOT used to compute lampsRequired.',
  ]);

  var EXCAVATOR_WARNINGS = Object.freeze([
    'Scoping estimate only: this is not a lighting design, a layout, a uniformity study or a compliance assessment.',
    'Ignores glare, obstructions (boom, bucket, machine structure), shadows, dust, lens and reflector losses, lamp ageing, mounting loss and thermal derating.',
    'The utilization factor is a user-editable allowance that drives the lamp count directly: raising it reduces the number of lamps. It is not derived from photometric data or on-site measurements.',
    'The coverage diameter, coverage area, average candela and axis illuminance are model diagnostics that assume a symmetric point-source cone with uniform flux and the lamp directly above the point. They are not a real beam pattern or an arrangement that tiles the rectangular area, and they do not change the lamp count.',
    'Electrical load uses nominal lamp input power and I = P / V (constant-power assumption): driver efficiency, constant-current regulation, inrush, cable voltage drop, fusing and temperature effects on the lamp are not modelled.',
    'Confirm the lamp selection with photometric data, a lighting designer or on-site measurement before ordering or installing.',
  ]);

  /**
   * Excavator / machine work-light scoping estimate: how many identical lamps
   * and how much nominal DC load a rectangular working area might need, using
   * an allowed simpler first-order utilisation-factor lumen method.
   *
   * This is a deterministic, first-order estimate. It is NOT a lighting design,
   * a layout, a uniformity calculation or a compliance assessment; read the
   * returned `assumptions` and `warnings` arrays before using a number.
   *
   * MODEL (lamp count is driven only by the lumen method):
   *   areaM2         = areaLengthM * areaWidthM
   *   requiredLumens = areaM2 * targetLux / utilizationFactor
   *   lampsRequired  = max(1, ceil(requiredLumens / lampLumens))
   *   installedLumens = lampsRequired * lampLumens
   *   totalPowerW    = lampsRequired * lampDrawW
   *   currentA       = totalPowerW / voltage
   *
   * OPTIONAL DIAGNOSTICS (supply both beamAngleDeg and mountingHeightM, or neither;
   * none of these values is used in lampsRequired):
   *   coverageRadiusM     = mountingHeightM * tan(beamAngleDeg / 2)
   *   coverageDiameterM   = 2 * coverageRadiusM
   *   coverageAreaM2      = pi * coverageRadiusM^2
   *   averageCandelaCd    = lampLumens / (2*pi*(1 - cos(beamAngleDeg / 2)))   [uniform-cone estimate]
   *   estimatedAxisLuxLx  = averageCandelaCd / mountingHeightM^2
   *
   * The diagnostics describe a symmetric point-source cone directly below the
   * lamp. They do not describe a real beam profile, a layout or the uniformity
   * of the installed light, and the coverage area is not compared with the
   * working area.
   *
   * @param {object} options
   * @param {number} options.targetLux       Target average illuminance on the working plane in lx (> 0).
   * @param {number} options.areaLengthM     Working area length in m (> 0).
   * @param {number} options.areaWidthM      Working area width in m (> 0).
   * @param {number} options.lampLumens      Nominal luminous flux of ONE lamp in lm (> 0).
   * @param {number} options.lampDrawW       Nominal DC input power of ONE lamp in W (> 0).
   * @param {number} options.voltage         Nominal DC supply voltage in V (> 0).
   * @param {number} [options.utilizationFactor=0.7]  Usable-flux allowance in (0, 1].
   * @param {number} [options.beamAngleDeg]  Nominal FULL included beam angle in degrees, in (0, 180).
   *   Optional diagnostic; mountingHeightM must be supplied with it.
   * @param {number} [options.mountingHeightM]  Vertical height of the lamp above the working plane
   *   in m (> 0). Optional diagnostic; beamAngleDeg must be supplied with it.
   * @returns {object} {
   *   targetLux, areaM2, utilizationFactor, lampLumens, requiredLumens, lampsRequired,
   *   installedLumens, lampDrawW, totalPowerW, voltage, currentA,
   *   beamAngleDeg, mountingHeightM, coverageDiameterM, coverageRadiusM, coverageAreaM2,
   *   averageCandelaCd, estimatedAxisLuxLx, assumptions (string[]), warnings (string[])
   * }. The seven optional diagnostic fields are null when beamAngleDeg and mountingHeightM
   * are omitted; no numeric field is NaN.
   * @throws {TypeError} When options is not an object.
   * @throws {RangeError} For non-finite, non-positive or out-of-range numeric inputs,
   *   or when only one of beamAngleDeg and mountingHeightM is supplied.
   *
   * @example DXZCalc.excavator.excavatorLighting({
   *   targetLux: 100, areaLengthM: 20, areaWidthM: 10,
   *   lampLumens: 10000, lampDrawW: 50, voltage: 24,
   *   utilizationFactor: 0.7, beamAngleDeg: 60, mountingHeightM: 6,
   * })
   * // requiredLumens 28571.4286, lampsRequired 3, installedLumens 30000,
   * // totalPowerW 150, currentA 6.25, coverageDiameterM 6.928203,
   * // coverageRadiusM 3.464102, coverageAreaM2 37.699112,
   * // averageCandelaCd 11879.4867, estimatedAxisLuxLx 329.9857
   */
  function excavatorLighting(options) {
    if (options === null || typeof options !== 'object' || Array.isArray(options)) {
      throw new TypeError('excavatorLighting expects an options object');
    }

    var targetLux = positive(options.targetLux, 'targetLux');
    var areaLengthM = positive(options.areaLengthM, 'areaLengthM');
    var areaWidthM = positive(options.areaWidthM, 'areaWidthM');
    var lampLumens = positive(options.lampLumens, 'lampLumens');
    var lampDrawW = positive(options.lampDrawW, 'lampDrawW');
    var voltage = positive(options.voltage, 'voltage');
    var utilizationFactor = options.utilizationFactor === undefined ? 0.7 : positive(options.utilizationFactor, 'utilizationFactor');
    if (utilizationFactor > 1) throw new RangeError('utilizationFactor must be in (0, 1]');

    var hasBeam = isGiven(options.beamAngleDeg);
    var hasHeight = isGiven(options.mountingHeightM);
    if (hasBeam !== hasHeight) {
      throw new RangeError('Provide both beamAngleDeg and mountingHeightM, or neither');
    }

    var beamAngleDeg = null;
    var mountingHeightM = null;
    var coverageDiameterM = null;
    var coverageRadiusM = null;
    var coverageAreaM2 = null;
    var averageCandelaCd = null;
    var estimatedAxisLuxLx = null;

    if (hasBeam) {
      beamAngleDeg = positive(options.beamAngleDeg, 'beamAngleDeg');
      if (beamAngleDeg >= 180) throw new RangeError('beamAngleDeg must be below 180');
      mountingHeightM = positive(options.mountingHeightM, 'mountingHeightM');
      coverageRadiusM = mountingHeightM * Math.tan(toRadians(beamAngleDeg / 2));
      coverageDiameterM = 2 * coverageRadiusM;
      coverageAreaM2 = Math.PI * coverageRadiusM * coverageRadiusM;
      averageCandelaCd = averageCandelaFromLumens(lampLumens, beamAngleDeg);
      estimatedAxisLuxLx = averageCandelaCd / (mountingHeightM * mountingHeightM);
    }

    var areaM2 = areaLengthM * areaWidthM;
    var requiredLumens = (areaM2 * targetLux) / utilizationFactor;
    var lampsRequired = ceilCount(requiredLumens / lampLumens);
    var installedLumens = lampsRequired * lampLumens;
    var totalPowerW = lampsRequired * lampDrawW;
    var currentA = totalPowerW / voltage;

    return {
      targetLux: targetLux,
      areaM2: areaM2,
      utilizationFactor: utilizationFactor,
      lampLumens: lampLumens,
      requiredLumens: requiredLumens,
      lampsRequired: lampsRequired,
      installedLumens: installedLumens,
      lampDrawW: lampDrawW,
      totalPowerW: totalPowerW,
      voltage: voltage,
      currentA: currentA,
      beamAngleDeg: beamAngleDeg,
      mountingHeightM: mountingHeightM,
      coverageDiameterM: coverageDiameterM,
      coverageRadiusM: coverageRadiusM,
      coverageAreaM2: coverageAreaM2,
      averageCandelaCd: averageCandelaCd,
      estimatedAxisLuxLx: estimatedAxisLuxLx,
      assumptions: EXCAVATOR_ASSUMPTIONS.slice(),
      warnings: EXCAVATOR_WARNINGS.slice(),
    };
  }

  /* ------------------------------------------------------------------ *
   * Public API: namespaces plus the same functions as flat aliases.    *
   * ------------------------------------------------------------------ */

  var photometry = Object.freeze({
    luxAtDistance: luxAtDistance,
    distanceForLux: distanceForLux,
    luxToIntensity: luxToIntensity,
    averageCandelaFromLumens: averageCandelaFromLumens,
  });

  var beam = Object.freeze({
    beamAngleFromWidth: beamAngleFromWidth,
    widthFromBeamAngle: widthFromBeamAngle,
    beamSpread: beamSpread,
    beamGeometry: beamSpread,
    averageCandelaFromLumens: averageCandelaFromLumens,
  });

  var electrical = Object.freeze({
    ampDraw: ampDraw,
    currentFromResistance: currentFromResistance,
    resistanceCurrent: currentFromResistance,
    wattsFromAmps: wattsFromAmps,
    voltageDrop: voltageDrop,
    minimumAreaForDrop: minimumAreaForDrop,
    resistivityAtTemperature: resistivityAtTemperature,
  });

  var lightBar = Object.freeze({
    lightBarPower: lightBarPower,
  });

  var excavator = Object.freeze({
    excavatorLighting: excavatorLighting,
  });

  return Object.freeze({
    version: VERSION,
    photometry: photometry,
    beam: beam,
    electrical: electrical,
    lightBar: lightBar,
    excavator: excavator,

    // Flat aliases (identical function references to the namespace members).
    luxAtDistance: photometry.luxAtDistance,
    distanceForLux: photometry.distanceForLux,
    luxToIntensity: photometry.luxToIntensity,
    averageCandelaFromLumens: photometry.averageCandelaFromLumens,
    beamAngleFromWidth: beam.beamAngleFromWidth,
    widthFromBeamAngle: beam.widthFromBeamAngle,
    beamSpread: beam.beamSpread,
    beamGeometry: beam.beamSpread,
    voltageDrop: electrical.voltageDrop,
    minimumAreaForDrop: electrical.minimumAreaForDrop,
    resistivityAtTemperature: electrical.resistivityAtTemperature,
    ampDraw: electrical.ampDraw,
    currentFromResistance: electrical.currentFromResistance,
    resistanceCurrent: electrical.resistanceCurrent,
    wattsFromAmps: electrical.wattsFromAmps,
    lightBarPower: lightBar.lightBarPower,
    excavatorLighting: excavator.excavatorLighting,
  });
});
