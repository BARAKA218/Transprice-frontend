import { useEffect, useRef, useState } from 'react';
import { MapPin, AlertTriangle, KeyRound } from 'lucide-react';
import { hasGoogleMapsKey, loadGoogleMaps } from '../../services/googleMaps';

const DEFAULT_CENTER = { lat: -1.9441, lng: 30.0619 };
const DEFAULT_ZOOM = 8;

function validPoint(point) {
  return (
    point &&
    Number.isFinite(Number(point.lat)) &&
    Number.isFinite(Number(point.lng))
  );
}

export default function RouteMap({
  origin = '',
  destination = '',
  originCoords,
  destinationCoords,
  stops = [],
  routePoints = [],
  height = 300,
  interactive = false,
}) {
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const overlaysRef = useRef([]);
  const [status, setStatus] = useState(hasGoogleMapsKey() ? 'loading' : 'missing-key');
  const [errorMessage, setErrorMessage] = useState('');
  const [directionsUnavailable, setDirectionsUnavailable] = useState(false);

  const stopPoints = (stops || [])
    .map((stop) => ({
      name: stop.name || stop.label || 'Stop',
      lat: Number(stop.lat ?? stop.latitude),
      lng: Number(stop.lng ?? stop.longitude),
    }))
    .filter(validPoint);

  const hasCoords = validPoint(originCoords) && validPoint(destinationCoords);
  const stopsKey = JSON.stringify(stopPoints);
  const routePointsKey = JSON.stringify(
    (routePoints || []).map((p) => [Number(p.lat), Number(p.lng)])
  );

  useEffect(() => {
    if (!hasGoogleMapsKey() || !hasCoords || !containerRef.current) return undefined;

    let cancelled = false;
    const overlays = overlaysRef.current;

    const clearOverlays = () => {
      overlays.forEach((overlay) => {
        if (overlay?.setMap) overlay.setMap(null);
        if (overlay?.close) overlay.close();
      });
      overlays.length = 0;
    };

    const drawFallbackPolyline = (maps, map, points) => {
      const polyline = new maps.Polyline({
        path: points,
        strokeColor: '#16a34a',
        strokeOpacity: 0.85,
        strokeWeight: 4,
      });
      polyline.setMap(map);
      overlays.push(polyline);
    };

    const init = async () => {
      try {
        const maps = await loadGoogleMaps();
        if (cancelled) return;

        const map = new maps.Map(containerRef.current, {
          center: DEFAULT_CENTER,
          zoom: DEFAULT_ZOOM,
          disableDefaultUI: !interactive,
          zoomControl: interactive,
          streetViewControl: false,
          mapTypeControl: false,
          fullscreenControl: interactive,
          clickableIcons: false,
        });
        mapRef.current = map;

        const originPoint = {
          lat: Number(originCoords.lat),
          lng: Number(originCoords.lng),
        };
        const destinationPoint = {
          lat: Number(destinationCoords.lat),
          lng: Number(destinationCoords.lng),
        };

        const markerPoints = [
          { ...originPoint, title: origin || 'Origin', color: '#16a34a', label: 'A' },
          ...stopPoints.map((stop, index) => ({
            lat: stop.lat,
            lng: stop.lng,
            title: stop.name,
            color: '#f59e0b',
            label: String(index + 1),
          })),
          {
            ...destinationPoint,
            title: destination || 'Destination',
            color: '#0f2645',
            label: 'B',
          },
        ];

        markerPoints.forEach((point) => {
          const marker = new maps.Marker({
            map,
            position: { lat: point.lat, lng: point.lng },
            title: point.title,
            label: {
              text: point.label,
              color: '#ffffff',
              fontSize: '11px',
              fontWeight: '700',
            },
            icon: {
              path: maps.SymbolPath.CIRCLE,
              scale: 11,
              fillColor: point.color,
              fillOpacity: 1,
              strokeColor: '#ffffff',
              strokeWeight: 3,
            },
          });

          const info = new maps.InfoWindow({ content: point.title });
          marker.addListener('click', () => info.open({ map, anchor: marker }));
          overlays.push(marker, info);
        });

        const bounds = new maps.LatLngBounds();
        markerPoints.forEach((point) => bounds.extend(point));

        const routePath =
          routePoints && routePoints.length >= 2
            ? routePoints.filter(validPoint).map((p) => ({
                lat: Number(p.lat),
                lng: Number(p.lng),
              }))
            : [];

        setDirectionsUnavailable(false);

        if (routePath.length >= 2) {
          drawFallbackPolyline(maps, map, routePath);
        } else {
          const directionsService = new maps.DirectionsService();
          const directionsRenderer = new maps.DirectionsRenderer({
            suppressMarkers: true,
            preserveViewport: true,
            polylineOptions: {
              strokeColor: '#16a34a',
              strokeOpacity: 0.9,
              strokeWeight: 4,
            },
          });
          directionsRenderer.setMap(map);
          overlays.push(directionsRenderer);

          directionsService.route(
            {
              origin: originPoint,
              destination: destinationPoint,
              waypoints: stopPoints.map((stop) => ({
                location: { lat: stop.lat, lng: stop.lng },
                stopover: true,
              })),
              travelMode: maps.TravelMode.DRIVING,
              optimizeWaypoints: false,
            },
            (result, directionStatus) => {
              if (cancelled) return;
              if (directionStatus === 'OK' && result) {
                directionsRenderer.setDirections(result);
              } else {
                setDirectionsUnavailable(true);
              }
            }
          );
        }

        map.fitBounds(bounds, 48);
        if (markerPoints.length === 1) map.setZoom(13);
        setStatus('ready');
      } catch (error) {
        if (!cancelled) {
          setErrorMessage(error.message);
          setStatus('error');
        }
      }
    };

    setStatus('loading');
    init();

    return () => {
      cancelled = true;
      clearOverlays();
      if (mapRef.current) {
        mapRef.current = null;
      }
      if (containerRef.current) {
        containerRef.current.innerHTML = '';
      }
    };
  }, [
    hasCoords,
    origin,
    destination,
    originCoords?.lat,
    originCoords?.lng,
    destinationCoords?.lat,
    destinationCoords?.lng,
    interactive,
    routePointsKey,
    stopsKey,
  ]);

  if (!hasGoogleMapsKey()) {
    return (
      <div
        className="flex flex-col items-center justify-center gap-2 bg-neutral-50 px-6 text-center dark:bg-neutral-900"
        style={{ height }}
      >
        <KeyRound size={30} className="text-amber-500" />
        <p className="text-sm font-medium text-neutral-700 dark:text-neutral-200">
          Google Maps key required
        </p>
        <p className="max-w-sm text-xs text-neutral-500 dark:text-neutral-400">
          Add <code className="rounded bg-neutral-200 px-1 dark:bg-neutral-700">VITE_GOOGLE_MAPS_API_KEY</code>{' '}
          to your <code className="rounded bg-neutral-200 px-1 dark:bg-neutral-700">.env</code> file and restart the dev server to see the route map.
        </p>
      </div>
    );
  }

  if (!hasCoords) {
    return (
      <div
        className="flex flex-col items-center justify-center gap-2 bg-neutral-50 px-6 text-center dark:bg-neutral-900"
        style={{ height }}
      >
        <MapPin size={30} className="text-neutral-300" />
        <p className="text-sm font-medium text-neutral-500 dark:text-neutral-300">
          {origin || 'Origin'} → {destination || 'Destination'}
        </p>
        <p className="text-xs text-neutral-400">
          Map preview not available until this route has origin and destination coordinates.
        </p>
      </div>
    );
  }

  if (status === 'error') {
    return (
      <div
        className="flex flex-col items-center justify-center gap-2 bg-neutral-50 px-6 text-center dark:bg-neutral-900"
        style={{ height }}
      >
        <AlertTriangle size={30} className="text-amber-500" />
        <p className="text-sm font-medium text-neutral-700 dark:text-neutral-200">
          Map could not load
        </p>
        <p className="max-w-sm text-xs text-neutral-500 dark:text-neutral-400">
          {errorMessage || 'Check your internet connection and API key restrictions.'}
        </p>
      </div>
    );
  }

  return (
    <div className="relative w-full" style={{ height }}>
      <div ref={containerRef} className="h-full w-full" />
      {status === 'loading' && (
        <div className="absolute inset-0 flex items-center justify-center bg-white/70 text-sm text-neutral-500 dark:bg-neutral-900/70 dark:text-neutral-400">
          Loading map…
        </div>
      )}
      {directionsUnavailable && status === 'ready' && (
        <div className="absolute inset-x-2 bottom-2 flex items-center gap-2 rounded-lg bg-amber-50/95 px-3 py-2 text-xs text-amber-800 shadow dark:bg-amber-900/90 dark:text-amber-200">
          <AlertTriangle size={14} className="shrink-0" />
          Driving directions are unavailable. Showing the recorded stops only.
        </div>
      )}
    </div>
  );
}
