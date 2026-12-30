import type { OfficeLocation, GeoStamp } from '../types';

/**
 * Computes great-circle distance in meters using the Haversine formula.
 */
export function calculateDistanceMeters(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const R = 6371000; // Earth radius in meters
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c);
}

export interface GeofenceCheckResult {
  allowed: boolean;
  nearestOffice: OfficeLocation;
  distanceMeters: number;
  matchedOffice: OfficeLocation | null;
  geoStamp: GeoStamp;
}

export function evaluateGeofence(
  latitude: number,
  longitude: number,
  offices: OfficeLocation[],
  accuracy = 12
): GeofenceCheckResult {
  const activeOffices = offices.filter((o) => o.active);
  const pool = activeOffices.length > 0 ? activeOffices : offices;

  let nearest = pool[0];
  let minDistance = calculateDistanceMeters(latitude, longitude, nearest.latitude, nearest.longitude);
  let matched: OfficeLocation | null = minDistance <= nearest.radiusMeters ? nearest : null;

  for (const office of pool.slice(1)) {
    const d = calculateDistanceMeters(latitude, longitude, office.latitude, office.longitude);
    if (d < minDistance) {
      minDistance = d;
      nearest = office;
    }
    if (d <= office.radiusMeters && (!matched || d < calculateDistanceMeters(latitude, longitude, matched.latitude, matched.longitude))) {
      matched = office;
    }
  }

  const target = matched ?? nearest;
  const targetDist = matched
    ? calculateDistanceMeters(latitude, longitude, matched.latitude, matched.longitude)
    : minDistance;

  return {
    allowed: Boolean(matched),
    nearestOffice: target,
    distanceMeters: targetDist,
    matchedOffice: matched,
    geoStamp: {
      latitude: Number(latitude.toFixed(6)),
      longitude: Number(longitude.toFixed(6)),
      accuracy: Math.round(accuracy),
      distanceMeters: targetDist,
      officeId: target.id,
      officeName: matched ? matched.name : `Outside ${target.name}`,
      addressLabel: matched ? `${matched.name} (${targetDist}m)` : `${targetDist}m from ${target.name}`,
    },
  };
}

export function getGoogleMapsUrl(lat: number, lng: number): string {
  return `https://www.google.com/maps?q=${lat},${lng}`;
}

export function offsetCoordinates(lat: number, lng: number, northMeters: number, eastMeters: number) {
  const dLat = northMeters / 111320;
  const dLng = eastMeters / (111320 * Math.cos((lat * Math.PI) / 180));
  return {
    latitude: Number((lat + dLat).toFixed(6)),
    longitude: Number((lng + dLng).toFixed(6)),
  };
}
