import React, { useEffect, useRef, useState } from 'react';
import { useMapsLibrary } from '@vis.gl/react-google-maps';
import { Crosshair, Loader2, MapPin } from 'lucide-react';
import { LatLngPoint } from '../data/geoCoords';
import { requestCurrentGpsPosition } from '../services/locationTracker';

interface PlaceSearchInputProps {
  value: string;
  onChange: (value: string) => void;
  onSelectPlace: (place: { address: string; coords: LatLngPoint }) => void;
  placeholder: string;
  ariaLabel: string;
  biasCenter?: LatLngPoint;
  required?: boolean;
}

interface SuggestionItem {
  id: string;
  mainText: string;
  secondaryText: string;
  fullText: string;
  toPlace?: () => {
    fetchFields: (opts: { fields: string[] }) => Promise<{
      place: {
        location?: { lat: () => number; lng: () => number };
        formattedAddress?: string;
        displayName?: string;
      };
    }>;
  };
}

const MAPS_API_KEY = import.meta.env.VITE_GOOGLE_MAPS_API_KEY || '';

const PlacesEnabledInput: React.FC<PlaceSearchInputProps> = ({
  value,
  onChange,
  onSelectPlace,
  placeholder,
  ariaLabel,
  biasCenter,
  required,
}) => {
  const placesLib = useMapsLibrary('places');
  const [suggestions, setSuggestions] = useState<SuggestionItem[]>([]);
  const [isOpen, setIsOpen] = useState(false);
  const [isLocating, setIsLocating] = useState(false);
  const [gpsError, setGpsError] = useState<string | null>(null);
  const sessionTokenRef = useRef<unknown>(null);
  const debounceRef = useRef<number | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const fetchSuggestions = (inputText: string) => {
    if (debounceRef.current) window.clearTimeout(debounceRef.current);
    const trimmed = inputText.trim();
    if (trimmed.length < 3 || !placesLib) {
      setSuggestions([]);
      return;
    }

    debounceRef.current = window.setTimeout(async () => {
      try {
        const lib = placesLib as unknown as {
          AutocompleteSuggestion?: {
            fetchAutocompleteSuggestions: (req: unknown) => Promise<{
              suggestions?: Array<{
                placePrediction?: {
                  placeId?: string;
                  text?: { toString: () => string };
                  mainText?: { text?: string };
                  secondaryText?: { text?: string };
                  toPlace: () => {
                    fetchFields: (opts: { fields: string[] }) => Promise<{
                      place: {
                        location?: { lat: () => number; lng: () => number };
                        formattedAddress?: string;
                        displayName?: string;
                      };
                    }>;
                  };
                };
              }>;
            }>;
          };
          AutocompleteSessionToken?: new () => unknown;
        };

        if (!lib.AutocompleteSuggestion?.fetchAutocompleteSuggestions) return;
        if (!sessionTokenRef.current && lib.AutocompleteSessionToken) {
          sessionTokenRef.current = new lib.AutocompleteSessionToken();
        }

        const { suggestions: raw } =
          await lib.AutocompleteSuggestion.fetchAutocompleteSuggestions({
            input: trimmed,
            sessionToken: sessionTokenRef.current,
            includedRegionCodes: ['pk'],
            ...(biasCenter
              ? { locationBias: { lat: biasCenter.lat, lng: biasCenter.lng, radius: 35000 } }
              : {}),
          });

        const parsed: SuggestionItem[] = [];
        for (let idx = 0; idx < (raw || []).length && parsed.length < 5; idx += 1) {
          const pred = raw?.[idx]?.placePrediction;
          if (!pred) continue;
          const fullText = pred.text?.toString() || '';
          const mainText = pred.mainText?.text || fullText;
          const secondaryText = pred.secondaryText?.text || '';
          parsed.push({
            id: pred.placeId || `${idx}_${mainText}`,
            mainText,
            secondaryText,
            fullText,
            toPlace: pred.toPlace ? () => pred.toPlace() : undefined,
          });
        }

        setSuggestions(parsed);
        setIsOpen(parsed.length > 0);
      } catch {
        setSuggestions([]);
      }
    }, 260);
  };

  const handlePickSuggestion = async (item: SuggestionItem) => {
    setIsOpen(false);
    setSuggestions([]);
    onChange(item.fullText || item.mainText);
    if (!item.toPlace) return;

    try {
      const placeObj = item.toPlace();
      const { place } = await placeObj.fetchFields({
        fields: ['location', 'formattedAddress', 'displayName'],
      });
      sessionTokenRef.current = null;
      const lat = place.location?.lat();
      const lng = place.location?.lng();
      const label = place.formattedAddress || place.displayName || item.fullText || item.mainText;
      if (typeof lat === 'number' && typeof lng === 'number') {
        onChange(label);
        onSelectPlace({ address: label, coords: { lat, lng } });
      }
    } catch {
      // Keep typed address if place details fail
    }
  };

  const handleUseMyGps = async () => {
    if (isLocating) return;
    setIsLocating(true);
    setGpsError(null);
    try {
      const pos = await requestCurrentGpsPosition();
      const label = `Current GPS (${pos.lat.toFixed(4)}, ${pos.lng.toFixed(4)})`;
      onChange(label);
      onSelectPlace({ address: label, coords: { lat: pos.lat, lng: pos.lng } });
      setIsOpen(false);
    } catch (err) {
      setGpsError(err instanceof Error ? err.message : 'Unable to read device GPS.');
    } finally {
      setIsLocating(false);
    }
  };

  return (
    <div ref={containerRef} className="relative flex-1">
      <div className="flex items-center gap-1.5">
        <input
          type="text"
          required={required}
          value={value}
          aria-label={ariaLabel}
          onChange={(e) => {
            onChange(e.target.value);
            fetchSuggestions(e.target.value);
          }}
          onFocus={() => {
            if (suggestions.length > 0) setIsOpen(true);
          }}
          placeholder={placeholder}
          className="w-full px-3 py-2 text-xs bg-stone-50 dark:bg-[#111718] border border-stone-200 dark:border-[#2a3738] rounded-xl text-stone-900 dark:text-stone-100 focus:bg-white dark:focus:bg-[#191f20] focus:outline-none focus:border-[#0f766e]"
        />
        <button
          type="button"
          onClick={handleUseMyGps}
          disabled={isLocating}
          title="Use my current device GPS location"
          aria-label={`Use my GPS for ${ariaLabel}`}
          className="px-2.5 py-2 text-[11px] font-semibold text-[#115e59] dark:text-[#5eead4] bg-[#e6f7f4] dark:bg-[#1f2829] border border-[#ccf0ea] dark:border-[#2a3738] hover:border-[#0f766e] rounded-xl inline-flex items-center gap-1 whitespace-nowrap shrink-0"
        >
          {isLocating ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin motion-reduce:animate-none" />
          ) : (
            <Crosshair className="w-3.5 h-3.5" />
          )}
          <span className="hidden sm:inline">GPS</span>
        </button>
      </div>

      {gpsError && (
        <p className="text-[11px] text-amber-700 dark:text-amber-300 mt-1">{gpsError}</p>
      )}

      {isOpen && suggestions.length > 0 && (
        <div className="absolute left-0 right-0 top-10 z-30 bg-white dark:bg-[#191f20] border border-stone-200 dark:border-[#2a3738] rounded-xl shadow-lg overflow-hidden divide-y divide-stone-100 dark:divide-[#1f2829]">
          {suggestions.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => void handlePickSuggestion(item)}
              className="w-full text-left px-3 py-2 hover:bg-[#f5f6f8] dark:hover:bg-[#1f2829] flex items-start gap-2 text-xs"
            >
              <MapPin className="w-3.5 h-3.5 text-[#0f766e] dark:text-[#5eead4] shrink-0 mt-0.5" />
              <div className="min-w-0">
                <p className="font-medium text-stone-900 dark:text-stone-100 truncate">
                  {item.mainText}
                </p>
                {item.secondaryText && (
                  <p className="text-[11px] text-stone-500 dark:text-stone-400 truncate">
                    {item.secondaryText}
                  </p>
                )}
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
};

const FallbackInput: React.FC<PlaceSearchInputProps> = ({
  value,
  onChange,
  onSelectPlace,
  placeholder,
  ariaLabel,
  required,
}) => {
  const [isLocating, setIsLocating] = useState(false);
  const [gpsError, setGpsError] = useState<string | null>(null);

  const handleUseMyGps = async () => {
    if (isLocating) return;
    setIsLocating(true);
    setGpsError(null);
    try {
      const pos = await requestCurrentGpsPosition();
      const label = `Current GPS (${pos.lat.toFixed(4)}, ${pos.lng.toFixed(4)})`;
      onChange(label);
      onSelectPlace({ address: label, coords: { lat: pos.lat, lng: pos.lng } });
    } catch (err) {
      setGpsError(err instanceof Error ? err.message : 'Unable to read device GPS.');
    } finally {
      setIsLocating(false);
    }
  };

  return (
    <div className="flex-1">
      <div className="flex items-center gap-1.5">
        <input
          type="text"
          required={required}
          value={value}
          aria-label={ariaLabel}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          className="w-full px-3 py-2 text-xs bg-stone-50 dark:bg-[#111718] border border-stone-200 dark:border-[#2a3738] rounded-xl text-stone-900 dark:text-stone-100 focus:bg-white dark:focus:bg-[#191f20] focus:outline-none focus:border-[#0f766e]"
        />
        <button
          type="button"
          onClick={handleUseMyGps}
          disabled={isLocating}
          title="Use my current device GPS location"
          aria-label={`Use my GPS for ${ariaLabel}`}
          className="px-2.5 py-2 text-[11px] font-semibold text-[#115e59] dark:text-[#5eead4] bg-[#e6f7f4] dark:bg-[#1f2829] border border-[#ccf0ea] dark:border-[#2a3738] hover:border-[#0f766e] rounded-xl inline-flex items-center gap-1 whitespace-nowrap shrink-0"
        >
          {isLocating ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin motion-reduce:animate-none" />
          ) : (
            <Crosshair className="w-3.5 h-3.5" />
          )}
          <span className="hidden sm:inline">GPS</span>
        </button>
      </div>
      {gpsError && (
        <p className="text-[11px] text-amber-700 dark:text-amber-300 mt-1">{gpsError}</p>
      )}
    </div>
  );
};

export const PlaceSearchInput: React.FC<PlaceSearchInputProps> = (props) => {
  if (!MAPS_API_KEY) {
    return <FallbackInput {...props} />;
  }
  return <PlacesEnabledInput {...props} />;
};
