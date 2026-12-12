import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { PlaceSearchInput } from './PlaceSearchInput';
import type {
  ClosureType,
  EventCategory,
  EventClosureImpact,
  PlaceEndpoint,
  TrafficCategory,
  TrafficSeverity,
  TransitLine,
} from '../types/transit';

export type ReportModalMode = 'traffic' | 'closure' | 'event';

interface ReportModalProps {
  isOpen: boolean;
  initialMode?: ReportModalMode;
  onClose: () => void;
  transitLines: TransitLine[];
  draftLocation: PlaceEndpoint | null;
  onChangeDraftLocation: (ep: PlaceEndpoint | null) => void;
  onPickOnMap: () => void;
  isPickingOnMap: boolean;
  onSubmitReport: (payload: {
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
  }) => Promise<void>;
}

const ILIGAN_AREAS = [
  'Poblacion / City Proper',
  'Tibanga',
  'Pala-o',
  'Tubod',
  'Tambo / Hinaplanon',
  'Buru-un',
  'Suarez / Tomas Cabili',
  'Ubaldo Laya / Del Carmen',
  'Tambacan',
];

export function ReportModal({
  isOpen,
  initialMode = 'traffic',
  onClose,
  transitLines,
  draftLocation,
  onChangeDraftLocation,
  onPickOnMap,
  isPickingOnMap,
  onSubmitReport,
}: ReportModalProps) {
  const [reportType, setReportType] = useState<ReportModalMode>(initialMode);
  const [corridorArea, setCorridorArea] = useState('Tibanga');
  const [severity, setSeverity] = useState<TrafficSeverity>('Moderate');
  const [category, setCategory] = useState<TrafficCategory>('Congestion');
  const [closureType, setClosureType] = useState<ClosureType>('Lane Restriction');
  const [effectiveWindow, setEffectiveWindow] = useState('Effective Immediately');

  const [eventTitle, setEventTitle] = useState('');
  const [eventCategory, setEventCategory] = useState<EventCategory>('Civic Parade');
  const [closureImpact, setClosureImpact] =
    useState<EventClosureImpact>('Partial Lane Closure');
  const [eventDateLabel, setEventDateLabel] = useState('Dec 12, 2026');
  const [expectedTrafficImpact, setExpectedTrafficImpact] = useState<'Heavy' | 'Moderate'>('Heavy');

  const [description, setDescription] = useState('');
  const [detourSuggestion, setDetourSuggestion] = useState('');
  const [selectedLines, setSelectedLines] = useState<string[]>([]);
  const [reporterName, setReporterName] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setReportType(initialMode);
      if (initialMode === 'event') {
        setEffectiveWindow('06:00 – 12:00');
      }
    } else {
      setFormError(null);
    }
  }, [isOpen, initialMode]);

  if (!isOpen) return null;

  const toggleLine = (code: string) => {
    setSelectedLines((prev) =>
      prev.includes(code) ? prev.filter((c) => c !== code) : [...prev, code]
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (reportType === 'event' && !eventTitle.trim()) {
      setFormError('Please enter the name of the upcoming event.');
      return;
    }
    if (!draftLocation?.label.trim()) {
      setFormError('Please select a street/landmark or pick a point on the map.');
      return;
    }
    if (!description.trim()) {
      setFormError('Please add a brief description of the traffic, closure, or event impact.');
      return;
    }

    setSubmitting(true);
    setFormError(null);
    try {
      await onSubmitReport({
        reportType,
        locationLabel: draftLocation.label.trim(),
        corridorArea,
        severity: reportType === 'traffic' ? severity : undefined,
        category: reportType === 'traffic' ? category : undefined,
        closureType: reportType === 'closure' ? closureType : undefined,
        effectiveWindow: reportType !== 'traffic' ? effectiveWindow : undefined,
        eventTitle: reportType === 'event' ? eventTitle.trim() : undefined,
        eventCategory: reportType === 'event' ? eventCategory : undefined,
        closureImpact: reportType === 'event' ? closureImpact : undefined,
        eventDateLabel: reportType === 'event' ? eventDateLabel.trim() : undefined,
        expectedTrafficImpact: reportType === 'event' ? expectedTrafficImpact : undefined,
        description: description.trim(),
        detourSuggestion: detourSuggestion.trim() || undefined,
        affectedLines: selectedLines,
        reporterName: reporterName.trim() || 'Commuter',
        coordinates: draftLocation.coordinates,
      });
      setEventTitle('');
      setDescription('');
      setDetourSuggestion('');
      setSelectedLines([]);
      onChangeDraftLocation(null);
      onClose();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to submit update.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-slate-900/45 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="report-modal-title"
    >
      <div className="w-full max-w-lg bg-white border border-slate-200 rounded-xl shadow-xl overflow-hidden max-h-[90vh] flex flex-col">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
          <div>
            <h2 id="report-modal-title" className="text-base font-bold text-slate-900">
              Submit Commuter Update
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Share live traffic, road closures, or upcoming events affecting Iligan roads.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-1.5 text-slate-400 hover:text-slate-700 rounded-md"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="p-6 space-y-4 overflow-y-auto">
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
            <button
              type="button"
              onClick={() => setReportType('traffic')}
              className={`flex-1 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                reportType === 'traffic'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Traffic Report
            </button>
            <button
              type="button"
              onClick={() => setReportType('closure')}
              className={`flex-1 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                reportType === 'closure'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Road Closure
            </button>
            <button
              type="button"
              onClick={() => setReportType('event')}
              className={`flex-1 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                reportType === 'event'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Upcoming Event
            </button>
          </div>

          {reportType === 'event' && (
            <div>
              <label htmlFor="event-title" className="block text-xs font-medium text-slate-700 mb-1.5">
                Event Name
              </label>
              <input
                id="event-title"
                type="text"
                value={eventTitle}
                onChange={(e) => setEventTitle(e.target.value)}
                placeholder="e.g. City Civic Parade or Night Market"
                className="w-full h-10 px-3 text-sm bg-white border border-slate-300 rounded-lg placeholder:text-slate-400 focus:outline-none focus:border-blue-700"
              />
            </div>
          )}

          <PlaceSearchInput
            id="report-location-input"
            label={reportType === 'event' ? 'Venue or Affected Corridor' : 'Street or Landmark'}
            placeholder="Search street/landmark or click Pick on map"
            value={draftLocation}
            onChange={onChangeDraftLocation}
            onPickFromMap={onPickOnMap}
            isPickingOnMap={isPickingOnMap}
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="report-area" className="block text-xs font-medium text-slate-700 mb-1.5">
                Barangay / Corridor
              </label>
              <select
                id="report-area"
                value={corridorArea}
                onChange={(e) => setCorridorArea(e.target.value)}
                className="w-full h-10 px-3 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-blue-700"
              >
                {ILIGAN_AREAS.map((area) => (
                  <option key={area} value={area}>
                    {area}
                  </option>
                ))}
              </select>
            </div>

            {reportType === 'traffic' ? (
              <div>
                <label htmlFor="report-severity" className="block text-xs font-medium text-slate-700 mb-1.5">
                  Traffic Flow
                </label>
                <select
                  id="report-severity"
                  value={severity}
                  onChange={(e) => setSeverity(e.target.value as TrafficSeverity)}
                  className="w-full h-10 px-3 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-blue-700"
                >
                  <option value="Heavy">Heavy Congestion</option>
                  <option value="Moderate">Moderate Slowdown</option>
                  <option value="Clear">Clear / Flowing</option>
                </select>
              </div>
            ) : reportType === 'closure' ? (
              <div>
                <label htmlFor="closure-type" className="block text-xs font-medium text-slate-700 mb-1.5">
                  Closure Type
                </label>
                <select
                  id="closure-type"
                  value={closureType}
                  onChange={(e) => setClosureType(e.target.value as ClosureType)}
                  className="w-full h-10 px-3 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-blue-700"
                >
                  <option value="Full Closure">Full Closure</option>
                  <option value="One-Way Re-route">One-Way Re-route</option>
                  <option value="Lane Restriction">Lane Restriction</option>
                </select>
              </div>
            ) : (
              <div>
                <label htmlFor="event-category" className="block text-xs font-medium text-slate-700 mb-1.5">
                  Event Type
                </label>
                <select
                  id="event-category"
                  value={eventCategory}
                  onChange={(e) => setEventCategory(e.target.value as EventCategory)}
                  className="w-full h-10 px-3 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-blue-700"
                >
                  <option value="Civic Parade">Civic Parade</option>
                  <option value="Festival & Market">Festival &amp; Market</option>
                  <option value="Sports & Run">Sports &amp; Fun Run</option>
                  <option value="Campus Event">Campus / School Event</option>
                </select>
              </div>
            )}
          </div>

          {reportType === 'traffic' ? (
            <div>
              <label htmlFor="report-category" className="block text-xs font-medium text-slate-700 mb-1.5">
                Cause / Category
              </label>
              <select
                id="report-category"
                value={category}
                onChange={(e) => setCategory(e.target.value as TrafficCategory)}
                className="w-full h-10 px-3 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-blue-700"
              >
                <option value="Congestion">General Congestion</option>
                <option value="PUV Queue">PUV / Jeepney Loading Queue</option>
                <option value="Roadwork">Roadwork / Drainage</option>
                <option value="Flooding">Flooding / Heavy Rain</option>
                <option value="Incident">Road Incident / Stalled Vehicle</option>
              </select>
            </div>
          ) : reportType === 'closure' ? (
            <div>
              <label htmlFor="closure-window" className="block text-xs font-medium text-slate-700 mb-1.5">
                Effective Schedule
              </label>
              <input
                id="closure-window"
                type="text"
                value={effectiveWindow}
                onChange={(e) => setEffectiveWindow(e.target.value)}
                placeholder="e.g. Today 14:00 – 19:00"
                className="w-full h-10 px-3 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-blue-700"
              />
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label htmlFor="event-date" className="block text-xs font-medium text-slate-700 mb-1.5">
                  Date(s)
                </label>
                <input
                  id="event-date"
                  type="text"
                  value={eventDateLabel}
                  onChange={(e) => setEventDateLabel(e.target.value)}
                  placeholder="e.g. Dec 12, 2026"
                  className="w-full h-10 px-3 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-blue-700"
                />
              </div>
              <div>
                <label htmlFor="event-time" className="block text-xs font-medium text-slate-700 mb-1.5">
                  Time Window
                </label>
                <input
                  id="event-time"
                  type="text"
                  value={effectiveWindow}
                  onChange={(e) => setEffectiveWindow(e.target.value)}
                  placeholder="e.g. 06:00 – 10:30"
                  className="w-full h-10 px-3 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-blue-700"
                />
              </div>
              <div>
                <label htmlFor="event-closure-impact" className="block text-xs font-medium text-slate-700 mb-1.5">
                  Road Impact
                </label>
                <select
                  id="event-closure-impact"
                  value={closureImpact}
                  onChange={(e) => setClosureImpact(e.target.value as EventClosureImpact)}
                  className="w-full h-10 px-3 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-blue-700"
                >
                  <option value="Full Road Closure">Full Closure</option>
                  <option value="Rolling Closure">Rolling Closure</option>
                  <option value="Partial Lane Closure">Partial Lane</option>
                  <option value="Expect Delays">Expect Delays</option>
                </select>
              </div>
            </div>
          )}

          {reportType === 'event' && (
            <div>
              <label htmlFor="event-traffic-level" className="block text-xs font-medium text-slate-700 mb-1.5">
                Expected Traffic Impact
              </label>
              <select
                id="event-traffic-level"
                value={expectedTrafficImpact}
                onChange={(e) => setExpectedTrafficImpact(e.target.value as 'Heavy' | 'Moderate')}
                className="w-full h-10 px-3 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-blue-700"
              >
                <option value="Heavy">Heavy Traffic Expected</option>
                <option value="Moderate">Moderate Slowdown Expected</option>
              </select>
            </div>
          )}

          <div>
            <label htmlFor="report-desc" className="block text-xs font-medium text-slate-700 mb-1.5">
              Details
            </label>
            <textarea
              id="report-desc"
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder={
                reportType === 'event'
                  ? 'Describe which lanes/streets will be closed or congested during the event...'
                  : 'Describe what commuters should expect along this street...'
              }
              className="w-full p-3 text-sm bg-white border border-slate-300 rounded-lg placeholder:text-slate-400 focus:outline-none focus:border-blue-700"
            />
          </div>

          <div>
            <label htmlFor="report-detour" className="block text-xs font-medium text-slate-700 mb-1.5">
              Suggested Alternative / Detour (Optional)
            </label>
            <input
              id="report-detour"
              type="text"
              value={detourSuggestion}
              onChange={(e) => setDetourSuggestion(e.target.value)}
              placeholder="e.g. Bypass via C3 Circumferential Rd or Quezon Ave"
              className="w-full h-10 px-3 text-sm bg-white border border-slate-300 rounded-lg placeholder:text-slate-400 focus:outline-none focus:border-blue-700"
            />
          </div>

          <div>
            <div className="text-xs font-medium text-slate-700 mb-1.5">
              Affected Jeepney / Bus Lines (Optional)
            </div>
            <div className="flex flex-wrap gap-1.5">
              {transitLines.map((line) => {
                const active = selectedLines.includes(line.code);
                return (
                  <button
                    key={line.id}
                    type="button"
                    onClick={() => toggleLine(line.code)}
                    className={`px-2.5 py-1 text-xs font-mono font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 ${
                      active
                        ? 'bg-slate-900 text-white border-slate-900'
                        : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                    }`}
                  >
                    {line.code}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label htmlFor="report-name" className="block text-xs font-medium text-slate-700 mb-1.5">
              {reportType === 'event' ? 'Organizer or Reporter (Optional)' : 'Your Name or Initials (Optional)'}
            </label>
            <input
              id="report-name"
              type="text"
              value={reporterName}
              onChange={(e) => setReporterName(e.target.value)}
              placeholder="e.g. A. Santos"
              className="w-full h-10 px-3 text-sm bg-white border border-slate-300 rounded-lg placeholder:text-slate-400 focus:outline-none focus:border-blue-700"
            />
          </div>

          {formError && (
            <div role="alert" className="p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-700">
              {formError}
            </div>
          )}

          <div className="pt-2 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 rounded-lg transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 disabled:bg-slate-400 rounded-lg transition-colors"
            >
              {submitting ? 'Publishing...' : 'Publish Update'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
