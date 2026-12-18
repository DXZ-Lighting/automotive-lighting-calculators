/**
 * DC harness voltage drop helpers.
 * Resistivity is expressed in ohm mm2/m; area is mm2; lengths are metres.
 */

const MATERIAL_RESISTIVITY_20C = Object.freeze({
  copper: 0.01724,
  aluminium: 0.02826,
});

const TEMPERATURE_COEFFICIENT = Object.freeze({
  copper: 0.00393,
  aluminium: 0.00403,
});

function finite(value, name) {
  if (!Number.isFinite(value)) throw new RangeError(`${name} must be a finite number`);
  return value;
}

function positive(value, name) {
  if (!Number.isFinite(value) || value <= 0) throw new RangeError(`${name} must be a finite positive number`);
  return value;
}

export function resistivityAtTemperature(material = 'copper', temperatureC = 20) {
  const key = String(material).toLowerCase();
  if (!(key in MATERIAL_RESISTIVITY_20C)) {
    throw new RangeError(`Unsupported material: ${material}`);
  }
  const base = MATERIAL_RESISTIVITY_20C[key];
  const alpha = TEMPERATURE_COEFFICIENT[key];
  return base * (1 + alpha * (finite(temperatureC, 'temperatureC') - 20));
}

export function voltageDrop(options) {
  const {
    voltage,
    powerW,
    currentA,
    oneWayLengthM,
    areaMm2,
    material = 'copper',
    temperatureC = 20,
    conductorPairs = 1,
  } = options;

  const supply = positive(voltage, 'voltage');
  const length = positive(oneWayLengthM, 'oneWayLengthM');
  const area = positive(areaMm2, 'areaMm2');
  const pairs = positive(conductorPairs, 'conductorPairs');
  let current;

  if (currentA !== undefined) {
    current = positive(currentA, 'currentA');
  } else if (powerW !== undefined) {
    current = positive(powerW, 'powerW') / supply;
  } else {
    throw new TypeError('Provide either powerW or currentA');
  }

  const resistivity = resistivityAtTemperature(material, temperatureC);
  const totalLength = 2 * length * pairs;
  const resistance = (resistivity * totalLength) / area;
  const drop = current * resistance;
  const percent = (100 * drop) / supply;
  const wirePowerLoss = current * current * resistance;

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

export function minimumAreaForDrop(options) {
  const {
    voltage,
    powerW,
    currentA,
    oneWayLengthM,
    maxDropPercent,
    material = 'copper',
    temperatureC = 20,
    conductorPairs = 1,
  } = options;

  const supply = positive(voltage, 'voltage');
  const maxPercent = positive(maxDropPercent, 'maxDropPercent');
  const length = positive(oneWayLengthM, 'oneWayLengthM');
  const pairs = positive(conductorPairs, 'conductorPairs');
  let current;

  if (currentA !== undefined) {
    current = positive(currentA, 'currentA');
  } else if (powerW !== undefined) {
    current = positive(powerW, 'powerW') / supply;
  } else {
    throw new TypeError('Provide either powerW or currentA');
  }

  const resistivity = resistivityAtTemperature(material, temperatureC);
  const totalLength = 2 * length * pairs;
  const maxDropV = (maxPercent / 100) * supply;
  return (current * resistivity * totalLength) / maxDropV;
}
