import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { APIProvider, useMapsLibrary } from '@vis.gl/react-google-maps';
import { MapViewport } from './components/MapViewport';
import { RoutePlannerPanel } from './components/RoutePlannerPanel';
import { TransitGuidePanel } from './components/TransitGuidePanel';
import { TrafficReportsPanel } from './components/TrafficReportsPanel';
import { RoadClosuresPanel } from './components/RoadClosuresPanel';
import { EventsPanel } from './components/EventsPanel';
import { ReportModal, type ReportModalMode } from './components/ReportModal';
import { notifyIfQuotaError } from './utils/quota';
import { computeFastestRecommendation } from './utils/routeRecommendation';
import type {
  ClosureType,
  ComputedRouteOption,
  EventCategory,
  EventClosureImpact,
  PlaceEndpoint,
  RoadClosure,
  TrafficCategory,
  TrafficReport,
  TrafficSeverity,
  TransitLine,
  TravelModeKey,
  UpcomingEvent,
} from './types/transit';

type NavTab = 'planner' | 'transit' | 'traffic' | 'closures' | 'events';

const MAPS_API_KEY = import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined;

interface FocusedLocation {
  id: string;
  title: string;
  subtitle: string;
  coordinates: { lat: number; lng: number };
  kind: 'report' | 'closure' | 'event';
}

function IliganRouteWorkspace() {
  const placesLib = useMapsLibrary('places');

  const [activeTab, setActiveTab] = useState<NavTab>('planner');
  const [transitLines, setTransitLines] = useState<TransitLine[]>([]);
  const [trafficReports, setTrafficReports] = useState<TrafficReport[]>([]);
  const [roadClosures, setRoadClosures] = useState<RoadClosure[]>([]);
  const [upcomingEvents, setUpcomingEvents] = useState<UpcomingEvent[]>([]);
  const [dataLoading, setDataLoading] = useState(true);

  const [origin, setOrigin] = useState<PlaceEndpoint | null>(null);
  const [destination, setDestination] = useState<PlaceEndpoint | null>(null);
  const [viaWaypoint, setViaWaypoint] = useState<string | null>(null);
  const [travelMode, setTravelMode] = useState<TravelModeKey>('DRIVING');
  const [computeCounter, setComputeCounter] = useState(0);

  const [computedRoutes, setComputedRoutes] = useState<ComputedRouteOption[]>([]);
  const [selectedRouteIndex, setSelectedRouteIndex] = useState(0);
  const [routeLoading, setRouteLoading] = useState(false);
  const [routeError, setRouteError] = useState<string | null>(null);

  const [focusedLocation, setFocusedLocation] = useState<FocusedLocation | null>(null);
  const [mapPickMode, setMapPickMode] = useState<'origin' | 'destination' | 'report' | null>(
    null
  );

  const [reportModalOpen, setReportModalOpen] = useState(false);
  const [reportModalMode, setReportModalMode] = useState<ReportModalMode>('traffic');
  const [reportDraftLocation, setReportDraftLocation] = useState<PlaceEndpoint | null>(null);
  const [locateMessage, setLocateMessage] = useState<string | null>(null);
  const [logoLoadError, setLogoLoadError] = useState(false);

  useEffect(() => {
    let active = true;
    const loadInitialData = async () => {
      try {
        const [linesRes, reportsRes] = await Promise.all([
          fetch('/api/transit-lines'),
          fetch('/api/reports'),
        ]);
        if (!active) return;

        if (linesRes.ok) {
          const linesData = (await linesRes.json()) as { transitLines: TransitLine[] };
          setTransitLines(linesData.transitLines ?? []);
        }
        if (reportsRes.ok) {
          const reportsData = (await reportsRes.json()) as {
            trafficReports: TrafficReport[];
            roadClosures: RoadClosure[];
            upcomingEvents: UpcomingEvent[];
          };
          setTrafficReports(reportsData.trafficReports ?? []);
          setRoadClosures(reportsData.roadClosures ?? []);
          setUpcomingEvents(reportsData.upcomingEvents ?? []);
        }
      } catch (err) {
        console.error('Failed to load commuter data:', err);
      } finally {
        if (active) setDataLoading(false);
      }
    };
    void loadInitialData();
    return () => {
      active = false;
    };
  }, []);

  const fastestRecommendation = useMemo(
    () =>
      computeFastestRecommendation(
        computedRoutes,
        selectedRouteIndex,
        viaWaypoint
      ),
    [computedRoutes, selectedRouteIndex, viaWaypoint]
  );

  const handleRoutesComputed = useCallback(
    (
      routes: ComputedRouteOption[],
      meta: { isLoading: boolean; error: string | null; preserveSelection?: boolean }
    ) => {
      setRouteLoading(meta.isLoading);
      setRouteError(meta.error);
      if (!meta.isLoading) {
        setComputedRoutes(routes);
        if (!meta.preserveSelection) {
          setSelectedRouteIndex(0);
        }
      }
    },
    []
  );

  const handleApplyBypassWaypoint = useCallback((waypointQuery: string) => {
    setViaWaypoint(waypointQuery);
    setTravelMode('DRIVING');
    setActiveTab('planner');
    setComputeCounter((c) => c + 1);
  }, []);

  const handleComputeRoute = useCallback(() => {
    if (!origin || !destination) return;
    setComputeCounter((c) => c + 1);
  }, [origin, destination]);

  const handleSwapEndpoints = useCallback(() => {
    setOrigin(destination);
    setDestination(origin);
    setComputeCounter((c) => c + 1);
  }, [origin, destination]);

  const handleSelectPresetCorridor = useCallback(
    (presetOrigin: PlaceEndpoint, presetDest: PlaceEndpoint) => {
      setOrigin(presetOrigin);
      setDestination(presetDest);
      setViaWaypoint(null);
      setComputeCounter((c) => c + 1);
    },
    []
  );

  const handlePreviewLineOnMap = useCallback((line: TransitLine) => {
    setOrigin({
      label: `${line.code} Start · ${line.landmarks[0] ?? line.originQuery}`,
      query: line.originQuery,
      coordinates: null,
    });
    setDestination({
      label: `${line.code} End · ${line.landmarks[line.landmarks.length - 1] ?? line.destinationQuery}`,
      query: line.destinationQuery,
      coordinates: null,
    });
    setViaWaypoint(null);
    setTravelMode('DRIVING');
    setActiveTab('planner');
    setComputeCounter((c) => c + 1);
  }, []);

  const handlePreviewDetour = useCallback(
    (advisory: {
      detourOriginQuery: string;
      detourWaypointQuery: string;
      detourDestinationQuery: string;
    }) => {
      setOrigin({
        label: advisory.detourOriginQuery.replace(', Iligan City', ''),
        query: advisory.detourOriginQuery,
        coordinates: null,
      });
      setDestination({
        label: advisory.detourDestinationQuery.replace(', Iligan City', ''),
        query: advisory.detourDestinationQuery,
        coordinates: null,
      });
      setViaWaypoint(advisory.detourWaypointQuery);
      setTravelMode('DRIVING');
      setActiveTab('planner');
      setComputeCounter((c) => c + 1);
    },
    []
  );

  const resolveAndFocus = useCallback(
    async (
      id: string,
      title: string,
      subtitle: string,
      searchQuery: string,
      existingCoords: { lat: number; lng: number } | null,
      kind: 'report' | 'closure' | 'event'
    ) => {
      setLocateMessage(null);
      if (existingCoords) {
        setFocusedLocation({
          id,
          title,
          subtitle,
          coordinates: existingCoords,
          kind,
        });
        return;
      }

      if (!placesLib) {
        setLocateMessage('Maps search library is still loading.');
        return;
      }

      try {
        const { places } = await placesLib.Place.searchByText({
          textQuery: searchQuery,
          fields: ['location', 'displayName'],
          locationBias: {
            center: { lat: 8.228, lng: 124.2452 },
            radius: 22000,
          },
          maxResultCount: 1,
        });

        const foundLoc = places?.[0]?.location;
        if (!foundLoc) {
          setLocateMessage(`Could not pinpoint "${title}" on the map.`);
          return;
        }

        const coords = { lat: foundLoc.lat(), lng: foundLoc.lng() };
        if (kind === 'report') {
          setTrafficReports((prev) =>
            prev.map((r) => (r.id === id ? { ...r, coordinates: coords } : r))
          );
        } else if (kind === 'closure') {
          setRoadClosures((prev) =>
            prev.map((c) => (c.id === id ? { ...c, coordinates: coords } : c))
          );
        } else {
          setUpcomingEvents((prev) =>
            prev.map((e) => (e.id === id ? { ...e, coordinates: coords } : e))
          );
        }

        setFocusedLocation({
          id,
          title,
          subtitle,
          coordinates: coords,
          kind,
        });
      } catch (err) {
        notifyIfQuotaError(err);
        console.error('Failed to locate advisory:', err);
        setLocateMessage('Unable to resolve location on map right now.');
      }
    },
    [placesLib]
  );

  const handleConfirmReport = useCallback(async (id: string) => {
    const res = await fetch(`/api/reports/${encodeURIComponent(id)}/confirm`, {
      method: 'PATCH',
    });
    if (!res.ok) return;
    const data = (await res.json()) as { item: TrafficReport };
    setTrafficReports((prev) => prev.map((r) => (r.id === id ? data.item : r)));
  }, []);

  const handleSubmitReport = useCallback(
    async (payload: {
      reportType: ReportModalMode;
      locationLabel: string;
      corridorArea: string;
      severity?: TrafficSeverity;
      category?: TrafficCategory;
      closureType?: ClosureType;
      effectiveWindow?: string;
      eventTitle?: string;
      eventCategory?: EventCategory;
      closureImpact?: EventClosureImpact;
      eventDateLabel?: string;
      expectedTrafficImpact?: 'Heavy' | 'Moderate';
      description: string;
      detourSuggestion?: string;
      affectedLines: string[];
      reporterName: string;
      coordinates: { lat: number; lng: number } | null;
    }) => {
      const res = await fetch('/api/reports', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const errBody = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(errBody.error || 'Failed to publish update.');
      }
      const data = (await res.json()) as {
        item: TrafficReport | RoadClosure | UpcomingEvent;
      };
      if (data.item.type === 'closure') {
        const created = data.item;
        setRoadClosures((prev) => [created, ...prev]);
        setActiveTab('closures');
        if (created.coordinates) {
          setFocusedLocation({
            id: created.id,
            title: created.streetSegment,
            subtitle: created.reason,
            coordinates: created.coordinates,
            kind: 'closure',
          });
        }
      } else if (data.item.type === 'event') {
        const created = data.item;
        setUpcomingEvents((prev) => [created, ...prev]);
        setActiveTab('events');
        if (created.coordinates) {
          setFocusedLocation({
            id: created.id,
            title: created.title,
            subtitle: `${created.closureImpact} · ${created.eventDateLabel}`,
            coordinates: created.coordinates,
            kind: 'event',
          });
        }
      } else {
        const created = data.item;
        setTrafficReports((prev) => [created, ...prev]);
        setActiveTab('traffic');
        if (created.coordinates) {
          setFocusedLocation({
            id: created.id,
            title: created.locationLabel,
            subtitle: created.description,
            coordinates: created.coordinates,
            kind: 'report',
          });
        }
      }
    },
    []
  );

  const handleMapPick = useCallback(
    (coords: { lat: number; lng: number }) => {
      const label = `Pinned (${coords.lat.toFixed(4)}, ${coords.lng.toFixed(4)})`;
      const ep: PlaceEndpoint = {
        label,
        query: `${coords.lat},${coords.lng}`,
        coordinates: coords,
      };

      if (mapPickMode === 'origin') {
        setOrigin(ep);
        setMapPickMode(null);
        if (destination) setComputeCounter((c) => c + 1);
      } else if (mapPickMode === 'destination') {
        setDestination(ep);
        setMapPickMode(null);
        if (origin) setComputeCounter((c) => c + 1);
      } else if (mapPickMode === 'report') {
        setReportDraftLocation(ep);
        setMapPickMode(null);
        setReportModalOpen(true);
      }
    },
    [mapPickMode, origin, destination]
  );

  const navItems: { id: NavTab; label: string }[] = [
    { id: 'planner', label: 'Route Planner' },
    { id: 'transit', label: 'Jeepney & Bus' },
    { id: 'traffic', label: 'Traffic Reports' },
    { id: 'closures', label: 'Road Closures' },
    { id: 'events', label: 'Events' },
  ];

  return (
    <div className="flex flex-col h-full min-h-0 bg-slate-50 text-slate-900">
      {/* Top Bar Contract: Zone 1 (Brand Logo) — Zone 2 (Single-line nav links) — Zone 3 (1 primary CTA) */}
      <header className="bg-white border-b border-slate-200 px-4 sm:px-6 h-14 flex items-center justify-between gap-8 shrink-0">
        <a
          href="#top"
          onClick={(e) => {
            e.preventDefault();
            setActiveTab('planner');
          }}
          aria-label="IliganRoute Home"
          className="inline-flex items-center whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-blue-700 rounded-md"
        >
          {!logoLoadError ? (
            <img
              src="/assets/aistudio/Gemini_Generated_Image_xn2a6hxn2a6hxn2a_330bbf4c.jpeg"
              alt="IliganRoute"
              referrerPolicy="no-referrer"
              onError={() => setLogoLoadError(true)}
              className="w-[120px] h-10 object-cover object-[50%_53%] mix-blend-multiply brightness-[1.03] contrast-[1.04] select-none"
            />
          ) : (
            <span
              className="text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              IliganRoute
            </span>
          )}
        </a>

        <nav
          aria-label="Primary sections"
          className="hidden md:flex items-center gap-6 text-sm font-medium"
        >
          {navItems.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`py-4 border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'border-blue-700 text-slate-900 font-semibold'
                    : 'border-transparent text-slate-600 hover:text-slate-900'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={() => {
              setMapPickMode(null);
              setReportModalMode('traffic');
              setReportModalOpen(true);
            }}
            className="px-4 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            Report Update
          </button>
        </div>
      </header>

      {/* Mobile Navigation Strip */}
      <nav
        aria-label="Mobile sections"
        className="md:hidden bg-white border-b border-slate-200 px-2 flex items-center gap-1 overflow-x-auto shrink-0"
      >
        {navItems.map((item) => {
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveTab(item.id)}
              className={`px-3 py-2.5 text-xs font-medium border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                active
                  ? 'border-blue-700 text-slate-900 font-semibold'
                  : 'border-transparent text-slate-600'
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </nav>

      {/* Main Split Commuter Workspace */}
      <main className="flex-1 min-h-0 flex flex-col lg:flex-row">
        <aside className="w-full lg:w-[440px] xl:w-[470px] shrink-0 bg-white border-b lg:border-b-0 lg:border-r border-slate-200 flex flex-col min-h-0 max-h-[55vh] lg:max-h-none">
          {locateMessage && (
            <div className="px-5 py-2 bg-amber-50 border-b border-amber-200 text-xs text-amber-900 flex items-center justify-between">
              <span>{locateMessage}</span>
              <button
                type="button"
                onClick={() => setLocateMessage(null)}
                className="font-semibold underline ml-2"
              >
                Dismiss
              </button>
            </div>
          )}

          {activeTab === 'planner' && (
            <RoutePlannerPanel
              origin={origin}
              destination={destination}
              viaWaypoint={viaWaypoint}
              travelMode={travelMode}
              onChangeOrigin={setOrigin}
              onChangeDestination={setDestination}
              onClearViaWaypoint={() => {
                setViaWaypoint(null);
                setComputeCounter((c) => c + 1);
              }}
              onChangeTravelMode={(mode) => {
                setTravelMode(mode);
                if (origin && destination) setComputeCounter((c) => c + 1);
              }}
              onSwapEndpoints={handleSwapEndpoints}
              onComputeRoute={handleComputeRoute}
              routes={computedRoutes}
              selectedRouteIndex={selectedRouteIndex}
              onSelectRouteIndex={setSelectedRouteIndex}
              fastestRecommendation={fastestRecommendation}
              onApplyBypassWaypoint={handleApplyBypassWaypoint}
              isLoading={routeLoading}
              error={routeError}
              mapPickMode={mapPickMode}
              onRequestMapPick={(target) =>
                setMapPickMode((prev) => (prev === target ? null : target))
              }
              onSelectPresetCorridor={handleSelectPresetCorridor}
            />
          )}

          {activeTab === 'transit' && (
            <TransitGuidePanel
              transitLines={transitLines}
              isLoading={dataLoading}
              onPreviewLineOnMap={handlePreviewLineOnMap}
            />
          )}

          {activeTab === 'traffic' && (
            <TrafficReportsPanel
              reports={trafficReports}
              isLoading={dataLoading}
              onLocateReport={(report) =>
                void resolveAndFocus(
                  report.id,
                  report.locationLabel,
                  report.description,
                  report.searchQuery,
                  report.coordinates,
                  'report'
                )
              }
              onConfirmReport={handleConfirmReport}
              onOpenReportModal={() => {
                setMapPickMode(null);
                setReportModalMode('traffic');
                setReportModalOpen(true);
              }}
            />
          )}

          {activeTab === 'closures' && (
            <RoadClosuresPanel
              closures={roadClosures}
              upcomingEventCount={upcomingEvents.length}
              isLoading={dataLoading}
              onLocateClosure={(closure) =>
                void resolveAndFocus(
                  closure.id,
                  closure.streetSegment,
                  closure.reason,
                  closure.searchQuery,
                  closure.coordinates,
                  'closure'
                )
              }
              onPreviewDetour={handlePreviewDetour}
              onViewEvents={() => setActiveTab('events')}
            />
          )}

          {activeTab === 'events' && (
            <EventsPanel
              events={upcomingEvents}
              isLoading={dataLoading}
              onLocateEvent={(ev) =>
                void resolveAndFocus(
                  ev.id,
                  ev.title,
                  `${ev.closureImpact} · ${ev.eventDateLabel} (${ev.timeWindow})`,
                  ev.searchQuery,
                  ev.coordinates,
                  'event'
                )
              }
              onPreviewDetour={handlePreviewDetour}
              onOpenEventModal={() => {
                setMapPickMode(null);
                setReportModalMode('event');
                setReportModalOpen(true);
              }}
            />
          )}
        </aside>

        <section className="flex-1 min-h-[380px] lg:min-h-0 relative">
          <MapViewport
            origin={origin}
            destination={destination}
            viaWaypoint={viaWaypoint}
            travelMode={travelMode}
            computeCounter={computeCounter}
            selectedRouteIndex={selectedRouteIndex}
            onSelectRouteIndex={setSelectedRouteIndex}
            onRoutesComputed={handleRoutesComputed}
            fastestRecommendation={fastestRecommendation}
            onApplyBypassWaypoint={handleApplyBypassWaypoint}
            routeOptions={computedRoutes}
            transitLines={transitLines}
            trafficReports={trafficReports}
            roadClosures={roadClosures}
            upcomingEvents={upcomingEvents}
            focusedLocation={focusedLocation}
            onClearFocusedLocation={() => setFocusedLocation(null)}
            mapPickMode={mapPickMode}
            onMapPick={handleMapPick}
            reportDraftCoords={reportDraftLocation?.coordinates ?? null}
          />
        </section>
      </main>

      <ReportModal
        isOpen={reportModalOpen && mapPickMode !== 'report'}
        initialMode={reportModalMode}
        onClose={() => {
          setReportModalOpen(false);
          if (mapPickMode === 'report') setMapPickMode(null);
        }}
        transitLines={transitLines}
        draftLocation={reportDraftLocation}
        onChangeDraftLocation={setReportDraftLocation}
        onPickOnMap={() => setMapPickMode('report')}
        isPickingOnMap={mapPickMode === 'report'}
        onSubmitReport={handleSubmitReport}
      />
    </div>
  );
}

export default function App() {
  const [quotaExceeded, setQuotaExceeded] = useState(false);

  useEffect(() => {
    const handleQuota = () => setQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', handleQuota);
    return () => window.removeEventListener('gmp-quota-exceeded', handleQuota);
  }, []);

  return (
    <div className="flex flex-col h-screen w-screen overflow-hidden">
      {quotaExceeded && (
        <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm shrink-0">
          <span>
            Google Maps Platform quota reached. If you are the app owner, visit{' '}
            <a
              href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
              target="_blank"
              rel="noopener noreferrer"
              className="underline font-semibold text-amber-950 hover:text-amber-800"
            >
              maps developer site
            </a>{' '}
            for instructions to update your account.
          </span>
        </div>
      )}

      {!MAPS_API_KEY ? (
        <div className="flex-1 flex items-center justify-center p-6 bg-slate-50">
          <div className="max-w-md bg-white border border-slate-200 rounded-xl p-6 space-y-2 text-center">
            <h1 className="text-lg font-bold text-slate-900">Google Maps API Key Required</h1>
            <p className="text-sm text-slate-600">
              Enable Google Maps in AI Studio Secrets (<code className="font-mono text-xs">VITE_GOOGLE_MAPS_API_KEY</code>) to load Iligan City maps and routing.
            </p>
          </div>
        </div>
      ) : (
        <APIProvider
          apiKey={MAPS_API_KEY}
          language="en"
          region="PH"
          libraries={['places', 'routes', 'marker']}
        >
          <div className="flex-1 min-h-0">
            <IliganRouteWorkspace />
          </div>
        </APIProvider>
      )}
    </div>
  );
}
