import { useCallback, useEffect, useRef, useState } from 'react';
import { publishRiderTracking } from '../firebase';
import { GpsTrackingStatus } from '../types/dropr';

export interface RiderGpsState {
  status: 'idle' | 'watching' | GpsTrackingStatus;
  coords: {
    lat: number;
    lng: number;
    accuracy: number | null;
    heading: number | null;
    speed: number | null;
  } | null;
  lastFixAtMs: number | null;
  lastSyncedAtMs: number | null;
  isOnline: boolean;
  syncError: string | null;
}

interface UseRiderGpsTrackerParams {
  enabled: boolean;
  riderUid: string | null;
  activeOrderIds: string[];
  syncedOrderIds?: string[];
}

const PUBLISH_INTERVAL_MS = 4000;

function getGeoPosition(options: PositionOptions): Promise<GeolocationPosition> {
  return new Promise((resolve, reject) => {
    navigator.geolocation.getCurrentPosition(resolve, reject, options);
  });
}

export async function requestCurrentGpsPosition(): Promise<{
  lat: number;
  lng: number;
  accuracy: number | null;
}> {
  if (typeof navigator === 'undefined' || !('geolocation' in navigator)) {
    throw new Error('Device geolocation is not supported by this browser.');
  }

  try {
    const pos = await getGeoPosition({
      enableHighAccuracy: true,
      timeout: 7000,
      maximumAge: 10000,
    });
    return {
      lat: pos.coords.latitude,
      lng: pos.coords.longitude,
      accuracy: typeof pos.coords.accuracy === 'number' ? pos.coords.accuracy : null,
    };
  } catch (err) {
    const geoErr = err as GeolocationPositionError | undefined;
    if (geoErr?.code === 1) {
      throw new Error('Location permission denied. Enable GPS access in browser settings.');
    }
    // Fallback to Wi-Fi / cell / network geolocation when high-accuracy GPS times out indoors
    try {
      const fallbackPos = await getGeoPosition({
        enableHighAccuracy: false,
        timeout: 10000,
        maximumAge: 30000,
      });
      return {
        lat: fallbackPos.coords.latitude,
        lng: fallbackPos.coords.longitude,
        accuracy:
          typeof fallbackPos.coords.accuracy === 'number' ? fallbackPos.coords.accuracy : null,
      };
    } catch (fallbackErr) {
      const fErr = fallbackErr as GeolocationPositionError | undefined;
      if (fErr?.code === 1) {
        throw new Error('Location permission denied. Enable GPS access in browser settings.');
      }
      if (fErr?.code === 3) {
        throw new Error('GPS signal timed out. Try moving near a window or open sky.');
      }
      throw new Error('Unable to read GPS location right now.');
    }
  }
}

export interface DetectedRealTimeLocation {
  areaLabel: string;
  fullAddress: string;
  lat: number;
  lng: number;
  accuracy: number | null;
  updatedAt: string;
}

export async function reverseGeocodeCoords(
  lat: number,
  lng: number
): Promise<{ areaLabel: string; fullAddress: string }> {
  const fallbackArea = `Live GPS (${lat.toFixed(4)}, ${lng.toFixed(4)})`;
  try {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 3500);
    const res = await fetch(
      `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${encodeURIComponent(
        lat
      )}&lon=${encodeURIComponent(lng)}&zoom=16&addressdetails=1`,
      {
        signal: controller.signal,
        headers: { Accept: 'application/json' },
      }
    );
    window.clearTimeout(timer);
    if (res.ok) {
      const data = (await res.json()) as {
        display_name?: string;
        address?: {
          suburb?: string;
          neighbourhood?: string;
          quarter?: string;
          road?: string;
          city?: string;
          town?: string;
          village?: string;
          state?: string;
          country?: string;
        };
      };
      const addr = data.address || {};
      const locality =
        addr.neighbourhood || addr.suburb || addr.quarter || addr.road || addr.town || addr.village;
      const city = addr.city || addr.town || addr.state;
      const areaLabel = [locality, city].filter(Boolean).join(', ') || fallbackArea;
      const fullAddress = data.display_name || areaLabel;
      return { areaLabel, fullAddress };
    }
  } catch {
    // Try secondary free reverse-geocoding endpoint below
  }

  try {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 3500);
    const res = await fetch(
      `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${encodeURIComponent(
        lat
      )}&longitude=${encodeURIComponent(lng)}&localityLanguage=en`,
      { signal: controller.signal }
    );
    window.clearTimeout(timer);
    if (res.ok) {
      const data = (await res.json()) as {
        locality?: string;
        city?: string;
        principalSubdivision?: string;
        countryName?: string;
      };
      const parts = [data.locality, data.city || data.principalSubdivision].filter(Boolean);
      const areaLabel = parts.join(', ') || fallbackArea;
      const fullAddress = [data.locality, data.city, data.principalSubdivision, data.countryName]
        .filter(Boolean)
        .join(', ');
      return { areaLabel, fullAddress: fullAddress || areaLabel };
    }
  } catch {
    // Fall back to coordinate readout
  }

  return { areaLabel: fallbackArea, fullAddress: fallbackArea };
}

export async function detectRealTimeLocation(): Promise<DetectedRealTimeLocation> {
  const pos = await requestCurrentGpsPosition();
  const geo = await reverseGeocodeCoords(pos.lat, pos.lng);
  return {
    areaLabel: geo.areaLabel,
    fullAddress: geo.fullAddress,
    lat: pos.lat,
    lng: pos.lng,
    accuracy: pos.accuracy,
    updatedAt: new Date().toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    }),
  };
}

function approxDistanceMeters(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const dLat = (lat2 - lat1) * 111320;
  const dLng = (lng2 - lng1) * 111320 * Math.cos((lat1 * Math.PI) / 180);
  return Math.sqrt(dLat * dLat + dLng * dLng);
}

export function watchCustomerRealTimeLocation(
  onUpdate: (loc: DetectedRealTimeLocation) => void,
  onError?: (message: string) => void,
  seed?: { areaLabel?: string; fullAddress?: string; lat?: number | null; lng?: number | null }
): () => void {
  if (typeof navigator === 'undefined' || !('geolocation' in navigator)) {
    onError?.('Device geolocation is not supported by this browser.');
    return () => {};
  }

  let lastGeocodeAt = seed?.areaLabel ? Date.now() : 0;
  let lastCoords: { lat: number; lng: number } | null =
    typeof seed?.lat === 'number' && typeof seed?.lng === 'number'
      ? { lat: seed.lat, lng: seed.lng }
      : null;
  let lastArea = seed?.areaLabel || 'Live GPS Location';
  let lastAddress = seed?.fullAddress || 'Acquiring street details...';
  let cancelled = false;
  let currentWatchId: number | null = null;
  let usingFallbackAccuracy = false;

  const handlePosition = async (pos: GeolocationPosition) => {
    if (cancelled) return;
    const lat = pos.coords.latitude;
    const lng = pos.coords.longitude;
    const accuracy = typeof pos.coords.accuracy === 'number' ? pos.coords.accuracy : null;
    const now = Date.now();
    const movedMeters = lastCoords
      ? approxDistanceMeters(lastCoords.lat, lastCoords.lng, lat, lng)
      : Infinity;

    if (now - lastGeocodeAt >= 15000 || movedMeters >= 45 || !lastCoords) {
      lastGeocodeAt = now;
      lastCoords = { lat, lng };
      const geo = await reverseGeocodeCoords(lat, lng);
      if (cancelled) return;
      lastArea = geo.areaLabel;
      lastAddress = geo.fullAddress;
    }

    onUpdate({
      areaLabel: lastArea,
      fullAddress: lastAddress,
      lat,
      lng,
      accuracy,
      updatedAt: new Date().toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      }),
    });
  };

  const startWatch = (highAccuracy: boolean) => {
    if (cancelled) return;
    if (currentWatchId !== null) {
      navigator.geolocation.clearWatch(currentWatchId);
    }
    currentWatchId = navigator.geolocation.watchPosition(
      (pos) => {
        void handlePosition(pos);
      },
      (err) => {
        if (cancelled) return;
        if (err.code === 1) {
          onError?.('Location permission denied. Enable GPS access in browser settings.');
          return;
        }
        // Switch automatically to low-accuracy network tracking if high-accuracy GPS times out indoors
        if (highAccuracy && !usingFallbackAccuracy && (err.code === 2 || err.code === 3)) {
          usingFallbackAccuracy = true;
          startWatch(false);
          return;
        }
        if (err.code === 3) {
          onError?.('Live GPS signal timed out. Trying to reconnect...');
        } else {
          onError?.('Unable to read live GPS updates right now.');
        }
      },
      highAccuracy
        ? { enableHighAccuracy: true, maximumAge: 5000, timeout: 10000 }
        : { enableHighAccuracy: false, maximumAge: 15000, timeout: 15000 }
    );
  };

  startWatch(true);

  return () => {
    cancelled = true;
    if (currentWatchId !== null) {
      navigator.geolocation.clearWatch(currentWatchId);
    }
  };
}

export async function requestBrowserNotificationPermission(): Promise<NotificationPermission | 'unsupported'> {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  try {
    if (Notification.permission === 'granted' || Notification.permission === 'denied') {
      return Notification.permission;
    }
    return await Notification.requestPermission();
  } catch {
    return 'unsupported';
  }
}


export function useRiderGpsTracker({
  enabled,
  riderUid,
  activeOrderIds,
  syncedOrderIds,
}: UseRiderGpsTrackerParams): RiderGpsState {
  const [state, setState] = useState<RiderGpsState>({
    status: 'idle',
    coords: null,
    lastFixAtMs: null,
    lastSyncedAtMs: null,
    isOnline: typeof navigator !== 'undefined' ? navigator.onLine : true,
    syncError: null,
  });

  const latestFixRef = useRef<RiderGpsState['coords']>(null);
  const latestStatusRef = useRef<GpsTrackingStatus>('stopped');
  const lastPublishMsRef = useRef<number>(0);
  const targetSyncedIds = syncedOrderIds ?? activeOrderIds;
  const syncedOrderIdsRef = useRef<string[]>(targetSyncedIds);
  syncedOrderIdsRef.current = targetSyncedIds;

  const flushTrackingToFirestore = useCallback(
    async (forceStatus?: GpsTrackingStatus) => {
      if (!riderUid || syncedOrderIdsRef.current.length === 0) return;
      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        setState((prev) => ({
          ...prev,
          isOnline: false,
          syncError: 'Network offline — waiting to reconnect to publish GPS.',
        }));
        return;
      }

      const statusToSend = forceStatus || latestStatusRef.current;
      const fix = latestFixRef.current;
      const active = statusToSend === 'active' && fix !== null;

      try {
        await Promise.all(
          syncedOrderIdsRef.current.map((orderId) =>
            publishRiderTracking(orderId, riderUid, {
              active,
              gpsStatus: statusToSend,
              lat: active && fix ? fix.lat : null,
              lng: active && fix ? fix.lng : null,
              accuracy: active && fix ? fix.accuracy : null,
              heading: active && fix ? fix.heading : null,
              speed: active && fix ? fix.speed : null,
            })
          )
        );
        lastPublishMsRef.current = Date.now();
        setState((prev) => ({
          ...prev,
          isOnline: true,
          lastSyncedAtMs: Date.now(),
          syncError: null,
        }));
      } catch (err) {
        setState((prev) => ({
          ...prev,
          syncError:
            err instanceof Error ? err.message : 'Unable to sync GPS to Firebase.',
        }));
      }
    },
    [riderUid]
  );

  useEffect(() => {
    const handleOnline = () => {
      setState((prev) => ({ ...prev, isOnline: true, syncError: null }));
      if (enabled && riderUid && syncedOrderIdsRef.current.length > 0) {
        void flushTrackingToFirestore();
      }
    };
    const handleOffline = () => {
      setState((prev) => ({
        ...prev,
        isOnline: false,
        syncError: 'Network offline — live GPS updates paused until reconnected.',
      }));
    };
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [enabled, riderUid, flushTrackingToFirestore]);

  const activeOrderKey = activeOrderIds.join(',');
  const syncedOrderKey = targetSyncedIds.join(',');

  useEffect(() => {
    const shouldWatch = enabled && activeOrderIds.length > 0;
    if (!shouldWatch) {
      latestStatusRef.current = 'stopped';
      latestFixRef.current = null;
      setState((prev) => ({
        ...prev,
        status: enabled ? 'idle' : 'stopped',
        coords: null,
      }));
      return;
    }

    if (typeof navigator === 'undefined' || !('geolocation' in navigator)) {
      latestStatusRef.current = 'unavailable';
      setState((prev) => ({
        ...prev,
        status: 'unavailable',
        coords: null,
        syncError: 'Device geolocation API is unavailable in this browser.',
      }));
      void flushTrackingToFirestore('unavailable');
      return;
    }

    setState((prev) => ({ ...prev, status: 'watching', syncError: null }));

    const watchId = navigator.geolocation.watchPosition(
      (position) => {
        const nextCoords = {
          lat: position.coords.latitude,
          lng: position.coords.longitude,
          accuracy:
            typeof position.coords.accuracy === 'number' ? position.coords.accuracy : null,
          heading:
            typeof position.coords.heading === 'number' && !Number.isNaN(position.coords.heading)
              ? position.coords.heading
              : null,
          speed:
            typeof position.coords.speed === 'number' && !Number.isNaN(position.coords.speed)
              ? position.coords.speed
              : null,
        };
        latestFixRef.current = nextCoords;
        latestStatusRef.current = 'active';
        const now = Date.now();
        setState((prev) => ({
          ...prev,
          status: 'active',
          coords: nextCoords,
          lastFixAtMs: now,
          syncError: null,
        }));

        if (
          riderUid &&
          syncedOrderIdsRef.current.length > 0 &&
          now - lastPublishMsRef.current >= PUBLISH_INTERVAL_MS - 400
        ) {
          void flushTrackingToFirestore('active');
        }
      },
      (geoErr) => {
        const mapped: GpsTrackingStatus =
          geoErr.code === 1
            ? 'permission_denied'
            : geoErr.code === 3
            ? 'timeout'
            : 'unavailable';
        latestStatusRef.current = mapped;
        latestFixRef.current = null;
        setState((prev) => ({
          ...prev,
          status: mapped,
          coords: null,
          syncError:
            mapped === 'permission_denied'
              ? 'Location permission denied. Enable GPS access in browser settings.'
              : mapped === 'timeout'
              ? 'GPS signal timed out while acquiring coordinates.'
              : 'Device GPS is turned off or unavailable.',
        }));
        if (riderUid && syncedOrderIdsRef.current.length > 0) {
          void flushTrackingToFirestore(mapped);
        }
      },
      {
        enableHighAccuracy: true,
        maximumAge: 2000,
        timeout: 12000,
      }
    );

    const intervalId = window.setInterval(() => {
      if (
        riderUid &&
        syncedOrderIdsRef.current.length > 0 &&
        latestStatusRef.current === 'active' &&
        latestFixRef.current
      ) {
        void flushTrackingToFirestore('active');
      }
    }, PUBLISH_INTERVAL_MS);

    return () => {
      navigator.geolocation.clearWatch(watchId);
      window.clearInterval(intervalId);
    };
  }, [
    enabled,
    riderUid,
    activeOrderKey,
    syncedOrderKey,
    activeOrderIds.length,
    flushTrackingToFirestore,
  ]);

  return state;
}
