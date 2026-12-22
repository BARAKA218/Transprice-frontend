import { useEffect, useRef } from 'react';
import { MapPin } from 'lucide-react';
import { hasGoogleMapsKey, loadGoogleMaps } from '../../services/googleMaps';

export default function PlaceAutocomplete({
  id,
  label,
  value = '',
  onChangeText,
  onPlaceSelect,
  placeholder,
  error,
  required = false,
  disabled = false,
}) {
  const inputRef = useRef(null);
  const selectHandlerRef = useRef(onPlaceSelect);
  selectHandlerRef.current = onPlaceSelect;

  useEffect(() => {
    if (!hasGoogleMapsKey() || !inputRef.current || disabled) return undefined;

    let cancelled = false;
    let listener = null;

    loadGoogleMaps()
      .then((maps) => {
        if (cancelled || !inputRef.current) return;
        const autocomplete = new maps.places.Autocomplete(inputRef.current, {
          fields: ['geometry', 'name', 'formatted_address'],
          componentRestrictions: { country: 'rw' },
        });
        listener = autocomplete.addListener('place_changed', () => {
          const place = autocomplete.getPlace();
          if (!place?.geometry?.location) return;
          const lat = place.geometry.location.lat();
          const lng = place.geometry.location.lng();
          selectHandlerRef.current?.({
            name: place.name || place.formatted_address || '',
            address: place.formatted_address || '',
            lat,
            lng,
          });
        });
        inputRef.current.dataset.autocompleteReady = 'true';
      })
      .catch(() => {
        if (inputRef.current) inputRef.current.dataset.autocompleteReady = 'false';
      });

    return () => {
      cancelled = true;
      if (listener?.remove) listener.remove();
    };
  }, [disabled]);

  return (
    <div>
      {label && (
        <label
          htmlFor={id}
          className="mb-1 block text-sm font-medium text-neutral-700 dark:text-neutral-300"
        >
          {label}
          {required && <span className="ml-0.5 text-red-500">*</span>}
        </label>
      )}
      <div className="relative">
        <MapPin
          size={16}
          className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-neutral-400"
        />
        <input
          id={id}
          ref={inputRef}
          type="text"
          value={value}
          onChange={(event) => onChangeText?.(event.target.value)}
          placeholder={placeholder}
          disabled={disabled}
          autoComplete="off"
          className={`w-full rounded-lg border bg-white py-2 pl-9 pr-3 text-sm text-neutral-900 transition-colors placeholder:text-neutral-400 focus:border-green-500 focus:outline-none focus:ring-2 focus:ring-green-500/20 disabled:cursor-not-allowed disabled:bg-neutral-100 dark:bg-neutral-800 dark:text-neutral-100 ${
            error
              ? 'border-red-400'
              : 'border-neutral-300 dark:border-neutral-600'
          }`}
        />
      </div>
      {error && <p className="mt-1 text-xs text-red-500">{error}</p>}
    </div>
  );
}
