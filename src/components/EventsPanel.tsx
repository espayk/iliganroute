import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Calendar,
  Clock,
  MapPin,
  Navigation,
  Plus,
} from 'lucide-react';
import type { UpcomingEvent } from '../types/transit';

interface EventsPanelProps {
  events: UpcomingEvent[];
  isLoading: boolean;
  onLocateEvent: (event: UpcomingEvent) => void;
  onPreviewDetour: (event: UpcomingEvent) => void;
  onOpenEventModal: () => void;
}

type ImpactFilter = 'All' | 'Closures' | 'Delays';

export function EventsPanel({
  events,
  isLoading,
  onLocateEvent,
  onPreviewDetour,
  onOpenEventModal,
}: EventsPanelProps) {
  const [filter, setFilter] = useState<ImpactFilter>('All');

  const filteredEvents = useMemo(() => {
    if (filter === 'All') return events;
    if (filter === 'Closures') {
      return events.filter(
        (ev) =>
          ev.closureImpact === 'Full Road Closure' ||
          ev.closureImpact === 'Rolling Closure'
      );
    }
    return events.filter(
      (ev) =>
        ev.closureImpact === 'Partial Lane Closure' ||
        ev.closureImpact === 'Expect Delays'
    );
  }, [events, filter]);

  return (
    <div className="flex flex-col h-full">
      <div className="p-5 border-b border-slate-200 space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h1 className="text-lg font-bold tracking-tight text-slate-900">
              Upcoming Events &amp; Advisories
            </h1>
            <p className="text-xs text-slate-500 mt-1">
              Scheduled parades, markets, and runs that may trigger road closures or delays.
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenEventModal}
            className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-md transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Add Event</span>
          </button>
        </div>

        <div
          role="group"
          aria-label="Event impact filter"
          className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg"
        >
          <button
            type="button"
            onClick={() => setFilter('All')}
            className={`flex-1 px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
              filter === 'All'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            All Events
          </button>
          <button
            type="button"
            onClick={() => setFilter('Closures')}
            className={`flex-1 px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
              filter === 'Closures'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Road Closures
          </button>
          <button
            type="button"
            onClick={() => setFilter('Delays')}
            className={`flex-1 px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
              filter === 'Delays'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Lane / Delays
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto divide-y divide-slate-200">
        {isLoading ? (
          <div className="p-5 space-y-3">
            <div className="h-32 bg-slate-100 rounded-lg animate-pulse" />
            <div className="h-32 bg-slate-100 rounded-lg animate-pulse" />
          </div>
        ) : filteredEvents.length === 0 ? (
          <div className="p-8 text-center space-y-3">
            <p className="text-sm text-slate-600">
              No upcoming events match this filter.
            </p>
            <button
              type="button"
              onClick={onOpenEventModal}
              className="px-4 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors"
            >
              Announce Upcoming Event
            </button>
          </div>
        ) : (
          filteredEvents.map((ev) => {
            const isFullOrRolling =
              ev.closureImpact === 'Full Road Closure' ||
              ev.closureImpact === 'Rolling Closure';
            const impactColor = isFullOrRolling ? 'text-red-700' : 'text-amber-700';

            return (
              <div
                key={ev.id}
                className="p-5 bg-white hover:bg-slate-50/70 transition-colors"
              >
                <div className="flex items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <AlertTriangle
                      className={`w-3.5 h-3.5 shrink-0 ${impactColor}`}
                      aria-hidden="true"
                    />
                    <span className={`font-semibold ${impactColor}`}>
                      {ev.closureImpact}
                    </span>
                    <span className="text-slate-400" aria-hidden="true">
                      ·
                    </span>
                    <span className="text-slate-600 truncate">{ev.eventCategory}</span>
                  </div>
                  <span className="text-slate-500 font-medium shrink-0">
                    {ev.expectedTrafficImpact} Traffic
                  </span>
                </div>

                <h2 className="text-sm font-semibold text-slate-900 mt-1.5">
                  {ev.title}
                </h2>
                <div className="text-xs text-slate-600 mt-1">
                  {ev.venueOrCorridor}
                </div>

                <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600 font-mono tabular-nums">
                  <span className="inline-flex items-center gap-1.5">
                    <Calendar className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
                    <span>{ev.eventDateLabel}</span>
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
                    <span>{ev.timeWindow}</span>
                  </span>
                </div>

                <div className="mt-2.5 p-2.5 bg-slate-50 border border-slate-200 rounded-md text-xs text-slate-700">
                  <span className="font-semibold text-slate-900">Plan ahead: </span>
                  {ev.recommendedDetour}
                </div>

                {ev.affectedLines.length > 0 && (
                  <div className="mt-2.5 text-xs text-slate-500">
                    Affected PUV lines:{' '}
                    <span className="font-mono font-medium text-slate-800">
                      {ev.affectedLines.join(', ')}
                    </span>
                  </div>
                )}

                <div className="mt-3 pt-3 border-t border-slate-100 flex items-center justify-between gap-3 text-xs">
                  <span className="text-slate-400 truncate">{ev.organizer}</span>

                  <div className="flex items-center gap-3 shrink-0">
                    <button
                      type="button"
                      onClick={() => onLocateEvent(ev)}
                      className="inline-flex items-center gap-1 font-medium text-slate-700 hover:text-slate-900 whitespace-nowrap"
                    >
                      <MapPin className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Locate</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => onPreviewDetour(ev)}
                      className="inline-flex items-center gap-1 font-semibold text-blue-700 hover:text-blue-800 whitespace-nowrap"
                    >
                      <Navigation className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Preview Detour</span>
                    </button>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
