/** Mean Earth radius (IUGG), shared by the box below and the SQL haversine. */
const EARTH_RADIUS_KM = 6371.0088;

const toRadians = (degrees) => (degrees * Math.PI) / 180;
const toDegrees = (radians) => (radians * 180) / Math.PI;

/**
 * Smallest latitude/longitude rectangle that contains every point within
 * `radiusKm` of the centre on a spherical Earth. Used as an index-friendly
 * pre-filter before the exact distance check.
 *
 * Longitude uses asin(sin δ / cos φ): the circle's widest point is slightly
 * wider than δ / cos φ, so the simpler formula would clip edge villages.
 * Antimeridian wrap-around is not handled; it never occurs for Palestine.
 */
const boundingBox = (latitude, longitude, radiusKm) => {
  const angularRadius = radiusKm / EARTH_RADIUS_KM;
  const latitudeDelta = toDegrees(angularRadius);

  const ratio = Math.sin(angularRadius) / Math.cos(toRadians(latitude));
  const longitudeDelta = ratio >= 1 ? 180 : toDegrees(Math.asin(ratio));

  return {
    minLatitude: Math.max(latitude - latitudeDelta, -90),
    maxLatitude: Math.min(latitude + latitudeDelta, 90),
    minLongitude: longitude - longitudeDelta,
    maxLongitude: longitude + longitudeDelta,
  };
};

/** Great-circle distance in km; the JavaScript twin of the SQL formula. */
const haversineKm = (from, to) => {
  const dLat = toRadians(to.latitude - from.latitude);
  const dLon = toRadians(to.longitude - from.longitude);

  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRadians(from.latitude)) *
      Math.cos(toRadians(to.latitude)) *
      Math.sin(dLon / 2) ** 2;

  return 2 * EARTH_RADIUS_KM * Math.asin(Math.sqrt(a));
};

export { EARTH_RADIUS_KM, boundingBox, haversineKm };
