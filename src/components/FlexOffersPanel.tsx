import React, { useEffect, useMemo, useState } from 'react';
import {
  Bike,
  Car,
  CheckCircle2,
  Clock,
  Loader2,
  Package,
  Star,
  TrendingUp,
  X,
} from 'lucide-react';
import { auth, subscribeOrderOffers } from '../firebase';
import { FlexVehicleType, Order, RiderFlexOffer } from '../types/dropr';

interface FlexOffersPanelProps {
  order: Order;
  onSelectOffer: (order: Order, offer: RiderFlexOffer) => Promise<void> | void;
  onDeclineOffer: (order: Order, offer: RiderFlexOffer) => Promise<void> | void;
  onRaiseOffer: (orderId: string, newFeePkr: number) => Promise<void> | void;
  onTrackOrder?: (orderId: string) => void;
}

const VEHICLE_LABELS: Record<FlexVehicleType, string> = {
  bike: 'Bike Delivery',
  car_van: 'Car / Van Delivery',
  parcel_pickup: 'Parcel Pickup',
};

function VehicleIcon({ type }: { type?: FlexVehicleType }) {
  if (type === 'car_van') return <Car className="w-4 h-4 text-[#0f766e] dark:text-[#5eead4]" />;
  if (type === 'parcel_pickup')
    return <Package className="w-4 h-4 text-[#0f766e] dark:text-[#5eead4]" />;
  return <Bike className="w-4 h-4 text-[#0f766e] dark:text-[#5eead4]" />;
}

export const FlexOffersPanel: React.FC<FlexOffersPanelProps> = ({
  order,
  onSelectOffer,
  onDeclineOffer,
  onRaiseOffer,
  onTrackOrder,
}) => {
  const [syncedOffers, setSyncedOffers] = useState<RiderFlexOffer[]>([]);
  const [acceptingId, setAcceptingId] = useState<string | null>(null);
  const [decliningId, setDecliningId] = useState<string | null>(null);
  const [raising, setRaising] = useState(false);
  const [customFareInput, setCustomFareInput] = useState<string>(
    String(order.offeredDeliveryFeePkr ?? order.deliveryFeePkr ?? 150)
  );

  useEffect(() => {
    setCustomFareInput(String(order.offeredDeliveryFeePkr ?? order.deliveryFeePkr ?? 150));
  }, [order.id, order.offeredDeliveryFeePkr, order.deliveryFeePkr]);

  useEffect(() => {
    if (!order.isSynced || !order.customerUid || !auth.currentUser) {
      setSyncedOffers([]);
      return;
    }
    if (auth.currentUser.uid !== order.customerUid) {
      return;
    }
    const unsub = subscribeOrderOffers(order.id, order.customerUid, (list) => {
      setSyncedOffers(list);
    });
    return () => unsub();
  }, [order.id, order.isSynced, order.customerUid]);

  const offers = useMemo(() => {
    const raw = order.isSynced ? syncedOffers : order.flexOffers || [];
    return raw
      .filter((o) => o.status === 'pending')
      .slice()
      .sort((a, b) => a.offeredFeePkr - b.offeredFeePkr);
  }, [order.isSynced, order.flexOffers, syncedOffers]);

  const customerOfferFee = order.offeredDeliveryFeePkr ?? order.deliveryFeePkr;
  const isUnassigned = !order.riderUid && !order.riderName && order.status !== 'cancelled' && order.status !== 'delivered';

  if (!isUnassigned && order.riderName) {
    return (
      <div className="p-3.5 rounded-xl bg-[#e6f7f4] dark:bg-[#1f2829] border border-[#b5e9df] dark:border-[#2a3738] flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 text-xs">
          <CheckCircle2 className="w-4 h-4 text-[#0f766e] dark:text-[#5eead4] shrink-0" />
          <div>
            <p className="font-semibold text-stone-900 dark:text-stone-100">
              Rider Confirmed: {order.riderName} · {order.riderRating || 4.9}★
            </p>
            <p className="text-stone-600 dark:text-stone-300 mt-0.5 font-mono tabular-nums">
              Agreed Delivery Fee: PKR {order.deliveryFeePkr.toLocaleString()} ·{' '}
              {order.riderVehicle || VEHICLE_LABELS[order.vehicleType || 'bike']}
            </p>
          </div>
        </div>
        {onTrackOrder && (
          <button
            type="button"
            onClick={() => onTrackOrder(order.id)}
            className="px-3.5 py-1.5 text-xs font-semibold text-white bg-[#0f766e] hover:bg-[#115e59] rounded-xl whitespace-nowrap"
          >
            Track Live Map
          </button>
        )}
      </div>
    );
  }

  const handleRaise = async (nextFee: number) => {
    const clean = Math.max(50, Math.min(50000, Math.round(nextFee)));
    if (raising || clean === customerOfferFee) return;
    setRaising(true);
    try {
      await onRaiseOffer(order.id, clean);
      setCustomFareInput(String(clean));
    } finally {
      setRaising(false);
    }
  };

  return (
    <div className="border border-stone-200 dark:border-[#2a3738] rounded-2xl bg-white dark:bg-[#191f20] overflow-hidden">
      {/* Header & Offer Adjustment Bar */}
      <div className="p-3.5 border-b border-stone-200 dark:border-[#2a3738] bg-stone-50 dark:bg-[#111718] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="space-y-0.5 min-w-0">
          <div className="flex flex-wrap items-center gap-1.5 text-xs text-stone-500 dark:text-stone-400">
            <VehicleIcon type={order.vehicleType} />
            <span className="font-mono font-semibold text-stone-900 dark:text-stone-100">
              #{order.id}
            </span>
            <span aria-hidden="true">·</span>
            <span>{VEHICLE_LABELS[order.vehicleType || 'bike']}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono font-semibold text-[#0f766e] dark:text-[#5eead4] tabular-nums">
              Your Offer: PKR {customerOfferFee.toLocaleString()}
            </span>
          </div>
          <p className="text-sm font-semibold text-stone-900 dark:text-stone-100 truncate">
            {order.type === 'marketplace'
              ? `${order.shopName || 'Shop Order'} (${order.items.length} item${
                  order.items.length > 1 ? 's' : ''
                })`
              : order.productName || order.anythingPrompt || 'Point-to-Point Delivery'}
          </p>
          <p className="text-[11px] text-stone-500 dark:text-stone-400 truncate">
            {order.pickupAddress ? `From: ${order.pickupAddress} → ` : ''}
            To: {order.customerStreet}, {order.customerAddress}
          </p>
        </div>

        {/* Raise / Adjust Offered Fare */}
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            disabled={raising}
            onClick={() => void handleRaise(customerOfferFee + 30)}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-semibold text-stone-800 dark:text-stone-200 bg-white dark:bg-[#191f20] border border-stone-200 dark:border-[#2a3738] hover:border-[#0f766e] rounded-lg whitespace-nowrap"
          >
            <TrendingUp className="w-3 h-3 text-[#0f766e] dark:text-[#5eead4]" />
            <span>+PKR 30</span>
          </button>
          <input
            type="number"
            min={50}
            max={50000}
            value={customFareInput}
            onChange={(e) => setCustomFareInput(e.target.value)}
            aria-label="Adjust offered delivery fee"
            className="w-20 px-2.5 py-1.5 text-xs font-mono tabular-nums bg-white dark:bg-[#191f20] border border-stone-200 dark:border-[#2a3738] rounded-lg text-stone-900 dark:text-stone-100"
          />
          <button
            type="button"
            disabled={raising || !Number(customFareInput)}
            onClick={() => void handleRaise(Number(customFareInput) || customerOfferFee)}
            className="px-3 py-1.5 text-[11px] font-semibold text-white bg-[#0E766E] hover:bg-[#095c55] disabled:opacity-50 rounded-lg whitespace-nowrap transition-colors"
          >
            {raising ? 'Updating...' : 'Update Fare'}
          </button>
        </div>
      </div>

      {/* Choose Your Rider Table / List */}
      <div className="p-3.5 space-y-2.5">
        <div className="flex items-center justify-between text-xs">
          <span className="font-semibold text-stone-900 dark:text-stone-100">
            Choose Your Rider ({offers.length} offer{offers.length === 1 ? '' : 's'})
          </span>
          <span className="text-[11px] text-stone-500 dark:text-stone-400">
            Sorted by lowest delivery fee
          </span>
        </div>

        {offers.length === 0 ? (
          <div className="py-5 px-4 text-center rounded-xl bg-stone-50 dark:bg-[#111718] border border-dashed border-stone-200 dark:border-[#2a3738] space-y-1">
            <p className="text-xs font-semibold text-stone-900 dark:text-stone-100">
              Broadcasted to nearby {VEHICLE_LABELS[order.vehicleType || 'bike']} riders
            </p>
            <p className="text-[11px] text-stone-500 dark:text-stone-400 max-w-md mx-auto">
              Riders can accept PKR {customerOfferFee.toLocaleString()} or send a counteroffer.
              Switch to the Rider system tab to respond as a rider, or raise your fare above.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-stone-200 dark:divide-[#2a3738] border border-stone-200 dark:border-[#2a3738] rounded-xl overflow-hidden">
            {offers.map((offer) => {
              const diff = offer.offeredFeePkr - customerOfferFee;
              const isAccepting = acceptingId === offer.id;
              const isDeclining = decliningId === offer.id;
              return (
                <div
                  key={offer.id}
                  className="p-3 bg-white dark:bg-[#191f20] hover:bg-stone-50/80 dark:hover:bg-[#1f2829]/60 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors"
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="font-semibold text-stone-900 dark:text-stone-100">
                        {offer.riderName}
                      </span>
                      <span className="inline-flex items-center gap-0.5 font-mono tabular-nums text-amber-600 dark:text-amber-400 font-semibold">
                        <Star className="w-3.5 h-3.5 fill-current" />
                        {offer.riderRating.toFixed(1)}
                      </span>
                      <span aria-hidden="true" className="text-stone-300 dark:text-stone-600">
                        ·
                      </span>
                      <span className="inline-flex items-center gap-1 text-stone-600 dark:text-stone-300 font-mono tabular-nums">
                        <Clock className="w-3 h-3 text-[#0f766e] dark:text-[#5eead4]" />
                        {offer.etaMinutes} min arrival
                      </span>
                    </div>

                    <p className="text-[11px] text-stone-500 dark:text-stone-400">
                      {offer.vehiclePlate}
                      {offer.note ? ` · ${offer.note}` : ''}
                    </p>
                  </div>

                  <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
                    <div className="text-left sm:text-right">
                      <p className="text-sm font-mono tabular-nums font-bold text-stone-900 dark:text-stone-100">
                        PKR {offer.offeredFeePkr.toLocaleString()}
                      </p>
                      <p
                        className={`text-[10px] font-medium ${
                          diff <= 0
                            ? 'text-[#0f766e] dark:text-[#5eead4]'
                            : 'text-amber-700 dark:text-amber-400'
                        }`}
                      >
                        {diff === 0
                          ? 'Matched your offer'
                          : diff < 0
                          ? `PKR ${Math.abs(diff)} below your offer`
                          : `+PKR ${diff} counteroffer`}
                      </p>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={Boolean(acceptingId || decliningId)}
                        onClick={async () => {
                          setDecliningId(offer.id);
                          try {
                            await onDeclineOffer(order, offer);
                          } finally {
                            setDecliningId(null);
                          }
                        }}
                        aria-label={`Decline offer from ${offer.riderName}`}
                        className="p-2 text-stone-500 hover:text-red-600 dark:text-stone-400 dark:hover:text-red-400 border border-stone-200 dark:border-[#2a3738] rounded-xl disabled:opacity-50"
                      >
                        {isDeclining ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin motion-reduce:animate-none" />
                        ) : (
                          <X className="w-3.5 h-3.5" />
                        )}
                      </button>

                      <button
                        type="button"
                        disabled={Boolean(acceptingId || decliningId)}
                        onClick={async () => {
                          setAcceptingId(offer.id);
                          try {
                            await onSelectOffer(order, offer);
                          } finally {
                            setAcceptingId(null);
                          }
                        }}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#0f766e] hover:bg-[#115e59] disabled:opacity-50 rounded-xl whitespace-nowrap"
                      >
                        {isAccepting && (
                          <Loader2 className="w-3.5 h-3.5 animate-spin motion-reduce:animate-none" />
                        )}
                        <span>{isAccepting ? 'Confirming...' : 'Select Rider'}</span>
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
