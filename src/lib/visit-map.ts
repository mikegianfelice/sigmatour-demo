import { getProperty, TRAVEL_KM, TRAVEL_MINUTES } from "./fixtures";

/**
 * Bounds and pixel size of the baked static basemap in `public/maps/london-east-g.png`.
 * Web Mercator crop covering the four East G sample homes with margin.
 */
export const VISIT_MAP = {
  imagePath: "/maps/london-east-g.png",
  width: 1200,
  height: 639,
  west: -81.2391254,
  south: 42.9944749,
  east: -81.2080748,
  north: 43.0065783,
} as const;

/** Normalized Web Mercator (0–1 over the world). */
export function latLonToMercatorNormalized(
  latitude: number,
  longitude: number
): { x: number; y: number } {
  const x = (longitude + 180) / 360;
  const sinLat = Math.sin((latitude * Math.PI) / 180);
  // Clamp for numerical stability near the poles (not needed for London ON).
  const clamped = Math.min(Math.max(sinLat, -0.9999), 0.9999);
  const y = 0.5 - Math.log((1 + clamped) / (1 - clamped)) / (4 * Math.PI);
  return { x, y };
}

/** Project WGS84 to pixel coordinates inside the baked basemap. */
export function projectToVisitMap(
  latitude: number,
  longitude: number,
  map: typeof VISIT_MAP = VISIT_MAP
): { x: number; y: number } {
  const nw = latLonToMercatorNormalized(map.north, map.west);
  const se = latLonToMercatorNormalized(map.south, map.east);
  const p = latLonToMercatorNormalized(latitude, longitude);
  const x = ((p.x - nw.x) / (se.x - nw.x)) * map.width;
  const y = ((p.y - nw.y) / (se.y - nw.y)) * map.height;
  return { x, y };
}

export function travelMinutesBetween(fromId: string, toId: string): number {
  if (fromId === toId) return 0;
  return TRAVEL_MINUTES[fromId]?.[toId] ?? 15;
}

export function travelKmBetween(fromId: string, toId: string): number {
  if (fromId === toId) return 0;
  return TRAVEL_KM[fromId]?.[toId] ?? 0;
}

export interface VisitLeg {
  fromId: string;
  toId: string;
  fromName: string;
  toName: string;
  minutes: number;
  km: number;
}

export interface TourTimeBreakdown {
  drivingMinutes: number;
  viewingMinutes: number;
  totalMinutes: number;
  legs: VisitLeg[];
}

/** Drive + viewing totals for a provisional visit order (computed, not hardcoded). */
export function estimateTourTimeBreakdown(order: string[]): TourTimeBreakdown {
  let drivingMinutes = 0;
  let viewingMinutes = 0;
  const legs: VisitLeg[] = [];

  for (let i = 0; i < order.length; i++) {
    const id = order[i];
    const property = getProperty(id);
    viewingMinutes += property?.estimatedViewingMinutes ?? 30;

    if (i > 0) {
      const fromId = order[i - 1];
      const toId = id;
      const minutes = travelMinutesBetween(fromId, toId);
      const km = travelKmBetween(fromId, toId);
      drivingMinutes += minutes;
      legs.push({
        fromId,
        toId,
        fromName: getProperty(fromId)?.shortName ?? fromId,
        toName: property?.shortName ?? toId,
        minutes,
        km,
      });
    }
  }

  return {
    drivingMinutes,
    viewingMinutes,
    totalMinutes: drivingMinutes + viewingMinutes,
    legs,
  };
}

export function formatVisitLeg(leg: VisitLeg): string {
  const kmLabel = Number.isInteger(leg.km) ? `${leg.km}.0` : String(leg.km);
  return `${leg.fromName} to ${leg.toName}: ${leg.minutes} min, ${kmLabel} km`;
}
