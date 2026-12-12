import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  MapPin,
  Plus,
  ThumbsUp,
} from 'lucide-react';
import type { TrafficReport, TrafficSeverity } from '../types/transit';

interface TrafficReportsPanelProps {
  reports: TrafficReport[];
  isLoading: boolean;
  onLocateReport: (report: TrafficReport) => void;
  onConfirmReport: (id: string) => Promise<void>;
  onOpenReportModal: () => void;
}

const SEVERITY_FILTERS: Array<'All' | TrafficSeverity> = [
  'All',
  'Heavy',
  'Moderate',
  'Clear',
];

function formatRelativeTime(iso: string): string {
  const diffMin = Math.max(1, Math.round((Date.now() - new Date(iso).getTime()) / 60000));
  if (diffMin < 60) return `${diffMin}m ago`;
  const hrs = Math.floor(diffMin / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
}

export function TrafficReportsPanel({
  reports,
  isLoading,
  onLocateReport,
  onConfirmReport,
  onOpenReportModal,
}: TrafficReportsPanelProps) {
  const [severityFilter, setSeverityFilter] = useState<'All' | TrafficSeverity>('All');
  const [confirmingId, setConfirmingId] = useState<string | null>(null);
  const [confirmedIds, setConfirmedIds] = useState<Record<string, boolean>>({});

  const filteredReports = useMemo(() => {
    if (severityFilter === 'All') return reports;
    return reports.filter((r) => r.severity === severityFilter);
  }, [reports, severityFilter]);

  const handleConfirm = async (id: string) => {
    if (confirmedIds[id] || confirmingId === id) return;
    setConfirmingId(id);
    try {
      await onConfirmReport(id);
      setConfirmedIds((prev) => ({ ...prev, [id]: true }));
    } finally {
      setConfirmingId(null);
    }
  };

  return (
    <div className="flex flex-col h-full">
      <div className="p-5 border-b border-slate-200 space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h1 className="text-lg font-bold tracking-tight text-slate-900">
              Commuter Traffic Reports
            </h1>
            <p className="text-xs text-slate-500 mt-1">
              Live crowd-sourced road conditions and PUV bottlenecks across Iligan.
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenReportModal}
            className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-md transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Add</span>
          </button>
        </div>

        <div
          role="group"
          aria-label="Traffic severity filter"
          className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg"
        >
          {SEVERITY_FILTERS.map((sev) => (
            <button
              key={sev}
              type="button"
              onClick={() => setSeverityFilter(sev)}
              className={`flex-1 px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                severityFilter === sev
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {sev}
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
        ) : filteredReports.length === 0 ? (
          <div className="p-8 text-center space-y-3">
            <p className="text-sm text-slate-600">
              No {severityFilter !== 'All' ? severityFilter.toLowerCase() : ''} traffic reports right now.
            </p>
            <button
              type="button"
              onClick={onOpenReportModal}
              className="px-4 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors"
            >
              Submit Traffic Update
            </button>
          </div>
        ) : (
          filteredReports.map((report) => {
            const isConfirmed = Boolean(confirmedIds[report.id]);
            const severityColor =
              report.severity === 'Heavy'
                ? 'text-red-700'
                : report.severity === 'Moderate'
                  ? 'text-amber-700'
                  : 'text-emerald-700';

            return (
              <div key={report.id} className="p-5 bg-white hover:bg-slate-50/70 transition-colors">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-1.5 min-w-0">
                    {report.severity === 'Heavy' ? (
                      <AlertTriangle className={`w-3.5 h-3.5 shrink-0 ${severityColor}`} aria-hidden="true" />
                    ) : report.severity === 'Moderate' ? (
                      <Clock className={`w-3.5 h-3.5 shrink-0 ${severityColor}`} aria-hidden="true" />
                    ) : (
                      <CheckCircle2 className={`w-3.5 h-3.5 shrink-0 ${severityColor}`} aria-hidden="true" />
                    )}
                    <span className={`font-semibold ${severityColor}`}>
                      {report.severity}
                    </span>
                    <span className="text-slate-400" aria-hidden="true">·</span>
                    <span className="text-slate-600 truncate">{report.category}</span>
                    <span className="text-slate-400" aria-hidden="true">·</span>
                    <span className="text-slate-500 truncate">{report.corridorArea}</span>
                  </div>
                  <span className="font-mono tabular-nums text-slate-400 shrink-0">
                    {formatRelativeTime(report.createdAt)}
                  </span>
                </div>

                <h2 className="text-sm font-semibold text-slate-900 mt-1.5">
                  {report.locationLabel}
                </h2>
                <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                  {report.description}
                </p>

                {report.detourSuggestion && (
                  <p className="text-xs text-slate-700 mt-2">
                    <span className="font-semibold text-slate-900">Detour tip: </span>
                    {report.detourSuggestion}
                  </p>
                )}

                {report.affectedLines.length > 0 && (
                  <div className="mt-2 text-xs text-slate-500">
                    Affected lines:{' '}
                    <span className="font-mono font-medium text-slate-800">
                      {report.affectedLines.join(', ')}
                    </span>
                  </div>
                )}

                <div className="mt-3 pt-3 border-t border-slate-100 flex items-center justify-between gap-3 text-xs">
                  <span className="text-slate-400">
                    Reported by {report.reporterName}
                  </span>

                  <div className="flex items-center gap-3 shrink-0">
                    <button
                      type="button"
                      onClick={() => void handleConfirm(report.id)}
                      disabled={isConfirmed || confirmingId === report.id}
                      className={`inline-flex items-center gap-1 font-medium transition-colors whitespace-nowrap ${
                        isConfirmed
                          ? 'text-emerald-700'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      <ThumbsUp className="w-3.5 h-3.5" aria-hidden="true" />
                      <span className="font-mono tabular-nums">
                        {isConfirmed ? 'Confirmed' : 'Confirm'} ({report.confirmations})
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => onLocateReport(report)}
                      className="inline-flex items-center gap-1 font-semibold text-blue-700 hover:text-blue-800 whitespace-nowrap"
                    >
                      <MapPin className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Locate</span>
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
