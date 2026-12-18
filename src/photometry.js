/**
 * Photometry helpers for LED work-light throw distance and beam angle.
 * All distances are metres, widths are metres, intensity is candela,
 * illuminance is lux, and angles are degrees in the public API.
 */

const toRadians = (degrees) => (degrees * Math.PI) / 180;

function positiveNumber(value, name) {
  if (!Number.isFinite(value) || value <= 0) {
    throw new RangeError(`${name} must be a finite positive number`);
  }
  return value;
}

function nonNegativeNumber(value, name) {
  if (!Number.isFinite(value) || value < 0) {
    throw new RangeError(`${name} must be a finite non-negative number`);
  }
  return value;
}

export function luxAtDistance(intensityCd, distanceM, incidenceDeg = 0) {
  positiveNumber(intensityCd, 'intensityCd');
  positiveNumber(distanceM, 'distanceM');
  nonNegativeNumber(incidenceDeg, 'incidenceDeg');
  if (incidenceDeg >= 90) return 0;
  const cosine = Math.cos(toRadians(incidenceDeg));
  return (intensityCd * cosine) / (distanceM * distanceM);
}

export function distanceForLux(intensityCd, targetLux, incidenceDeg = 0) {
  positiveNumber(intensityCd, 'intensityCd');
  positiveNumber(targetLux, 'targetLux');
  nonNegativeNumber(incidenceDeg, 'incidenceDeg');
  if (incidenceDeg >= 90) {
    throw new RangeError('incidenceDeg must be below 90 degrees for a reachable target lux');
  }
  const cosine = Math.cos(toRadians(incidenceDeg));
  return Math.sqrt((intensityCd * cosine) / targetLux);
}

export function beamAngleFromWidth(distanceM, widthM) {
  positiveNumber(distanceM, 'distanceM');
  positiveNumber(widthM, 'widthM');
  return 2 * Math.atan(widthM / (2 * distanceM)) * (180 / Math.PI);
}

export function widthFromBeamAngle(distanceM, beamAngleDeg) {
  positiveNumber(distanceM, 'distanceM');
  const angle = positiveNumber(beamAngleDeg, 'beamAngleDeg');
  if (angle >= 180) throw new RangeError('beamAngleDeg must be below 180');
  return 2 * distanceM * Math.tan(toRadians(angle / 2));
}

export function averageCandelaFromLumens(lumens, beamAngleDeg) {
  // Estimate only. A real intensity distribution requires goniophotometer data.
  positiveNumber(lumens, 'lumens');
  const angle = positiveNumber(beamAngleDeg, 'beamAngleDeg');
  if (angle >= 180) throw new RangeError('beamAngleDeg must be below 180');
  const solidAngle = 2 * Math.PI * (1 - Math.cos(toRadians(angle / 2)));
  return lumens / solidAngle;
}
