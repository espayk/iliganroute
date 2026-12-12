import React from 'react';
import { AlertOctagon, Clock, MapPin, Navigation } from 'lucide-react';
import type { RoadClosure } from '../types/transit';

interface RoadClosuresPanelProps {
  closures: RoadClosure[];
  upcomingEventCount: number;
  isLoading: boolean;
  onLocateClosure: (closure: RoadClosure) => void;
  onPreviewDetour: (closure: RoadClosure) => void;
  onViewEvents: () => void;
}

export function RoadClosuresPanel({
  closures,
  upcomingEventCount,
  isLoading,
  onLocateClosure,
  onPreviewDetour,
  onViewEvents,
}: RoadClosuresPanelProps) {
  return (
    <div className="flex flex-col h-full">
      <div className="p-5 border-b border-slate-200 space-y-3">
        <div>
          <h1 className="text-lg font-bold tracking-tight text-slate-900">
            Road Closures &amp; Re-routing
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Official advisories, lane restrictions, and recommended commuter detours in Iligan City.
          </p>
        </div>

        {upcomingEventCount > 0 && (
          <div className="flex items-center justify-between gap-2 px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs">
            <span className="text-slate-700 font-mono tabular-nums">
              {upcomingEventCount} upcoming {upcomingEventCount === 1 ? 'event' : 'events'} with planned closures
            </span>
            <button
              type="button"
              onClick={onViewEvents}
              className="font-semibold text-blue-700 hover:text-blue-800 whitespace-nowrap shrink-0"
            >
              View Events
            </button>
          </div>
        )}
      </div>

      <div className="flex-1 overflow-y-auto divide-y divide-slate-200">
        {isLoading ? (
          <div className="p-5 space-y-3">
            <div className="h-32 bg-slate-100 rounded-lg animate-pulse" />
            <div className="h-32 bg-slate-100 rounded-lg animate-pulse" />
          </div>
        ) : closures.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">
            No active road closures announced at this time.
          </div>
        ) : (
          closures.map((closure) => {
            const typeColor =
              closure.closureType === 'Full Closure'
                ? 'text-red-700'
                : closure.closureType === 'One-Way Re-route'
                  ? 'text-amber-700'
                  : 'text-slate-700';

            return (
              <div key={closure.id} className="p-5 bg-white hover:bg-slate-50/70 transition-colors">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <AlertOctagon className={`w-3.5 h-3.5 shrink-0 ${typeColor}`} aria-hidden="true" />
                    <span className={`font-semibold ${typeColor}`}>
                      {closure.closureType}
                    </span>
                    <span className="text-slate-400" aria-hidden="true">·</span>
                    <span className="text-slate-500 truncate">{closure.corridorArea}</span>
                  </div>
                </div>

                <h2 className="text-sm font-semibold text-slate-900 mt-1.5">
                  {closure.streetSegment}
                </h2>

                <div className="mt-1.5 flex items-center gap-1.5 text-xs text-slate-600 font-mono tabular-nums">
                  <Clock className="w-3.5 h-3.5 text-slate-400 shrink-0" aria-hidden="true" />
                  <span>{closure.effectiveWindow}</span>
                </div>

                <p className="text-xs text-slate-600 mt-2 leading-relaxed">
                  {closure.reason}
                </p>

                <div className="mt-2.5 p-2.5 bg-slate-50 border border-slate-200 rounded-md text-xs text-slate-700">
                  <span className="font-semibold text-slate-900">Recommended detour: </span>
                  {closure.recommendedDetour}
                </div>

                {closure.affectedLines.length > 0 && (
                  <div className="mt-2.5 text-xs text-slate-500">
                    Affected PUV lines:{' '}
                    <span className="font-mono font-medium text-slate-800">
                      {closure.affectedLines.join(', ')}
                    </span>
                  </div>
                )}

                <div className="mt-3 pt-3 border-t border-slate-100 flex items-center justify-between gap-3 text-xs">
                  <span className="text-slate-400 truncate">{closure.announcedBy}</span>

                  <div className="flex items-center gap-3 shrink-0">
                    <button
                      type="button"
                      onClick={() => onLocateClosure(closure)}
                      className="inline-flex items-center gap-1 font-medium text-slate-700 hover:text-slate-900 whitespace-nowrap"
                    >
                      <MapPin className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Locate</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => onPreviewDetour(closure)}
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
