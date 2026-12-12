import type {
  ComputedRouteOption,
  FastestRouteRecommendation,
} from '../types/transit';

export function formatRouteDuration(ms: number): string {
  const totalMinutes = Math.max(1, Math.round(ms / 60000));
  if (totalMinutes < 60) return `${totalMinutes} min`;
  const hrs = Math.floor(totalMinutes / 60);
  const mins = totalMinutes % 60;
  return mins > 0 ? `${hrs} hr ${mins} min` : `${hrs} hr`;
}

export function formatRouteDistance(meters: number): string {
  if (meters < 1000) return `${Math.round(meters)} m`;
  return `${(meters / 1000).toFixed(1)} km`;
}

export function computeFastestRecommendation(
  routes: ComputedRouteOption[],
  selectedRouteIndex: number,
  activeViaWaypoint: string | null
): FastestRouteRecommendation | null {
  if (routes.length === 0) return null;

  const activeRoute = routes[selectedRouteIndex] ?? routes[0];
  const primaryRoute = routes[0];

  const anyDisrupted = routes.some((r) => r.hasRoadClosure || r.hasHeavyTraffic);
  if (!anyDisrupted) {
    return null;
  }

  const disruptedReference =
    activeRoute.hasRoadClosure || activeRoute.hasHeavyTraffic
      ? activeRoute
      : primaryRoute.hasRoadClosure || primaryRoute.hasHeavyTraffic
        ? primaryRoute
        : routes.find((r) => r.hasRoadClosure || r.hasHeavyTraffic) ?? activeRoute;

  const disruptionReason = disruptedReference.hasRoadClosure
    ? disruptedReference.hasHeavyTraffic
      ? 'Road closure and heavy traffic detected'
      : 'Road closure or restriction detected'
    : disruptedReference.trafficDelayMinutes >= 3
      ? `Heavy traffic delay (+${disruptedReference.trafficDelayMinutes} min)`
      : 'Heavy traffic reported';

  const disruptionSummary = `${disruptionReason} along ${disruptedReference.summary}.`;

  // 1. Look for an unblocked (clear of closures & heavy traffic) alternative
  const clearRoutes = routes
    .filter((r) => !r.hasRoadClosure && !r.hasHeavyTraffic)
    .sort((a, b) => a.durationMillis - b.durationMillis);

  if (clearRoutes.length > 0) {
    const bestClear = clearRoutes[0];
    const diffMinutes = Math.round(
      (disruptedReference.durationMillis - bestClear.durationMillis) / 60000
    );

    return {
      kind:
        bestClear.index === selectedRouteIndex ? 'fastest-active' : 'alternative',
      isClearOfDisruptions: true,
      disruptionSummary,
      fastestRouteIndex: bestClear.index,
      fastestRouteSummary: bestClear.summary,
      fastestDurationMillis: bestClear.durationMillis,
      fastestDistanceMeters: bestClear.distanceMeters,
      timeSavedMinutes: diffMinutes > 0 ? diffMinutes : undefined,
    };
  }

  // 2. If all returned paths hit a known local closure/jam and we have a bypass waypoint not yet active
  const bypassSource =
    [activeRoute, primaryRoute, ...routes].find(
      (r) =>
        r.recommendedDetourWaypoint &&
        r.recommendedDetourWaypoint.trim().toLowerCase() !==
          (activeViaWaypoint ?? '').trim().toLowerCase()
    ) ?? null;

  if (bypassSource?.recommendedDetourWaypoint) {
    return {
      kind: 'bypass',
      isClearOfDisruptions: false,
      disruptionSummary,
      fastestRouteIndex: activeRoute.index,
      fastestRouteSummary: activeRoute.summary,
      fastestDurationMillis: activeRoute.durationMillis,
      fastestDistanceMeters: activeRoute.distanceMeters,
      bypassWaypointQuery: bypassSource.recommendedDetourWaypoint,
      bypassLabel:
        bypassSource.recommendedDetourLabel ?? bypassSource.recommendedDetourWaypoint,
    };
  }

  // 3. Otherwise compare among all available routes by fewest closures then shortest duration
  const ranked = [...routes].sort((a, b) => {
    if (a.hasRoadClosure !== b.hasRoadClosure) {
      return a.hasRoadClosure ? 1 : -1;
    }
    return a.durationMillis - b.durationMillis;
  });

  const fastestAvailable = ranked[0];
  if (routes.length > 1) {
    const diffMinutes = Math.round(
      (disruptedReference.durationMillis - fastestAvailable.durationMillis) / 60000
    );
    return {
      kind:
        fastestAvailable.index === selectedRouteIndex
          ? 'fastest-active'
          : 'alternative',
      isClearOfDisruptions: false,
      disruptionSummary,
      fastestRouteIndex: fastestAvailable.index,
      fastestRouteSummary: fastestAvailable.summary,
      fastestDurationMillis: fastestAvailable.durationMillis,
      fastestDistanceMeters: fastestAvailable.distanceMeters,
      timeSavedMinutes: diffMinutes > 0 ? diffMinutes : undefined,
    };
  }

  // Single route with disruption and no bypass waypoint (e.g. live Google traffic only)
  return {
    kind: 'fastest-active',
    isClearOfDisruptions: false,
    disruptionSummary,
    fastestRouteIndex: fastestAvailable.index,
    fastestRouteSummary: fastestAvailable.summary,
    fastestDurationMillis: fastestAvailable.durationMillis,
    fastestDistanceMeters: fastestAvailable.distanceMeters,
  };
}
