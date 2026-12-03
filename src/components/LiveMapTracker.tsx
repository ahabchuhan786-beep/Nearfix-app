import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AdvancedMarker,
  Map as GoogleMap,
  useMap,
  useMapsLibrary,
} from '@vis.gl/react-google-maps';
import type { User } from 'firebase/auth';
import {
  AlertTriangle,
  Bike,
  Car,
  Clock,
  Compass,
  Crosshair,
  Gauge,
  Home,
  Layers,
  Lock,
  MapPin,
  Minus,
  Navigation,
  Plus,
  Route as RouteIcon,
  Store,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { subscribeAuthUser, subscribeOrderTracking } from '../firebase';
import { haversineMeters, LatLngPoint, resolveOrderCoordinates } from '../data/geoCoords';
import { LiveTrackingSnapshot, Order } from '../types/dropr';

interface LiveMapTrackerProps {
  order: Order;
  localRiderTracking?: LiveTrackingSnapshot | null;
}

interface RouteSummary {
  distanceMeters: number;
  durationMillis: number;
  modeLabel: 'rider_to_pickup' | 'rider_to_dropoff' | 'pickup_to_dropoff';
  updatedAtMs: number;
}

const MAPS_API_KEY = import.meta.env.VITE_GOOGLE_MAPS_API_KEY || '';

function formatLastUpdated(ms?: number | null): string {
  if (!ms) return 'No GPS fix yet';
  const secAgo = Math.max(0, Math.round((Date.now() - ms) / 1000));
  const timeStr = new Date(ms).toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
  return secAgo < 5 ? `${timeStr} (just now)` : `${timeStr} (${secAgo}s ago)`;
}

function formatDistance(meters: number): string {
  if (meters < 1000) return `${Math.round(meters)} m`;
  return `${(meters / 1000).toFixed(1)} km`;
}

function formatEta(millis: number): string {
  const mins = Math.max(1, Math.round(millis / 60000));
  return mins === 1 ? '1 min' : `${mins} mins`;
}

interface MapsPolylineLike {
  setMap: (target: unknown) => void;
  setOptions: (opts: {
    strokeColor?: string;
    strokeOpacity?: number;
    strokeWeight?: number;
  }) => void;
}

interface RouteComputeResult {
  routes?: Array<{
    distanceMeters?: number;
    durationMillis?: number;
    viewport?: unknown;
    createPolylines: () => MapsPolylineLike[];
  }>;
}

const MapScene: React.FC<{
  pickup: LatLngPoint;
  dropoff: LatLngPoint;
  pickupLabel: string;
  dropoffLabel: string;
  riderName?: string;
  vehicleType?: Order['vehicleType'];
  liveRiderPos: LatLngPoint | null;
  headingDeg?: number | null;
  routeOrigin: LatLngPoint | null;
  routeDestination: LatLngPoint;
  secondaryPreviewLeg: boolean;
  routeModeLabel: RouteSummary['modeLabel'];
  followRider: boolean;
  showTraffic: boolean;
  recenterSignal: number;
  zoomDeltaSignal: { seq: number; delta: number };
  onRouteComputed: (summary: RouteSummary | null) => void;
  onRouteError: (msg: string | null) => void;
}> = ({
  pickup,
  dropoff,
  pickupLabel,
  dropoffLabel,
  riderName,
  vehicleType,
  liveRiderPos,
  headingDeg,
  routeOrigin,
  routeDestination,
  secondaryPreviewLeg,
  routeModeLabel,
  followRider,
  showTraffic,
  recenterSignal,
  zoomDeltaSignal,
  onRouteComputed,
  onRouteError,
}) => {
  const map = useMap();
  const coreLib = useMapsLibrary('core');
  const routesLib = useMapsLibrary('routes');
  const mapsLib = useMapsLibrary('maps');

  const polylinesRef = useRef<MapsPolylineLike[]>([]);
  const secondaryPolylinesRef = useRef<MapsPolylineLike[]>([]);
  const trafficLayerRef = useRef<{ setMap: (target: unknown) => void } | null>(null);
  const lastRouteOriginRef = useRef<LatLngPoint | null>(null);
  const lastRouteDestRef = useRef<LatLngPoint | null>(null);
  const lastRouteTimeRef = useRef<number>(0);
  const lastRouteModeRef = useRef<string>('');
  const hasFittedBoundsRef = useRef<boolean>(false);

  const [animatedRiderPos, setAnimatedRiderPos] = useState<LatLngPoint | null>(liveRiderPos);
  const prevAnimPosRef = useRef<LatLngPoint | null>(liveRiderPos);
  const animFrameRef = useRef<number | null>(null);

  useEffect(() => {
    if (!liveRiderPos) {
      prevAnimPosRef.current = null;
      setAnimatedRiderPos(null);
      if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
      return;
    }

    const start = prevAnimPosRef.current || liveRiderPos;
    const end = liveRiderPos;
    if (start.lat === end.lat && start.lng === end.lng) {
      setAnimatedRiderPos(end);
      return;
    }

    const startTime = performance.now();
    const duration = 900;

    const step = (now: number) => {
      const progress = Math.min(1, (now - startTime) / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      const current = {
        lat: start.lat + (end.lat - start.lat) * eased,
        lng: start.lng + (end.lng - start.lng) * eased,
      };
      prevAnimPosRef.current = current;
      setAnimatedRiderPos(current);
      if (progress < 1) {
        animFrameRef.current = requestAnimationFrame(step);
      }
    };

    animFrameRef.current = requestAnimationFrame(step);
    return () => {
      if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
    };
  }, [liveRiderPos?.lat, liveRiderPos?.lng]);

  useEffect(() => {
    if (!map || !mapsLib) return;
    const TrafficLayerCtor = (mapsLib as unknown as {
      TrafficLayer?: new () => { setMap: (target: unknown) => void };
    }).TrafficLayer;

    if (!TrafficLayerCtor) return;

    if (showTraffic) {
      if (!trafficLayerRef.current) {
        trafficLayerRef.current = new TrafficLayerCtor();
      }
      trafficLayerRef.current.setMap(map);
    } else if (trafficLayerRef.current) {
      trafficLayerRef.current.setMap(null);
    }

    return () => {
      if (trafficLayerRef.current) {
        trafficLayerRef.current.setMap(null);
      }
    };
  }, [map, mapsLib, showTraffic]);

  useEffect(() => {
    if (!map || !followRider || !liveRiderPos) return;
    map.panTo(liveRiderPos);
  }, [map, followRider, liveRiderPos?.lat, liveRiderPos?.lng]);

  useEffect(() => {
    if (!map || !coreLib?.LatLngBounds) return;
    if (recenterSignal === 0 && hasFittedBoundsRef.current) return;

    const bounds = new coreLib.LatLngBounds();
    bounds.extend(pickup);
    bounds.extend(dropoff);
    if (liveRiderPos) bounds.extend(liveRiderPos);
    map.fitBounds(bounds, { top: 44, right: 44, bottom: 44, left: 44 });
    hasFittedBoundsRef.current = true;
  }, [map, coreLib, recenterSignal, pickup.lat, pickup.lng, dropoff.lat, dropoff.lng, liveRiderPos]);

  useEffect(() => {
    if (!map || zoomDeltaSignal.seq === 0) return;
    const currentZoom = map.getZoom() ?? 14;
    map.setZoom(Math.max(4, Math.min(20, currentZoom + zoomDeltaSignal.delta)));
  }, [map, zoomDeltaSignal]);

  useEffect(() => {
    if (!routesLib || !map || !routeOrigin) {
      polylinesRef.current.forEach((p) => p.setMap(null));
      polylinesRef.current = [];
      return;
    }

    const now = Date.now();
    const originMovedMeters = lastRouteOriginRef.current
      ? haversineMeters(lastRouteOriginRef.current, routeOrigin)
      : Infinity;
    const destMovedMeters = lastRouteDestRef.current
      ? haversineMeters(lastRouteDestRef.current, routeDestination)
      : Infinity;
    const modeChanged = lastRouteModeRef.current !== routeModeLabel;
    const elapsedMs = now - lastRouteTimeRef.current;

    if (!modeChanged && originMovedMeters < 30 && destMovedMeters < 30 && elapsedMs < 10000) {
      return;
    }

    let cancelled = false;
    lastRouteOriginRef.current = routeOrigin;
    lastRouteDestRef.current = routeDestination;
    lastRouteTimeRef.current = now;
    lastRouteModeRef.current = routeModeLabel;

    const routeClass = (routesLib as unknown as {
      Route?: { computeRoutes: (req: unknown) => Promise<RouteComputeResult> };
    }).Route;

    if (!routeClass || typeof routeClass.computeRoutes !== 'function') {
      onRouteError('Routes library not available.');
      return;
    }

    routeClass
      .computeRoutes({
        origin: routeOrigin,
        destination: routeDestination,
        travelMode: 'DRIVING',
        fields: ['path', 'distanceMeters', 'durationMillis', 'viewport'],
      })
      .then(({ routes }) => {
        if (cancelled) return;
        polylinesRef.current.forEach((p) => p.setMap(null));
        polylinesRef.current = [];

        if (!routes || routes.length === 0) {
          onRouteError('No driving route found between current coordinates and destination.');
          onRouteComputed(null);
          return;
        }

        const primaryRoute = routes[0];
        const newPolylines = primaryRoute.createPolylines();
        const strokeColor =
          routeModeLabel === 'rider_to_pickup'
            ? '#d97706'
            : routeModeLabel === 'rider_to_dropoff'
            ? '#0f766e'
            : '#57534e';

        newPolylines.forEach((polyline) => {
          polyline.setOptions({
            strokeColor,
            strokeOpacity: routeModeLabel === 'pickup_to_dropoff' ? 0.78 : 0.96,
            strokeWeight: routeModeLabel === 'pickup_to_dropoff' ? 4 : 5,
          });
          polyline.setMap(map);
        });
        polylinesRef.current = newPolylines;
        onRouteError(null);

        onRouteComputed({
          distanceMeters: primaryRoute.distanceMeters ?? 0,
          durationMillis: primaryRoute.durationMillis ?? 0,
          modeLabel: routeModeLabel,
          updatedAtMs: Date.now(),
        });
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        const errMsg = err instanceof Error ? err.message : String(err);
        if (/OVER_QUERY_LIMIT|RESOURCE_EXHAUSTED|429|QuotaExceeded/i.test(errMsg)) {
          window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
        }
        onRouteError('Unable to calculate live driving route right now.');
      });

    return () => {
      cancelled = true;
    };
  }, [
    routesLib,
    map,
    routeOrigin?.lat,
    routeOrigin?.lng,
    routeDestination.lat,
    routeDestination.lng,
    routeModeLabel,
    onRouteComputed,
    onRouteError,
  ]);

  useEffect(() => {
    if (!routesLib || !map || !secondaryPreviewLeg) {
      secondaryPolylinesRef.current.forEach((p) => p.setMap(null));
      secondaryPolylinesRef.current = [];
      return;
    }

    let cancelled = false;
    const routeClass = (routesLib as unknown as {
      Route?: { computeRoutes: (req: unknown) => Promise<RouteComputeResult> };
    }).Route;

    if (!routeClass?.computeRoutes) return;

    routeClass
      .computeRoutes({
        origin: pickup,
        destination: dropoff,
        travelMode: 'DRIVING',
        fields: ['path'],
      })
      .then(({ routes }) => {
        if (cancelled) return;
        secondaryPolylinesRef.current.forEach((p) => p.setMap(null));
        secondaryPolylinesRef.current = [];
        const preview = routes?.[0]?.createPolylines() || [];
        preview.forEach((polyline) => {
          polyline.setOptions({
            strokeColor: '#0f766e',
            strokeOpacity: 0.45,
            strokeWeight: 4,
          });
          polyline.setMap(map);
        });
        secondaryPolylinesRef.current = preview;
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, [routesLib, map, secondaryPreviewLeg, pickup.lat, pickup.lng, dropoff.lat, dropoff.lng]);

  useEffect(() => {
    return () => {
      polylinesRef.current.forEach((p) => p.setMap(null));
      polylinesRef.current = [];
      secondaryPolylinesRef.current.forEach((p) => p.setMap(null));
      secondaryPolylinesRef.current = [];
    };
  }, []);

  const VehicleIcon = vehicleType === 'car_van' ? Car : Bike;

  return (
    <>
      <AdvancedMarker position={pickup} title={`Pickup: ${pickupLabel}`}>
        <div className="flex flex-col items-center">
          <div className="px-2 py-0.5 mb-1 rounded-md bg-[#0E766E] text-white text-[10px] font-semibold shadow-sm whitespace-nowrap">
            Pickup
          </div>
          <div className="w-8 h-8 rounded-full bg-[#0E766E] text-white border-2 border-white shadow-md flex items-center justify-center">
            <Store className="w-4 h-4" />
          </div>
        </div>
      </AdvancedMarker>

      <AdvancedMarker position={dropoff} title={`Drop-off: ${dropoffLabel}`}>
        <div className="flex flex-col items-center">
          <div className="px-2 py-0.5 mb-1 rounded-md bg-[#0f766e] text-white text-[10px] font-semibold shadow-sm whitespace-nowrap">
            Drop-off
          </div>
          <div className="w-8 h-8 rounded-full bg-[#0f766e] text-white border-2 border-white shadow-md flex items-center justify-center">
            <Home className="w-4 h-4" />
          </div>
        </div>
      </AdvancedMarker>

      {animatedRiderPos && (
        <AdvancedMarker
          position={animatedRiderPos}
          title={`Rider: ${riderName || 'NearFix Rider'}`}
          zIndex={50}
        >
          <div className="flex flex-col items-center">
            <div className="px-2 py-0.5 mb-1 rounded-md bg-amber-600 text-white text-[10px] font-semibold shadow-md whitespace-nowrap flex items-center gap-1">
              <span>{riderName ? riderName.split(' ')[0] : 'Rider'} · Live</span>
            </div>
            <div className="relative w-10 h-10 rounded-full bg-amber-600 text-white border-2 border-white shadow-lg flex items-center justify-center">
              {typeof headingDeg === 'number' ? (
                <Navigation
                  className="w-4 h-4 transition-transform duration-300"
                  style={{ transform: `rotate(${Math.round(headingDeg)}deg)` }}
                />
              ) : (
                <VehicleIcon className="w-4 h-4" />
              )}
            </div>
          </div>
        </AdvancedMarker>
      )}
    </>
  );
};

export const LiveMapTracker: React.FC<LiveMapTrackerProps> = ({
  order,
  localRiderTracking,
}) => {
  const coords = useMemo(() => resolveOrderCoordinates(order), [order]);
  const pickupPoint = useMemo(
    () => ({ lat: coords.pickupLat, lng: coords.pickupLng }),
    [coords.pickupLat, coords.pickupLng]
  );
  const dropoffPoint = useMemo(
    () => ({ lat: coords.dropoffLat, lng: coords.dropoffLng }),
    [coords.dropoffLat, coords.dropoffLng]
  );

  const [authUser, setAuthUser] = useState<User | null>(null);
  const [firestoreTracking, setFirestoreTracking] = useState<LiveTrackingSnapshot | null>(
    order.liveTracking || null
  );
  const [trackingListenerError, setTrackingListenerError] = useState<string | null>(null);
  const [isNetworkOnline, setIsNetworkOnline] = useState<boolean>(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [recenterSignal, setRecenterSignal] = useState(0);
  const [zoomDeltaSignal, setZoomDeltaSignal] = useState({ seq: 0, delta: 0 });
  const [followRider, setFollowRider] = useState(false);
  const [showTraffic, setShowTraffic] = useState(false);
  const [routeSummary, setRouteSummary] = useState<RouteSummary | null>(null);
  const [routeError, setRouteError] = useState<string | null>(null);
  const [, setClockTick] = useState(0);

  useEffect(() => subscribeAuthUser(setAuthUser), []);

  useEffect(() => {
    const id = window.setInterval(() => setClockTick((t) => t + 1), 5000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    const onOnline = () => setIsNetworkOnline(true);
    const onOffline = () => setIsNetworkOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  useEffect(() => {
    if (!order.isSynced || !authUser) {
      setFirestoreTracking(null);
      setTrackingListenerError(null);
      return;
    }

    const unsub = subscribeOrderTracking(
      order.id,
      (snap) => {
        setFirestoreTracking(snap);
        setTrackingListenerError(null);
      },
      (errInfo) => {
        setTrackingListenerError(errInfo.error);
      }
    );

    return () => unsub();
  }, [order.id, order.isSynced, authUser]);

  const effectiveTracking = useMemo<LiveTrackingSnapshot | null>(() => {
    if (localRiderTracking && localRiderTracking.active) {
      return localRiderTracking;
    }
    if (firestoreTracking) return firestoreTracking;
    return localRiderTracking || null;
  }, [localRiderTracking, firestoreTracking]);

  const isTerminalOrder = order.status === 'delivered' || order.status === 'cancelled';

  const hasLiveGpsFix =
    !isTerminalOrder &&
    Boolean(effectiveTracking?.active) &&
    effectiveTracking?.gpsStatus === 'active' &&
    typeof effectiveTracking.lat === 'number' &&
    typeof effectiveTracking.lng === 'number';

  const liveRiderPoint: LatLngPoint | null = useMemo(() => {
    if (!hasLiveGpsFix || !effectiveTracking) return null;
    return {
      lat: effectiveTracking.lat as number,
      lng: effectiveTracking.lng as number,
    };
  }, [hasLiveGpsFix, effectiveTracking?.lat, effectiveTracking?.lng]);

  const headingToPickup =
    hasLiveGpsFix &&
    (order.status === 'rider_assigned' ||
      order.status === 'accepted' ||
      order.status === 'ready_for_pickup' ||
      order.status === 'placed');

  const routeOrigin: LatLngPoint | null = liveRiderPoint || (!isTerminalOrder ? pickupPoint : null);
  const routeDestination: LatLngPoint = headingToPickup ? pickupPoint : dropoffPoint;
  const routeModeLabel: RouteSummary['modeLabel'] = !liveRiderPoint
    ? 'pickup_to_dropoff'
    : headingToPickup
    ? 'rider_to_pickup'
    : 'rider_to_dropoff';

  const pickupLabel =
    order.type === 'anything_request'
      ? order.anythingPickupHint || order.shopName || 'Karachi Runner Sourcing'
      : coords.pickupAddress;

  const speedKmh =
    typeof effectiveTracking?.speed === 'number' && effectiveTracking.speed >= 0
      ? Math.round(effectiveTracking.speed * 3.6)
      : null;

  let statusBadgeText = 'Waiting for Rider GPS';
  let statusToneClass =
    'bg-stone-100 dark:bg-[#1f2829] text-stone-700 dark:text-stone-300 border-stone-200 dark:border-[#2a3738]';
  let honestUnavailableMessage: string | null = null;

  if (!isNetworkOnline) {
    statusBadgeText = 'Offline';
    statusToneClass =
      'bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 border-amber-200 dark:border-amber-800/50';
    honestUnavailableMessage =
      'Your device is offline. Real-time rider location updates will resume automatically when network connectivity returns.';
  } else if (order.status === 'delivered') {
    statusBadgeText = 'Tracking Stopped · Delivered';
    statusToneClass =
      'bg-[#e6f7f4] dark:bg-[#1f2829] text-[#115e59] dark:text-[#5eead4] border-[#b5e9df] dark:border-[#2a3738]';
  } else if (order.status === 'cancelled') {
    statusBadgeText = 'Tracking Stopped · Cancelled';
    statusToneClass =
      'bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-300 border-red-200 dark:border-red-900/50';
  } else if (hasLiveGpsFix) {
    statusBadgeText = order.isSynced ? 'Live GPS Connected' : 'Local Device GPS Live';
    statusToneClass =
      'bg-[#e6f7f4] dark:bg-[#1f2829] text-[#115e59] dark:text-[#5eead4] border-[#b5e9df] dark:border-[#2a3738]';
  } else if (effectiveTracking?.gpsStatus === 'permission_denied') {
    statusBadgeText = 'GPS Permission Denied';
    statusToneClass =
      'bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-300 border-red-200 dark:border-red-900/50';
    honestUnavailableMessage =
      'Live rider GPS is unavailable because location permission was denied on the rider device.';
  } else if (effectiveTracking?.gpsStatus === 'unavailable') {
    statusBadgeText = 'GPS Disabled / Unavailable';
    statusToneClass =
      'bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 border-amber-200 dark:border-amber-800/50';
    honestUnavailableMessage =
      'Rider device GPS is currently disabled or unavailable. Showing pickup & delivery pins only.';
  } else if (effectiveTracking?.gpsStatus === 'timeout') {
    statusBadgeText = 'GPS Signal Timeout';
    statusToneClass =
      'bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 border-amber-200 dark:border-amber-800/50';
    honestUnavailableMessage =
      'Rider GPS timed out waiting for a satellite fix. Waiting for the next real coordinate update.';
  } else if (!order.isSynced && !localRiderTracking) {
    statusBadgeText = order.riderName ? 'Local Order · Waiting for GPS' : 'Awaiting Rider';
    honestUnavailableMessage = order.riderName
      ? 'Open the Rider workspace on this browser (with GPS enabled) or sign in with Google for cross-device live GPS tracking.'
      : 'Waiting for a rider to accept this order or send a Flex counteroffer.';
  } else if (trackingListenerError) {
    statusBadgeText = 'Tracking Sync Restricted';
    statusToneClass =
      'bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 border-amber-200 dark:border-amber-800/50';
    honestUnavailableMessage = `Unable to subscribe to live GPS: ${trackingListenerError}`;
  } else {
    honestUnavailableMessage = order.riderUid
      ? 'Rider assigned — waiting for the first real GPS fix from the rider device (never simulated).'
      : 'Waiting for a rider to claim this order and start broadcasting live GPS.';
  }

  return (
    <div className="border border-stone-200 dark:border-[#2a3738] rounded-xl bg-stone-50 dark:bg-[#111718] overflow-hidden">
      {/* Top Status & Telemetry Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2 border-b border-stone-200 dark:border-[#2a3738] bg-white dark:bg-[#191f20]">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <Navigation className="w-3.5 h-3.5 text-[#0f766e] dark:text-[#5eead4]" />
          <span className="font-semibold text-stone-900 dark:text-stone-100">
            {order.riderName || 'Awaiting Rider'}
          </span>
          <span
            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg border text-[11px] font-medium ${statusToneClass}`}
          >
            {isNetworkOnline ? <Wifi className="w-3 h-3" /> : <WifiOff className="w-3 h-3" />}
            <span>{statusBadgeText}</span>
          </span>
          {hasLiveGpsFix && speedKmh !== null && (
            <span className="inline-flex items-center gap-1 text-[11px] font-mono text-stone-600 dark:text-stone-300">
              <Gauge className="w-3 h-3 text-[#0f766e] dark:text-[#5eead4]" />
              <span>{speedKmh} km/h</span>
            </span>
          )}
        </div>

        <div className="flex items-center gap-2.5 text-[11px] font-mono tabular-nums text-stone-500 dark:text-stone-400">
          {liveRiderPoint && effectiveTracking?.accuracy ? (
            <span>±{Math.round(effectiveTracking.accuracy)}m</span>
          ) : null}
          <span>
            {liveRiderPoint
              ? `${liveRiderPoint.lat.toFixed(5)}, ${liveRiderPoint.lng.toFixed(5)}`
              : 'GPS coords: pending'}
          </span>
        </div>
      </div>

      {/* Interactive Google Map Canvas */}
      <div className="relative h-64 sm:h-72 w-full bg-stone-100 dark:bg-[#12160f]">
        {!MAPS_API_KEY ? (
          (() => {
            const remainingKm = Number(
              Math.max(0.4, haversineMeters(liveRiderPoint || pickupPoint, dropoffPoint) / 1000).toFixed(1)
            );
            const remainingMins = Math.max(4, Math.round(remainingKm * 3.2));
            const totalMeters = Math.max(100, haversineMeters(pickupPoint, dropoffPoint));
            const remainingMeters = haversineMeters(liveRiderPoint || pickupPoint, dropoffPoint);
            const routePct =
              order.status === 'delivered'
                ? 100
                : order.status === 'cancelled'
                ? 0
                : liveRiderPoint
                ? Math.max(12, Math.min(96, Math.round((1 - remainingMeters / totalMeters) * 100)))
                : order.status === 'arriving_soon'
                ? 85
                : order.status === 'on_the_way' || order.status === 'picked_up'
                ? 68
                : order.status === 'rider_assigned' || order.status === 'ready_for_pickup'
                ? 35
                : order.status === 'accepted'
                ? 22
                : 12;
            return (
              <div className="h-full w-full flex flex-col justify-between p-4 bg-gradient-to-br from-[#eef7f6] via-white to-[#f4f8ee] dark:from-[#122020] dark:via-[#151c1d] dark:to-[#12160f]">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="w-2.5 h-2.5 rounded-full bg-[#0f766e] animate-pulse shrink-0" />
                    <p className="text-xs font-semibold text-stone-900 dark:text-stone-100 truncate">
                      Live GPS Route Telemetry
                    </p>
                  </div>
                  <span className="px-2 py-0.5 rounded-md text-[11px] font-mono font-semibold bg-[#0f766e]/10 text-[#0f766e] dark:text-[#5eead4] shrink-0">
                    {routePct}% route
                  </span>
                </div>

                <div className="my-auto space-y-2.5">
                  <div className="relative h-2 rounded-full bg-stone-200 dark:bg-[#2a3738] overflow-hidden">
                    <div
                      className="h-full bg-[#0f766e] dark:bg-[#5eead4] transition-all duration-500"
                      style={{ width: `${routePct}%` }}
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2 text-[11px]">
                    <div className="rounded-xl bg-white/90 dark:bg-[#191f20] border border-stone-200 dark:border-[#2a3738] p-2.5">
                      <p className="text-[10px] uppercase tracking-wider text-stone-500 dark:text-stone-400">
                        Pickup
                      </p>
                      <p className="font-semibold text-stone-900 dark:text-stone-100 truncate">
                        {pickupLabel}
                      </p>
                      <p className="font-mono text-[10px] text-stone-500 dark:text-stone-400 mt-0.5">
                        {pickupPoint.lat.toFixed(4)}, {pickupPoint.lng.toFixed(4)}
                      </p>
                    </div>
                    <div className="rounded-xl bg-white/90 dark:bg-[#191f20] border border-stone-200 dark:border-[#2a3738] p-2.5">
                      <p className="text-[10px] uppercase tracking-wider text-stone-500 dark:text-stone-400">
                        Dropoff
                      </p>
                      <p className="font-semibold text-stone-900 dark:text-stone-100 truncate">
                        {order.customerAddress}
                      </p>
                      <p className="font-mono text-[10px] text-stone-500 dark:text-stone-400 mt-0.5">
                        {dropoffPoint.lat.toFixed(4)}, {dropoffPoint.lng.toFixed(4)}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between text-[11px] text-stone-600 dark:text-stone-300">
                  <span>
                    Rider: <strong>{order.riderName || 'Assigning'}</strong>
                  </span>
                  <span className="font-mono">
                    {remainingMins} min · {remainingKm} km
                  </span>
                </div>
              </div>
            );
          })()
        ) : (
          <>
            <GoogleMap
              className="w-full h-full"
              mapId="DEMO_MAP_ID"
              defaultCenter={dropoffPoint}
              defaultZoom={13}
              gestureHandling="greedy"
              disableDefaultUI={true}
              internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
            >
              <MapScene
                pickup={pickupPoint}
                dropoff={dropoffPoint}
                pickupLabel={pickupLabel}
                dropoffLabel={`${order.customerStreet}, ${order.customerAddress}`}
                riderName={order.riderName}
                vehicleType={order.vehicleType}
                liveRiderPos={liveRiderPoint}
                headingDeg={effectiveTracking?.heading}
                routeOrigin={routeOrigin}
                routeDestination={routeDestination}
                secondaryPreviewLeg={Boolean(headingToPickup)}
                routeModeLabel={routeModeLabel}
                followRider={followRider}
                showTraffic={showTraffic}
                recenterSignal={recenterSignal}
                zoomDeltaSignal={zoomDeltaSignal}
                onRouteComputed={setRouteSummary}
                onRouteError={setRouteError}
              />
            </GoogleMap>

            {/* Left Top Floating Map Controls: Traffic & Follow Rider */}
            <div className="absolute left-2.5 top-2.5 z-10 flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setShowTraffic((v) => !v)}
                className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border shadow-sm transition-colors ${
                  showTraffic
                    ? 'bg-[#0f766e] text-white border-[#0f766e]'
                    : 'bg-white/95 dark:bg-[#191f20]/95 text-stone-800 dark:text-stone-100 border-stone-200 dark:border-[#2a3738]'
                }`}
              >
                <Layers className="w-3.5 h-3.5" />
                <span>Traffic</span>
              </button>

              {hasLiveGpsFix && (
                <button
                  type="button"
                  onClick={() => setFollowRider((v) => !v)}
                  className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border shadow-sm transition-colors ${
                    followRider
                      ? 'bg-amber-600 text-white border-amber-600'
                      : 'bg-white/95 dark:bg-[#191f20]/95 text-stone-800 dark:text-stone-100 border-stone-200 dark:border-[#2a3738]'
                  }`}
                >
                  <Compass className="w-3.5 h-3.5" />
                  <span>{followRider ? 'Following' : 'Follow Rider'}</span>
                </button>
              )}
            </div>

            {/* Right Bottom Custom Zoom & Fit Route Controls */}
            <div className="absolute right-2.5 bottom-2.5 z-10 flex flex-col gap-1.5">
              <button
                type="button"
                onClick={() => {
                  setFollowRider(false);
                  setRecenterSignal((s) => s + 1);
                }}
                title="Fit full route"
                aria-label="Recenter map"
                className="w-8 h-8 rounded-lg bg-white dark:bg-[#191f20] border border-stone-200 dark:border-[#2a3738] shadow-md flex items-center justify-center text-stone-800 dark:text-stone-100 hover:bg-stone-50 dark:hover:bg-[#1f2829]"
              >
                <Crosshair className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setZoomDeltaSignal((z) => ({ seq: z.seq + 1, delta: 1 }))}
                title="Zoom in"
                aria-label="Zoom in"
                className="w-8 h-8 rounded-lg bg-white dark:bg-[#191f20] border border-stone-200 dark:border-[#2a3738] shadow-md flex items-center justify-center text-stone-800 dark:text-stone-100 hover:bg-stone-50 dark:hover:bg-[#1f2829]"
              >
                <Plus className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setZoomDeltaSignal((z) => ({ seq: z.seq + 1, delta: -1 }))}
                title="Zoom out"
                aria-label="Zoom out"
                className="w-8 h-8 rounded-lg bg-white dark:bg-[#191f20] border border-stone-200 dark:border-[#2a3738] shadow-md flex items-center justify-center text-stone-800 dark:text-stone-100 hover:bg-stone-50 dark:hover:bg-[#1f2829]"
              >
                <Minus className="w-4 h-4" />
              </button>
            </div>
          </>
        )}
      </div>

      {/* Honest Tracking Unavailable / Route Telemetry Bar */}
      {honestUnavailableMessage && (
        <div className="px-3.5 py-2 bg-amber-50/80 dark:bg-amber-950/25 border-t border-amber-200/80 dark:border-amber-900/40 text-[11px] text-amber-900 dark:text-amber-200 flex items-start gap-2">
          <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
          <span>{honestUnavailableMessage}</span>
        </div>
      )}

      {routeError && (
        <div className="px-3.5 py-1.5 bg-stone-100 dark:bg-[#191f20] border-t border-stone-200 dark:border-[#2a3738] text-[11px] text-stone-600 dark:text-stone-300">
          {routeError}
        </div>
      )}

      {/* Distance, ETA & Last GPS Update Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-stone-200 dark:divide-[#2a3738] bg-white dark:bg-[#191f20] border-t border-stone-200 dark:border-[#2a3738] text-xs">
        <div className="px-3.5 py-2 flex items-center gap-2 min-w-0">
          <RouteIcon className="w-3.5 h-3.5 text-[#0f766e] dark:text-[#5eead4] shrink-0" />
          <div className="min-w-0">
            <span className="text-[10px] text-stone-500 dark:text-stone-400 block">
              {routeSummary?.modeLabel === 'rider_to_pickup'
                ? 'Rider → Pickup'
                : routeSummary?.modeLabel === 'rider_to_dropoff'
                ? 'Rider → Drop-off'
                : 'Pickup → Drop-off'}
            </span>
            <span className="font-mono font-semibold text-stone-900 dark:text-stone-100">
              {routeSummary ? formatDistance(routeSummary.distanceMeters) : 'Calculating...'}
            </span>
          </div>
        </div>

        <div className="px-3.5 py-2 flex items-center gap-2 min-w-0">
          <Clock className="w-3.5 h-3.5 text-[#0f766e] dark:text-[#5eead4] shrink-0" />
          <div className="min-w-0">
            <span className="text-[10px] text-stone-500 dark:text-stone-400 block">
              Driving ETA
            </span>
            <span className="font-mono font-semibold text-stone-900 dark:text-stone-100">
              {isTerminalOrder
                ? order.status === 'delivered'
                  ? 'Delivered'
                  : 'Cancelled'
                : routeSummary
                ? formatEta(routeSummary.durationMillis)
                : order.estimatedArrivalLabel || 'Pending route'}
            </span>
          </div>
        </div>

        <div className="px-3.5 py-2 flex items-center gap-2 min-w-0">
          <Lock className="w-3.5 h-3.5 text-amber-600 shrink-0" />
          <div className="min-w-0">
            <span className="text-[10px] text-stone-500 dark:text-stone-400 block">
              Last GPS Update
            </span>
            <span className="font-mono text-[11px] font-medium text-stone-900 dark:text-stone-100 truncate block">
              {formatLastUpdated(effectiveTracking?.updatedAtMs)}
            </span>
          </div>
        </div>
      </div>

      {/* Pickup & Dropoff Addresses */}
      <div className="grid grid-cols-1 sm:grid-cols-2 divide-y sm:divide-y-0 sm:divide-x divide-stone-200 dark:divide-[#2a3738] bg-stone-50 dark:bg-[#111718] border-t border-stone-200 dark:border-[#2a3738] text-xs">
        <div className="px-3.5 py-2 flex items-center gap-2 min-w-0">
          <Store className="w-3.5 h-3.5 text-stone-500 dark:text-stone-400 shrink-0" />
          <div className="min-w-0 truncate">
            <span className="text-stone-500 dark:text-stone-400">Pickup: </span>
            <span className="font-medium text-stone-900 dark:text-stone-100">{pickupLabel}</span>
          </div>
        </div>
        <div className="px-3.5 py-2 flex items-center gap-2 min-w-0">
          <MapPin className="w-3.5 h-3.5 text-[#0f766e] dark:text-[#5eead4] shrink-0" />
          <div className="min-w-0 truncate">
            <span className="text-stone-500 dark:text-stone-400">Drop-off: </span>
            <span className="font-medium text-stone-900 dark:text-stone-100">
              {order.customerStreet}, {order.customerAddress}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};

interface FlexRoutePreviewMapProps {
  pickup: LatLngPoint;
  dropoff: LatLngPoint;
  pickupLabel: string;
  dropoffLabel: string;
  onRouteMetrics?: (metrics: { distanceKm: number; durationMins: number } | null) => void;
}

const FlexRouteScene: React.FC<{
  pickup: LatLngPoint;
  dropoff: LatLngPoint;
  pickupLabel: string;
  dropoffLabel: string;
  showTraffic: boolean;
  recenterSignal: number;
  zoomDeltaSignal: { seq: number; delta: number };
  onMetrics: (metrics: { distanceKm: number; durationMins: number } | null) => void;
}> = ({
  pickup,
  dropoff,
  pickupLabel,
  dropoffLabel,
  showTraffic,
  recenterSignal,
  zoomDeltaSignal,
  onMetrics,
}) => {
  const map = useMap();
  const coreLib = useMapsLibrary('core');
  const routesLib = useMapsLibrary('routes');
  const mapsLib = useMapsLibrary('maps');
  const polylinesRef = useRef<MapsPolylineLike[]>([]);
  const trafficLayerRef = useRef<{ setMap: (target: unknown) => void } | null>(null);

  useEffect(() => {
    if (!map || !mapsLib) return;
    const TrafficLayerCtor = (mapsLib as unknown as {
      TrafficLayer?: new () => { setMap: (target: unknown) => void };
    }).TrafficLayer;
    if (!TrafficLayerCtor) return;
    if (showTraffic) {
      if (!trafficLayerRef.current) trafficLayerRef.current = new TrafficLayerCtor();
      trafficLayerRef.current.setMap(map);
    } else if (trafficLayerRef.current) {
      trafficLayerRef.current.setMap(null);
    }
    return () => {
      if (trafficLayerRef.current) trafficLayerRef.current.setMap(null);
    };
  }, [map, mapsLib, showTraffic]);

  useEffect(() => {
    if (!map || !coreLib?.LatLngBounds) return;
    const bounds = new coreLib.LatLngBounds();
    bounds.extend(pickup);
    bounds.extend(dropoff);
    map.fitBounds(bounds, { top: 42, right: 42, bottom: 42, left: 42 });
  }, [map, coreLib, recenterSignal, pickup.lat, pickup.lng, dropoff.lat, dropoff.lng]);

  useEffect(() => {
    if (!map || zoomDeltaSignal.seq === 0) return;
    const currentZoom = map.getZoom() ?? 13;
    map.setZoom(Math.max(4, Math.min(20, currentZoom + zoomDeltaSignal.delta)));
  }, [map, zoomDeltaSignal]);

  useEffect(() => {
    if (!routesLib || !map) return;
    const routeClass = (routesLib as unknown as {
      Route?: { computeRoutes: (req: unknown) => Promise<RouteComputeResult> };
    }).Route;
    if (!routeClass?.computeRoutes) return;

    let cancelled = false;
    routeClass
      .computeRoutes({
        origin: pickup,
        destination: dropoff,
        travelMode: 'DRIVING',
        fields: ['path', 'distanceMeters', 'durationMillis'],
      })
      .then(({ routes }) => {
        if (cancelled) return;
        polylinesRef.current.forEach((p) => p.setMap(null));
        polylinesRef.current = [];
        const first = routes?.[0];
        if (!first) {
          onMetrics(null);
          return;
        }
        const polylines = first.createPolylines();
        polylines.forEach((p) => {
          p.setOptions({ strokeColor: '#0f766e', strokeOpacity: 0.92, strokeWeight: 5 });
          p.setMap(map);
        });
        polylinesRef.current = polylines;
        const km = Number(((first.distanceMeters ?? 0) / 1000).toFixed(1));
        const mins = Math.max(3, Math.round((first.durationMillis ?? 0) / 60000));
        onMetrics({ distanceKm: km, durationMins: mins });
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        const errMsg = err instanceof Error ? err.message : String(err);
        if (/OVER_QUERY_LIMIT|RESOURCE_EXHAUSTED|429|QuotaExceeded/i.test(errMsg)) {
          window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
        }
        const fallbackKm = Number((haversineMeters(pickup, dropoff) / 1000).toFixed(1));
        onMetrics({
          distanceKm: Math.max(0.5, fallbackKm),
          durationMins: Math.max(5, Math.round(fallbackKm * 3.2)),
        });
      });

    return () => {
      cancelled = true;
    };
  }, [routesLib, map, pickup.lat, pickup.lng, dropoff.lat, dropoff.lng, onMetrics]);

  useEffect(() => {
    return () => {
      polylinesRef.current.forEach((p) => p.setMap(null));
      polylinesRef.current = [];
    };
  }, []);

  return (
    <>
      <AdvancedMarker position={pickup} title={`Pickup: ${pickupLabel}`}>
        <div className="flex flex-col items-center">
          <div className="px-2 py-0.5 mb-1 rounded-md bg-[#0E766E] text-white text-[10px] font-semibold shadow-sm whitespace-nowrap">
            A · Pickup
          </div>
          <div className="w-7 h-7 rounded-full bg-[#0E766E] text-white border-2 border-white shadow-md flex items-center justify-center">
            <Store className="w-3.5 h-3.5" />
          </div>
        </div>
      </AdvancedMarker>

      <AdvancedMarker position={dropoff} title={`Drop-off: ${dropoffLabel}`}>
        <div className="flex flex-col items-center">
          <div className="px-2 py-0.5 mb-1 rounded-md bg-[#0f766e] text-white text-[10px] font-semibold shadow-sm whitespace-nowrap">
            B · Drop-off
          </div>
          <div className="w-7 h-7 rounded-full bg-[#0f766e] text-white border-2 border-white shadow-md flex items-center justify-center">
            <Home className="w-3.5 h-3.5" />
          </div>
        </div>
      </AdvancedMarker>
    </>
  );
};

export const FlexRoutePreviewMap: React.FC<FlexRoutePreviewMapProps> = ({
  pickup,
  dropoff,
  pickupLabel,
  dropoffLabel,
  onRouteMetrics,
}) => {
  const [showTraffic, setShowTraffic] = useState(false);
  const [recenterSignal, setRecenterSignal] = useState(0);
  const [zoomDeltaSignal, setZoomDeltaSignal] = useState({ seq: 0, delta: 0 });
  const [metrics, setMetrics] = useState<{ distanceKm: number; durationMins: number } | null>(null);

  const handleMetrics = React.useCallback(
    (next: { distanceKm: number; durationMins: number } | null) => {
      setMetrics(next);
      onRouteMetrics?.(next);
    },
    [onRouteMetrics]
  );

  useEffect(() => {
    if (!MAPS_API_KEY) {
      const km = Number((haversineMeters(pickup, dropoff) / 1000).toFixed(1));
      handleMetrics({
        distanceKm: Math.max(0.5, km),
        durationMins: Math.max(5, Math.round(km * 3.2)),
      });
    }
  }, [pickup.lat, pickup.lng, dropoff.lat, dropoff.lng, handleMetrics]);

  return (
    <div className="border border-stone-200 dark:border-[#2a3738] rounded-2xl overflow-hidden bg-white dark:bg-[#191f20]">
      <div className="relative h-52 sm:h-56 w-full bg-stone-100 dark:bg-[#12160f]">
        {!MAPS_API_KEY ? (
          <div className="h-full w-full flex flex-col items-center justify-center p-4 text-center space-y-2 bg-gradient-to-br from-[#eef7f6] via-white to-[#f4f8ee] dark:from-[#122020] dark:via-[#151c1d] dark:to-[#12160f]">
            <RouteIcon className="w-5 h-5 text-[#0f766e] dark:text-[#5eead4]" />
            <p className="text-xs font-semibold text-stone-900 dark:text-stone-100">
              GPS Route Estimate: {metrics ? `${metrics.distanceKm} km · ~${metrics.durationMins} min` : 'Calculating...'}
            </p>
            <p className="text-[11px] text-stone-600 dark:text-stone-300 max-w-xs truncate">
              {pickupLabel} → {dropoffLabel}
            </p>
          </div>
        ) : (
          <>
            <GoogleMap
              className="w-full h-full"
              mapId="DEMO_MAP_ID"
              defaultCenter={pickup}
              defaultZoom={12}
              gestureHandling="greedy"
              disableDefaultUI={true}
              internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
            >
              <FlexRouteScene
                pickup={pickup}
                dropoff={dropoff}
                pickupLabel={pickupLabel}
                dropoffLabel={dropoffLabel}
                showTraffic={showTraffic}
                recenterSignal={recenterSignal}
                zoomDeltaSignal={zoomDeltaSignal}
                onMetrics={handleMetrics}
              />
            </GoogleMap>

            <div className="absolute left-2.5 top-2.5 z-10 flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setShowTraffic((v) => !v)}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold border shadow-sm transition-colors ${
                  showTraffic
                    ? 'bg-[#0f766e] text-white border-[#0f766e]'
                    : 'bg-white/95 dark:bg-[#191f20]/95 text-stone-800 dark:text-stone-100 border-stone-200 dark:border-[#2a3738]'
                }`}
              >
                <Layers className="w-3.5 h-3.5" />
                <span>Traffic</span>
              </button>
              {metrics && (
                <div className="px-2.5 py-1 rounded-lg bg-white/95 dark:bg-[#191f20]/95 border border-stone-200 dark:border-[#2a3738] shadow-sm text-[11px] font-mono font-semibold text-stone-900 dark:text-stone-100">
                  {metrics.distanceKm} km · {metrics.durationMins} min drive
                </div>
              )}
            </div>

            <div className="absolute right-2.5 bottom-2.5 z-10 flex flex-col gap-1">
              <button
                type="button"
                onClick={() => setRecenterSignal((s) => s + 1)}
                title="Fit route"
                aria-label="Recenter route preview"
                className="w-7 h-7 rounded-lg bg-white dark:bg-[#191f20] border border-stone-200 dark:border-[#2a3738] shadow flex items-center justify-center text-stone-800 dark:text-stone-100"
              >
                <Crosshair className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setZoomDeltaSignal((z) => ({ seq: z.seq + 1, delta: 1 }))}
                title="Zoom in"
                aria-label="Zoom in preview"
                className="w-7 h-7 rounded-lg bg-white dark:bg-[#191f20] border border-stone-200 dark:border-[#2a3738] shadow flex items-center justify-center text-stone-800 dark:text-stone-100"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setZoomDeltaSignal((z) => ({ seq: z.seq + 1, delta: -1 }))}
                title="Zoom out"
                aria-label="Zoom out preview"
                className="w-7 h-7 rounded-lg bg-white dark:bg-[#191f20] border border-stone-200 dark:border-[#2a3738] shadow flex items-center justify-center text-stone-800 dark:text-stone-100"
              >
                <Minus className="w-3.5 h-3.5" />
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
};
