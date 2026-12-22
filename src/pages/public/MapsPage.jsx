import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { MapPin, Navigation, Clock, Route as RouteIcon, Loader2 } from 'lucide-react';
import RouteMap from '../../components/maps/RouteMap';
import { routeService, fareService } from '../../services/api';
import { formatCurrency, getTransportTypeLabel } from '../../utils/helpers';

const containerVariants = { hidden: { opacity: 0 }, visible: { opacity: 1, transition: { staggerChildren: 0.08 } } };
const itemVariants = { hidden: { opacity: 0, y: 12 }, visible: { opacity: 1, y: 0 } };

export default function MapsPage() {
  const [routes, setRoutes] = useState([]);
  const [selectedId, setSelectedId] = useState(null);
  const [fares, setFares] = useState([]);
  const [loading, setLoading] = useState(true);
  const [faresLoading, setFaresLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let mounted = true;
    const load = async () => {
      try {
        const { data } = await routeService.getRoutes({ pageSize: 100 });
        if (!mounted) return;
        setRoutes(data);
        setSelectedId((current) => current || data[0]?.id || null);
      } catch (err) {
        if (mounted) setError(err.message);
      } finally {
        if (mounted) setLoading(false);
      }
    };
    load();
    return () => {
      mounted = false;
    };
  }, []);

  const selected = routes.find((r) => r.id === selectedId) || routes[0];

  useEffect(() => {
    if (!selected) return undefined;
    let mounted = true;
    const loadFares = async () => {
      try {
        setFaresLoading(true);
        const data = await fareService.getFareHistory(selected.id);
        if (!mounted) return;
        const published = data.filter((fare) => fare.status === 'PUBLISHED');
        setFares(published.length > 0 ? published : data);
      } catch {
        if (mounted) setFares([]);
      } finally {
        if (mounted) setFaresLoading(false);
      }
    };
    loadFares();
    return () => {
      mounted = false;
    };
  }, [selected?.id]);

  const latestFares = Object.values(
    fares.reduce((acc, fare) => {
      const key = fare.transportType || 'other';
      if (!acc[key] || (fare.newFare || 0) > (acc[key].newFare || 0)) {
        acc[key] = fare;
      }
      return acc;
    }, {})
  );

  return (
    <motion.div variants={containerVariants} initial="hidden" animate="visible" className="space-y-8">
      <motion.div variants={itemVariants}>
        <p className="text-sm font-medium text-green-600 dark:text-green-400">Interactive Map</p>
        <h1 className="text-3xl font-bold text-neutral-900 dark:text-white">Route Map of Rwanda</h1>
        <p className="mt-2 max-w-2xl text-neutral-500 dark:text-neutral-400">
          Explore the corridors covered by TransPrice. Select a route to preview its path, stops, distance and the transport options available.
        </p>
      </motion.div>

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-600 dark:border-red-800 dark:bg-red-900/20 dark:text-red-400">
          {error}
        </div>
      )}

      {loading ? (
        <div className="flex items-center justify-center gap-2 py-16 text-sm text-neutral-500">
          <Loader2 size={18} className="animate-spin" /> Loading routes…
        </div>
      ) : routes.length === 0 ? (
        <div className="rounded-xl border border-neutral-200 bg-white p-10 text-center text-sm text-neutral-500 dark:border-neutral-700 dark:bg-neutral-900">
          No routes have been published yet.
        </div>
      ) : (
        <motion.div variants={itemVariants} className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          <div className="lg:col-span-1 space-y-2">
            <label className="text-sm font-medium text-neutral-700 dark:text-neutral-300">Pick a route</label>
            <div className="max-h-[420px] space-y-2 overflow-y-auto pr-1">
              {routes.map((r) => (
                <button
                  key={r.id}
                  onClick={() => setSelectedId(r.id)}
                  className={`flex w-full items-center gap-3 rounded-xl border p-3 text-left transition ${
                    r.id === selected?.id
                      ? 'border-green-500 bg-green-50 dark:bg-green-900/20'
                      : 'border-neutral-200 bg-white hover:border-green-300 dark:border-neutral-700 dark:bg-neutral-900'
                  }`}
                >
                  <RouteIcon size={16} className="shrink-0 text-navy-700 dark:text-navy-300" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-neutral-900 dark:text-white">{r.name}</p>
                    <p className="text-xs text-neutral-400">
                      {r.distance} km · ~{r.estimatedTime} min
                    </p>
                  </div>
                </button>
              ))}
            </div>
          </div>

          <div className="lg:col-span-2">
            {selected && (
              <div className="overflow-hidden rounded-2xl border border-neutral-200 shadow-sm dark:border-neutral-700">
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 border-b border-neutral-200 bg-neutral-50 px-4 py-3 dark:border-neutral-700 dark:bg-neutral-800/50">
                  <p className="text-sm font-semibold text-neutral-900 dark:text-white">{selected.name}</p>
                  <span className="flex items-center gap-1 text-xs text-neutral-500 dark:text-neutral-400">
                    <MapPin size={12} /> {selected.originDistrict} → {selected.destinationDistrict}
                  </span>
                </div>
                <RouteMap
                  origin={selected.origin}
                  destination={selected.destination}
                  originCoords={selected.coordinates?.origin}
                  destinationCoords={selected.coordinates?.destination}
                  stops={selected.stops}
                />
                <div className="grid grid-cols-3 divide-x divide-neutral-200 dark:divide-neutral-700">
                  <div className="p-3 text-center">
                    <p className="flex items-center justify-center gap-1 text-xs text-neutral-400"><Navigation size={12} /> Distance</p>
                    <p className="font-semibold text-neutral-900 dark:text-white">{selected.distance} km</p>
                  </div>
                  <div className="p-3 text-center">
                    <p className="flex items-center justify-center gap-1 text-xs text-neutral-400"><Clock size={12} /> Est. time</p>
                    <p className="font-semibold text-neutral-900 dark:text-white">~{selected.estimatedTime} min</p>
                  </div>
                  <div className="p-3 text-center">
                    <p className="flex items-center justify-center gap-1 text-xs text-neutral-400"><RouteIcon size={12} /> Options</p>
                    <p className="font-semibold text-neutral-900 dark:text-white">
                      {(selected.transportTypes || []).map(getTransportTypeLabel).join(', ') || '—'}
                    </p>
                  </div>
                </div>
              </div>
            )}
          </div>
        </motion.div>
      )}

      {selected && (
        <motion.div variants={itemVariants} className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <div className="rounded-2xl border border-neutral-200 bg-white p-5 dark:border-neutral-700 dark:bg-neutral-900">
            <h2 className="text-sm font-semibold text-neutral-900 dark:text-white">Stops on this route</h2>
            {selected.stops?.length > 0 ? (
              <ol className="mt-4 space-y-3">
                <li className="flex items-start gap-3">
                  <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-green-100 text-xs font-semibold text-green-700 dark:bg-green-900/30 dark:text-green-400">A</span>
                  <div>
                    <p className="text-sm font-medium text-neutral-800 dark:text-neutral-200">{selected.origin}</p>
                    <p className="text-xs text-neutral-400">Origin</p>
                  </div>
                </li>
                {selected.stops.map((stop, index) => (
                  <li key={`${stop.name}-${index}`} className="flex items-start gap-3">
                    <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-amber-100 text-xs font-semibold text-amber-700 dark:bg-amber-900/30 dark:text-amber-400">{index + 1}</span>
                    <div>
                      <p className="text-sm font-medium text-neutral-800 dark:text-neutral-200">{stop.name}</p>
                      <p className="text-xs text-neutral-400">Intermediate stop</p>
                    </div>
                  </li>
                ))}
                <li className="flex items-start gap-3">
                  <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-navy-100 text-xs font-semibold text-navy-900 dark:bg-navy-900/40 dark:text-navy-200">B</span>
                  <div>
                    <p className="text-sm font-medium text-neutral-800 dark:text-neutral-200">{selected.destination}</p>
                    <p className="text-xs text-neutral-400">Destination</p>
                  </div>
                </li>
              </ol>
            ) : (
              <p className="mt-3 text-sm text-neutral-500 dark:text-neutral-400">
                No intermediate stops have been added for this route yet.
              </p>
            )}
          </div>

          <div className="rounded-2xl border border-neutral-200 bg-white p-5 dark:border-neutral-700 dark:bg-neutral-900">
            <h2 className="text-sm font-semibold text-neutral-900 dark:text-white">Fares for this route</h2>
            {faresLoading ? (
              <p className="mt-3 text-sm text-neutral-500">Loading fares…</p>
            ) : latestFares.length > 0 ? (
              <ul className="mt-4 space-y-2">
                {latestFares.map((fare) => (
                  <li
                    key={fare.id}
                    className="flex items-center justify-between rounded-xl border border-neutral-200 px-4 py-3 dark:border-neutral-700"
                  >
                    <span className="text-sm font-medium capitalize text-neutral-700 dark:text-neutral-300">
                      {getTransportTypeLabel(fare.transportType)}
                    </span>
                    <span className="text-sm font-bold text-green-600 dark:text-green-400">
                      {formatCurrency(fare.newFare)}
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-3 text-sm text-neutral-500 dark:text-neutral-400">
                No published fares for this route yet.
              </p>
            )}
          </div>
        </motion.div>
      )}
    </motion.div>
  );
}
