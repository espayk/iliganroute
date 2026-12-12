import React, { useState } from 'react';
import {
  AlertTriangle,
  ArrowUpDown,
  Bike,
  Bus,
  Car,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Footprints,
  Navigation,
  X,
} from 'lucide-react';
import { PlaceSearchInput } from './PlaceSearchInput';
import type {
  ComputedRouteOption,
  FastestRouteRecommendation,
  PlaceEndpoint,
  TravelModeKey,
} from '../types/transit';
import {
  formatRouteDistance,
  formatRouteDuration,
} from '../utils/routeRecommendation';

interface RoutePlannerPanelProps {
  origin: PlaceEndpoint | null;
  destination: PlaceEndpoint | null;
  viaWaypoint: string | null;
  travelMode: TravelModeKey;
  onChangeOrigin: (ep: PlaceEndpoint | null) => void;
  onChangeDestination: (ep: PlaceEndpoint | null) => void;
  onClearViaWaypoint: () => void;
  onChangeTravelMode: (mode: TravelModeKey) => void;
  onSwapEndpoints: () => void;
  onComputeRoute: () => void;
  routes: ComputedRouteOption[];
  selectedRouteIndex: number;
  onSelectRouteIndex: (index: number) => void;
  fastestRecommendation: FastestRouteRecommendation | null;
  onApplyBypassWaypoint: (waypointQuery: string) => void;
  isLoading: boolean;
  error: string | null;
  mapPickMode: 'origin' | 'destination' | 'report' | null;
  onRequestMapPick: (target: 'origin' | 'destination') => void;
  onSelectPresetCorridor: (origin: PlaceEndpoint, destination: PlaceEndpoint) => void;
}

const PRESET_CORRIDORS: {
  label: string;
  origin: PlaceEndpoint;
  destination: PlaceEndpoint;
}[] = [
  {
    label: 'MSU-IIT (Tibanga) to Pala-o Market',
    origin: {
      label: 'MSU-IIT, Tibanga',
      query: 'MSU-IIT, Tibanga, Iligan City',
      coordinates: null,
    },
    destination: {
      label: 'Pala-o Public Market',
      query: 'Pala-o Public Market, Iligan City',
      coordinates: null,
    },
  },
  {
    label: 'IBJT Tambo Terminal to City Plaza',
    origin: {
      label: 'IBJT North (Tambo Terminal)',
      query: 'Integrated Bus and Jeepney Terminal Tambo, Iligan City',
      coordinates: null,
    },
    destination: {
      label: 'Iligan City Public Plaza',
      query: 'Iligan City Public Plaza, Iligan City',
      coordinates: null,
    },
  },
  {
    label: 'City Proper to Robinsons Place Iligan',
    origin: {
      label: 'Iligan City Hall',
      query: 'Iligan City Hall, Buhanginan Hills, Iligan City',
      coordinates: null,
    },
    destination: {
      label: 'Robinsons Place Iligan',
      query: 'Robinsons Place Iligan, Tubod, Iligan City',
      coordinates: null,
    },
  },
  {
    label: 'Hinaplanon to Buru-un',
    origin: {
      label: 'Hinaplanon',
      query: 'Hinaplanon, Iligan City',
      coordinates: null,
    },
    destination: {
      label: 'Buru-un',
      query: 'Buru-un, Iligan City',
      coordinates: null,
    },
  },
];

export function RoutePlannerPanel({
  origin,
  destination,
  viaWaypoint,
  travelMode,
  onChangeOrigin,
  onChangeDestination,
  onClearViaWaypoint,
  onChangeTravelMode,
  onSwapEndpoints,
  onComputeRoute,
  routes,
  selectedRouteIndex,
  onSelectRouteIndex,
  fastestRecommendation,
  onApplyBypassWaypoint,
  isLoading,
  error,
  mapPickMode,
  onRequestMapPick,
  onSelectPresetCorridor,
}: RoutePlannerPanelProps) {
  const [expandedStepsIndex, setExpandedStepsIndex] = useState<number | null>(0);

  return (
    <div className="flex flex-col h-full">
      <div className="p-5 border-b border-slate-200 space-y-4">
        <div>
          <h1 className="text-lg font-bold tracking-tight text-slate-900">
            Iligan Commuter Route Planner
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Compare primary and alternative corridors with estimated travel times and jeepney matches.
          </p>
        </div>

        <div className="space-y-3">
          <PlaceSearchInput
            id="origin-input"
            label="Starting Point"
            placeholder="Search barangay, landmark, or street in Iligan"
            value={origin}
            onChange={onChangeOrigin}
            onPickFromMap={() => onRequestMapPick('origin')}
            isPickingOnMap={mapPickMode === 'origin'}
            markerBadge="A"
          />

          <div className="flex items-center justify-between gap-2">
            <div className="h-px flex-1 bg-slate-200" />
            <button
              type="button"
              onClick={onSwapEndpoints}
              disabled={!origin && !destination}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium text-slate-600 hover:text-slate-900 bg-slate-100 hover:bg-slate-200/70 rounded-md transition-colors disabled:opacity-40 whitespace-nowrap shrink-0"
              title="Swap origin and destination"
            >
              <ArrowUpDown className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Swap</span>
            </button>
            <div className="h-px flex-1 bg-slate-200" />
          </div>

          <PlaceSearchInput
            id="destination-input"
            label="Destination"
            placeholder="Where are you heading?"
            value={destination}
            onChange={onChangeDestination}
            onPickFromMap={() => onRequestMapPick('destination')}
            isPickingOnMap={mapPickMode === 'destination'}
            markerBadge="B"
          />
        </div>

        {viaWaypoint && (
          <div className="flex items-center justify-between gap-2 px-3 py-2 bg-blue-50 border border-blue-200 rounded-lg text-xs text-blue-900">
            <span className="truncate">
              Detour via <span className="font-semibold">{viaWaypoint}</span>
            </span>
            <button
              type="button"
              onClick={onClearViaWaypoint}
              className="p-0.5 text-blue-700 hover:text-blue-950 shrink-0"
              aria-label="Remove detour waypoint"
            >
              <X className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
        )}

        <div className="flex items-center justify-between gap-3 pt-1">
          <div
            role="group"
            aria-label="Travel mode"
            className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg"
          >
            <button
              type="button"
              onClick={() => onChangeTravelMode('DRIVING')}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                travelMode === 'DRIVING'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Car className="w-3.5 h-3.5" aria-hidden="true" />
              <span>PUV / Car</span>
            </button>
            <button
              type="button"
              onClick={() => onChangeTravelMode('TWO_WHEELER')}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                travelMode === 'TWO_WHEELER'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Bike className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Moto</span>
            </button>
            <button
              type="button"
              onClick={() => onChangeTravelMode('WALKING')}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                travelMode === 'WALKING'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Footprints className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Walk</span>
            </button>
          </div>

          <button
            type="button"
            onClick={onComputeRoute}
            disabled={!origin || !destination || isLoading}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 disabled:bg-slate-300 disabled:cursor-not-allowed rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            <Navigation className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{isLoading ? 'Routing...' : 'Find Routes'}</span>
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto">
        {!origin || !destination ? (
          <div className="p-5 space-y-4">
            <div className="text-xs font-semibold text-slate-500">
              Popular Iligan Commuter Corridors
            </div>
            <div className="divide-y divide-slate-200 border border-slate-200 rounded-lg bg-white">
              {PRESET_CORRIDORS.map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => onSelectPresetCorridor(preset.origin, preset.destination)}
                  className="w-full text-left px-4 py-3 hover:bg-slate-50 transition-colors flex items-center justify-between gap-3"
                >
                  <div>
                    <div className="text-sm font-medium text-slate-900">
                      {preset.label}
                    </div>
                    <div className="text-xs text-slate-500 mt-0.5">
                      {preset.origin.label} · {preset.destination.label}
                    </div>
                  </div>
                  <span className="text-xs font-medium text-blue-700 whitespace-nowrap shrink-0">
                    Load
                  </span>
                </button>
              ))}
            </div>
          </div>
        ) : isLoading ? (
          <div className="p-5 space-y-3" aria-live="polite">
            <div className="h-24 bg-slate-100 rounded-lg animate-pulse" />
            <div className="h-24 bg-slate-100 rounded-lg animate-pulse" />
          </div>
        ) : error ? (
          <div className="p-5">
            <div
              role="alert"
              className="p-4 bg-red-50 border border-red-200 rounded-lg text-xs text-red-800 space-y-2"
            >
              <div className="font-semibold">Route calculation failed</div>
              <p>{error}</p>
              <button
                type="button"
                onClick={onComputeRoute}
                className="font-semibold underline text-red-900"
              >
                Try again
              </button>
            </div>
          </div>
        ) : routes.length === 0 ? (
          <div className="p-5 text-sm text-slate-500">
            Click &ldquo;Find Routes&rdquo; to calculate travel times and alternative corridors.
          </div>
        ) : (
          <div className="divide-y divide-slate-200">
            <div className="px-5 py-3 bg-slate-50 text-xs font-medium text-slate-600 flex items-center justify-between">
              <span>
                {routes.length} {routes.length === 1 ? 'route' : 'routes'} available
              </span>
              <span className="text-slate-500">Click a route to inspect on map</span>
            </div>

            {fastestRecommendation && (
              <div className="p-4 bg-emerald-50/70">
                <div className="border border-emerald-300 bg-white rounded-lg p-3.5 space-y-2">
                  <div className="flex items-start gap-2.5">
                    {fastestRecommendation.kind === 'bypass' ? (
                      <AlertTriangle
                        className="w-4 h-4 text-amber-700 mt-0.5 shrink-0"
                        aria-hidden="true"
                      />
                    ) : (
                      <CheckCircle2
                        className="w-4 h-4 text-emerald-700 mt-0.5 shrink-0"
                        aria-hidden="true"
                      />
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-semibold text-slate-900">
                        {fastestRecommendation.kind === 'alternative' ? (
                          <span className="text-emerald-800">
                            {fastestRecommendation.isClearOfDisruptions
                              ? 'Fastest Clear Route'
                              : 'Fastest Available Route'}{' '}
                            ·{' '}
                            {fastestRecommendation.fastestRouteIndex === 0
                              ? 'Primary Route'
                              : `Alternative ${fastestRecommendation.fastestRouteIndex}`}{' '}
                            via {fastestRecommendation.fastestRouteSummary}
                          </span>
                        ) : fastestRecommendation.kind === 'bypass' ? (
                          <span className="text-amber-800">
                            Bypass Recommended · via{' '}
                            {fastestRecommendation.bypassWaypointQuery?.replace(
                              ', Iligan City',
                              ''
                            )}
                          </span>
                        ) : (
                          <span className="text-emerald-800">
                            {fastestRecommendation.isClearOfDisruptions
                              ? 'Fastest Clear Route Active'
                              : 'Fastest Available Active'}{' '}
                            · via {fastestRecommendation.fastestRouteSummary}
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                        {fastestRecommendation.disruptionSummary}
                      </p>
                      {fastestRecommendation.kind === 'bypass' &&
                        fastestRecommendation.bypassLabel && (
                          <p className="text-xs text-slate-700 mt-1">
                            Suggested path: {fastestRecommendation.bypassLabel}
                          </p>
                        )}
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-3 pt-1">
                    <div className="text-xs font-mono tabular-nums text-slate-700">
                      <span className="font-semibold text-slate-900">
                        {formatRouteDuration(fastestRecommendation.fastestDurationMillis)}
                      </span>
                      <span className="text-slate-400 font-sans mx-1.5" aria-hidden="true">
                        ·
                      </span>
                      <span>
                        {formatRouteDistance(fastestRecommendation.fastestDistanceMeters)}
                      </span>
                      {fastestRecommendation.timeSavedMinutes && (
                        <>
                          <span
                            className="text-slate-400 font-sans mx-1.5"
                            aria-hidden="true"
                          >
                            ·
                          </span>
                          <span className="text-emerald-700 font-semibold">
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
                        className="px-3 py-1.5 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-md transition-colors whitespace-nowrap shrink-0"
                      >
                        Switch to Fastest
                      </button>
                    )}

                    {fastestRecommendation.kind === 'bypass' &&
                      fastestRecommendation.bypassWaypointQuery && (
                        <button
                          type="button"
                          onClick={() =>
                            onApplyBypassWaypoint(
                              fastestRecommendation.bypassWaypointQuery!
                            )
                          }
                          className="px-3 py-1.5 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-md transition-colors whitespace-nowrap shrink-0"
                        >
                          Route via Bypass
                        </button>
                      )}
                  </div>
                </div>
              </div>
            )}

            {routes.map((route) => {
              const isSelected = route.index === selectedRouteIndex;
              const isExpanded = expandedStepsIndex === route.index;
              const isFastestRecommended =
                fastestRecommendation !== null &&
                fastestRecommendation.kind !== 'bypass' &&
                fastestRecommendation.fastestRouteIndex === route.index;

              return (
                <div
                  key={route.index}
                  className={`p-5 transition-colors ${
                    isSelected ? 'bg-blue-50/40' : 'bg-white hover:bg-slate-50/80'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => onSelectRouteIndex(route.index)}
                    className="w-full text-left"
                  >
                    <div className="flex items-start justify-between gap-4">
                      <div className="min-w-0">
                        <div className="text-xs text-slate-500 flex items-center gap-1.5 flex-wrap">
                          <span
                            className={`font-semibold ${
                              isSelected ? 'text-blue-700' : 'text-slate-700'
                            }`}
                          >
                            {route.index === 0 ? 'Primary Route' : `Alternative ${route.index}`}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="truncate">{route.summary}</span>
                          {isFastestRecommended && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="font-semibold text-emerald-700">
                                Fastest Route
                              </span>
                            </>
                          )}
                          {!isFastestRecommended && route.hasRoadClosure && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="font-semibold text-red-700">
                                Road Closure
                              </span>
                            </>
                          )}
                          {!isFastestRecommended &&
                            !route.hasRoadClosure &&
                            route.hasHeavyTraffic && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="font-semibold text-amber-800">
                                  Heavy Traffic
                                </span>
                              </>
                            )}
                        </div>
                        <div className="mt-1 flex items-baseline gap-3 flex-wrap">
                          <span className="text-xl font-bold font-mono tabular-nums text-slate-900">
                            {formatRouteDuration(route.durationMillis)}
                          </span>
                          <span className="text-sm font-mono tabular-nums text-slate-500">
                            {formatRouteDistance(route.distanceMeters)}
                          </span>
                          {route.trafficDelayMinutes >= 2 && (
                            <span className="text-xs font-mono tabular-nums text-amber-800">
                              +{route.trafficDelayMinutes} min traffic
                            </span>
                          )}
                        </div>
                      </div>

                      <span
                        className={`text-xs font-semibold whitespace-nowrap shrink-0 mt-1 ${
                          isSelected ? 'text-blue-700' : 'text-slate-500'
                        }`}
                      >
                        {isSelected ? 'Active on Map' : 'Select'}
                      </span>
                    </div>
                  </button>

                  {route.corridorWarnings.length > 0 && (
                    <div className="mt-3 p-2.5 bg-amber-50 border border-amber-200 rounded-md space-y-1">
                      {route.corridorWarnings.map((warn, i) => (
                        <div
                          key={i}
                          className="flex items-start gap-2 text-xs text-amber-900"
                        >
                          <AlertTriangle
                            className="w-3.5 h-3.5 text-amber-700 mt-0.5 shrink-0"
                            aria-hidden="true"
                          />
                          <span>{warn}</span>
                        </div>
                      ))}
                    </div>
                  )}

                  {route.matchedTransitLines.length > 0 && (
                    <div className="mt-3 pt-3 border-t border-slate-100 space-y-1.5">
                      <div className="text-xs font-medium text-slate-500 flex items-center gap-1.5">
                        <Bus className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Suggested Jeepney / Bus Lines</span>
                      </div>
                      <div className="space-y-1">
                        {route.matchedTransitLines.map((line) => (
                          <div
                            key={line.id}
                            className="flex items-center justify-between text-xs text-slate-700"
                          >
                            <span className="truncate">
                              <span className="font-mono font-semibold text-slate-900">
                                {line.code}
                              </span>{' '}
                              <span aria-hidden="true">·</span> {line.name}
                            </span>
                            <span className="font-mono tabular-nums text-slate-600 shrink-0 ml-2">
                              {line.fareRangePhp}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {route.steps.length > 0 && (
                    <div className="mt-3">
                      <button
                        type="button"
                        onClick={() =>
                          setExpandedStepsIndex(isExpanded ? null : route.index)
                        }
                        className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-slate-900"
                      >
                        {isExpanded ? (
                          <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
                        ) : (
                          <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
                        )}
                        <span>
                          {isExpanded ? 'Hide' : 'Show'} {route.steps.length} turn-by-turn steps
                        </span>
                      </button>

                      {isExpanded && (
                        <ol className="mt-2.5 space-y-2 border-t border-slate-100 pt-2.5">
                          {route.steps.map((step, sIdx) => (
                            <li
                              key={sIdx}
                              className="flex items-start justify-between gap-3 text-xs text-slate-700"
                            >
                              <span className="leading-relaxed">
                                <span className="font-mono text-slate-400 mr-1.5">
                                  {String(sIdx + 1).padStart(2, '0')}.
                                </span>
                                {step.instruction}
                              </span>
                              <span className="font-mono tabular-nums text-slate-500 shrink-0">
                                {formatRouteDistance(step.distanceMeters)}
                              </span>
                            </li>
                          ))}
                        </ol>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
