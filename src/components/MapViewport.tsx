import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AdvancedMarker,
  InfoWindow,
  Map as GoogleMap,
  MapMouseEvent,
  Pin,
  useAdvancedMarkerRef,
  useMap,
  useMapsLibrary,
} from '@vis.gl/react-google-maps';
import {
  AlertTriangle,
  CheckCircle2,
  Layers,
  LocateFixed,
  Map as MapIcon,
  Navigation,
  Satellite,
} from 'lucide-react';
import type {
  ComputedRouteOption,
  FastestRouteRecommendation,
  PlaceEndpoint,
  RoadClosure,
  TrafficReport,
  TransitLine,
  TravelModeKey,
  UpcomingEvent,
} from '../types/transit';
import { notifyIfQuotaError } from '../utils/quota';
import {
  formatRouteDistance,
  formatRouteDuration,
} from '../utils/routeRecommendation';

const ILIGAN_CENTER: google.maps.LatLngLiteral = {
  lat: 8.228,
  lng: 124.2452,
};

interface MapViewportProps {
  origin: PlaceEndpoint | null;
  destination: PlaceEndpoint | null;
  viaWaypoint: string | null;
  travelMode: TravelModeKey;
  computeCounter: number;
  selectedRouteIndex: number;
  onSelectRouteIndex: (index: number) => void;
  onRoutesComputed: (
    routes: ComputedRouteOption[],
    meta: { isLoading: boolean; error: string | null; preserveSelection?: boolean }
  ) => void;
  fastestRecommendation: FastestRouteRecommendation | null;
  onApplyBypassWaypoint: (waypointQuery: string) => void;
  routeOptions: ComputedRouteOption[];
  transitLines: TransitLine[];
  trafficReports: TrafficReport[];
  roadClosures: RoadClosure[];
  upcomingEvents: UpcomingEvent[];
  focusedLocation: {
    id: string;
    title: string;
    subtitle: string;
    coordinates: { lat: number; lng: number };
    kind: 'report' | 'closure' | 'event';
  } | null;
  onClearFocusedLocation: () => void;
  mapPickMode: 'origin' | 'destination' | 'report' | null;
  onMapPick: (coords: { lat: number; lng: number }) => void;
  reportDraftCoords: { lat: number; lng: number } | null;
}

type ComputeRoutesPromise = ReturnType<
  typeof google.maps.routes.Route.computeRoutes
>;

function serializeEndpoint(ep: PlaceEndpoint | null): string {
  if (!ep) return '';
  if (ep.coordinates) {
    return `${ep.coordinates.lat.toFixed(6)},${ep.coordinates.lng.toFixed(6)}`;
  }
  return ep.query.trim();
}

function matchTransitLinesForSteps(
  stepTexts: string[],
  originLabel: string,
  destLabel: string,
  transitLines: TransitLine[]
): TransitLine[] {
  const haystack = `${originLabel} ${destLabel} ${stepTexts.join(' ')}`.toLowerCase();
  const scored = transitLines
    .map((line) => {
      let score = 0;
      for (const corridor of line.viaCorridors) {
        const token = corridor.toLowerCase().replace(/\b(ave|avenue|st|street|rd|road|highway)\b/g, '').trim();
        if (token && haystack.includes(token)) score += 2;
      }
      for (const landmark of line.landmarks) {
        const token = landmark.toLowerCase().split('(')[0].trim();
        if (token && haystack.includes(token)) score += 1;
      }
      return { line, score };
    })
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score);

  return scored.slice(0, 3).map((item) => item.line);
}

function extractDetourWaypointFromSuggestion(suggestion?: string): string | undefined {
  if (!suggestion) return undefined;
  const lower = suggestion.toLowerCase();
  if (lower.includes('c3') || lower.includes('circumferential')) {
    return 'C3 Circumferential Road, Iligan City';
  }
  if (lower.includes('quezon ave')) {
    return 'Quezon Avenue, Iligan City';
  }
  if (lower.includes('macapagal')) {
    return 'Macapagal Avenue, Iligan City';
  }
  if (lower.includes('villaverde')) {
    return 'Villaverde, Iligan City';
  }
  if (lower.includes('sabayle')) {
    return 'Sabayle Street, Iligan City';
  }
  if (lower.includes('badelles')) {
    return 'Badelles Street, Iligan City';
  }
  return undefined;
}

function analyzeRouteDisruptions(
  stepTexts: string[],
  originLabel: string,
  destLabel: string,
  trafficReports: TrafficReport[],
  roadClosures: RoadClosure[],
  upcomingEvents: UpcomingEvent[],
  routeWarnings: string[],
  trafficDelayMinutes: number,
  liveHeavyTraffic: boolean
): {
  corridorWarnings: string[];
  hasRoadClosure: boolean;
  hasHeavyTraffic: boolean;
  recommendedDetourWaypoint?: string;
  recommendedDetourLabel?: string;
} {
  const haystack = `${originLabel} ${destLabel} ${stepTexts.join(' ')}`.toLowerCase();
  const warnings: string[] = [];
  let hasRoadClosure = false;
  let hasHeavyTraffic = liveHeavyTraffic;
  let recommendedDetourWaypoint: string | undefined;
  let recommendedDetourLabel: string | undefined;

  for (const closure of roadClosures) {
    const areaToken = closure.corridorArea.toLowerCase().split('/')[0].trim();
    const streetToken = closure.streetSegment.toLowerCase().split('(')[0].trim();
    if (
      (areaToken && haystack.includes(areaToken)) ||
      (streetToken && haystack.includes(streetToken))
    ) {
      warnings.push(`${closure.closureType}: ${closure.streetSegment}`);
      hasRoadClosure = true;
      if (!recommendedDetourWaypoint && closure.detourWaypointQuery) {
        recommendedDetourWaypoint = closure.detourWaypointQuery;
        recommendedDetourLabel = closure.recommendedDetour;
      }
    }
  }

  for (const ev of upcomingEvents) {
    const areaToken = ev.corridorArea.toLowerCase().split('/')[0].trim();
    const streetMatches = ev.affectedStreets.some((st) => {
      const token = st.toLowerCase().replace(/\b(ave|avenue|st|street|ext|rd|road|highway)\b/g, '').trim();
      return token && haystack.includes(token);
    });
    if ((areaToken && haystack.includes(areaToken)) || streetMatches) {
      warnings.push(
        `Upcoming Event (${ev.eventDateLabel}, ${ev.timeWindow}): ${ev.title} — ${ev.closureImpact}`
      );
      if (ev.closureImpact !== 'Expect Delays') {
        hasRoadClosure = true;
      }
      if (ev.expectedTrafficImpact === 'Heavy') {
        hasHeavyTraffic = true;
      }
      if (!recommendedDetourWaypoint && ev.detourWaypointQuery) {
        recommendedDetourWaypoint = ev.detourWaypointQuery;
        recommendedDetourLabel = ev.recommendedDetour;
      }
    }
  }

  for (const report of trafficReports) {
    if (report.severity !== 'Heavy') continue;
    const areaToken = report.corridorArea.toLowerCase();
    const labelToken = report.locationLabel.toLowerCase().split('(')[0].trim();
    if (
      (areaToken && haystack.includes(areaToken)) ||
      (labelToken && haystack.includes(labelToken))
    ) {
      warnings.push(`Heavy traffic reported at ${report.locationLabel}`);
      hasHeavyTraffic = true;
      if (!recommendedDetourWaypoint) {
        const inferred = extractDetourWaypointFromSuggestion(report.detourSuggestion);
        if (inferred) {
          recommendedDetourWaypoint = inferred;
          recommendedDetourLabel = report.detourSuggestion;
        }
      }
    }
  }

  for (const w of routeWarnings) {
    if (/\b(closed|closure|blocked|restricted)\b/i.test(w)) {
      hasRoadClosure = true;
      warnings.push(w);
    }
  }

  if (liveHeavyTraffic) {
    warnings.push(`Live traffic slowdown (+${trafficDelayMinutes} min delay vs free-flow)`);
  }

  return {
    corridorWarnings: Array.from(new Set(warnings)).slice(0, 4),
    hasRoadClosure,
    hasHeavyTraffic,
    recommendedDetourWaypoint,
    recommendedDetourLabel,
  };
}

function buildComputedRoutes(
  routes: google.maps.routes.Route[],
  originLabel: string,
  destLabel: string,
  transitLines: TransitLine[],
  trafficReports: TrafficReport[],
  roadClosures: RoadClosure[],
  upcomingEvents: UpcomingEvent[]
): ComputedRouteOption[] {
  return routes.map((route, idx) => {
    const steps =
      route.legs?.flatMap((leg) =>
        leg.steps.map((step) => ({
          instruction: (step.instructions ?? 'Continue along road').replace(/\s+/g, ' ').trim(),
          distanceMeters: step.distanceMeters ?? 0,
          durationMillis: step.staticDurationMillis ?? 0,
        }))
      ) ?? [];

    const stepTexts = steps.map((s) => s.instruction);
    const matchedTransitLines = matchTransitLinesForSteps(
      stepTexts,
      originLabel,
      destLabel,
      transitLines
    );

    const durationMillis = route.durationMillis ?? 0;
    const staticDurationMillis = route.staticDurationMillis ?? durationMillis;
    const delayMs = Math.max(0, durationMillis - staticDurationMillis);
    const trafficDelayMinutes = Math.round(delayMs / 60000);
    const liveHeavyTraffic =
      trafficDelayMinutes >= 3 ||
      (staticDurationMillis > 0 &&
        durationMillis >= staticDurationMillis * 1.25 &&
        delayMs >= 120_000);

    const disruptions = analyzeRouteDisruptions(
      stepTexts,
      originLabel,
      destLabel,
      trafficReports,
      roadClosures,
      upcomingEvents,
      route.warnings ?? [],
      trafficDelayMinutes,
      liveHeavyTraffic
    );

    const summary =
      route.description?.trim() ||
      (idx === 0 ? 'Fastest Corridor' : `Alternative Route ${idx}`);

    return {
      index: idx,
      summary,
      distanceMeters: route.distanceMeters ?? 0,
      durationMillis,
      staticDurationMillis,
      trafficDelayMinutes,
      hasRoadClosure: disruptions.hasRoadClosure,
      hasHeavyTraffic: disruptions.hasHeavyTraffic,
      recommendedDetourWaypoint: disruptions.recommendedDetourWaypoint,
      recommendedDetourLabel: disruptions.recommendedDetourLabel,
      routeLabels: route.routeLabels ?? [],
      steps,
      matchedTransitLines,
      corridorWarnings: disruptions.corridorWarnings,
    };
  });
}

interface RouteManagerProps {
  origin: PlaceEndpoint | null;
  destination: PlaceEndpoint | null;
  viaWaypoint: string | null;
  travelMode: TravelModeKey;
  computeCounter: number;
  selectedRouteIndex: number;
  fastestRecommendedIndex: number | null;
  fastestRecommendationKind: FastestRouteRecommendation['kind'] | null;
  routeOptions: ComputedRouteOption[];
  onSelectRouteIndex: (index: number) => void;
  onRoutesComputed: (
    routes: ComputedRouteOption[],
    meta: { isLoading: boolean; error: string | null; preserveSelection?: boolean }
  ) => void;
  transitLines: TransitLine[];
  trafficReports: TrafficReport[];
  roadClosures: RoadClosure[];
  upcomingEvents: UpcomingEvent[];
  onEndpointCoordsResolved: (coords: {
    origin?: { lat: number; lng: number };
    destination?: { lat: number; lng: number };
  }) => void;
}

function RouteManager({
  origin,
  destination,
  viaWaypoint,
  travelMode,
  computeCounter,
  selectedRouteIndex,
  fastestRecommendedIndex,
  fastestRecommendationKind,
  routeOptions,
  onSelectRouteIndex,
  onRoutesComputed,
  transitLines,
  trafficReports,
  roadClosures,
  upcomingEvents,
  onEndpointCoordsResolved,
}: RouteManagerProps) {
  const map = useMap();
  const routesLib = useMapsLibrary('routes');

  const polylinesRef = useRef<google.maps.Polyline[][]>([]);
  const rawRoutesRef = useRef<google.maps.routes.Route[]>([]);
  const lastFetchedKeyRef = useRef<string | null>(null);
  const inFlightRef = useRef<{
    key: string;
    promise: ComputeRoutesPromise;
  } | null>(null);

  const originRef = useRef(origin);
  const destinationRef = useRef(destination);
  const viaWaypointRef = useRef(viaWaypoint);
  const onRoutesComputedRef = useRef(onRoutesComputed);
  const onSelectRouteIndexRef = useRef(onSelectRouteIndex);
  const transitLinesRef = useRef(transitLines);
  const trafficReportsRef = useRef(trafficReports);
  const roadClosuresRef = useRef(roadClosures);
  const upcomingEventsRef = useRef(upcomingEvents);
  const onEndpointCoordsResolvedRef = useRef(onEndpointCoordsResolved);

  useEffect(() => {
    originRef.current = origin;
    destinationRef.current = destination;
    viaWaypointRef.current = viaWaypoint;
    onRoutesComputedRef.current = onRoutesComputed;
    onSelectRouteIndexRef.current = onSelectRouteIndex;
    transitLinesRef.current = transitLines;
    trafficReportsRef.current = trafficReports;
    roadClosuresRef.current = roadClosures;
    upcomingEventsRef.current = upcomingEvents;
    onEndpointCoordsResolvedRef.current = onEndpointCoordsResolved;
  });

  const originKey = serializeEndpoint(origin);
  const destinationKey = serializeEndpoint(destination);
  const viaKey = (viaWaypoint ?? '').trim();

  const clearAllPolylines = () => {
    polylinesRef.current.forEach((group) => {
      group.forEach((p) => p.setMap(null));
    });
    polylinesRef.current = [];
  };

  useEffect(() => {
    if (!originKey || !destinationKey) {
      clearAllPolylines();
      rawRoutesRef.current = [];
      lastFetchedKeyRef.current = null;
      inFlightRef.current = null;
      onRoutesComputedRef.current([], { isLoading: false, error: null });
      return;
    }

    if (!routesLib || !map) {
      return;
    }

    const requestKey = `${originKey}->${viaKey}->${destinationKey}:${travelMode}:${computeCounter}`;
    if (lastFetchedKeyRef.current === requestKey) {
      polylinesRef.current.forEach((group) => {
        group.forEach((p) => {
          if (p.getMap() !== map) p.setMap(map);
        });
      });
      return;
    }

    let cancelled = false;
    const reusesInFlight = inFlightRef.current?.key === requestKey;
    let activePromise: ComputeRoutesPromise;

    if (reusesInFlight && inFlightRef.current) {
      activePromise = inFlightRef.current.promise;
    } else {
      clearAllPolylines();
      rawRoutesRef.current = [];
      lastFetchedKeyRef.current = null;

      const curOrigin = originRef.current!;
      const curDest = destinationRef.current!;
      const originInput = curOrigin.coordinates ?? curOrigin.query;
      const destInput = curDest.coordinates ?? curDest.query;
      const curVia = viaWaypointRef.current?.trim();

      const request: google.maps.routes.ComputeRoutesRequest = {
        origin: originInput,
        destination: destInput,
        ...(curVia
          ? { intermediates: [{ location: curVia, via: true }] }
          : { computeAlternativeRoutes: true }),
        travelMode,
        ...(travelMode === 'DRIVING' || travelMode === 'TWO_WHEELER'
          ? { routingPreference: 'TRAFFIC_AWARE' }
          : {}),
        fields: [
          'path',
          'distanceMeters',
          'durationMillis',
          'staticDurationMillis',
          'viewport',
          'legs',
          'routeLabels',
          'warnings',
        ],
      };

      activePromise = routesLib.Route.computeRoutes(request);
      inFlightRef.current = { key: requestKey, promise: activePromise };
    }

    onRoutesComputedRef.current([], { isLoading: true, error: null });

    activePromise
      .then(({ routes }) => {
        if (cancelled) return;
        if (inFlightRef.current?.key === requestKey) {
          inFlightRef.current = null;
        }
        lastFetchedKeyRef.current = requestKey;

        if (!routes || routes.length === 0) {
          onRoutesComputedRef.current([], {
            isLoading: false,
            error: 'No drivable or walking route found between these Iligan locations.',
          });
          return;
        }

        rawRoutesRef.current = routes;
        const polylineGroups: google.maps.Polyline[][] = [];

        routes.forEach((route, idx) => {
          const isPrimary = idx === 0;
          const group = route.createPolylines();
          group.forEach((polyline) => {
            polyline.setOptions({
              strokeColor: isPrimary ? '#1D4ED8' : '#64748B',
              strokeOpacity: isPrimary ? 0.95 : 0.65,
              strokeWeight: isPrimary ? 6 : 4,
              zIndex: isPrimary ? 10 : 2,
              clickable: true,
            });
            polyline.addListener('click', () => {
              onSelectRouteIndexRef.current(idx);
            });
            polyline.setMap(map);
          });
          polylineGroups.push(group);
        });

        polylinesRef.current = polylineGroups;

        const firstRoute = routes[0];
        if (firstRoute.viewport) {
          map.fitBounds(firstRoute.viewport, 48);
        }

        const firstLeg = firstRoute.legs?.[0];
        const resolvedOrigin = firstLeg?.startLocation
          ? {
              lat: firstLeg.startLocation.lat,
              lng: firstLeg.startLocation.lng,
            }
          : undefined;
        const lastLeg = firstRoute.legs?.[firstRoute.legs.length - 1];
        const resolvedDest = lastLeg?.endLocation
          ? {
              lat: lastLeg.endLocation.lat,
              lng: lastLeg.endLocation.lng,
            }
          : undefined;

        onEndpointCoordsResolvedRef.current({
          origin: resolvedOrigin,
          destination: resolvedDest,
        });

        const parsed = buildComputedRoutes(
          routes,
          originRef.current?.label ?? '',
          destinationRef.current?.label ?? '',
          transitLinesRef.current,
          trafficReportsRef.current,
          roadClosuresRef.current,
          upcomingEventsRef.current
        );

        onRoutesComputedRef.current(parsed, { isLoading: false, error: null });
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        if (inFlightRef.current?.key === requestKey) {
          inFlightRef.current = null;
        }
        lastFetchedKeyRef.current = requestKey;
        notifyIfQuotaError(err);
        console.error('Error computing routes:', err);
        onRoutesComputedRef.current([], {
          isLoading: false,
          error:
            err instanceof Error
              ? err.message
              : 'Unable to calculate route. Please refine your origin or destination.',
        });
      });

    return () => {
      cancelled = true;
    };
  }, [routesLib, map, originKey, destinationKey, viaKey, travelMode, computeCounter]);

  useEffect(() => {
    if (!originKey || !destinationKey || rawRoutesRef.current.length === 0) return;
    const parsed = buildComputedRoutes(
      rawRoutesRef.current,
      originRef.current?.label ?? '',
      destinationRef.current?.label ?? '',
      transitLines,
      trafficReports,
      roadClosures,
      upcomingEvents
    );
    onRoutesComputedRef.current(parsed, {
      isLoading: false,
      error: null,
      preserveSelection: true,
    });
  }, [originKey, destinationKey, transitLines, trafficReports, roadClosures, upcomingEvents]);

  useEffect(() => {
    polylinesRef.current.forEach((group, idx) => {
      const isSelected = idx === selectedRouteIndex;
      const isRecommendedFastest = fastestRecommendedIndex === idx;
      const option = routeOptions[idx];
      const isDisrupted = Boolean(option?.hasRoadClosure || option?.hasHeavyTraffic);

      let strokeColor = isSelected ? '#1D4ED8' : '#64748B';
      let strokeOpacity = isSelected ? 0.95 : 0.6;
      let strokeWeight = isSelected ? 6 : 4;
      let zIndex = isSelected ? 10 : 2;

      if (fastestRecommendedIndex !== null) {
        if (isRecommendedFastest && !isDisrupted) {
          strokeColor = '#059669';
          strokeOpacity = 0.95;
          strokeWeight = isSelected ? 6 : 5;
          zIndex = isSelected ? 12 : 9;
        } else if (isSelected && isDisrupted && fastestRecommendedIndex !== idx) {
          strokeColor = option?.hasRoadClosure ? '#DC2626' : '#D97706';
          strokeOpacity = 0.9;
          strokeWeight = 6;
          zIndex = 8;
        } else if (isSelected && fastestRecommendationKind === 'fastest-active' && !isDisrupted) {
          strokeColor = '#059669';
          strokeOpacity = 0.95;
          strokeWeight = 6;
          zIndex = 12;
        }
      }

      group.forEach((polyline) => {
        polyline.setOptions({
          strokeColor,
          strokeOpacity,
          strokeWeight,
          zIndex,
        });
      });
    });

    const chosen = rawRoutesRef.current[selectedRouteIndex];
    if (map && chosen?.viewport) {
      map.fitBounds(chosen.viewport, 48);
    }
  }, [
    selectedRouteIndex,
    fastestRecommendedIndex,
    fastestRecommendationKind,
    routeOptions,
    map,
  ]);

  useEffect(() => {
    return () => {
      clearAllPolylines();
    };
  }, []);

  return null;
}

function TrafficOverlayManager({ enabled }: { enabled: boolean }) {
  const map = useMap();
  const mapsLib = useMapsLibrary('maps');
  const layerRef = useRef<google.maps.TrafficLayer | null>(null);

  useEffect(() => {
    if (!map || !mapsLib) return;

    if (enabled) {
      if (!layerRef.current) {
        layerRef.current = new mapsLib.TrafficLayer();
      }
      layerRef.current.setMap(map);
    } else if (layerRef.current) {
      layerRef.current.setMap(null);
    }

    return () => {
      if (layerRef.current) {
        layerRef.current.setMap(null);
      }
    };
  }, [map, mapsLib, enabled]);

  return null;
}

function MapCameraFocus({
  focusedLocation,
}: {
  focusedLocation: MapViewportProps['focusedLocation'];
}) {
  const map = useMap();

  useEffect(() => {
    if (!map || !focusedLocation) return;
    map.panTo(focusedLocation.coordinates);
    map.setZoom(16);
  }, [map, focusedLocation]);

  return null;
}

function ReportMarkerWithInfo({
  report,
  isFocused,
  onSelect,
}: {
  report: TrafficReport;
  isFocused: boolean;
  onSelect: () => void;
}) {
  const [markerRef, marker] = useAdvancedMarkerRef();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (isFocused) setOpen(true);
  }, [isFocused]);

  if (!report.coordinates) return null;

  const pinColor =
    report.severity === 'Heavy'
      ? '#B91C1C'
      : report.severity === 'Moderate'
        ? '#B45309'
        : '#15803D';

  return (
    <>
      <AdvancedMarker
        ref={markerRef}
        position={report.coordinates}
        title={report.locationLabel}
        onClick={() => {
          setOpen(true);
          onSelect();
        }}
      >
        <Pin
          background={pinColor}
          borderColor="#FFFFFF"
          glyphColor="#FFFFFF"
          scale={1.05}
        />
      </AdvancedMarker>
      {open && marker && (
        <InfoWindow anchor={marker} onCloseClick={() => setOpen(false)} maxWidth={260}>
          <div className="p-1 text-slate-900">
            <div className="text-xs font-semibold text-slate-500">
              {report.severity} · {report.category}
            </div>
            <div className="text-sm font-semibold mt-0.5">{report.locationLabel}</div>
            <p className="text-xs text-slate-600 mt-1 leading-relaxed">{report.description}</p>
          </div>
        </InfoWindow>
      )}
    </>
  );
}

function ClosureMarkerWithInfo({
  closure,
  isFocused,
  onSelect,
}: {
  closure: RoadClosure;
  isFocused: boolean;
  onSelect: () => void;
}) {
  const [markerRef, marker] = useAdvancedMarkerRef();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (isFocused) setOpen(true);
  }, [isFocused]);

  if (!closure.coordinates) return null;

  return (
    <>
      <AdvancedMarker
        ref={markerRef}
        position={closure.coordinates}
        title={closure.streetSegment}
        onClick={() => {
          setOpen(true);
          onSelect();
        }}
      >
        <Pin
          background="#991B1B"
          borderColor="#FEF2F2"
          glyphColor="#FFFFFF"
          glyphText="!"
          scale={1.15}
        />
      </AdvancedMarker>
      {open && marker && (
        <InfoWindow anchor={marker} onCloseClick={() => setOpen(false)} maxWidth={270}>
          <div className="p-1 text-slate-900">
            <div className="text-xs font-semibold text-red-700">{closure.closureType}</div>
            <div className="text-sm font-semibold mt-0.5">{closure.streetSegment}</div>
            <p className="text-xs text-slate-600 mt-1">{closure.reason}</p>
            <p className="text-xs text-slate-700 mt-1 font-medium">
              Detour: {closure.recommendedDetour}
            </p>
          </div>
        </InfoWindow>
      )}
    </>
  );
}

function EventMarkerWithInfo({
  event,
  isFocused,
  onSelect,
}: {
  event: UpcomingEvent;
  isFocused: boolean;
  onSelect: () => void;
}) {
  const [markerRef, marker] = useAdvancedMarkerRef();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (isFocused) setOpen(true);
  }, [isFocused]);

  if (!event.coordinates) return null;

  return (
    <>
      <AdvancedMarker
        ref={markerRef}
        position={event.coordinates}
        title={event.title}
        onClick={() => {
          setOpen(true);
          onSelect();
        }}
      >
        <Pin
          background="#7C2D12"
          borderColor="#FEF3C7"
          glyphColor="#FFFFFF"
          glyphText="E"
          scale={1.15}
        />
      </AdvancedMarker>
      {open && marker && (
        <InfoWindow anchor={marker} onCloseClick={() => setOpen(false)} maxWidth={270}>
          <div className="p-1 text-slate-900">
            <div className="text-xs font-semibold text-amber-800">
              {event.closureImpact} · {event.eventDateLabel}
            </div>
            <div className="text-sm font-semibold mt-0.5">{event.title}</div>
            <p className="text-xs text-slate-600 mt-1">{event.venueOrCorridor}</p>
            <p className="text-xs text-slate-700 mt-1 font-medium">
              Detour: {event.recommendedDetour}
            </p>
          </div>
        </InfoWindow>
      )}
    </>
  );
}

export function MapViewport(props: MapViewportProps) {
  const {
    origin,
    destination,
    viaWaypoint,
    travelMode,
    computeCounter,
    selectedRouteIndex,
    onSelectRouteIndex,
    onRoutesComputed,
    fastestRecommendation,
    onApplyBypassWaypoint,
    routeOptions,
    transitLines,
    trafficReports,
    roadClosures,
    upcomingEvents,
    focusedLocation,
    onClearFocusedLocation,
    mapPickMode,
    onMapPick,
    reportDraftCoords,
  } = props;

  const [showTrafficLayer, setShowTrafficLayer] = useState(true);
  const [mapTypeId, setMapTypeId] = useState<'roadmap' | 'hybrid'>('roadmap');
  const [resolvedEndpointCoords, setResolvedEndpointCoords] = useState<{
    origin?: { lat: number; lng: number };
    destination?: { lat: number; lng: number };
  }>({});
  const [focusedMarkerRef, focusedMarker] = useAdvancedMarkerRef();

  const map = useMap();

  const originPinCoords = useMemo(
    () => origin?.coordinates ?? resolvedEndpointCoords.origin ?? null,
    [origin?.coordinates, resolvedEndpointCoords.origin]
  );
  const destPinCoords = useMemo(
    () => destination?.coordinates ?? resolvedEndpointCoords.destination ?? null,
    [destination?.coordinates, resolvedEndpointCoords.destination]
  );

  useEffect(() => {
    setResolvedEndpointCoords({});
  }, [origin?.query, destination?.query]);

  const handleMapClick = (ev: MapMouseEvent) => {
    if (!mapPickMode || !ev.detail.latLng) return;
    onMapPick({
      lat: ev.detail.latLng.lat,
      lng: ev.detail.latLng.lng,
    });
  };

  return (
    <div className="relative w-full h-full min-h-[420px] bg-slate-100">
      <GoogleMap
        mapId="DEMO_MAP_ID"
        defaultCenter={ILIGAN_CENTER}
        defaultZoom={13}
        mapTypeId={mapTypeId}
        gestureHandling="greedy"
        disableDefaultUI
        zoomControl
        onClick={handleMapClick}
        internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
        style={{ width: '100%', height: '100%' }}
      >
        <RouteManager
          origin={origin}
          destination={destination}
          viaWaypoint={viaWaypoint}
          travelMode={travelMode}
          computeCounter={computeCounter}
          selectedRouteIndex={selectedRouteIndex}
          fastestRecommendedIndex={
            fastestRecommendation ? fastestRecommendation.fastestRouteIndex : null
          }
          fastestRecommendationKind={fastestRecommendation?.kind ?? null}
          routeOptions={routeOptions}
          onSelectRouteIndex={onSelectRouteIndex}
          onRoutesComputed={onRoutesComputed}
          transitLines={transitLines}
          trafficReports={trafficReports}
          roadClosures={roadClosures}
          upcomingEvents={upcomingEvents}
          onEndpointCoordsResolved={setResolvedEndpointCoords}
        />

        <TrafficOverlayManager enabled={showTrafficLayer} />
        <MapCameraFocus focusedLocation={focusedLocation} />

        {originPinCoords && (
          <AdvancedMarker position={originPinCoords} title={origin?.label ?? 'Origin'}>
            <Pin
              background="#0F172A"
              borderColor="#FFFFFF"
              glyphColor="#FFFFFF"
              glyphText="A"
              scale={1.15}
            />
          </AdvancedMarker>
        )}

        {destPinCoords && (
          <AdvancedMarker position={destPinCoords} title={destination?.label ?? 'Destination'}>
            <Pin
              background="#1D4ED8"
              borderColor="#FFFFFF"
              glyphColor="#FFFFFF"
              glyphText="B"
              scale={1.15}
            />
          </AdvancedMarker>
        )}

        {reportDraftCoords && (
          <AdvancedMarker position={reportDraftCoords} title="Selected Report Location">
            <Pin
              background="#D97706"
              borderColor="#FFFFFF"
              glyphColor="#FFFFFF"
              glyphText="+"
              scale={1.15}
            />
          </AdvancedMarker>
        )}

        {trafficReports.map((report) => (
          <ReportMarkerWithInfo
            key={report.id}
            report={report}
            isFocused={focusedLocation?.id === report.id}
            onSelect={() => {}}
          />
        ))}

        {roadClosures.map((closure) => (
          <ClosureMarkerWithInfo
            key={closure.id}
            closure={closure}
            isFocused={focusedLocation?.id === closure.id}
            onSelect={() => {}}
          />
        ))}

        {upcomingEvents.map((ev) => (
          <EventMarkerWithInfo
            key={ev.id}
            event={ev}
            isFocused={focusedLocation?.id === ev.id}
            onSelect={() => {}}
          />
        ))}

        {focusedLocation &&
          !trafficReports.some((r) => r.id === focusedLocation.id && r.coordinates) &&
          !roadClosures.some((c) => c.id === focusedLocation.id && c.coordinates) &&
          !upcomingEvents.some((e) => e.id === focusedLocation.id && e.coordinates) && (
            <>
              <AdvancedMarker
                ref={focusedMarkerRef}
                position={focusedLocation.coordinates}
                title={focusedLocation.title}
              >
                <Pin
                  background={
                    focusedLocation.kind === 'closure'
                      ? '#991B1B'
                      : focusedLocation.kind === 'event'
                        ? '#7C2D12'
                        : '#B45309'
                  }
                  borderColor="#FFFFFF"
                  glyphColor="#FFFFFF"
                  scale={1.15}
                />
              </AdvancedMarker>
              {focusedMarker && (
                <InfoWindow
                  anchor={focusedMarker}
                  onCloseClick={onClearFocusedLocation}
                  maxWidth={260}
                >
                  <div className="p-1 text-slate-900">
                    <div className="text-sm font-semibold">{focusedLocation.title}</div>
                    <p className="text-xs text-slate-600 mt-1">{focusedLocation.subtitle}</p>
                  </div>
                </InfoWindow>
              )}
            </>
          )}
      </GoogleMap>

      {mapPickMode && (
        <div className="absolute top-4 left-1/2 -translate-x-1/2 z-20 bg-slate-900 text-white px-4 py-2 rounded-lg shadow-lg text-xs font-medium flex items-center gap-3">
          <span>
            Click anywhere on the Iligan City map to set{' '}
            {mapPickMode === 'origin'
              ? 'starting point'
              : mapPickMode === 'destination'
                ? 'destination'
                : 'report location'}
          </span>
        </div>
      )}

      <div className="absolute top-4 right-4 z-10 flex items-center gap-2 bg-white/95 backdrop-blur border border-slate-200 rounded-lg p-1 shadow-sm">
        <button
          type="button"
          onClick={() => setShowTrafficLayer((v) => !v)}
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
            showTrafficLayer
              ? 'bg-blue-700 text-white'
              : 'text-slate-700 hover:bg-slate-100'
          }`}
        >
          <Layers className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Live Traffic</span>
        </button>

        <button
          type="button"
          onClick={() => setMapTypeId((m) => (m === 'roadmap' ? 'hybrid' : 'roadmap'))}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 rounded-md transition-colors whitespace-nowrap shrink-0"
        >
          {mapTypeId === 'roadmap' ? (
            <>
              <Satellite className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Satellite</span>
            </>
          ) : (
            <>
              <MapIcon className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Road Map</span>
            </>
          )}
        </button>

        <button
          type="button"
          onClick={() => {
            if (!map) return;
            map.panTo(ILIGAN_CENTER);
            map.setZoom(13);
          }}
          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 rounded-md transition-colors whitespace-nowrap shrink-0"
          title="Recenter on Iligan City"
        >
          <LocateFixed className="w-3.5 h-3.5" aria-hidden="true" />
          <span className="hidden sm:inline">Iligan Center</span>
        </button>
      </div>

      {fastestRecommendation && !mapPickMode && (
        <div
          role="status"
          aria-live="polite"
          className="absolute bottom-10 left-3 right-14 sm:left-4 sm:right-auto sm:max-w-sm z-10 bg-white/95 backdrop-blur border border-emerald-300 rounded-lg p-3.5 shadow-md"
        >
          <div className="flex items-start gap-2.5">
            {fastestRecommendation.kind === 'fastest-active' ? (
              <CheckCircle2
                className="w-4 h-4 text-emerald-700 mt-0.5 shrink-0"
                aria-hidden="true"
              />
            ) : fastestRecommendation.kind === 'bypass' ? (
              <AlertTriangle
                className="w-4 h-4 text-amber-700 mt-0.5 shrink-0"
                aria-hidden="true"
              />
            ) : (
              <Navigation
                className="w-4 h-4 text-emerald-700 mt-0.5 shrink-0"
                aria-hidden="true"
              />
            )}

            <div className="min-w-0 flex-1 space-y-1">
              <div className="text-xs font-semibold text-slate-900">
                {fastestRecommendation.kind === 'alternative' ? (
                  <>
                    <span className="text-emerald-800">
                      {fastestRecommendation.isClearOfDisruptions
                        ? 'Fastest Clear Route'
                        : 'Fastest Available Route'}
                    </span>
                    <span className="text-slate-400 mx-1.5" aria-hidden="true">
                      ·
                    </span>
                    <span className="text-slate-700">
                      via {fastestRecommendation.fastestRouteSummary}
                    </span>
                  </>
                ) : fastestRecommendation.kind === 'bypass' ? (
                  <>
                    <span className="text-amber-800">Bypass Available</span>
                    <span className="text-slate-400 mx-1.5" aria-hidden="true">
                      ·
                    </span>
                    <span className="text-slate-700">
                      via {fastestRecommendation.bypassWaypointQuery?.replace(', Iligan City', '')}
                    </span>
                  </>
                ) : (
                  <>
                    <span className="text-emerald-800">
                      {fastestRecommendation.isClearOfDisruptions
                        ? 'Fastest Clear Route Active'
                        : 'Fastest Available Active'}
                    </span>
                    <span className="text-slate-400 mx-1.5" aria-hidden="true">
                      ·
                    </span>
                    <span className="text-slate-700">
                      via {fastestRecommendation.fastestRouteSummary}
                    </span>
                  </>
                )}
              </div>

              <p className="text-xs text-slate-600 leading-relaxed">
                {fastestRecommendation.disruptionSummary}
              </p>

              <div className="pt-1 flex items-center justify-between gap-3">
                <div className="text-xs font-mono tabular-nums text-slate-800 font-semibold">
                  {formatRouteDuration(fastestRecommendation.fastestDurationMillis)}
                  <span className="text-slate-400 font-sans mx-1.5" aria-hidden="true">
                    ·
                  </span>
                  <span className="text-slate-600 font-normal">
                    {formatRouteDistance(fastestRecommendation.fastestDistanceMeters)}
                  </span>
                  {fastestRecommendation.timeSavedMinutes && (
                    <>
                      <span className="text-slate-400 font-sans mx-1.5" aria-hidden="true">
                        ·
                      </span>
                      <span className="text-emerald-700">
                        {fastestRecommendation.timeSavedMinutes} min faster
                      </span>
                    </>
                  )}
                </div>

                {fastestRecommendation.kind === 'alternative' && (
                  <button
                    type="button"
                    onClick={() =>
                      onSelectRouteIndex(fastestRecommendation.fastestRouteIndex)
                    }
                    className="px-2.5 py-1 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-md transition-colors whitespace-nowrap shrink-0"
                  >
                    Switch Route
                  </button>
                )}

                {fastestRecommendation.kind === 'bypass' &&
                  fastestRecommendation.bypassWaypointQuery && (
                    <button
                      type="button"
                      onClick={() =>
                        onApplyBypassWaypoint(fastestRecommendation.bypassWaypointQuery!)
                      }
                      className="px-2.5 py-1 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-md transition-colors whitespace-nowrap shrink-0"
                    >
                      Apply Bypass
                    </button>
                  )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
