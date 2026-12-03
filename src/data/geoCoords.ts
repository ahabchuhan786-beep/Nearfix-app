import { KarachiZone, Order } from '../types/dropr';

export interface LatLngPoint {
  lat: number;
  lng: number;
}

export const ZONE_COORDS: Record<KarachiZone, LatLngPoint & { label: string }> = {
  'Clifton Block 4': { lat: 24.8138, lng: 67.0299, label: 'Clifton Block 4, Karachi' },
  'DHA Phase 6': { lat: 24.7937, lng: 67.0645, label: 'DHA Phase 6, Karachi' },
  'PECHS Block 2': { lat: 24.8719, lng: 67.0598, label: 'PECHS Block 2, Karachi' },
  Bahadurabad: { lat: 24.8825, lng: 67.0694, label: 'Bahadurabad, Karachi' },
  'Gulshan Block 13D': { lat: 24.918, lng: 67.0971, label: 'Gulshan-e-Iqbal 13D, Karachi' },
};

export const SHOP_COORDS: Record<string, LatLngPoint & { address: string }> = {
  shop_naheed: {
    lat: 24.8169,
    lng: 67.0286,
    address: 'Naheed Express Mart, Marine Drive, Clifton Block 4',
  },
  shop_burns: {
    lat: 24.7985,
    lng: 67.0604,
    address: 'Burns Road Kitchen, Khayaban-e-Shahbaz, DHA Phase 6',
  },
  shop_dvago: {
    lat: 24.8124,
    lng: 67.0338,
    address: 'Dvago Care Pharmacy, 26th Street, Clifton Block 4',
  },
  shop_saddar_tech: {
    lat: 24.8686,
    lng: 67.0574,
    address: 'Saddar Tech Hub, Tariq Road, PECHS Block 2',
  },
  shop_zari: {
    lat: 24.7912,
    lng: 67.0681,
    address: 'Zari & Loom Studio, Ittehad Commercial, DHA Phase 6',
  },
  shop_hardware: {
    lat: 24.8742,
    lng: 67.0628,
    address: 'Clifton Hardware & Paint, Shahrah-e-Quaideen, PECHS',
  },
  shop_bloom: {
    lat: 24.8831,
    lng: 67.0682,
    address: 'Bloom & Co., Bahadurabad Arcade, Karachi',
  },
};

export function resolveOrderCoordinates(order: Pick<
  Order,
  | 'shopId'
  | 'shopName'
  | 'customerAddress'
  | 'customerStreet'
  | 'pickupLat'
  | 'pickupLng'
  | 'pickupAddress'
  | 'dropoffLat'
  | 'dropoffLng'
  | 'anythingPickupHint'
>) {
  const zonePoint = ZONE_COORDS[order.customerAddress] || ZONE_COORDS['Clifton Block 4'];
  const matchedPickupZone = Object.keys(ZONE_COORDS).find((z) =>
    (order.pickupAddress || order.anythingPickupHint || '').includes(z)
  ) as KarachiZone | undefined;

  const shopPoint = (order.shopId && SHOP_COORDS[order.shopId]) ||
    (matchedPickupZone
      ? {
          lat: ZONE_COORDS[matchedPickupZone].lat,
          lng: ZONE_COORDS[matchedPickupZone].lng,
          address: order.pickupAddress || ZONE_COORDS[matchedPickupZone].label,
        }
      : {
          lat: 24.8546,
          lng: 67.0188,
          address: order.anythingPickupHint || order.shopName || 'Karachi Pickup Point',
        });

  return {
    pickupLat: typeof order.pickupLat === 'number' ? order.pickupLat : shopPoint.lat,
    pickupLng: typeof order.pickupLng === 'number' ? order.pickupLng : shopPoint.lng,
    pickupAddress: order.pickupAddress || shopPoint.address,
    dropoffLat: typeof order.dropoffLat === 'number' ? order.dropoffLat : zonePoint.lat,
    dropoffLng: typeof order.dropoffLng === 'number' ? order.dropoffLng : zonePoint.lng,
  };
}

export function haversineMeters(a: LatLngPoint, b: LatLngPoint): number {
  const R = 6371000;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const sinLat = Math.sin(dLat / 2);
  const sinLng = Math.sin(dLng / 2);
  const h =
    sinLat * sinLat +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * sinLng * sinLng;
  return 2 * R * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}
