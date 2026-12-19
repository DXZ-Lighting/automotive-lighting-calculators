#!/usr/bin/env python3
"""Reference implementation for DXZ lighting calculators (version 1.1.0).

This module is the Python companion of ``src/engine.js``. Every function is a
pure calculation built only from the nominal values supplied by the caller.
Inputs and outputs are SI units unless a name or key says otherwise: W, V, A,
ohm, m, mm2, cd, lx, lm, degrees Celsius. Angles are in degrees. The ``*_v``,
``*_a``, ``*_w``, ``*_m``, ``*_mm2``, ``*_cd``, ``*_lx`` suffixes on result
keys record the unit of each value.

WHAT THIS MODULE IS
    First-order DC / low-frequency estimates. It is not a product claim, an
    installation approval or a substitute for measured data and review.

WHAT IT DOES NOT MODEL
    - Wiring: ``voltage_drop`` / ``resistivity_at_temperature`` cover only the
      resistive drop of the described two-wire DC loop using a linear
      temperature coefficient for copper or aluminium. Conductor ampacity,
      fusing, insulation temperature rating, connector/crimp resistance, AC
      impedance and any regulatory voltage-drop compliance are NOT assessed.
    - Power: ``amp_draw``, ``watts_from_amps``, ``current_from_resistance`` and
      the light-bar and excavator helpers apply the constant-power relationship
      I = P / V to a stated nominal DC input power. They do not model inrush
      current, constant-current driver behaviour, driver efficiency, power
      factor, cable loss or temperature derating of the lamp. The only
      temperature term in this module is the copper/aluminium resistivity
      coefficient inside ``resistivity_at_temperature`` / ``voltage_drop``.
    - Photometry: ``lux_at_distance``, ``distance_for_lux`` and
      ``lux_to_intensity`` assume free-space inverse-square propagation from a
      point source onto a flat perpendicular or angled plane, with no
      atmospheric, reflection, glare or optical loss.
    - Beam: ``beam_angle_from_width``, ``width_from_beam_angle`` and
      ``beam_spread`` treat the light as a symmetric point-source cone.
      ``beam_spread`` returns the FULL included angle, the diameter (width) and
      radius at range, the circular cross-section area and the solid angle.
      ``average_candela_from_lumens`` is a uniform-cone ESTIMATE only and must
      never be presented as a measured intensity.
    - Excavator lighting: ``excavator_lighting`` is a first-order scoping
      estimate of lamp count and nominal DC load using a utilisation-factor
      lumen method. It is NOT a lighting design, layout, uniformity study or
      compliance assessment; read its ``assumptions`` and ``warnings`` entries.

ERROR CONVENTIONS
    Numeric inputs must be real, finite numbers: NaN and +/-infinity raise
    ``ValueError`` rather than propagating. Non-positive values where a
    positive quantity is required raise ``ValueError``. Missing/conflicting
    alternatives also raise ``ValueError`` here; the JavaScript engine uses
    ``TypeError`` for those two cases and ``RangeError`` for numeric values.

Clock units are SI seconds and the constants are those of the repository:
copper rho20 = 0.01724 ohm*mm2/m, alpha = 0.00393 /C; aluminium
rho20 = 0.02826 ohm*mm2/m, alpha = 0.00403 /C.
"""

from __future__ import annotations

import argparse
import math
import numbers
from typing import Any

VERSION = "1.1.0"

RESISTIVITY_20C = {"copper": 0.01724, "aluminium": 0.02826}
TEMP_COEFFICIENT = {"copper": 0.00393, "aluminium": 0.00403}


# --------------------------------------------------------------------------- #
# Validation helpers                                                          #
# --------------------------------------------------------------------------- #


def _finite(value: Any, name: str) -> float:
    """Return ``value`` as a finite float or raise ValueError."""
    if isinstance(value, bool) or not isinstance(value, numbers.Real):
        raise ValueError(f"{name} must be a finite number")
    result = float(value)
    if not math.isfinite(result):
        raise ValueError(f"{name} must be a finite number")
    return result


def _positive(value: Any, name: str) -> float:
    """Return ``value`` as a finite, strictly positive float or raise ValueError."""
    result = _finite(value, name)
    if result <= 0:
        raise ValueError(f"{name} must be a positive number")
    return result


def _non_negative(value: Any, name: str) -> float:
    """Return ``value`` as a finite, non-negative float or raise ValueError."""
    result = _finite(value, name)
    if result < 0:
        raise ValueError(f"{name} must be a non-negative number")
    return result


def _positive_integer(value: Any, name: str) -> int:
    """Return ``value`` as a positive whole number or raise ValueError."""
    if isinstance(value, bool) or not isinstance(value, numbers.Real):
        raise ValueError(f"{name} must be a positive integer")
    as_float = float(value)
    if not math.isfinite(as_float) or as_float < 1 or as_float != math.floor(as_float):
        raise ValueError(f"{name} must be a positive integer")
    return int(as_float)


def _ceil_count(value: float) -> int:
    """Round a required-lamp quotient up, snapping binary-float dust first.

    An exact-arithmetic boundary such as 200 m2 * 210 lx / 0.7 = 60,000 lm
    divided by 10,000 lm/lamp must yield 6 lamps, not 7 from 6.000000000000001.
    """
    nearest = round(value)
    if nearest >= 1 and abs(value - nearest) <= 1e-9 * nearest:
        return int(nearest)
    return max(1, int(math.ceil(value)))


# --------------------------------------------------------------------------- #
# Photometry: inverse-square illuminance, candela, lux and distance           #
# --------------------------------------------------------------------------- #


def lux_at_distance(intensity_cd: float, distance_m: float, incidence_deg: float = 0.0) -> float:
    """Illuminance on a flat plane: E = I * cos(incidence) / d**2 [lx].

    Parameters
    ----------
    intensity_cd:
        Luminous intensity directed at the point, in candela (> 0).
    distance_m:
        Straight-line distance from source to point, in metres (> 0).
    incidence_deg:
        Angle between beam axis and plane normal, in degrees, in [0, 90).
        0 = perpendicular plane; 60 = 60 degrees off normal.

    Assumptions: free-space inverse-square law, point source, flat plane, no
    atmospheric or optical loss. An incidence angle of 90 degrees or more is
    rejected (the cosine is zero at 90 and negative beyond).

    Example: lux_at_distance(632275.44, 10) == 6322.7544 lx.
    """
    intensity = _positive(intensity_cd, "intensity_cd")
    distance = _positive(distance_m, "distance_m")
    incidence = _non_negative(incidence_deg, "incidence_deg")
    if incidence >= 90:
        raise ValueError("incidence_deg must be in [0, 90)")
    return intensity * math.cos(math.radians(incidence)) / (distance**2)


def distance_for_lux(intensity_cd: float, target_lux: float, incidence_deg: float = 0.0) -> float:
    """Throw distance reaching a target illuminance: d = sqrt(I cos / E) [m].

    Parameters
    ----------
    intensity_cd:
        Luminous intensity directed at the target, in candela (> 0).
    target_lux:
        Target illuminance on the plane, in lux (> 0).
    incidence_deg:
        Incidence angle in degrees, in [0, 90).

    Assumptions: free-space inverse-square law, point source, flat plane, no
    atmospheric or optical loss. At incidence >= 90 no finite distance reaches
    a positive target, so such angles are rejected.

    Example: distance_for_lux(12000, 5) == 48.9897948557 m.
    """
    intensity = _positive(intensity_cd, "intensity_cd")
    target = _positive(target_lux, "target_lux")
    incidence = _non_negative(incidence_deg, "incidence_deg")
    if incidence >= 90:
        raise ValueError("incidence_deg must be in [0, 90)")
    return math.sqrt(intensity * math.cos(math.radians(incidence)) / target)


def lux_to_intensity(lux: float, distance_m: float, incidence_deg: float = 0.0) -> float:
    """Luminous intensity needed for a lux level at a distance: I = E d**2 / cos [cd].

    Parameters
    ----------
    lux:
        Illuminance on the plane, in lux (> 0).
    distance_m:
        Distance from source to point, in metres (> 0).
    incidence_deg:
        Incidence angle in degrees, in [0, 90); values >= 90 are rejected.

    Assumptions: same free-space point-source inverse-square model as
    ``lux_at_distance``. The result is the intensity that must be directed at
    the point; it is not a lamp's rated peak or average intensity.

    Examples: lux_to_intensity(50, 4) == 800 cd;
    lux_to_intensity(5, 10, 60) == 1000 cd.
    """
    illuminance = _positive(lux, "lux")
    distance = _positive(distance_m, "distance_m")
    incidence = _non_negative(incidence_deg, "incidence_deg")
    if incidence >= 90:
        raise ValueError("incidence_deg must be in [0, 90)")
    return illuminance * distance**2 / math.cos(math.radians(incidence))


def average_candela_from_lumens(lumens: float, beam_angle_deg: float) -> float:
    """Uniform-cone ESTIMATE of mean intensity: I = lumens / solid angle [cd].

    The solid angle of a full included cone angle theta is
    2*pi*(1 - cos(theta/2)) steradians. ``lumens`` is the flux in the beam (> 0)
    and ``beam_angle_deg`` the FULL included angle in degrees, in (0, 180).

    Estimate only: flux is assumed spread uniformly over a symmetric cone.
    Real fixtures are not uniform and lumens alone cannot determine a beam
    angle or an intensity distribution; never present this value as a measured
    intensity or a product claim.

    Example: average_candela_from_lumens(10000, 60) ~= 11879.49 cd.
    """
    flux = _positive(lumens, "lumens")
    angle = _positive(beam_angle_deg, "beam_angle_deg")
    if angle >= 180:
        raise ValueError("beam_angle_deg must be below 180")
    solid_angle = 2 * math.pi * (1 - math.cos(math.radians(angle / 2)))
    return flux / solid_angle


# --------------------------------------------------------------------------- #
# Beam geometry: included angle, width and circular-cone spread              #
# --------------------------------------------------------------------------- #


def beam_angle_from_width(distance_m: float, width_m: float) -> float:
    """Full included beam angle from a centred width at a range [degrees].

    theta = 2 * atan(width / (2 * distance)). Both lengths are in metres (> 0).
    Assumption: a symmetric cone whose axis is centred on the width; the result
    is a full included angle, not a half angle. A real beam may be asymmetric
    and its edge is a convention, not a sharp boundary.

    Example: beam_angle_from_width(10, 10) == 53.1301023542 degrees.
    """
    distance = _positive(distance_m, "distance_m")
    width = _positive(width_m, "width_m")
    return 2 * math.degrees(math.atan(width / (2 * distance)))


def width_from_beam_angle(distance_m: float, beam_angle_deg: float) -> float:
    """Full beam width (diameter) at a distance: width = 2 d tan(theta/2) [m].

    ``beam_angle_deg`` is the FULL included angle in degrees, in (0, 180);
    ``distance_m`` is in metres (> 0). Assumes a symmetric point-source cone
    measured perpendicular to the beam axis at the stated distance. A geometric
    width, not a measured photometric boundary.

    Example: width_from_beam_angle(10, 60) == 11.5470053838 m.
    """
    distance = _positive(distance_m, "distance_m")
    angle = _positive(beam_angle_deg, "beam_angle_deg")
    if angle >= 180:
        raise ValueError("beam_angle_deg must be below 180")
    return 2 * distance * math.tan(math.radians(angle / 2))


def beam_spread(distance_m: float, beam_angle_deg: float) -> dict[str, float]:
    """Beam spread geometry for a symmetric round cone at a given distance.

    Returns a dict with keys ``distance_m``, ``beam_angle_deg``, ``width_m``
    (diameter at range), ``radius_m`` (width/2), ``area_m2`` (pi * radius**2)
    and ``solid_angle_sr`` (2*pi*(1 - cos(theta/2))).

    Geometry estimate only: a symmetric, sharp-edged cone from a point source,
    measured perpendicular to the beam axis at ``distance_m``. The area is the
    flat circular cross-section there, not an ellipse on a tilted ground plane,
    not a photometric beam profile and not a lighting-design coverage result.

    Example: beam_spread(10, 60) -> width_m 11.5470053838, radius_m 5.7735026919,
    area_m2 104.7197551197, solid_angle_sr 0.8417872145.
    """
    distance = _positive(distance_m, "distance_m")
    angle = _positive(beam_angle_deg, "beam_angle_deg")
    if angle >= 180:
        raise ValueError("beam_angle_deg must be below 180")
    half = math.radians(angle / 2)
    radius_m = distance * math.tan(half)
    width_m = 2 * radius_m
    area_m2 = math.pi * radius_m * radius_m
    solid_angle_sr = 2 * math.pi * (1 - math.cos(half))
    return {
        "distance_m": distance,
        "beam_angle_deg": angle,
        "width_m": width_m,
        "radius_m": radius_m,
        "area_m2": area_m2,
        "solid_angle_sr": solid_angle_sr,
    }


# Alias with the same meaning, mirroring the JavaScript beamGeometry alias.
beam_geometry = beam_spread


# --------------------------------------------------------------------------- #
# Electrical: resistivity, voltage drop, minimum area, current and power      #
# --------------------------------------------------------------------------- #


def resistivity_at_temperature(material: str = "copper", temperature_c: float = 20.0) -> float:
    """Conductor resistivity at a temperature [ohm*mm2/m].

    rho(T) = rho20 * (1 + alpha * (T - 20)), with rho20 and alpha per material
    (copper: 0.01724, 0.00393; aluminium: 0.02826, 0.00403). ``material`` is
    matched case-insensitively; an unsupported material raises ValueError.
    ``temperature_c`` is the conductor temperature in degrees Celsius and must
    be a finite number. Linear approximation only.

    Example: resistivity_at_temperature("copper", 60) == 0.019950128.
    """
    key = str(material).lower()
    if key not in RESISTIVITY_20C:
        raise ValueError(f"unsupported material: {material}")
    temperature = _finite(temperature_c, "temperature_c")
    return RESISTIVITY_20C[key] * (1 + TEMP_COEFFICIENT[key] * (temperature - 20))


def voltage_drop(
    voltage: float,
    one_way_length_m: float,
    area_mm2: float,
    power_w: float | None = None,
    current_a: float | None = None,
    material: str = "copper",
    temperature_c: float = 20.0,
    conductor_pairs: int = 1,
) -> dict[str, float]:
    """Resistive voltage drop for one two-wire DC loop.

    Parameters: ``voltage`` in V (> 0); one-way run ``one_way_length_m`` in m
    (> 0); conductor cross-section ``area_mm2`` in mm2 (> 0); load ``power_w``
    in W (> 0) or ``current_a`` in A (> 0) -- if both are supplied, current_a
    takes precedence; ``material`` "copper" or "aluminium"; conductor
    ``temperature_c`` in degrees C; ``conductor_pairs`` (> 0). All numeric
    inputs must be finite; NaN and infinity raise ValueError.

    Returns a dict with keys ``current_a``, ``resistance_ohm``,
    ``voltage_drop_v``, ``voltage_drop_percent``, ``wire_power_loss_w`` and
    ``receiving_voltage_v``. (The JavaScript engine also returns the
    resistivity and total conductor length; the six keys here are unchanged
    from the original repository API.)

    Model: I = power_w / voltage or the supplied current_a;
    R = rho(T) * (2 * one_way_length_m * conductor_pairs) / area_mm2;
    Vdrop = I * R; Vdrop% = 100 * Vdrop / voltage; wire loss = I**2 * R;
    receiving voltage = voltage - Vdrop. The loop is two wires of equal length
    and cross-section. Conductor ampacity, fusing, insulation rating,
    connectors, AC effects and any voltage-drop compliance limit are NOT
    checked. A negative receiving_voltage_v means the model is being pushed
    beyond a sensible operating point.

    Example: voltage_drop(12, 5, 2.5, power_w=46) -> voltage_drop_v
    0.2643466667, voltage_drop_percent 2.2028888889, receiving_voltage_v
    11.7356533333.
    """
    supply = _positive(voltage, "voltage")
    length = _positive(one_way_length_m, "one_way_length_m")
    area = _positive(area_mm2, "area_mm2")
    pairs = _positive(conductor_pairs, "conductor_pairs")
    if current_a is not None:
        current = _positive(current_a, "current_a")
    elif power_w is not None:
        current = _positive(power_w, "power_w") / supply
    else:
        raise ValueError("provide power_w or current_a")
    rho = resistivity_at_temperature(material, temperature_c)
    total_length = 2 * length * pairs
    resistance = rho * total_length / area
    drop = current * resistance
    return {
        "current_a": current,
        "resistance_ohm": resistance,
        "voltage_drop_v": drop,
        "voltage_drop_percent": 100 * drop / supply,
        "wire_power_loss_w": current * current * resistance,
        "receiving_voltage_v": supply - drop,
    }


def minimum_area_for_drop(
    voltage: float,
    one_way_length_m: float,
    max_drop_percent: float,
    power_w: float | None = None,
    current_a: float | None = None,
    material: str = "copper",
    temperature_c: float = 20.0,
    conductor_pairs: int = 1,
) -> float:
    """Minimum conductor area that keeps the modelled drop within a percentage.

    This is the Python mirror of ``minimumAreaForDrop`` in
    ``src/voltage_drop.js`` / ``src/engine.js``. Parameters: supply ``voltage``
    in V (> 0); one-way run ``one_way_length_m`` in m (> 0); allowed
    ``max_drop_percent`` as a percentage of supply (> 0); load ``power_w`` in W
    (> 0) or ``current_a`` in A (> 0), current_a taking precedence; optional
    ``material``, conductor ``temperature_c`` in degrees C and
    ``conductor_pairs`` (> 0).

    Returns the area in mm2: A = I * rho(T) * (2 * L * pairs) / (max% / 100 * V).

    This only inverts the resistive-drop formula; it is NOT a cable selection
    tool and does not check ampacity, fusing, insulation or standard sizes.
    Round a practical conductor up and verify it against the relevant
    installation rules.

    Example: minimum_area_for_drop(12, 5, 2.5, power_w=46) == 2.2028888889 mm2.
    """
    supply = _positive(voltage, "voltage")
    length = _positive(one_way_length_m, "one_way_length_m")
    max_percent = _positive(max_drop_percent, "max_drop_percent")
    pairs = _positive(conductor_pairs, "conductor_pairs")
    if current_a is not None:
        current = _positive(current_a, "current_a")
    elif power_w is not None:
        current = _positive(power_w, "power_w") / supply
    else:
        raise ValueError("provide power_w or current_a")
    rho = resistivity_at_temperature(material, temperature_c)
    total_length = 2 * length * pairs
    max_drop_v = (max_percent / 100) * supply
    return current * rho * total_length / max_drop_v


def amp_draw(
    power_w: float | None = None,
    voltage_v: float | None = None,
    resistance_ohm: float | None = None,
) -> dict[str, float]:
    """Nominal DC current draw and input power for a load.

    Power path: I = P / V from ``power_w`` (W, > 0) and ``voltage_v`` (V, > 0).
    Resistance path: I = V / R and P = V * I from ``voltage_v`` and
    ``resistance_ohm`` (ohm, > 0). Supply exactly one of power_w or
    resistance_ohm; supplying both or neither raises ValueError. Call as
    ``amp_draw(46, 12)`` or by keyword, e.g. ``amp_draw(voltage_v=12,
    resistance_ohm=6)``.

    Returns ``{"voltage_v", "power_w", "current_a"}``.

    Simple nominal relationship only: no inrush, constant-current driver
    behaviour, driver efficiency, power factor or temperature effect. The
    resistance path assumes a linear, constant, purely resistive load and does
    not describe a regulated LED.

    Examples: amp_draw(46, 12) -> current_a 3.8333333333 A; amp_draw(46, 24) ->
    1.9166666667 A; amp_draw(46, 48) -> 0.9583333333 A;
    amp_draw(voltage_v=12, resistance_ohm=6) -> current_a 2 A, power_w 24 W.
    """
    voltage = _positive(voltage_v, "voltage_v")
    if power_w is not None and resistance_ohm is not None:
        raise ValueError("provide only one of power_w or resistance_ohm")
    if power_w is None and resistance_ohm is None:
        raise ValueError("provide one of power_w or resistance_ohm")
    if power_w is not None:
        power = _positive(power_w, "power_w")
        current = power / voltage
    else:
        resistance = _positive(resistance_ohm, "resistance_ohm")
        current = voltage / resistance
        power = voltage * current
    return {"voltage_v": voltage, "power_w": power, "current_a": current}


def current_from_resistance(voltage_v: float, resistance_ohm: float) -> float:
    """Current through a purely resistive DC load: I = V / R [A].

    ``voltage_v`` in V (> 0), ``resistance_ohm`` in ohm (> 0). Applies only to
    a linear resistance: it is not a model of an LED driver or of a lamp whose
    current is regulated. No temperature change of the resistance is modelled.

    Example: current_from_resistance(12, 6) == 2 A.
    """
    voltage = _positive(voltage_v, "voltage_v")
    resistance = _positive(resistance_ohm, "resistance_ohm")
    return voltage / resistance


# Alias mirroring the JavaScript resistanceCurrent alias.
resistance_current = current_from_resistance


def watts_from_amps(current_a: float, voltage_v: float) -> float:
    """Nominal DC power from current and voltage: P = I * V [W].

    ``current_a`` in A (> 0), ``voltage_v`` in V (> 0). Simple nominal
    relationship only; no efficiency, inrush or driver model.

    Example: watts_from_amps(10, 24) == 240 W.
    """
    current = _positive(current_a, "current_a")
    voltage = _positive(voltage_v, "voltage_v")
    return current * voltage


# --------------------------------------------------------------------------- #
# Light bar power: nominal input power and current for bar loads              #
# --------------------------------------------------------------------------- #

LIGHT_BAR_ASSUMPTIONS = (
    "Input power is the stated nominal DC input power of ONE bar: either power_per_meter_w multiplied by that bar's length_m, or total_power_w entered as the rated power of one bar. It is not a measured value.",
    "Identical bars are assumed, each drawing the same nominal power at the stated supply voltage. quantity multiplies the per-bar power: aggregate total_power_w = power_per_bar_w * quantity.",
    "power_per_metre_w = power_per_bar_w / length_m is the per-bar power density; it does not change with quantity. current_a = total_power_w / voltage_v applies the constant-power nominal relationship I = P / V.",
)

LIGHT_BAR_WARNINGS = (
    "Electrical input-power estimate only: nominal input power is not light output and no luminous efficacy, optical or power-conversion efficiency is modelled.",
    "Actual draw depends on the driver, supply voltage and temperature and may differ from the nominal figure; confirm it on the actual bar, driver and supply.",
    "Inrush current, constant-current driver behaviour, cable voltage drop, connector losses, fusing, conductor sizing and temperature derating are not modelled.",
)


def light_bar_power(
    length_m: float,
    voltage_v: float,
    power_per_meter_w: float | None = None,
    total_power_w: float | None = None,
    quantity: int = 1,
) -> dict[str, Any]:
    """Nominal DC input power and current for one or more identical light bars.

    Parameters: length of ONE bar ``length_m`` in m (> 0); nominal supply
    ``voltage_v`` in V (> 0); exactly one of ``power_per_meter_w`` (rated input
    power per metre of one bar, W/m, > 0) or ``total_power_w`` (rated input
    power of ONE bar, W, > 0 -- NOT the aggregate); ``quantity``, the number of
    identical bars, a positive integer (default 1).

    Returns a dict with keys ``length_m``, ``quantity``, ``voltage_v``,
    ``power_per_bar_w``, ``power_per_metre_w``, ``total_power_w`` (aggregate of
    all bars), ``current_a``, ``assumptions`` and ``warnings``.

    Model: power_per_bar_w = power_per_meter_w * length_m (or the stated
    total_power_w); total_power_w = power_per_bar_w * quantity;
    power_per_metre_w = power_per_bar_w / length_m;
    current_a = total_power_w / voltage_v.

    These are stated nominal input-power figures: light output, efficacy,
    efficiency, driver losses, inrush, constant-current behaviour, cable
    voltage drop, fusing and temperature derating are NOT modelled. Measured
    draw will differ; confirm it on the actual bar, driver and supply voltage.

    Examples: light_bar_power(5, 12, power_per_meter_w=20) -> power_per_bar_w
    100, power_per_metre_w 20, total_power_w 100, current_a 8.3333333333 A;
    with quantity=2 -> total_power_w 200, current_a 16.6666666667 A;
    light_bar_power(5, 24, total_power_w=100, quantity=3) -> total_power_w 300,
    current_a 12.5 A.
    """
    length = _positive(length_m, "length_m")
    voltage = _positive(voltage_v, "voltage_v")
    count = _positive_integer(quantity, "quantity")
    if power_per_meter_w is not None and total_power_w is not None:
        raise ValueError("provide only one of power_per_meter_w or total_power_w")
    if power_per_meter_w is None and total_power_w is None:
        raise ValueError("provide one of power_per_meter_w or total_power_w")
    if power_per_meter_w is not None:
        per_bar = _positive(power_per_meter_w, "power_per_meter_w") * length
    else:
        # total_power_w is the rated power of ONE bar; quantity is applied below.
        per_bar = _positive(total_power_w, "total_power_w")
    per_metre = per_bar / length
    aggregate = per_bar * count
    return {
        "length_m": length,
        "quantity": count,
        "voltage_v": voltage,
        "power_per_bar_w": per_bar,
        "power_per_metre_w": per_metre,
        "total_power_w": aggregate,
        "current_a": aggregate / voltage,
        "assumptions": list(LIGHT_BAR_ASSUMPTIONS),
        "warnings": list(LIGHT_BAR_WARNINGS),
    }


# --------------------------------------------------------------------------- #
# Excavator lighting: first-order utilisation-factor lumen method             #
# --------------------------------------------------------------------------- #

EXCAVATOR_ASSUMPTIONS = (
    "Lumen method: required_lumens = area_m2 * target_lux / utilization_factor; lamps_required = max(1, ceil(required_lumens / lamp_lumens)); installed_lumens = lamps_required * lamp_lumens; total_power_w = lamps_required * lamp_draw_w; current_a = total_power_w / voltage_v.",
    "The utilization factor is a user-supplied allowance for light that does not reach or is not usable on the working plane (spill, overlap, mounting and maintenance losses). The default 0.7 is an illustrative starting value, not a measured coefficient.",
    "Identical lamps are assumed to be uniformly distributed over the area and aimed perpendicular to the working plane so that their flux overlaps to cover the whole area.",
    "Electrical load uses each lamp's nominal DC input power at the stated supply voltage and the constant-power relationship I = P / V.",
    "The circular coverage footprint is the geometric cross-section of a symmetric point-source cone: coverage_radius_m = mounting_height_m * tan(beam_angle_deg / 2), coverage_diameter_m = 2 * coverage_radius_m, coverage_area_m2 = pi * coverage_radius_m^2.",
    "average_candela_cd is the uniform-cone estimate lamp_lumens / (2*pi*(1 - cos(beam_angle_deg / 2))); estimated_axis_lux_lx = average_candela_cd / mounting_height_m^2 assumes the beam axis is vertical. These coverage and axis-illuminance values are optional diagnostics only and are NOT used to compute lamps_required.",
)

EXCAVATOR_WARNINGS = (
    "Scoping estimate only: this is not a lighting design, a layout, a uniformity study or a compliance assessment.",
    "Ignores glare, obstructions (boom, bucket, machine structure), shadows, dust, lens and reflector losses, lamp ageing, mounting loss and thermal derating.",
    "The utilization factor is a user-editable allowance that drives the lamp count directly: raising it reduces the number of lamps. It is not derived from photometric data or on-site measurements.",
    "The coverage diameter, coverage area, average candela and axis illuminance are model diagnostics that assume a symmetric point-source cone with uniform flux and the lamp directly above the point. They are not a real beam pattern or an arrangement that tiles the rectangular area, and they do not change the lamp count.",
    "Electrical load uses nominal lamp input power and I = P / V (constant-power assumption): driver efficiency, constant-current regulation, inrush, cable voltage drop, fusing and temperature effects on the lamp are not modelled.",
    "Confirm the lamp selection with photometric data, a lighting designer or on-site measurement before ordering or installing.",
)


def excavator_lighting(
    target_lux: float,
    area_length_m: float,
    area_width_m: float,
    lamp_lumens: float,
    lamp_draw_w: float,
    voltage_v: float,
    utilization_factor: float = 0.7,
    beam_angle_deg: float | None = None,
    mounting_height_m: float | None = None,
) -> dict[str, Any]:
    """First-order excavator work-light count and nominal DC load estimate.

    This is a deterministic scoping estimate. It is NOT a lighting design, a
    layout, a uniformity calculation or a compliance assessment. Read the
    returned ``assumptions`` and ``warnings`` before using a number.

    Required parameters: target average illuminance ``target_lux`` in lx (> 0);
    working area ``area_length_m`` and ``area_width_m`` in m (> 0); nominal
    flux of ONE lamp ``lamp_lumens`` in lm (> 0); nominal DC input power of ONE
    lamp ``lamp_draw_w`` in W (> 0); nominal supply ``voltage_v`` in V (> 0).

    Optional: ``utilization_factor`` in (0, 1], default 0.7, a user-editable
    allowance for light that does not reach or is not usable on the plane. It
    is illustrative, not a measured coefficient, and raising it reduces the
    computed lamp count. ``beam_angle_deg`` (FULL included angle in degrees,
    in (0, 180)) and ``mounting_height_m`` (vertical height above the plane in
    m, > 0) must be supplied together or both omitted.

    Model (the lamp count uses the lumen method only):
        area_m2         = area_length_m * area_width_m
        required_lumens = area_m2 * target_lux / utilization_factor
        lamps_required  = max(1, ceil(required_lumens / lamp_lumens))
        installed_lumens = lamps_required * lamp_lumens
        total_power_w   = lamps_required * lamp_draw_w
        current_a       = total_power_w / voltage_v

    Optional diagnostics (all None when beam_angle_deg/mounting_height_m are
    omitted; none of them changes lamps_required):
        coverage_radius_m    = mounting_height_m * tan(beam_angle_deg / 2)
        coverage_diameter_m  = 2 * coverage_radius_m
        coverage_area_m2     = pi * coverage_radius_m**2
        average_candela_cd   = lamp_lumens / (2*pi*(1 - cos(beam_angle_deg/2)))
        estimated_axis_lux_lx = average_candela_cd / mounting_height_m**2

    The diagnostics assume a symmetric point-source cone with uniform flux
    directly below the lamp. They are not a real beam profile, a layout or a
    uniformity result, and the coverage area is not compared with the area.

    Returns a dict with keys: target_lux, area_m2, utilization_factor,
    lamp_lumens, required_lumens, lamps_required, installed_lumens, lamp_draw_w,
    total_power_w, voltage_v, current_a, beam_angle_deg, mounting_height_m,
    coverage_diameter_m, coverage_radius_m, coverage_area_m2, average_candela_cd,
    estimated_axis_lux_lx, assumptions, warnings.

    Example: excavator_lighting(target_lux=100, area_length_m=20,
    area_width_m=10, lamp_lumens=10000, lamp_draw_w=50, voltage_v=24,
    utilization_factor=0.7, beam_angle_deg=60, mounting_height_m=6) ->
    required_lumens 28571.4286, lamps_required 3, installed_lumens 30000,
    total_power_w 150, current_a 6.25, coverage_diameter_m 6.9282032303,
    coverage_radius_m 3.4641016151, coverage_area_m2 37.6991118431,
    average_candela_cd 11879.4866779, estimated_axis_lux_lx 329.9857410526.
    """
    target = _positive(target_lux, "target_lux")
    length = _positive(area_length_m, "area_length_m")
    width = _positive(area_width_m, "area_width_m")
    lumens = _positive(lamp_lumens, "lamp_lumens")
    draw = _positive(lamp_draw_w, "lamp_draw_w")
    voltage = _positive(voltage_v, "voltage_v")
    uf = _positive(utilization_factor, "utilization_factor")
    if uf > 1:
        raise ValueError("utilization_factor must be in (0, 1]")

    has_beam = beam_angle_deg is not None
    has_height = mounting_height_m is not None
    if has_beam != has_height:
        raise ValueError("provide both beam_angle_deg and mounting_height_m, or neither")

    beam_out: float | None = None
    height_out: float | None = None
    coverage_diameter_m: float | None = None
    coverage_radius_m: float | None = None
    coverage_area_m2: float | None = None
    average_candela_cd: float | None = None
    estimated_axis_lux_lx: float | None = None

    if has_beam:
        angle = _positive(beam_angle_deg, "beam_angle_deg")
        if angle >= 180:
            raise ValueError("beam_angle_deg must be below 180")
        height = _positive(mounting_height_m, "mounting_height_m")
        half = math.radians(angle / 2)
        coverage_radius_m = height * math.tan(half)
        coverage_diameter_m = 2 * coverage_radius_m
        coverage_area_m2 = math.pi * coverage_radius_m * coverage_radius_m
        average_candela_cd = lumens / (2 * math.pi * (1 - math.cos(half)))
        estimated_axis_lux_lx = average_candela_cd / (height * height)
        beam_out = angle
        height_out = height

    area_m2 = length * width
    required_lumens = area_m2 * target / uf
    lamps_required = _ceil_count(required_lumens / lumens)
    installed_lumens = lamps_required * lumens
    total_power_w = lamps_required * draw
    current_a = total_power_w / voltage

    return {
        "target_lux": target,
        "area_m2": area_m2,
        "utilization_factor": uf,
        "lamp_lumens": lumens,
        "required_lumens": required_lumens,
        "lamps_required": lamps_required,
        "installed_lumens": installed_lumens,
        "lamp_draw_w": draw,
        "total_power_w": total_power_w,
        "voltage_v": voltage,
        "current_a": current_a,
        "beam_angle_deg": beam_out,
        "mounting_height_m": height_out,
        "coverage_diameter_m": coverage_diameter_m,
        "coverage_radius_m": coverage_radius_m,
        "coverage_area_m2": coverage_area_m2,
        "average_candela_cd": average_candela_cd,
        "estimated_axis_lux_lx": estimated_axis_lux_lx,
        "assumptions": list(EXCAVATOR_ASSUMPTIONS),
        "warnings": list(EXCAVATOR_WARNINGS),
    }


# --------------------------------------------------------------------------- #
# Command-line interface (original two subcommands, unchanged)                #
# --------------------------------------------------------------------------- #


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    sub = parser.add_subparsers(dest="command", required=True)

    p1 = sub.add_parser("throw-distance")
    p1.add_argument("--cd", type=float, required=True)
    p1.add_argument("--lux", type=float, required=True)
    p1.add_argument("--incidence", type=float, default=0.0)

    p2 = sub.add_parser("voltage-drop")
    p2.add_argument("--voltage", type=float, required=True)
    p2.add_argument("--power-w", type=float)
    p2.add_argument("--current-a", type=float)
    p2.add_argument("--length", type=float, required=True)
    p2.add_argument("--area", type=float, required=True)
    p2.add_argument("--material", default="copper")
    p2.add_argument("--temperature", type=float, default=20.0)

    args = parser.parse_args()
    if args.command == "throw-distance":
        result = distance_for_lux(args.cd, args.lux, args.incidence)
    else:
        result = voltage_drop(
            voltage=args.voltage,
            one_way_length_m=args.length,
            area_mm2=args.area,
            power_w=args.power_w,
            current_a=args.current_a,
            material=args.material,
            temperature_c=args.temperature,
        )
    print(result)


if __name__ == "__main__":
    main()
