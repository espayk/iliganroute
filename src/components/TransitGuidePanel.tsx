import React, { useMemo, useState } from 'react';
import { MapPin, Navigation, Search } from 'lucide-react';
import type { TransitLine, TransitVehicleType } from '../types/transit';

interface TransitGuidePanelProps {
  transitLines: TransitLine[];
  isLoading: boolean;
  onPreviewLineOnMap: (line: TransitLine) => void;
}

const FILTERS: Array<'All' | TransitVehicleType> = [
  'All',
  'Jeepney',
  'Modern PUV',
  'Bus',
];

export function TransitGuidePanel({
  transitLines,
  isLoading,
  onPreviewLineOnMap,
}: TransitGuidePanelProps) {
  const [search, setSearch] = useState('');
  const [vehicleFilter, setVehicleFilter] = useState<'All' | TransitVehicleType>('All');

  const filteredLines = useMemo(() => {
    const q = search.trim().toLowerCase();
    return transitLines.filter((line) => {
      if (vehicleFilter !== 'All' && line.vehicleType !== vehicleFilter) return false;
      if (!q) return true;
      const haystack = [
        line.code,
        line.name,
        line.vehicleType,
        ...line.viaCorridors,
        ...line.landmarks,
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [transitLines, search, vehicleFilter]);

  return (
    <div className="flex flex-col h-full">
      <div className="p-5 border-b border-slate-200 space-y-4">
        <div>
          <h1 className="text-lg font-bold tracking-tight text-slate-900">
            Jeepney &amp; Bus Directory
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Iligan City public utility jeepney (PUJ), modern PUV, and IBJT bus routes with fares and intervals.
          </p>
        </div>

        <div className="relative">
          <Search
            className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter by barangay, street, or line code (e.g. Tibanga, 1A)"
            className="w-full h-10 pl-9 pr-3 text-sm bg-white border border-slate-300 rounded-lg placeholder:text-slate-400 focus:outline-none focus:border-blue-700 focus:ring-2 focus:ring-blue-700/15"
          />
        </div>

        <div
          role="group"
          aria-label="Vehicle type filter"
          className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg"
        >
          {FILTERS.map((type) => (
            <button
              key={type}
              type="button"
              onClick={() => setVehicleFilter(type)}
              className={`flex-1 px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                vehicleFilter === type
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {type}
            </button>
          ))}
        </div>
      </div>

      <div className="flex-1 overflow-y-auto divide-y divide-slate-200">
        {isLoading ? (
          <div className="p-5 space-y-3">
            <div className="h-28 bg-slate-100 rounded-lg animate-pulse" />
            <div className="h-28 bg-slate-100 rounded-lg animate-pulse" />
          </div>
        ) : filteredLines.length === 0 ? (
          <div className="p-8 text-center space-y-2">
            <p className="text-sm font-medium text-slate-700">
              No transit routes match &ldquo;{search}&rdquo;
            </p>
            <button
              type="button"
              onClick={() => {
                setSearch('');
                setVehicleFilter('All');
              }}
              className="text-xs font-semibold text-blue-700 underline"
            >
              Reset filters
            </button>
          </div>
        ) : (
          filteredLines.map((line) => (
            <div key={line.id} className="p-5 bg-white hover:bg-slate-50/70 transition-colors">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-xs text-slate-500 flex items-center gap-1.5">
                    <span className="font-mono font-semibold text-slate-900">
                      Line {line.code}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{line.vehicleType}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">{line.headwayMinutes}</span>
                  </div>
                  <h2 className="text-sm font-semibold text-slate-900 mt-1">
                    {line.name}
                  </h2>
                </div>

                <span className="font-mono tabular-nums text-xs font-semibold text-slate-900 shrink-0">
                  {line.fareRangePhp}
                </span>
              </div>

              <div className="mt-2.5 text-xs text-slate-600 space-y-1">
                <div>
                  <span className="text-slate-400">Corridors: </span>
                  {line.viaCorridors.join(' → ')}
                </div>
                <div className="flex items-start gap-1.5 text-slate-500">
                  <MapPin className="w-3.5 h-3.5 mt-0.5 shrink-0 text-slate-400" aria-hidden="true" />
                  <span>Stops: {line.landmarks.join(' · ')}</span>
                </div>
              </div>

              <div className="mt-3 pt-3 border-t border-slate-100 flex items-center justify-between gap-3 text-xs">
                <span className="font-mono tabular-nums text-slate-500">
                  Hours: {line.operatingHours}
                </span>
                <button
                  type="button"
                  onClick={() => onPreviewLineOnMap(line)}
                  className="inline-flex items-center gap-1.5 font-semibold text-blue-700 hover:text-blue-800 whitespace-nowrap shrink-0"
                >
                  <Navigation className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Show Route on Map</span>
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
