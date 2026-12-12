import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Crosshair, Loader2, MapPin, Search, X } from 'lucide-react';
import { useMapsLibrary } from '@vis.gl/react-google-maps';
import { useAutocompleteSuggestions } from '../hooks/useAutocompleteSuggestions';
import { notifyIfQuotaError } from '../utils/quota';
import type { PlaceEndpoint } from '../types/transit';

interface PlaceSearchInputProps {
  id: string;
  label: string;
  placeholder: string;
  value: PlaceEndpoint | null;
  onChange: (endpoint: PlaceEndpoint | null) => void;
  onPickFromMap?: () => void;
  isPickingOnMap?: boolean;
  markerBadge?: string;
}

const ILIGAN_BIAS: google.maps.places.LocationBias = {
  center: { lat: 8.228, lng: 124.2452 },
  radius: 22000,
};

export function PlaceSearchInput({
  id,
  label,
  placeholder,
  value,
  onChange,
  onPickFromMap,
  isPickingOnMap = false,
  markerBadge,
}: PlaceSearchInputProps) {
  const placesLib = useMapsLibrary('places');
  const [inputText, setInputText] = useState(value?.label ?? '');
  const [isOpen, setIsOpen] = useState(false);
  const [isFetchingDetails, setIsFetchingDetails] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setInputText(value?.label ?? '');
  }, [value?.label]);

  useEffect(() => {
    const handleOutsideClick = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  const shouldSuggest = isOpen && inputText.trim() !== (value?.label ?? '').trim();

  const { suggestions, isLoading, error, retry, resetSession } =
    useAutocompleteSuggestions(
      inputText,
      {
        locationBias: ILIGAN_BIAS,
        includedRegionCodes: ['ph'],
      },
      shouldSuggest
    );

  const handleSelectSuggestion = useCallback(
    async (suggestion: google.maps.places.AutocompleteSuggestion) => {
      if (!placesLib || !suggestion.placePrediction) return;
      const pred = suggestion.placePrediction;
      const place = pred.toPlace();
      setIsFetchingDetails(true);
      try {
        await place.fetchFields({
          fields: ['displayName', 'formattedAddress', 'location'],
        });
        const displayName = place.displayName || pred.text.text;
        const formattedAddress = place.formattedAddress || pred.text.text;
        const loc = place.location;
        const coords = loc ? { lat: loc.lat(), lng: loc.lng() } : null;

        setInputText(displayName);
        setIsOpen(false);
        resetSession();
        onChange({
          label: displayName,
          query: formattedAddress,
          coordinates: coords,
        });
      } catch (err) {
        notifyIfQuotaError(err);
        console.error('Failed to fetch place fields:', err);
        setInputText(pred.text.text);
        setIsOpen(false);
        resetSession();
        onChange({
          label: pred.text.text,
          query: pred.text.text,
          coordinates: null,
        });
      } finally {
        setIsFetchingDetails(false);
      }
    },
    [placesLib, onChange, resetSession]
  );

  const handleManualCommit = () => {
    const trimmed = inputText.trim();
    if (!trimmed) {
      onChange(null);
      return;
    }
    const queryWithCity = trimmed.toLowerCase().includes('iligan')
      ? trimmed
      : `${trimmed}, Iligan City`;
    setIsOpen(false);
    onChange({
      label: trimmed,
      query: queryWithCity,
      coordinates: null,
    });
  };

  return (
    <div ref={containerRef} className="relative">
      <div className="flex items-center justify-between mb-1.5">
        <label htmlFor={id} className="text-xs font-medium text-slate-700">
          {label}
        </label>
        {onPickFromMap && (
          <button
            type="button"
            onClick={onPickFromMap}
            className={`inline-flex items-center gap-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded px-1.5 py-0.5 ${
              isPickingOnMap
                ? 'bg-blue-700 text-white'
                : 'text-blue-700 hover:bg-blue-50'
            }`}
          >
            <Crosshair className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{isPickingOnMap ? 'Click map...' : 'Pick on map'}</span>
          </button>
        )}
      </div>

      <div className="relative flex items-center">
        <div className="absolute left-3 flex items-center pointer-events-none">
          {markerBadge ? (
            <span className="w-5 h-5 rounded bg-slate-900 text-white font-mono text-[11px] font-semibold flex items-center justify-center">
              {markerBadge}
            </span>
          ) : (
            <MapPin className="w-4 h-4 text-slate-400" aria-hidden="true" />
          )}
        </div>
        <input
          id={id}
          type="text"
          value={inputText}
          placeholder={placeholder}
          onFocus={() => setIsOpen(true)}
          onChange={(e) => {
            setInputText(e.target.value);
            setIsOpen(true);
            if (!e.target.value.trim()) {
              onChange(null);
            }
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              handleManualCommit();
            }
          }}
          className="w-full h-10 pl-10 pr-9 text-sm text-slate-900 bg-white border border-slate-300 rounded-lg placeholder:text-slate-400 focus:outline-none focus:border-blue-700 focus:ring-2 focus:ring-blue-700/15 transition-colors"
        />

        {(isLoading || isFetchingDetails) && (
          <Loader2
            className="w-4 h-4 text-slate-400 animate-spin absolute right-3"
            aria-label="Searching places"
          />
        )}

        {!isLoading && !isFetchingDetails && inputText && (
          <button
            type="button"
            aria-label={`Clear ${label}`}
            onClick={() => {
              setInputText('');
              onChange(null);
              resetSession();
            }}
            className="absolute right-2.5 p-1 text-slate-400 hover:text-slate-700 rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
          >
            <X className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        )}
      </div>

      {isOpen && (suggestions.length > 0 || error || (inputText.trim().length >= 2 && !isLoading)) && (
        <div className="absolute z-30 left-0 right-0 mt-1.5 bg-white border border-slate-200 rounded-lg shadow-lg overflow-hidden">
          {error && (
            <div className="px-3 py-2.5 text-xs text-red-700 bg-red-50 flex items-center justify-between gap-2">
              <span>Place suggestions unavailable.</span>
              <button
                type="button"
                onClick={retry}
                className="font-semibold underline whitespace-nowrap shrink-0"
              >
                Retry
              </button>
            </div>
          )}

          {suggestions.length > 0 && (
            <ul className="divide-y divide-slate-100 max-h-56 overflow-y-auto">
              {suggestions.map((suggestion) => {
                const pred = suggestion.placePrediction;
                if (!pred) return null;
                return (
                  <li key={pred.placeId || pred.text.text}>
                    <button
                      type="button"
                      onClick={() => void handleSelectSuggestion(suggestion)}
                      className="w-full text-left px-3 py-2.5 text-sm text-slate-800 hover:bg-slate-50 flex items-start gap-2.5 transition-colors"
                    >
                      <MapPin
                        className="w-4 h-4 text-slate-400 mt-0.5 shrink-0"
                        aria-hidden="true"
                      />
                      <span className="line-clamp-2">{pred.text.text}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}

          {inputText.trim().length >= 2 && (
            <button
              type="button"
              onClick={handleManualCommit}
              className="w-full text-left px-3 py-2 text-xs font-medium text-blue-700 bg-slate-50 hover:bg-blue-50 border-t border-slate-100 flex items-center gap-2 transition-colors"
            >
              <Search className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span className="truncate">Use &ldquo;{inputText.trim()}&rdquo; in Iligan City</span>
            </button>
          )}
        </div>
      )}
    </div>
  );
}
