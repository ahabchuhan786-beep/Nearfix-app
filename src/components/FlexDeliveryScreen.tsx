import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Bike,
  Car,
  CheckCircle2,
  Loader2,
  MapPin,
  Minus,
  Package,
  Plus,
  Route,
  ShoppingBag,
  Sparkles,
} from 'lucide-react';
import { KARACHI_ZONES } from '../data/seedData';
import { LatLngPoint, ZONE_COORDS } from '../data/geoCoords';
import {
  FlexVehicleType,
  KarachiZone,
  Order,
  PaymentMethod,
  RiderFlexOffer,
  SavedAddress,
} from '../types/dropr';
import { FlexOffersPanel } from './FlexOffersPanel';
import { FlexRoutePreviewMap } from './LiveMapTracker';
import { PlaceSearchInput } from './PlaceSearchInput';
import { OrderHistorySkeleton } from './Skeletons';

export interface FlexDeliveryPayload {
  vehicleType: FlexVehicleType;
  orderType: 'parcel_pickup' | 'anything_request';
  pickupZone: KarachiZone;
  pickupAddress: string;
  pickupLat: number;
  pickupLng: number;
  dropoffZone: KarachiZone;
  dropoffStreet: string;
  dropoffLat: number;
  dropoffLng: number;
  distanceKm?: number;
  estimatedMins?: number;
  itemSummary: string;
  instructions: string;
  offeredFeePkr: number;
  paymentMethod: PaymentMethod;
}

interface FlexDeliveryScreenProps {
  brandName: string;
  selectedZone: KarachiZone;
  savedAddresses: SavedAddress[];
  activeAddressId: string;
  orders: Order[];
  walletBalancePkr: number;
  cartCount: number;
  isLoading?: boolean;
  embedded?: boolean;
  onSubmitFlexDelivery: (payload: FlexDeliveryPayload) => Promise<void> | void;
  onSelectOffer: (order: Order, offer: RiderFlexOffer) => Promise<void> | void;
  onDeclineOffer: (order: Order, offer: RiderFlexOffer) => Promise<void> | void;
  onRaiseOffer: (orderId: string, newFeePkr: number) => Promise<void> | void;
  onOpenCart: () => void;
  onTrackOrder: (orderId: string) => void;
}

const VEHICLE_MODES: {
  id: FlexVehicleType;
  title: string;
  subtitle: string;
  baseFare: number;
  perKmRate: number;
  minFare: number;
  maxFare: number;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  {
    id: 'bike',
    title: 'Bike Delivery',
    subtitle: 'Small parcels, groceries, food & medicines',
    baseFare: 75,
    perKmRate: 22,
    minFare: 80,
    maxFare: 800,
    icon: Bike,
  },
  {
    id: 'car_van',
    title: 'Car / Van Delivery',
    subtitle: 'Large orders, bulk crates & heavy shopping',
    baseFare: 220,
    perKmRate: 48,
    minFare: 250,
    maxFare: 3500,
    icon: Car,
  },
  {
    id: 'parcel_pickup',
    title: 'Parcel Pickup',
    subtitle: 'Point-to-point pickup from Location A to B',
    baseFare: 90,
    perKmRate: 25,
    minFare: 100,
    maxFare: 1500,
    icon: Package,
  },
];

function roundTo10(val: number): number {
  return Math.max(50, Math.round(val / 10) * 10);
}

export const FlexDeliveryScreen: React.FC<FlexDeliveryScreenProps> = ({
  brandName,
  selectedZone,
  savedAddresses,
  activeAddressId,
  orders,
  walletBalancePkr,
  cartCount,
  isLoading = false,
  embedded = false,
  onSubmitFlexDelivery,
  onSelectOffer,
  onDeclineOffer,
  onRaiseOffer,
  onOpenCart,
  onTrackOrder,
}) => {
  const activeAddr = savedAddresses.find((a) => a.id === activeAddressId);
  const [vehicleType, setVehicleType] = useState<FlexVehicleType>('parcel_pickup');
  const [pickupZone, setPickupZone] = useState<KarachiZone>('DHA Phase 6');
  const [pickupAddress, setPickupAddress] = useState(
    'Suite 302, Bukhari Commercial Lane 5, DHA Phase 6'
  );
  const [pickupCoords, setPickupCoords] = useState<LatLngPoint>({
    lat: ZONE_COORDS['DHA Phase 6'].lat,
    lng: ZONE_COORDS['DHA Phase 6'].lng,
  });

  const [dropoffZone, setDropoffZone] = useState<KarachiZone>(selectedZone);
  const [dropoffStreet, setDropoffStreet] = useState(
    activeAddr?.street || 'House 24, Street 6, Marine Promenade'
  );
  const [dropoffCoords, setDropoffCoords] = useState<LatLngPoint>({
    lat: (ZONE_COORDS[selectedZone] || ZONE_COORDS['Clifton Block 4']).lat,
    lng: (ZONE_COORDS[selectedZone] || ZONE_COORDS['Clifton Block 4']).lng,
  });

  const [routeMetrics, setRouteMetrics] = useState<{
    distanceKm: number;
    durationMins: number;
  } | null>(null);

  const [itemSummary, setItemSummary] = useState('');
  const [instructions, setInstructions] = useState('');
  const [offeredFeePkr, setOfferedFeePkr] = useState<number>(210);
  const [hasEditedFare, setHasEditedFare] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('cod');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submittedNotice, setSubmittedNotice] = useState<string | null>(null);

  useEffect(() => {
    if (activeAddr) {
      setDropoffZone(activeAddr.zone);
      setDropoffStreet(activeAddr.street);
      const zc = ZONE_COORDS[activeAddr.zone] || ZONE_COORDS['Clifton Block 4'];
      setDropoffCoords({ lat: zc.lat, lng: zc.lng });
    }
  }, [activeAddressId, activeAddr]);

  const activeVehicleMeta = useMemo(
    () => VEHICLE_MODES.find((m) => m.id === vehicleType) || VEHICLE_MODES[0],
    [vehicleType]
  );

  const fareEstimate = useMemo(() => {
    const km = routeMetrics?.distanceKm ?? 4.5;
    const rawRecommended = activeVehicleMeta.baseFare + km * activeVehicleMeta.perKmRate;
    const recommended = Math.max(activeVehicleMeta.minFare, roundTo10(rawRecommended));
    const minFair = Math.max(activeVehicleMeta.minFare, roundTo10(recommended * 0.85));
    const maxFair = roundTo10(recommended * 1.25);
    return { km, recommended, minFair, maxFair };
  }, [activeVehicleMeta, routeMetrics?.distanceKm]);

  useEffect(() => {
    if (!hasEditedFare) {
      setOfferedFeePkr(fareEstimate.recommended);
    }
  }, [fareEstimate.recommended, hasEditedFare]);

  const handleSelectVehicle = (modeId: FlexVehicleType) => {
    setVehicleType(modeId);
    setHasEditedFare(false);
    const meta = VEHICLE_MODES.find((m) => m.id === modeId);
    if (meta) {
      const km = routeMetrics?.distanceKm ?? 4.5;
      setOfferedFeePkr(Math.max(meta.minFare, roundTo10(meta.baseFare + km * meta.perKmRate)));
    }
  };

  const handleRouteMetrics = useCallback(
    (next: { distanceKm: number; durationMins: number } | null) => {
      setRouteMetrics(next);
    },
    []
  );

  const fareStatus = useMemo(() => {
    if (offeredFeePkr < fareEstimate.minFair) {
      return {
        label: 'Low offer — riders may send counteroffers',
        tone: 'text-amber-700 dark:text-amber-300',
      };
    }
    if (offeredFeePkr <= fareEstimate.maxFair) {
      return {
        label: 'Fair market offer — high chance of quick acceptance',
        tone: 'text-[#0f766e] dark:text-[#5eead4]',
      };
    }
    return {
      label: 'Priority boost — instant pickup incentive',
      tone: 'text-[#0f766e] dark:text-[#5eead4]',
    };
  }, [offeredFeePkr, fareEstimate]);

  const activeFlexOrders = useMemo(
    () =>
      orders.filter(
        (o) =>
          o.pricingMode === 'flex' &&
          o.status !== 'delivered' &&
          o.status !== 'cancelled'
      ),
    [orders]
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting || !itemSummary.trim() || !pickupAddress.trim() || !dropoffStreet.trim()) {
      return;
    }
    setIsSubmitting(true);
    try {
      await onSubmitFlexDelivery({
        vehicleType,
        orderType: vehicleType === 'parcel_pickup' ? 'parcel_pickup' : 'anything_request',
        pickupZone,
        pickupAddress: pickupAddress.trim(),
        pickupLat: pickupCoords.lat,
        pickupLng: pickupCoords.lng,
        dropoffZone,
        dropoffStreet: dropoffStreet.trim(),
        dropoffLat: dropoffCoords.lat,
        dropoffLng: dropoffCoords.lng,
        distanceKm: routeMetrics?.distanceKm,
        estimatedMins: routeMetrics?.durationMins,
        itemSummary: itemSummary.trim(),
        instructions: instructions.trim(),
        offeredFeePkr: Math.max(50, Math.round(offeredFeePkr)),
        paymentMethod,
      });
      setItemSummary('');
      setInstructions('');
      setHasEditedFare(false);
      setSubmittedNotice(
        `Offer of PKR ${Math.round(offeredFeePkr).toLocaleString()} broadcasted to nearby riders.`
      );
      window.setTimeout(() => setSubmittedNotice(null), 5000);
    } finally {
      setIsSubmitting(false);
    }
  };

  if (isLoading) {
    return <OrderHistorySkeleton count={3} />;
  }

  return (
    <div className={`space-y-3.5 animate-slide-up ${embedded ? '' : 'pb-1'}`}>
      {!embedded && (
        <section className="bg-white dark:bg-[#191f20] border border-stone-200 dark:border-[#2a3738] rounded-2xl p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <p className="text-xs font-semibold text-[#0f766e] dark:text-[#5eead4]">
              {brandName} Flex · Price Negotiation &amp; Dispatch
            </p>
            <h1 className="text-xl font-semibold text-stone-900 dark:text-stone-100 mt-0.5">
              Offer Your Delivery Price &amp; Choose Your Rider
            </h1>
            <p className="text-xs text-stone-500 dark:text-stone-400 mt-0.5">
              Book a Bike, Car / Van, or Point-to-Point Parcel Pickup — riders accept your price or
              send counteroffers in real time.
            </p>
          </div>

          {cartCount > 0 && (
            <button
              type="button"
              onClick={onOpenCart}
              className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-[#115e59] dark:text-[#5eead4] bg-[#e6f7f4] dark:bg-[#1f2829] border border-[#b5e9df] dark:border-[#2a3738] rounded-xl whitespace-nowrap shrink-0"
            >
              <ShoppingBag className="w-3.5 h-3.5" />
              <span>Negotiate Bag Delivery ({cartCount})</span>
            </button>
          )}
        </section>
      )}

      {submittedNotice && (
        <div className="flex items-center gap-2 p-3 bg-[#e6f7f4] dark:bg-[#1f2829] border border-[#b5e9df] dark:border-[#2a3738] rounded-xl text-xs text-stone-900 dark:text-stone-100">
          <CheckCircle2 className="w-4 h-4 text-[#0f766e] dark:text-[#5eead4] shrink-0" />
          <span>{submittedNotice}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5">
        {/* Left: Offer Your Price Form */}
        <section className="lg:col-span-5 bg-white dark:bg-[#191f20] border border-stone-200 dark:border-[#2a3738] rounded-2xl p-3.5 sm:p-4 space-y-3.5 h-fit">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-stone-900 dark:text-stone-100">
              1. Select Delivery Vehicle
            </h2>
            {cartCount > 0 && embedded && (
              <button
                type="button"
                onClick={onOpenCart}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-semibold text-[#115e59] dark:text-[#5eead4] bg-[#e6f7f4] dark:bg-[#1f2829] border border-[#b5e9df] dark:border-[#2a3738] rounded-lg whitespace-nowrap"
              >
                <ShoppingBag className="w-3 h-3" />
                <span>Negotiate Bag ({cartCount})</span>
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-1 gap-2">
            {VEHICLE_MODES.map((mode) => {
              const Icon = mode.icon;
              const active = vehicleType === mode.id;
              const estMin = Math.max(
                mode.minFare,
                roundTo10((mode.baseFare + fareEstimate.km * mode.perKmRate) * 0.9)
              );
              const estMax = roundTo10((mode.baseFare + fareEstimate.km * mode.perKmRate) * 1.2);
              return (
                <button
                  key={mode.id}
                  type="button"
                  onClick={() => handleSelectVehicle(mode.id)}
                  className={`p-3 rounded-xl border text-left transition-colors flex items-start gap-2.5 ${
                    active
                      ? 'border-[#0f766e] bg-[#e6f7f4]/80 dark:bg-[#1f2829]'
                      : 'border-stone-200 dark:border-[#2a3738] bg-stone-50 dark:bg-[#111718] hover:border-stone-300'
                  }`}
                >
                  <div
                    className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                      active
                        ? 'bg-[#0f766e] text-white'
                        : 'bg-white dark:bg-[#191f20] text-stone-700 dark:text-stone-300 border border-stone-200 dark:border-[#2a3738]'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-stone-900 dark:text-stone-100">
                        {mode.title}
                      </span>
                      <span className="text-[10px] font-mono tabular-nums text-[#0f766e] dark:text-[#5eead4] font-semibold">
                        PKR {estMin}–{estMax}
                      </span>
                    </div>
                    <p className="text-[11px] text-stone-500 dark:text-stone-400 mt-0.5">
                      {mode.subtitle}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>

          <form
            onSubmit={handleSubmit}
            className="space-y-3 pt-2 border-t border-stone-200 dark:border-[#2a3738]"
          >
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-stone-900 dark:text-stone-100">
                2. Pickup, Drop-off &amp; Package
              </h2>
              {routeMetrics && (
                <span className="inline-flex items-center gap-1 text-[11px] font-mono text-[#0f766e] dark:text-[#5eead4] font-semibold">
                  <Route className="w-3 h-3" />
                  <span>
                    {routeMetrics.distanceKm} km · {routeMetrics.durationMins} min
                  </span>
                </span>
              )}
            </div>

            <div className="space-y-2.5">
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
                <select
                  value={pickupZone}
                  onChange={(e) => {
                    const nextZone = e.target.value as KarachiZone;
                    setPickupZone(nextZone);
                    const zc = ZONE_COORDS[nextZone];
                    if (zc) setPickupCoords({ lat: zc.lat, lng: zc.lng });
                  }}
                  aria-label="Pickup zone"
                  className="sm:col-span-4 w-full h-[38px] px-2.5 text-xs bg-stone-50 dark:bg-[#111718] border border-stone-200 dark:border-[#2a3738] rounded-xl text-stone-900 dark:text-stone-100"
                >
                  {KARACHI_ZONES.map((z) => (
                    <option key={z.zone} value={z.zone}>
                      From: {z.zone}
                    </option>
                  ))}
                </select>
                <div className="sm:col-span-8 flex">
                  <PlaceSearchInput
                    required
                    value={pickupAddress}
                    onChange={setPickupAddress}
                    onSelectPlace={(p) => setPickupCoords(p.coords)}
                    biasCenter={pickupCoords}
                    placeholder="Search pickup shop, street or GPS"
                    ariaLabel="Pickup address"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
                <select
                  value={dropoffZone}
                  onChange={(e) => {
                    const nextZone = e.target.value as KarachiZone;
                    setDropoffZone(nextZone);
                    const zc = ZONE_COORDS[nextZone];
                    if (zc) setDropoffCoords({ lat: zc.lat, lng: zc.lng });
                  }}
                  aria-label="Dropoff zone"
                  className="sm:col-span-4 w-full h-[38px] px-2.5 text-xs bg-stone-50 dark:bg-[#111718] border border-stone-200 dark:border-[#2a3738] rounded-xl text-stone-900 dark:text-stone-100"
                >
                  {KARACHI_ZONES.map((z) => (
                    <option key={z.zone} value={z.zone}>
                      To: {z.zone}
                    </option>
                  ))}
                </select>
                <div className="sm:col-span-8 flex">
                  <PlaceSearchInput
                    required
                    value={dropoffStreet}
                    onChange={setDropoffStreet}
                    onSelectPlace={(p) => setDropoffCoords(p.coords)}
                    biasCenter={dropoffCoords}
                    placeholder="Search drop-off street or GPS"
                    ariaLabel="Drop-off address"
                  />
                </div>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-stone-700 dark:text-stone-300 mb-1">
                What needs to be delivered?
              </label>
              <input
                type="text"
                required
                value={itemSummary}
                onChange={(e) => setItemSummary(e.target.value)}
                placeholder={
                  vehicleType === 'car_van'
                    ? 'e.g., 4 grocery cartons & microwave box from Dolmen Mall'
                    : 'e.g., House keys + sealed documents envelope'
                }
                className="w-full px-3 py-2 text-xs bg-stone-50 dark:bg-[#111718] border border-stone-200 dark:border-[#2a3738] rounded-xl text-stone-900 dark:text-stone-100 focus:bg-white dark:focus:bg-[#191f20] focus:outline-none focus:border-[#0f766e]"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <input
                type="text"
                value={instructions}
                onChange={(e) => setInstructions(e.target.value)}
                placeholder="Instructions (call on gate, fragile)"
                className="px-3 py-2 text-xs bg-stone-50 dark:bg-[#111718] border border-stone-200 dark:border-[#2a3738] rounded-xl text-stone-900 dark:text-stone-100"
              />
              <select
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
                aria-label="Payment method"
                className="px-3 py-2 text-xs bg-stone-50 dark:bg-[#111718] border border-stone-200 dark:border-[#2a3738] rounded-xl text-stone-900 dark:text-stone-100"
              >
                <option value="cod">Cash on Delivery (COD)</option>
                <option value="wallet">
                  NearFix Wallet (PKR {walletBalancePkr.toLocaleString()})
                </option>
                <option value="jazzcash">JazzCash</option>
                <option value="easypaisa">Easypaisa</option>
                <option value="bank_transfer">Bank / Raast IBFT</option>
              </select>
            </div>

            {/* 3. Smart Distance-Aware Offer Your Price */}
            <div className="p-3.5 rounded-xl bg-[#e6f7f4]/70 dark:bg-[#1f2829]/60 border border-[#b5e9df] dark:border-[#2a3738] space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="text-xs font-semibold text-stone-900 dark:text-stone-100 block">
                    3. Offer Your Delivery Fee
                  </span>
                  <span className="text-[11px] text-stone-600 dark:text-stone-300">
                    Recommended ({fareEstimate.km} km):{' '}
                    <strong className="font-mono tabular-nums">PKR {fareEstimate.recommended}</strong>
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setHasEditedFare(true);
                      setOfferedFeePkr((v) => Math.max(50, v - 20));
                    }}
                    aria-label="Decrease offered fare by PKR 20"
                    className="w-7 h-7 rounded-lg bg-white dark:bg-[#191f20] border border-stone-200 dark:border-[#2a3738] flex items-center justify-center text-stone-800 dark:text-stone-100"
                  >
                    <Minus className="w-3.5 h-3.5" />
                  </button>
                  <div className="flex items-center bg-white dark:bg-[#191f20] border border-[#0f766e] rounded-lg px-2 py-1">
                    <span className="text-[11px] font-mono text-stone-500 mr-1">PKR</span>
                    <input
                      type="number"
                      min={50}
                      max={50000}
                      value={offeredFeePkr}
                      onChange={(e) => {
                        setHasEditedFare(true);
                        setOfferedFeePkr(Math.max(50, Number(e.target.value) || 50));
                      }}
                      aria-label="Offered delivery fee in PKR"
                      className="w-16 text-sm font-mono font-bold tabular-nums text-stone-900 dark:text-stone-100 bg-transparent focus:outline-none"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setHasEditedFare(true);
                      setOfferedFeePkr((v) => Math.min(50000, v + 20));
                    }}
                    aria-label="Increase offered fare by PKR 20"
                    className="w-7 h-7 rounded-lg bg-white dark:bg-[#191f20] border border-stone-200 dark:border-[#2a3738] flex items-center justify-center text-stone-800 dark:text-stone-100"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <input
                type="range"
                min={activeVehicleMeta.minFare}
                max={Math.max(activeVehicleMeta.maxFare, fareEstimate.maxFair + 200)}
                step={10}
                value={Math.min(
                  Math.max(activeVehicleMeta.maxFare, fareEstimate.maxFair + 200),
                  Math.max(activeVehicleMeta.minFare, offeredFeePkr)
                )}
                onChange={(e) => {
                  setHasEditedFare(true);
                  setOfferedFeePkr(Number(e.target.value));
                }}
                aria-label="Slide to adjust delivery fee"
                className="w-full accent-[#0f766e]"
              />

              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                <span className={`inline-flex items-center gap-1 font-medium ${fareStatus.tone}`}>
                  <Sparkles className="w-3 h-3 shrink-0" />
                  <span>{fareStatus.label}</span>
                </span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => {
                      setHasEditedFare(false);
                      setOfferedFeePkr(fareEstimate.recommended);
                    }}
                    className="px-2 py-0.5 rounded bg-white dark:bg-[#191f20] border border-stone-200 dark:border-[#2a3738] text-stone-700 dark:text-stone-200 font-mono"
                  >
                    Fair {fareEstimate.recommended}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setHasEditedFare(true);
                      setOfferedFeePkr((v) => v + 30);
                    }}
                    className="px-2 py-0.5 rounded bg-white dark:bg-[#191f20] border border-stone-200 dark:border-[#2a3738] text-stone-700 dark:text-stone-200 font-mono"
                  >
                    +30
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setHasEditedFare(true);
                      setOfferedFeePkr((v) => v + 60);
                    }}
                    className="px-2 py-0.5 rounded bg-white dark:bg-[#191f20] border border-stone-200 dark:border-[#2a3738] text-stone-700 dark:text-stone-200 font-mono"
                  >
                    +60
                  </button>
                </div>
              </div>
            </div>

            <button
              type="submit"
              disabled={isSubmitting || !itemSummary.trim()}
              className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 text-sm font-semibold text-white bg-[#0f766e] hover:bg-[#115e59] disabled:opacity-50 rounded-xl transition-colors"
            >
              {isSubmitting ? (
                <Loader2 className="w-4 h-4 animate-spin motion-reduce:animate-none" />
              ) : (
                <MapPin className="w-4 h-4" />
              )}
              <span>
                {isSubmitting
                  ? 'Broadcasting to Riders...'
                  : `Find Riders for PKR ${offeredFeePkr.toLocaleString()}`}
              </span>
            </button>
          </form>
        </section>

        {/* Right: Live Route Map Preview + Incoming Rider Offers */}
        <section className="lg:col-span-7 space-y-3">
          <FlexRoutePreviewMap
            pickup={pickupCoords}
            dropoff={dropoffCoords}
            pickupLabel={pickupAddress}
            dropoffLabel={dropoffStreet}
            onRouteMetrics={handleRouteMetrics}
          />

          <div className="flex items-center justify-between pt-1">
            <div>
              <h2 className="text-base sm:text-lg font-semibold text-stone-900 dark:text-stone-100">
                Active Flex Requests &amp; Rider Offers
              </h2>
              <p className="text-xs text-stone-500 dark:text-stone-400">
                Compare delivery fees, rider ratings, and arrival times — select your preferred rider
              </p>
            </div>
            <span className="text-xs font-mono tabular-nums text-stone-500 dark:text-stone-400">
              {activeFlexOrders.length} active
            </span>
          </div>

          {activeFlexOrders.length === 0 ? (
            <div className="bg-white dark:bg-[#191f20] border border-stone-200 dark:border-[#2a3738] rounded-2xl p-6 text-center space-y-1.5">
              <p className="text-sm font-semibold text-stone-900 dark:text-stone-100">
                No active Flex requests right now
              </p>
              <p className="text-xs text-stone-500 dark:text-stone-400">
                Post an offer on the left or switch Cart delivery mode to Flex to receive live
                rider bids.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {activeFlexOrders.map((order) => (
                <FlexOffersPanel
                  key={order.id}
                  order={order}
                  onSelectOffer={onSelectOffer}
                  onDeclineOffer={onDeclineOffer}
                  onRaiseOffer={onRaiseOffer}
                  onTrackOrder={onTrackOrder}
                />
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
