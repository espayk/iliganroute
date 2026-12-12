export type TravelModeKey = 'DRIVING' | 'WALKING' | 'TWO_WHEELER';

export type TransitVehicleType = 'Jeepney' | 'Modern PUV' | 'Bus';

export interface TransitLine {
  id: string;
  code: string;
  name: string;
  vehicleType: TransitVehicleType;
  originQuery: string;
  destinationQuery: string;
  viaCorridors: string[];
  fareRangePhp: string;
  headwayMinutes: string;
  operatingHours: string;
  landmarks: string[];
  colorHex: string;
}

export type TrafficSeverity = 'Clear' | 'Moderate' | 'Heavy';

export type TrafficCategory =
  | 'Congestion'
  | 'Roadwork'
  | 'Flooding'
  | 'PUV Queue'
  | 'Incident';

export interface TrafficReport {
  id: string;
  type: 'traffic';
  locationLabel: string;
  corridorArea: string;
  searchQuery: string;
  severity: TrafficSeverity;
  category: TrafficCategory;
  description: string;
  detourSuggestion?: string;
  affectedLines: string[];
  reporterName: string;
  createdAt: string;
  confirmations: number;
  coordinates: { lat: number; lng: number } | null;
}

export type ClosureType = 'Full Closure' | 'One-Way Re-route' | 'Lane Restriction';

export interface RoadClosure {
  id: string;
  type: 'closure';
  streetSegment: string;
  corridorArea: string;
  searchQuery: string;
  closureType: ClosureType;
  effectiveWindow: string;
  reason: string;
  recommendedDetour: string;
  detourOriginQuery: string;
  detourWaypointQuery: string;
  detourDestinationQuery: string;
  affectedLines: string[];
  announcedBy: string;
  createdAt: string;
  coordinates: { lat: number; lng: number } | null;
}

export type EventCategory =
  | 'Civic Parade'
  | 'Festival & Market'
  | 'Sports & Run'
  | 'Campus Event';

export type EventClosureImpact =
  | 'Full Road Closure'
  | 'Rolling Closure'
  | 'Partial Lane Closure'
  | 'Expect Delays';

export interface UpcomingEvent {
  id: string;
  type: 'event';
  title: string;
  eventCategory: EventCategory;
  venueOrCorridor: string;
  corridorArea: string;
  searchQuery: string;
  eventDateLabel: string;
  timeWindow: string;
  expectedTrafficImpact: 'Heavy' | 'Moderate';
  closureImpact: EventClosureImpact;
  affectedStreets: string[];
  affectedLines: string[];
  recommendedDetour: string;
  detourOriginQuery: string;
  detourWaypointQuery: string;
  detourDestinationQuery: string;
  organizer: string;
  createdAt: string;
  coordinates: { lat: number; lng: number } | null;
}

export interface ComputedRouteOption {
  index: number;
  summary: string;
  distanceMeters: number;
  durationMillis: number;
  staticDurationMillis?: number;
  trafficDelayMinutes: number;
  hasRoadClosure: boolean;
  hasHeavyTraffic: boolean;
  recommendedDetourWaypoint?: string;
  recommendedDetourLabel?: string;
  routeLabels: string[];
  steps: {
    instruction: string;
    distanceMeters: number;
    durationMillis: number;
  }[];
  matchedTransitLines: TransitLine[];
  corridorWarnings: string[];
}

export interface FastestRouteRecommendation {
  kind: 'alternative' | 'bypass' | 'fastest-active';
  isClearOfDisruptions: boolean;
  disruptionSummary: string;
  fastestRouteIndex: number;
  fastestRouteSummary: string;
  fastestDurationMillis: number;
  fastestDistanceMeters: number;
  timeSavedMinutes?: number;
  bypassWaypointQuery?: string;
  bypassLabel?: string;
}

export interface PlaceEndpoint {
  label: string;
  query: string;
  coordinates: { lat: number; lng: number } | null;
}
