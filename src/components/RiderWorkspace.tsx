import React, { useEffect, useMemo, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  AlertTriangle,
  Bike,
  Bookmark,
  CheckCircle2,
  Eye,
  Film,
  Heart,
  Lock,
  MapPin,
  MessageCircle,
  Navigation,
  Phone,
  Plus,
  Receipt,
  Home,
  Settings,
  ShieldCheck,
  Star,
  Truck,
  DollarSign,
  History,
  Loader2,
  LogIn,
  Satellite,
  Unlock,
  UserCheck,
  WifiOff,
  Car,
  Package,
  Send,
  Share2,
  X,
} from 'lucide-react';
import {
  FlexVehicleType,
  LiveTrackingSnapshot,
  Order,
  PayoutMethod,
  RequestChatMessage,
  RiderFlexOffer,
  RiderTab,
} from '../types/dropr';
import { subscribeMyRiderOffer, subscribeOrderMessages } from '../firebase';
import type { RiderGpsState } from '../services/locationTracker';
import { LiveMapTracker } from './LiveMapTracker';
import { WorkspaceSkeleton } from './Skeletons';

interface RiderWorkspaceProps {
  orders: Order[];
  riderEarningsPkr: number;
  authUser: User | null;
  onSignInGoogle: () => void;
  isOffline?: boolean;
  isOnline: boolean;
  onToggleOnline: () => void;
  gpsState: RiderGpsState;
  localTrackingSnapshot: LiveTrackingSnapshot | null;
  onClaimGig: (orderId: string, riderName: string) => void | Promise<void>;
  onSubmitFlexOffer: (
    order: Order,
    payload: {
      riderName: string;
      riderPhone: string;
      riderRating: number;
      vehicleType: FlexVehicleType;
      vehiclePlate: string;
      offeredFeePkr: number;
      etaMinutes: number;
      note?: string;
    }
  ) => void | Promise<void>;
  onUpdateRiderProgress: (
    orderId: string,
    status: Order['status'],
    progress: number,
    actualSourcedPkr?: number
  ) => void | Promise<void>;
  onSendRiderChat: (order: Order, text: string) => Promise<void> | void;
  onWithdrawRiderEarnings: (amountPkr: number) => void;
  settingsSignal?: number;
  onActiveTabChange?: (tab: RiderTab) => void;
  isLoading?: boolean;
}

interface RiderRouteClip {
  id: string;
  title: string;
  zone: string;
  duration: string;
  views: number;
  likes: number;
  shares: number;
  liked: boolean;
  saved: boolean;
  shared: boolean;
  isPrivate: boolean;
  tag: string;
  createdAt: string;
}

const DEFAULT_RIDER_CLIPS: RiderRouteClip[] = [
  {
    id: 'clip-clifton-rush',
    title: 'Clifton Block 4 → DHA Phase 6 Express Shortcut (Zero Signal Wait)',
    zone: 'Clifton & DHA Phase 6',
    duration: '0:42',
    views: 1280,
    likes: 184,
    shares: 42,
    liked: true,
    saved: true,
    shared: false,
    isPrivate: false,
    tag: 'Route Story',
    createdAt: '2h ago',
  },
  {
    id: 'clip-tariq-rd',
    title: 'Evening Grocery Batching Around Tariq Road & Bahadurabad',
    zone: 'PECHS & Bahadurabad',
    duration: '0:58',
    views: 940,
    likes: 129,
    shares: 27,
    liked: false,
    saved: true,
    shared: false,
    isPrivate: false,
    tag: 'High-Tip Zone',
    createdAt: 'Yesterday',
  },
  {
    id: 'clip-saddar-electronics',
    title: 'Fragile Electronics Sourcing Checklist at Saddar Regal Chowk',
    zone: 'Saddar & I.I. Chundrigar',
    duration: '1:05',
    views: 760,
    likes: 98,
    shares: 19,
    liked: true,
    saved: false,
    shared: false,
    isPrivate: false,
    tag: 'Custom Errand Tip',
    createdAt: '3d ago',
  },
  {
    id: 'clip-pod-dha',
    title: 'Private Dashcam POD · Order #NFX-4082 Handover Clip',
    zone: 'DHA Phase 5',
    duration: '0:24',
    views: 1,
    likes: 0,
    shares: 0,
    liked: false,
    saved: false,
    shared: false,
    isPrivate: true,
    tag: 'Dashcam Proof',
    createdAt: 'Today',
  },
  {
    id: 'clip-pod-gulshan',
    title: 'Private Receipt & Seal Check · Pharmacy Drop #NFX-4079',
    zone: 'Gulshan Block 13D',
    duration: '0:19',
    views: 1,
    likes: 0,
    shares: 0,
    liked: false,
    saved: false,
    shared: false,
    isPrivate: true,
    tag: 'POD Vault',
    createdAt: 'Yesterday',
  },
];

interface PersistedRiderProfileState {
  clips?: RiderRouteClip[];
  savedHotspotIds?: string[];
  riderVehicleMode?: 'bike' | 'car_van';
  payoutMethod?: PayoutMethod;
  payoutDestination?: string;
}

const RIDER_PROFILE_STORAGE_KEY = 'nearfix_rider_profile_state_v1';

const normalizeRiderClips = (clips: unknown): RiderRouteClip[] => {
  if (!Array.isArray(clips) || clips.length === 0) return DEFAULT_RIDER_CLIPS;
  return clips.map((item) => {
    const c = (item || {}) as Partial<RiderRouteClip>;
    return {
      id: c.id || `clip-${Date.now().toString(36)}`,
      title: c.title || 'Karachi Route Clip',
      zone: c.zone || 'Clifton & DHA Phase 6',
      duration: c.duration || '0:35',
      views: typeof c.views === 'number' ? c.views : 0,
      likes: typeof c.likes === 'number' ? c.likes : 0,
      shares: typeof c.shares === 'number' ? c.shares : 0,
      liked: Boolean(c.liked),
      saved: Boolean(c.saved),
      shared: Boolean(c.shared),
      isPrivate: Boolean(c.isPrivate),
      tag: c.tag || 'Route Clip',
      createdAt: c.createdAt || 'Just now',
    };
  });
};

const readPersistedRiderProfileState = (): PersistedRiderProfileState | null => {
  try {
    const raw = localStorage.getItem(RIDER_PROFILE_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') return parsed as PersistedRiderProfileState;
    }
  } catch {
    // ignore storage errors
  }
  return null;
};

const PAYOUT_LABELS: Record<PayoutMethod, string> = {
  jazzcash: 'JazzCash Mobile Wallet',
  easypaisa: 'Easypaisa Mobile Wallet',
  bank_transfer: 'Bank / Raast IBAN',
};

export const RiderWorkspace: React.FC<RiderWorkspaceProps> = ({
  orders,
  riderEarningsPkr,
  authUser,
  onSignInGoogle,
  isOffline = false,
  isOnline,
  onToggleOnline,
  gpsState,
  localTrackingSnapshot,
  onClaimGig,
  onSubmitFlexOffer,
  onUpdateRiderProgress,
  onSendRiderChat,
  onWithdrawRiderEarnings,
  settingsSignal = 0,
  onActiveTabChange,
  isLoading = false,
}) => {
  const [activeTab, setActiveTab] = useState<RiderTab>('home');
  const [riderSettingsOpen, setRiderSettingsOpen] = useState(false);
  const [riderShowcaseTab, setRiderShowcaseTab] = useState<
    'videos' | 'private_video' | 'saved' | 'liked'
  >('videos');
  const [riderClips, setRiderClips] = useState<RiderRouteClip[]>(() => {
    const profileState = readPersistedRiderProfileState();
    if (profileState?.clips && profileState.clips.length > 0) {
      return normalizeRiderClips(profileState.clips);
    }
    try {
      const raw = localStorage.getItem('nearfix_rider_clips_v1');
      if (raw) {
        return normalizeRiderClips(JSON.parse(raw));
      }
    } catch {
      // ignore storage errors
    }
    return DEFAULT_RIDER_CLIPS;
  });
  const [showClipComposer, setShowClipComposer] = useState(false);
  const [clipTitleDraft, setClipTitleDraft] = useState('');
  const [clipZoneDraft, setClipZoneDraft] = useState('Clifton Block 4 → DHA Phase 6');
  const [clipPrivateDraft, setClipPrivateDraft] = useState(false);
  const [savedHotspotIds, setSavedHotspotIds] = useState<string[]>(() => {
    const profileState = readPersistedRiderProfileState();
    return Array.isArray(profileState?.savedHotspotIds)
      ? profileState.savedHotspotIds
      : ['hs-clifton', 'hs-bahadurabad'];
  });
  const [riderNotice, setRiderNotice] = useState<string | null>(null);
  const [riderVehicleMode, setRiderVehicleMode] = useState<'bike' | 'car_van'>(() => {
    const profileState = readPersistedRiderProfileState();
    return profileState?.riderVehicleMode === 'car_van' ? 'car_van' : 'bike';
  });
  const [receiptInputs, setReceiptInputs] = useState<Record<string, string>>({});
  const [counterFeeInputs, setCounterFeeInputs] = useState<Record<string, string>>({});
  const [counterEtaInputs, setCounterEtaInputs] = useState<Record<string, string>>({});
  const [mySyncedOffers, setMySyncedOffers] = useState<Record<string, RiderFlexOffer | null>>({});
  const [biddingOrderId, setBiddingOrderId] = useState<string | null>(null);
  const [otpInputs, setOtpInputs] = useState<Record<string, string>>({});
  const [otpErrors, setOtpErrors] = useState<Record<string, string>>({});
  const [payoutMethod, setPayoutMethod] = useState<PayoutMethod>(() => {
    const profileState = readPersistedRiderProfileState();
    return profileState?.payoutMethod || 'jazzcash';
  });
  const [payoutDestination, setPayoutDestination] = useState(() => {
    const profileState = readPersistedRiderProfileState();
    return profileState?.payoutDestination || '0321-9841203';
  });
  const [lastPayoutSummary, setLastPayoutSummary] = useState<{
    amountPkr: number;
    method: PayoutMethod;
    destination: string;
  } | null>(null);
  const [claimingOrderId, setClaimingOrderId] = useState<string | null>(null);
  const [updatingOrderId, setUpdatingOrderId] = useState<string | null>(null);
  const [isWithdrawing, setIsWithdrawing] = useState(false);
  const [completingOrderId, setCompletingOrderId] = useState<string | null>(null);
  const [openChatOrderId, setOpenChatOrderId] = useState<string | null>(null);
  const [chatDraft, setChatDraft] = useState('');
  const [isSendingChat, setIsSendingChat] = useState(false);
  const [syncedRiderMessages, setSyncedRiderMessages] = useState<RequestChatMessage[]>([]);

  useEffect(() => {
    onActiveTabChange?.(activeTab);
  }, [activeTab, onActiveTabChange]);

  useEffect(() => {
    if (!settingsSignal) return;
    setRiderSettingsOpen((prev) => !prev);
  }, [settingsSignal]);

  useEffect(() => {
    try {
      localStorage.setItem('nearfix_rider_clips_v1', JSON.stringify(riderClips));
      localStorage.setItem(
        RIDER_PROFILE_STORAGE_KEY,
        JSON.stringify({
          clips: riderClips,
          savedHotspotIds,
          riderVehicleMode,
          payoutMethod,
          payoutDestination,
        } satisfies PersistedRiderProfileState)
      );
    } catch {
      // ignore storage errors
    }
  }, [riderClips, savedHotspotIds, riderVehicleMode, payoutMethod, payoutDestination]);

  const showRiderToast = (msg: string) => {
    setRiderNotice(msg);
    setTimeout(() => {
      setRiderNotice((curr) => (curr === msg ? null : curr));
    }, 3000);
  };

  const handleToggleLikeClip = (clipId: string) => {
    setRiderClips((prev) =>
      prev.map((c) =>
        c.id === clipId
          ? {
              ...c,
              liked: !c.liked,
              likes: c.liked ? Math.max(0, c.likes - 1) : c.likes + 1,
            }
          : c
      )
    );
  };

  const handleToggleSaveClip = (clip: RiderRouteClip) => {
    setRiderClips((prev) =>
      prev.map((c) => (c.id === clip.id ? { ...c, saved: !c.saved } : c))
    );
    showRiderToast(clip.saved ? 'Removed clip from Saved.' : 'Clip saved to your Rider profile.');
  };

  const handleShareClip = async (clip: RiderRouteClip) => {
    setRiderClips((prev) =>
      prev.map((c) =>
        c.id === clip.id
          ? {
              ...c,
              shared: true,
              shares: c.shares + 1,
            }
          : c
      )
    );
    const shareText = `${clip.title} (${clip.zone}) · NearFix Rider Route Clip`;
    try {
      if (typeof navigator !== 'undefined' && navigator.share) {
        await navigator.share({
          title: clip.title,
          text: shareText,
        });
      } else if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(shareText);
      }
    } catch {
      // ignore share/clipboard cancellation
    }
    showRiderToast('Route clip shared and saved to activity.');
  };

  const riderName = authUser?.displayName || 'Bilal Ahmed';
  const activeVehiclePlate =
    riderVehicleMode === 'car_van'
      ? 'Suzuki Every · KHI-9204'
      : 'Honda CD 70 · KHI-4821';

  const availableGigs = useMemo(
    () =>
      orders.filter(
        (o) =>
          o.fleetMode === 'nearfix_fleet' &&
          o.status !== 'delivered' &&
          o.status !== 'cancelled' &&
          !o.riderUid &&
          !o.riderName &&
          (o.status === 'placed' ||
            o.status === 'accepted' ||
            o.status === 'ready_for_pickup' ||
            o.status === 'sourcing')
      ),
    [orders]
  );

  // Enforce per-rider isolation: synced orders strictly require riderUid === authUser.uid
  const activeGigs = useMemo(
    () =>
      orders.filter((o) => {
        if (o.status === 'delivered' || o.status === 'cancelled') return false;
        if (o.isSynced) {
          return Boolean(authUser) && o.riderUid === authUser?.uid;
        }
        return o.riderName === 'Bilal Ahmed' || o.riderName === riderName;
      }),
    [orders, authUser, riderName]
  );

  const completedGigs = useMemo(
    () =>
      orders.filter((o) => {
        if (o.status !== 'delivered') return false;
        if (o.isSynced) {
          return Boolean(authUser) && o.riderUid === authUser?.uid;
        }
        return o.riderName === 'Bilal Ahmed' || o.riderName === riderName;
      }),
    [orders, authUser, riderName]
  );

  const activeSyncedOrderIds = useMemo(
    () => activeGigs.filter((o) => o.isSynced).map((o) => o.id),
    [activeGigs]
  );

  // Subscribe to this rider's own bids on synced open Flex orders
  React.useEffect(() => {
    if (!authUser) {
      setMySyncedOffers({});
      return;
    }
    const openSyncedFlex = availableGigs.filter((g) => g.isSynced && g.pricingMode === 'flex');
    if (openSyncedFlex.length === 0) return;
    const unsubs = openSyncedFlex.map((gig) =>
      subscribeMyRiderOffer(gig.id, authUser.uid, (offer) => {
        setMySyncedOffers((prev) => ({ ...prev, [gig.id]: offer }));
      })
    );
    return () => {
      unsubs.forEach((u) => u());
    };
  }, [authUser, availableGigs]);

  // Subscribe to real-time messages for the currently opened active rider gig chat
  const openChatOrder = useMemo(
    () => activeGigs.find((g) => g.id === openChatOrderId) || null,
    [activeGigs, openChatOrderId]
  );

  useEffect(() => {
    if (!openChatOrder || !openChatOrder.isSynced || !authUser) {
      setSyncedRiderMessages([]);
      return;
    }
    const unsub = subscribeOrderMessages(openChatOrder, authUser.uid, (msgs) => {
      setSyncedRiderMessages(msgs);
    });
    return () => unsub();
  }, [openChatOrder?.id, openChatOrder?.isSynced, authUser?.uid]);

  const handleAdvanceStatus = async (
    orderId: string,
    status: Order['status'],
    progress: number,
    actualSourcedPkr?: number
  ) => {
    if (updatingOrderId) return;
    setUpdatingOrderId(orderId);
    try {
      await onUpdateRiderProgress(orderId, status, progress, actualSourcedPkr);
    } finally {
      setUpdatingOrderId(null);
    }
  };

  const handleOtpComplete = async (order: Order) => {
    if (completingOrderId) return;
    const entered = (otpInputs[order.id] || '').trim();
    if (entered !== order.deliveryOtp) {
      setOtpErrors((prev) => ({
        ...prev,
        [order.id]: `Invalid OTP. Ask customer for ${order.deliveryOtp}.`,
      }));
      return;
    }
    setOtpErrors((prev) => ({ ...prev, [order.id]: '' }));
    setCompletingOrderId(order.id);
    try {
      await onUpdateRiderProgress(order.id, 'delivered', 100);
    } finally {
      setCompletingOrderId(null);
    }
  };

  const handleWithdraw = () => {
    if (riderEarningsPkr <= 0 || isWithdrawing) return;
    setIsWithdrawing(true);
    const payout = riderEarningsPkr;
    const methodSnapshot = payoutMethod;
    const destSnapshot = payoutDestination.trim() || 'Linked Account';
    setTimeout(() => {
      setLastPayoutSummary({
        amountPkr: payout,
        method: methodSnapshot,
        destination: destSnapshot,
      });
      onWithdrawRiderEarnings(payout);
      setIsWithdrawing(false);
    }, 280);
  };

  if (isLoading) {
    return <WorkspaceSkeleton />;
  }

  return (
    <div className="flex flex-col gap-2.5 pb-20">
      {/* Rider 5-Tab Navigation */}
      <nav
        aria-label="Rider navigation"
        className="flex items-center gap-1.5 bg-white dark:bg-[#191f20] border border-stone-200 dark:border-[#2a3738] rounded-2xl p-1 overflow-x-auto"
      >
        {(
          [
            { id: 'home', label: 'Home', icon: Home },
            {
              id: 'deliveries',
              label: `Deliveries (${activeGigs.length + availableGigs.length})`,
              icon: Truck,
            },
            { id: 'earnings', label: 'Earnings', icon: DollarSign },
            { id: 'history', label: `History (${completedGigs.length})`, icon: History },
            { id: 'account', label: 'Rider Account', icon: UserCheck },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`flex-1 inline-flex items-center justify-center gap-1.5 py-2 px-3 text-xs font-semibold rounded-xl whitespace-nowrap transition-colors ${
                active
                  ? 'bg-[#0f766e] text-white'
                  : 'text-stone-600 dark:text-stone-300 hover:text-stone-900 dark:hover:text-stone-100 hover:bg-[#e6f7f4]/70 dark:hover:bg-stone-800'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Shift Header */}
      <section className="bg-white dark:bg-[#191f20] border border-stone-200 dark:border-[#2a3738] rounded-2xl p-3 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-[#0E766E] text-white flex items-center justify-center shrink-0">
            <Bike className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-lg sm:text-xl font-semibold text-stone-900 dark:text-stone-100">
              {riderName} · NearFix Rider Partner
            </h1>
            <div className="flex flex-wrap items-center gap-2 text-xs text-stone-500 dark:text-stone-400 mt-0.5">
              <span>{activeVehiclePlate} · Clifton &amp; DHA Phase 6</span>
              <button
                type="button"
                onClick={() =>
                  setRiderVehicleMode((m) => (m === 'bike' ? 'car_van' : 'bike'))
                }
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-stone-50 dark:bg-[#1f2829] border border-stone-200 dark:border-[#2a3738] text-[11px] font-semibold text-stone-800 dark:text-stone-200 hover:border-[#0f766e]"
              >
                {riderVehicleMode === 'bike' ? (
                  <>
                    <Bike className="w-3 h-3 text-[#0f766e] dark:text-[#5eead4]" />
                    <span>Switch to Car / Van</span>
                  </>
                ) : (
                  <>
                    <Car className="w-3 h-3 text-[#0f766e] dark:text-[#5eead4]" />
                    <span>Switch to Bike</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-4">
          <div className="text-right">
            <span className="text-xs text-stone-500 dark:text-stone-400 block">
              Today&apos;s Payout
            </span>
            <span className="text-lg font-semibold font-mono tabular-nums text-stone-900 dark:text-stone-100">
              PKR {riderEarningsPkr.toLocaleString()}
            </span>
          </div>

          <button
            type="button"
            onClick={onToggleOnline}
            className={`px-3.5 py-2 text-xs font-semibold rounded-xl border transition-colors whitespace-nowrap shrink-0 ${
              isOnline
                ? 'bg-[#0f766e] text-white border-[#0f766e]'
                : 'bg-stone-100 dark:bg-[#1f2829] text-stone-600 dark:text-stone-300 border-stone-200 dark:border-[#2a3738]'
            }`}
          >
            {isOnline ? 'Online · GPS Ready' : 'Offline · Paused'}
          </button>
        </div>
      </section>

      {/* Real-Time Multi-Device Sync & GPS Telemetry Card */}
      {!authUser ? (
        <section className="bg-[#e6f7f4] dark:bg-[#1f2829] border border-[#b5e9df] dark:border-[#2a3738] rounded-2xl p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-0.5">
            <p className="text-xs font-semibold text-stone-900 dark:text-stone-100">
              Multi-Device Live Dispatch Requires Rider Sign-In
            </p>
            <p className="text-xs text-stone-600 dark:text-stone-300">
              Sign in with Google so customer devices can verify your rider identity and stream real-time GPS coordinates.
            </p>
          </div>
          <button
            type="button"
            onClick={onSignInGoogle}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#0f766e] hover:bg-[#115e59] rounded-xl whitespace-nowrap shrink-0"
          >
            <LogIn className="w-3.5 h-3.5" />
            <span>Sign in as Rider (Google)</span>
          </button>
        </section>
      ) : (
        <section className="bg-white dark:bg-[#191f20] border border-stone-200 dark:border-[#2a3738] rounded-2xl p-3 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2.5">
            {isOffline ? (
              <WifiOff className="w-4 h-4 text-amber-600 shrink-0" />
            ) : (
              <Satellite className="w-4 h-4 text-[#0f766e] dark:text-[#5eead4] shrink-0" />
            )}
            <div>
              <p className="font-semibold text-stone-900 dark:text-stone-100">
                {isOffline
                  ? 'Offline — GPS Sync Paused'
                  : activeSyncedOrderIds.length === 0
                  ? 'Live GPS Standby (Claim a synced order to stream device GPS)'
                  : gpsState.status === 'active'
                  ? `Broadcasting Real GPS every 4s (${activeSyncedOrderIds.length} active order${
                      activeSyncedOrderIds.length > 1 ? 's' : ''
                    })`
                  : gpsState.status === 'watching'
                  ? 'Acquiring GPS satellite fix...'
                  : 'GPS Signal Unavailable'}
              </p>
              {gpsState.syncError && (
                <p className="text-amber-700 dark:text-amber-300 mt-0.5 flex items-center gap-1">
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                  <span>{gpsState.syncError}</span>
                </p>
              )}
            </div>
          </div>

          <div className="font-mono tabular-nums text-[11px] text-stone-500 dark:text-stone-400">
            {gpsState.coords
              ? `${gpsState.coords.lat.toFixed(5)}, ${gpsState.coords.lng.toFixed(5)} (±${Math.round(
                  gpsState.coords.accuracy || 0
                )}m)`
              : `UID: ${authUser.uid.slice(0, 8)}...`}
          </div>
        </section>
      )}

      {/* HOME & DELIVERIES */}
      {(activeTab === 'home' || activeTab === 'deliveries') && (
        <div
          key={`rider-tab-${activeTab}`}
          className="grid grid-cols-1 lg:grid-cols-12 gap-3.5"
        >
          <section className="lg:col-span-7 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-base sm:text-lg font-semibold text-stone-900 dark:text-stone-100">
                Active Route
              </h2>
              <span className="text-xs font-mono tabular-nums text-stone-500 dark:text-stone-400">
                {activeGigs.length} active
              </span>
            </div>

            {activeGigs.length === 0 ? (
              <div className="bg-white dark:bg-[#191f20] border border-stone-200 dark:border-[#2a3738] rounded-2xl p-8 text-center space-y-1.5">
                <p className="text-sm font-medium text-stone-900 dark:text-stone-100">
                  No active delivery assigned
                </p>
                <p className="text-xs text-stone-500 dark:text-stone-400">
                  Claim an available pickup or Buy-For-Me request from the queue.
                </p>
              </div>
            ) : (
              activeGigs.map((order) => {
                const isBusy = updatingOrderId === order.id;
                const canConfirmPickup =
                  order.status === 'placed' ||
                  order.status === 'accepted' ||
                  order.status === 'ready_for_pickup' ||
                  order.status === 'rider_assigned';
                const isInTransit =
                  order.status === 'picked_up' ||
                  order.status === 'on_the_way' ||
                  order.status === 'arriving_soon';

                return (
                  <div
                    key={order.id}
                    className="bg-white dark:bg-[#191f20] border border-stone-200 dark:border-[#2a3738] rounded-2xl p-3 sm:p-4 space-y-3"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <div className="flex flex-wrap items-center gap-2 text-xs text-stone-500 dark:text-stone-400">
                          <span className="font-mono tabular-nums font-semibold text-stone-900 dark:text-stone-100">
                            #{order.id}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>
                            {order.type === 'anything_request'
                              ? 'Buy For Me / Custom'
                              : 'Marketplace'}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="font-medium text-[#0f766e] dark:text-[#5eead4] capitalize">
                            {order.status.replace(/_/g, ' ')}
                          </span>
                          {order.isSynced && (
                            <span className="px-1.5 py-0.5 rounded bg-[#e6f7f4] dark:bg-[#1f2829] text-[#0f766e] dark:text-[#5eead4] text-[10px] font-semibold">
                              Cloud Live
                            </span>
                          )}
                        </div>
                        <h3 className="text-base font-semibold text-stone-900 dark:text-stone-100 mt-1">
                          {order.type === 'anything_request'
                            ? order.anythingPrompt || order.productName
                            : order.items.map((i) => `${i.quantity}x ${i.name}`).join(', ')}
                        </h3>
                      </div>

                      <span className="text-xs font-mono tabular-nums font-semibold text-stone-900 dark:text-stone-100">
                        Collect:{' '}
                        {order.paymentMethod === 'cod'
                          ? `PKR ${order.totalPkr.toLocaleString()}`
                          : 'Prepaid'}
                      </span>
                    </div>

                    <LiveMapTracker
                      order={order}
                      localRiderTracking={localTrackingSnapshot}
                    />

                    {order.type === 'anything_request' && order.status === 'sourcing' && (
                      <div className="p-3.5 bg-stone-50 dark:bg-[#111718] border border-stone-200 dark:border-[#2a3738] rounded-xl space-y-2.5">
                        <div className="flex items-center gap-2 text-xs font-semibold text-stone-900 dark:text-stone-100">
                          <Receipt className="w-4 h-4 text-[#0f766e] dark:text-[#5eead4]" />
                          <span>
                            Enter Purchased Receipt (Cap: PKR{' '}
                            {order.budgetCapPkr?.toLocaleString()})
                          </span>
                        </div>
                        <div className="flex flex-wrap gap-2">
                          <input
                            type="number"
                            min={50}
                            value={receiptInputs[order.id] || ''}
                            onChange={(e) =>
                              setReceiptInputs((prev) => ({
                                ...prev,
                                [order.id]: e.target.value,
                              }))
                            }
                            placeholder="Receipt amount PKR"
                            className="flex-1 min-w-[150px] px-3 py-2 text-xs font-mono bg-white dark:bg-[#191f20] border border-stone-200 dark:border-[#2a3738] rounded-lg text-stone-900 dark:text-stone-100"
                          />
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() =>
                              void handleAdvanceStatus(
                                order.id,
                                'picked_up',
                                50,
                                Number(receiptInputs[order.id]) ||
                                  Math.round((order.budgetCapPkr || 1500) * 0.75)
                              )
                            }
                            className="px-4 py-2 text-xs font-semibold text-white bg-[#0f766e] hover:bg-[#115e59] disabled:opacity-60 rounded-xl whitespace-nowrap"
                          >
                            Confirm Purchase &amp; Picked Up
                          </button>
                        </div>
                      </div>
                    )}

                    {/* Synchronized Rider Trip Controls & OTP Delivery Verification */}
                    {isInTransit && (
                      <div className="p-3.5 bg-[#e6f7f4]/70 dark:bg-[#1f2829]/60 border border-[#b5e9df] dark:border-[#2a3738] rounded-xl space-y-2.5">
                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                          <span className="font-semibold text-stone-900 dark:text-stone-100">
                            Sync Trip Stage &amp; Verify Customer OTP
                          </span>
                          <span className="font-mono text-stone-600 dark:text-stone-300">
                            Customer OTP: {order.deliveryOtp}
                          </span>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          {order.status === 'picked_up' && (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => void handleAdvanceStatus(order.id, 'on_the_way', 72)}
                              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-stone-900 dark:text-stone-100 bg-white dark:bg-[#191f20] border border-stone-300 dark:border-[#2a3738] hover:border-[#0f766e] rounded-xl whitespace-nowrap"
                            >
                              <Navigation className="w-3.5 h-3.5 text-[#0f766e] dark:text-[#5eead4]" />
                              <span>Start Trip (On the Way)</span>
                            </button>
                          )}

                          {(order.status === 'picked_up' || order.status === 'on_the_way') && (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() =>
                                void handleAdvanceStatus(order.id, 'arriving_soon', 88)
                              }
                              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-stone-900 dark:text-stone-100 bg-white dark:bg-[#191f20] border border-stone-300 dark:border-[#2a3738] hover:border-[#0f766e] rounded-xl whitespace-nowrap"
                            >
                              <Truck className="w-3.5 h-3.5 text-amber-600" />
                              <span>Mark Arriving Soon</span>
                            </button>
                          )}
                        </div>

                        <div className="flex flex-wrap gap-2 pt-1">
                          <input
                            type="text"
                            maxLength={4}
                            value={otpInputs[order.id] || ''}
                            onChange={(e) =>
                              setOtpInputs((prev) => ({ ...prev, [order.id]: e.target.value }))
                            }
                            placeholder="4-digit OTP"
                            className="w-32 px-3 py-2 text-xs font-mono tabular-nums bg-white dark:bg-[#191f20] border border-stone-200 dark:border-[#2a3738] rounded-xl text-stone-900 dark:text-stone-100"
                          />
                          <button
                            type="button"
                            disabled={completingOrderId === order.id}
                            onClick={() => void handleOtpComplete(order)}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#0f766e] hover:bg-[#115e59] disabled:opacity-60 rounded-xl whitespace-nowrap"
                          >
                            {completingOrderId === order.id ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin motion-reduce:animate-none" />
                            ) : (
                              <CheckCircle2 className="w-3.5 h-3.5" />
                            )}
                            <span>
                              {completingOrderId === order.id
                                ? 'Completing...'
                                : 'Verify OTP & Deliver (Stop GPS)'}
                            </span>
                          </button>
                        </div>
                        {otpErrors[order.id] && (
                          <p className="text-xs text-red-600 dark:text-red-400">
                            {otpErrors[order.id]}
                          </p>
                        )}
                      </div>
                    )}

                    <div className="flex flex-wrap items-center justify-between gap-2.5 pt-2 border-t border-stone-200 dark:border-[#2a3738]">
                      <div className="text-xs text-stone-500 dark:text-stone-400 flex items-center gap-1.5 min-w-0">
                        <MapPin className="w-3.5 h-3.5 text-stone-400 shrink-0" />
                        <span className="truncate">
                          {order.customerStreet}, {order.customerAddress}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5">
                        <a
                          href="tel:+923008241102"
                          className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-stone-800 dark:text-stone-200 bg-stone-50 dark:bg-[#1f2829] border border-stone-200 dark:border-[#2a3738] hover:border-[#0f766e] rounded-xl whitespace-nowrap"
                        >
                          <Phone className="w-3.5 h-3.5 text-[#0f766e] dark:text-[#5eead4]" />
                          <span>Call Customer</span>
                        </a>
                        <button
                          type="button"
                          onClick={() =>
                            setOpenChatOrderId((prev) => (prev === order.id ? null : order.id))
                          }
                          className={`inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium rounded-xl border whitespace-nowrap ${
                            openChatOrderId === order.id
                              ? 'bg-[#0f766e] text-white border-[#0f766e]'
                              : 'bg-stone-50 dark:bg-[#1f2829] text-stone-800 dark:text-stone-200 border-stone-200 dark:border-[#2a3738] hover:border-[#0f766e]'
                          }`}
                        >
                          <MessageCircle className="w-3.5 h-3.5" />
                          <span>Chat Customer</span>
                        </button>

                        {canConfirmPickup && (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void handleAdvanceStatus(order.id, 'picked_up', 50)}
                            className="px-3.5 py-1.5 text-xs font-semibold text-white bg-[#0E766E] hover:bg-[#095c55] disabled:opacity-60 rounded-xl whitespace-nowrap transition-colors"
                          >
                            Confirm Shop Pickup
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Customer Chat Drawer for Rider */}
                    {openChatOrderId === order.id && (
                      <div className="p-3 rounded-xl bg-stone-50 dark:bg-[#111718] border border-stone-200 dark:border-[#2a3738] space-y-2">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-semibold text-stone-900 dark:text-stone-100">
                            Chat with {order.customerName || 'Customer'} (#{order.id})
                          </span>
                          <button
                            type="button"
                            onClick={() => setOpenChatOrderId(null)}
                            className="text-stone-400 hover:text-stone-700 dark:hover:text-stone-200"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </div>

                        <div className="max-h-36 overflow-y-auto space-y-1.5 text-xs">
                          {(order.isSynced && authUser
                            ? syncedRiderMessages
                            : order.chatMessages || []
                          ).length === 0 ? (
                            <p className="text-[11px] text-stone-500 dark:text-stone-400">
                              No messages yet. Let the customer know your arrival status.
                            </p>
                          ) : (
                            (order.isSynced && authUser
                              ? syncedRiderMessages
                              : order.chatMessages || []
                            ).map((msg) => {
                              const isMine =
                                authUser && msg.senderUid
                                  ? msg.senderUid === authUser.uid
                                  : msg.sender === 'rider';
                              return (
                                <div
                                  key={msg.id}
                                  className={`p-2 rounded-lg ${
                                    isMine
                                      ? 'bg-[#0f766e] text-white ml-8'
                                      : 'bg-white dark:bg-[#191f20] border border-stone-200 dark:border-[#2a3738] text-stone-800 dark:text-stone-200 mr-8'
                                  }`}
                                >
                                  <p>{msg.text}</p>
                                  <span className="text-[10px] opacity-75 block mt-0.5">
                                    {msg.time}
                                  </span>
                                </div>
                              );
                            })
                          )}
                        </div>

                        <form
                          onSubmit={async (e) => {
                            e.preventDefault();
                            if (!chatDraft.trim() || isSendingChat) return;
                            setIsSendingChat(true);
                            try {
                              await onSendRiderChat(order, chatDraft.trim());
                              setChatDraft('');
                            } finally {
                              setIsSendingChat(false);
                            }
                          }}
                          className="flex items-center gap-2"
                        >
                          <input
                            type="text"
                            value={chatDraft}
                            onChange={(e) => setChatDraft(e.target.value)}
                            placeholder="Message customer (e.g., Reached main gate)..."
                            className="flex-1 px-3 py-1.5 text-xs bg-white dark:bg-[#191f20] border border-stone-200 dark:border-[#2a3738] rounded-lg text-stone-900 dark:text-stone-100"
                          />
                          <button
                            type="submit"
                            disabled={isSendingChat || !chatDraft.trim()}
                            className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-white bg-[#0f766e] hover:bg-[#115e59] disabled:opacity-50 rounded-lg"
                          >
                            <Send className="w-3 h-3" />
                            <span>Send</span>
                          </button>
                        </form>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </section>

          <aside className="lg:col-span-5 space-y-3">
            <div className="bg-white dark:bg-[#191f20] border border-stone-200 dark:border-[#2a3738] rounded-2xl p-3 sm:p-4 space-y-2.5">
              <div className="flex items-center justify-between">
                <h2 className="text-base sm:text-lg font-semibold text-stone-900 dark:text-stone-100">
                  Available Requests
                </h2>
                <span className="text-xs font-mono tabular-nums text-stone-500 dark:text-stone-400">
                  {availableGigs.length} open
                </span>
              </div>

              {!isOnline ? (
                <p className="text-xs text-stone-500 dark:text-stone-400 py-3">
                  Switch your shift status to Online to receive Flex requests.
                </p>
              ) : availableGigs.length === 0 ? (
                <p className="text-xs text-stone-500 dark:text-stone-400 py-3">
                  No unassigned Flex requests in your zone right now.
                </p>
              ) : (
                <div className="divide-y divide-stone-200 dark:divide-[#2a3738]">
                  {availableGigs.map((gig) => {
                    const isFlex = gig.pricingMode === 'flex';
                    const customerOfferFee =
                      gig.offeredDeliveryFeePkr ?? gig.deliveryFeePkr;
                    const myLocalOffer = gig.flexOffers?.find(
                      (o) =>
                        (authUser?.uid && o.riderUid === authUser.uid) ||
                        o.riderName === riderName
                    );
                    const myExistingOffer = gig.isSynced
                      ? mySyncedOffers[gig.id] || null
                      : myLocalOffer || null;
                    const counterVal = Number(
                      counterFeeInputs[gig.id] ||
                        Math.round(customerOfferFee + 30)
                    );
                    const etaVal = Number(counterEtaInputs[gig.id] || 6);
                    const isBidding = biddingOrderId === gig.id;

                    const submitOffer = async (feePkr: number, noteText: string) => {
                      if (isBidding) return;
                      setBiddingOrderId(gig.id);
                      try {
                        await onSubmitFlexOffer(gig, {
                          riderName,
                          riderPhone: '+92 321 9841203',
                          riderRating: 4.9,
                          vehicleType:
                            gig.vehicleType === 'parcel_pickup'
                              ? riderVehicleMode
                              : gig.vehicleType || riderVehicleMode,
                          vehiclePlate: activeVehiclePlate,
                          offeredFeePkr: Math.max(50, Math.round(feePkr)),
                          etaMinutes: Math.max(1, Math.min(180, Math.round(etaVal))),
                          note: noteText,
                        });
                      } finally {
                        setBiddingOrderId(null);
                      }
                    };

                    return (
                      <div key={gig.id} className="py-3.5 space-y-2.5">
                        <div className="flex items-center justify-between text-xs gap-2">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="font-mono font-semibold text-stone-900 dark:text-stone-100">
                              #{gig.id}
                            </span>
                            {isFlex && (
                              <span className="px-1.5 py-0.5 rounded bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800 text-[10px] font-semibold">
                                Flex Offer
                              </span>
                            )}
                            <span className="text-[11px] text-stone-500 dark:text-stone-400 inline-flex items-center gap-1">
                              {gig.vehicleType === 'car_van' ? (
                                <Car className="w-3 h-3" />
                              ) : gig.type === 'parcel_pickup' ? (
                                <Package className="w-3 h-3" />
                              ) : (
                                <Bike className="w-3 h-3" />
                              )}
                              <span>
                                {gig.vehicleType === 'car_van'
                                  ? 'Car / Van'
                                  : gig.type === 'parcel_pickup'
                                  ? 'Parcel'
                                  : 'Bike'}
                              </span>
                            </span>
                            {gig.isSynced && (
                              <span className="px-1.5 py-0.5 rounded bg-[#e6f7f4] dark:bg-[#1f2829] text-[#0f766e] dark:text-[#5eead4] text-[10px] font-semibold">
                                Cloud Live
                              </span>
                            )}
                          </div>
                          <span className="font-mono tabular-nums font-semibold text-[#0f766e] dark:text-[#5eead4] shrink-0">
                            Offer: PKR{' '}
                            {(
                              customerOfferFee + Math.round(gig.expressFeePkr * 0.7)
                            ).toLocaleString()}
                          </span>
                        </div>

                        <p className="text-sm font-medium text-stone-900 dark:text-stone-100">
                          {gig.type === 'marketplace'
                            ? gig.items.map((i) => `${i.quantity}x ${i.name}`).join(', ')
                            : gig.productName || gig.anythingPrompt}
                        </p>
                        <p className="text-[11px] text-stone-500 dark:text-stone-400">
                          {gig.pickupAddress ? `Pickup: ${gig.pickupAddress} → ` : ''}
                          Drop-off: {gig.customerStreet}, {gig.customerAddress}
                        </p>

                        {isFlex ? (
                          <div className="space-y-2 pt-1">
                            {myExistingOffer && (
                              <div className="px-3 py-2 rounded-xl bg-[#e6f7f4] dark:bg-[#1f2829] border border-[#b5e9df] dark:border-[#2a3738] text-[11px] text-[#0f766e] dark:text-[#5eead4] flex items-center justify-between gap-2">
                                <span>
                                  Your bid sent: PKR {myExistingOffer.offeredFeePkr.toLocaleString()} ·{' '}
                                  {myExistingOffer.etaMinutes} min ETA ({myExistingOffer.status})
                                </span>
                              </div>
                            )}

                            {gig.isSynced && !authUser ? (
                              <button
                                type="button"
                                onClick={onSignInGoogle}
                                className="w-full py-2 text-xs font-semibold text-white bg-[#0E766E] hover:bg-[#095c55] rounded-xl transition-colors"
                              >
                                Sign in with Google to Bid
                              </button>
                            ) : (
                              <>
                                <button
                                  type="button"
                                  disabled={isBidding}
                                  onClick={() =>
                                    void submitOffer(
                                      customerOfferFee,
                                      `Accepted your PKR ${customerOfferFee} offer.`
                                    )
                                  }
                                  className="w-full py-2 inline-flex items-center justify-center gap-1.5 text-xs font-semibold text-white bg-[#0f766e] hover:bg-[#115e59] disabled:opacity-60 rounded-xl transition-colors"
                                >
                                  {isBidding && (
                                    <Loader2 className="w-3.5 h-3.5 animate-spin motion-reduce:animate-none" />
                                  )}
                                  <span>
                                    Accept Customer Price (PKR {customerOfferFee.toLocaleString()})
                                  </span>
                                </button>

                                <div className="flex flex-wrap items-center gap-1.5">
                                  <input
                                    type="number"
                                    min={50}
                                    max={50000}
                                    value={
                                      counterFeeInputs[gig.id] ??
                                      String(Math.round(customerOfferFee + 30))
                                    }
                                    onChange={(e) =>
                                      setCounterFeeInputs((prev) => ({
                                        ...prev,
                                        [gig.id]: e.target.value,
                                      }))
                                    }
                                    aria-label="Counteroffer fee PKR"
                                    className="w-24 px-2.5 py-1.5 text-xs font-mono tabular-nums bg-stone-50 dark:bg-[#1f2829] border border-stone-200 dark:border-[#2a3738] rounded-lg text-stone-900 dark:text-stone-100"
                                  />
                                  <input
                                    type="number"
                                    min={1}
                                    max={120}
                                    value={counterEtaInputs[gig.id] ?? '6'}
                                    onChange={(e) =>
                                      setCounterEtaInputs((prev) => ({
                                        ...prev,
                                        [gig.id]: e.target.value,
                                      }))
                                    }
                                    aria-label="Arrival ETA minutes"
                                    title="Arrival ETA (mins)"
                                    className="w-16 px-2 py-1.5 text-xs font-mono tabular-nums bg-stone-50 dark:bg-[#1f2829] border border-stone-200 dark:border-[#2a3738] rounded-lg text-stone-900 dark:text-stone-100"
                                  />
                                  <span className="text-[11px] text-stone-500 dark:text-stone-400">
                                    min
                                  </span>
                                  <button
                                    type="button"
                                    disabled={isBidding || counterVal < 50}
                                    onClick={() =>
                                      void submitOffer(
                                        counterVal,
                                        `Counteroffer: PKR ${counterVal} · arriving in ${etaVal} mins.`
                                      )
                                    }
                                    className="flex-1 inline-flex items-center justify-center gap-1 px-3 py-1.5 text-xs font-semibold text-stone-900 dark:text-stone-100 bg-stone-50 dark:bg-[#1f2829] border border-stone-300 dark:border-[#2a3738] hover:border-[#0f766e] disabled:opacity-60 rounded-lg whitespace-nowrap"
                                  >
                                    <Send className="w-3 h-3 text-[#0f766e] dark:text-[#5eead4]" />
                                    <span>Counter PKR {counterVal}</span>
                                  </button>
                                </div>
                              </>
                            )}
                          </div>
                        ) : (
                          <button
                            type="button"
                            disabled={claimingOrderId === gig.id || (gig.isSynced && !authUser)}
                            onClick={async () => {
                              if (claimingOrderId) return;
                              setClaimingOrderId(gig.id);
                              try {
                                await onClaimGig(gig.id, riderName);
                              } finally {
                                setClaimingOrderId(null);
                              }
                            }}
                            className="w-full py-2 inline-flex items-center justify-center gap-1.5 text-xs font-semibold text-white bg-[#0E766E] hover:bg-[#095c55] disabled:opacity-60 rounded-xl transition-colors"
                          >
                            {claimingOrderId === gig.id && (
                              <Loader2 className="w-3.5 h-3.5 animate-spin motion-reduce:animate-none" />
                            )}
                            <span>
                              {gig.isSynced && !authUser
                                ? 'Sign in with Google to Claim'
                                : claimingOrderId === gig.id
                                ? 'Accepting...'
                                : 'Accept Delivery (Rider Assigned)'}
                            </span>
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </aside>
        </div>
      )}

      {/* EARNINGS TAB */}
      {activeTab === 'earnings' && (
        <section
          key="rider-tab-earnings"
          className="bg-white dark:bg-[#191f20] border border-stone-200 dark:border-[#2a3738] rounded-2xl p-3.5 sm:p-4 space-y-3.5"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base sm:text-lg font-semibold text-stone-900 dark:text-stone-100">
                Rider Earnings &amp; Instant Payouts
              </h2>
              <p className="text-xs text-stone-500 dark:text-stone-400">
                Withdraw directly to JazzCash, Easypaisa, or Bank Raast IBAN
              </p>
            </div>
            <button
              type="button"
              disabled={riderEarningsPkr <= 0 || isWithdrawing}
              onClick={handleWithdraw}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#0f766e] hover:bg-[#115e59] disabled:opacity-40 rounded-xl whitespace-nowrap transition-colors"
            >
              {isWithdrawing && (
                <Loader2 className="w-3.5 h-3.5 animate-spin motion-reduce:animate-none" />
              )}
              <span>{isWithdrawing ? 'Processing...' : 'Request Instant Withdrawal'}</span>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3 rounded-xl bg-stone-50 dark:bg-[#111718] border border-stone-200 dark:border-[#2a3738]">
            <div>
              <label className="block text-[11px] font-semibold text-stone-700 dark:text-stone-300 mb-1">
                Withdrawal Channel
              </label>
              <select
                value={payoutMethod}
                onChange={(e) => setPayoutMethod(e.target.value as PayoutMethod)}
                aria-label="Rider payout channel"
                className="w-full px-3 py-2 text-xs bg-white dark:bg-[#191f20] border border-stone-200 dark:border-[#2a3738] rounded-xl text-stone-900 dark:text-stone-100 focus:outline-none focus:border-[#0f766e]"
              >
                <option value="jazzcash">JazzCash Mobile Wallet</option>
                <option value="easypaisa">Easypaisa Mobile Wallet</option>
                <option value="bank_transfer">Bank / Raast IBAN</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-stone-700 dark:text-stone-300 mb-1">
                Account / Mobile / IBAN #
              </label>
              <input
                type="text"
                value={payoutDestination}
                onChange={(e) => setPayoutDestination(e.target.value)}
                placeholder="e.g. 0321-9841203 or PK12MEZN..."
                className="w-full px-3 py-2 text-xs font-mono bg-white dark:bg-[#191f20] border border-stone-200 dark:border-[#2a3738] rounded-xl text-stone-900 dark:text-stone-100 focus:outline-none focus:border-[#0f766e]"
              />
            </div>
          </div>

          {lastPayoutSummary && (
            <p className="text-xs text-[#0f766e] dark:text-[#5eead4] bg-[#e6f7f4] dark:bg-[#1f2829] border border-[#b5e9df] dark:border-[#2a3738] rounded-xl p-3">
              Withdrawal request for{' '}
              <strong className="font-mono tabular-nums">
                PKR {lastPayoutSummary.amountPkr.toLocaleString()}
              </strong>{' '}
              dispatched via <strong>{PAYOUT_LABELS[lastPayoutSummary.method]}</strong> (
              <span className="font-mono">{lastPayoutSummary.destination}</span>).
            </p>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
            <div className="p-4 border border-stone-200 dark:border-[#2a3738] rounded-xl bg-stone-50 dark:bg-[#111718]">
              <p className="text-xs text-stone-500 dark:text-stone-400">Available Earnings</p>
              <p className="text-xl font-semibold font-mono tabular-nums text-stone-900 dark:text-stone-100 mt-1">
                PKR {riderEarningsPkr.toLocaleString()}
              </p>
            </div>
            <div className="p-4 border border-stone-200 dark:border-[#2a3738] rounded-xl bg-stone-50 dark:bg-[#111718]">
              <p className="text-xs text-stone-500 dark:text-stone-400">Weekly Bonus Progress</p>
              <p className="text-xl font-semibold font-mono tabular-nums text-stone-900 dark:text-stone-100 mt-1">
                PKR 6,400
              </p>
            </div>
            <div className="p-4 border border-stone-200 dark:border-[#2a3738] rounded-xl bg-stone-50 dark:bg-[#111718]">
              <p className="text-xs text-stone-500 dark:text-stone-400">Customer Rating</p>
              <p className="text-xl font-semibold font-mono tabular-nums text-stone-900 dark:text-stone-100 mt-1">
                4.9 / 5.0
              </p>
            </div>
          </div>
        </section>
      )}

      {/* HISTORY TAB */}
      {activeTab === 'history' && (
        <section
          key="rider-tab-history"
          className="bg-white dark:bg-[#191f20] border border-stone-200 dark:border-[#2a3738] rounded-2xl p-3 sm:p-4 space-y-2.5"
        >
          <h2 className="text-base sm:text-lg font-semibold text-stone-900 dark:text-stone-100">
            Completed Delivery History
          </h2>
          {completedGigs.length === 0 ? (
            <p className="text-xs text-stone-500 dark:text-stone-400">
              No completed deliveries in this session yet.
            </p>
          ) : (
            <div className="divide-y divide-stone-100 dark:divide-[#2a3738] text-xs">
              {completedGigs.map((g) => (
                <div key={g.id} className="py-2.5 flex justify-between">
                  <span className="text-stone-700 dark:text-stone-300">
                    #{g.id} · {g.customerAddress}
                  </span>
                  <span className="font-mono font-semibold text-[#0f766e] dark:text-[#5eead4]">
                    +PKR {g.deliveryFeePkr.toLocaleString()}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* RIDER ACCOUNT SHOWCASE TAB (Essential Verification Info + TikTok Videos/Private/Save/Like) */}
      {activeTab === 'account' && (
        <div key="rider-tab-account" className="space-y-3">
          {/* Essential Rider Verification & Shift Profile Header */}
          <section className="bg-white dark:bg-[#191f20] border border-stone-200 dark:border-[#2a3738] rounded-2xl p-4 sm:p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
              <div className="flex items-start gap-3.5 min-w-0">
                <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl bg-[#e6f7f4] dark:bg-[#1f2829] border-2 border-[#b5e9df] dark:border-[#2a3738] flex items-center justify-center text-xl font-bold text-[#0f766e] dark:text-[#5eead4] shrink-0">
                  {riderName
                    .split(' ')
                    .map((n) => n[0])
                    .join('')
                    .slice(0, 2)
                    .toUpperCase()}
                </div>
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-1.5 text-xs font-semibold text-[#0f766e] dark:text-[#5eead4]">
                    <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                    <span>CNIC &amp; Driving License Verified</span>
                    <span aria-hidden="true">·</span>
                    <span>{isOnline ? 'Shift Online' : 'Shift Offline'}</span>
                  </div>
                  <h2 className="text-lg sm:text-xl font-bold text-stone-900 dark:text-stone-100 truncate">
                    {riderName}
                  </h2>
                  <p className="text-xs font-mono text-stone-500 dark:text-stone-400 truncate">
                    {activeVehiclePlate} · Clifton &amp; DHA Phase 6
                  </p>
                  <p className="text-[11px] text-stone-600 dark:text-stone-300 flex items-center gap-1.5">
                    <Satellite className="w-3.5 h-3.5 text-[#0f766e] dark:text-[#5eead4]" />
                    <span>
                      GPS: {gpsState.status === 'active' ? 'Live Telemetry Broadcasting' : 'Standby'} ·{' '}
                      4.9★ ({completedGigs.length + 142} trips)
                    </span>
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={onToggleOnline}
                  className={`px-3 py-2 min-h-[38px] text-xs font-semibold rounded-xl border whitespace-nowrap ${
                    isOnline
                      ? 'bg-[#e6f7f4] dark:bg-[#1f2829] border-[#b5e9df] dark:border-[#2a3738] text-[#115e59] dark:text-[#5eead4]'
                      : 'bg-stone-100 dark:bg-[#1f2829] border-stone-300 dark:border-[#2a3738] text-stone-700 dark:text-stone-300'
                  }`}
                >
                  {isOnline ? 'Go Offline' : 'Go Online'}
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('earnings')}
                  className="px-3 py-2 min-h-[38px] text-xs font-semibold bg-stone-50 dark:bg-[#1f2829] border border-stone-200 dark:border-[#2a3738] hover:border-[#0f766e] rounded-xl text-stone-800 dark:text-stone-200 whitespace-nowrap"
                >
                  PKR {riderEarningsPkr.toLocaleString()}
                </button>
                <button
                  type="button"
                  onClick={() => setRiderSettingsOpen(true)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[38px] text-xs font-semibold bg-[#0f766e] hover:bg-[#115e59] text-white rounded-xl whitespace-nowrap"
                >
                  <Settings className="w-3.5 h-3.5" />
                  <span>Rider Settings</span>
                </button>
              </div>
            </div>

            {/* Weekly Bonus Progress Bar */}
            <div className="p-3 rounded-xl bg-stone-50 dark:bg-[#1f2829]/70 border border-stone-200 dark:border-[#2a3738] space-y-1.5 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-stone-800 dark:text-stone-200">
                  Weekly Karachi Rider Bonus Tier
                </span>
                <span className="font-mono font-bold text-[#0f766e] dark:text-[#5eead4] tabular-nums">
                  PKR 6,400 / PKR 8,000 (80%)
                </span>
              </div>
              <div className="w-full h-2 rounded-full bg-stone-200 dark:bg-[#111718] overflow-hidden">
                <div className="h-full w-4/5 bg-[#0f766e] dark:bg-[#5eead4] rounded-full" />
              </div>
            </div>

            {/* TikTok-Style Stats Row */}
            <div className="grid grid-cols-4 gap-2 pt-2 border-t border-stone-100 dark:border-[#2a3738] text-center">
              <button
                type="button"
                onClick={() => setRiderShowcaseTab('videos')}
                className="py-2 px-2 rounded-xl bg-stone-50 dark:bg-[#1f2829]/80 hover:border-[#0f766e] border border-stone-200 dark:border-[#2a3738]"
              >
                <p className="font-mono font-bold text-sm sm:text-base text-stone-900 dark:text-stone-100 tabular-nums">
                  {riderClips.filter((c) => !c.isPrivate).length}
                </p>
                <p className="text-[11px] text-stone-500 dark:text-stone-400">Videos</p>
              </button>
              <button
                type="button"
                onClick={() => setRiderShowcaseTab('private_video')}
                className="py-2 px-2 rounded-xl bg-stone-50 dark:bg-[#1f2829]/80 hover:border-[#0f766e] border border-stone-200 dark:border-[#2a3738]"
              >
                <p className="font-mono font-bold text-sm sm:text-base text-stone-900 dark:text-stone-100 tabular-nums">
                  {riderClips.filter((c) => c.isPrivate).length}
                </p>
                <p className="text-[11px] text-stone-500 dark:text-stone-400">Private</p>
              </button>
              <button
                type="button"
                onClick={() => setRiderShowcaseTab('saved')}
                className="py-2 px-2 rounded-xl bg-stone-50 dark:bg-[#1f2829]/80 hover:border-[#0f766e] border border-stone-200 dark:border-[#2a3738]"
              >
                <p className="font-mono font-bold text-sm sm:text-base text-[#0f766e] dark:text-[#5eead4] tabular-nums">
                  {riderClips.filter((c) => c.saved).length + savedHotspotIds.length}
                </p>
                <p className="text-[11px] text-stone-500 dark:text-stone-400">Saved</p>
              </button>
              <button
                type="button"
                onClick={() => setRiderShowcaseTab('liked')}
                className="py-2 px-2 rounded-xl bg-stone-50 dark:bg-[#1f2829]/80 hover:border-[#0f766e] border border-stone-200 dark:border-[#2a3738]"
              >
                <p className="font-mono font-bold text-sm sm:text-base text-stone-900 dark:text-stone-100 tabular-nums">
                  {riderClips.filter((c) => c.liked).length + 3}
                </p>
                <p className="text-[11px] text-stone-500 dark:text-stone-400">Liked</p>
              </button>
            </div>
          </section>

          {riderNotice && (
            <div className="flex items-center gap-2 p-3 bg-[#e6f7f4] dark:bg-[#1f2829] border border-[#b5e9df] dark:border-[#2a3738] rounded-xl text-xs text-stone-900 dark:text-stone-100">
              <CheckCircle2 className="w-4 h-4 text-[#0f766e] dark:text-[#5eead4] shrink-0" />
              <span>{riderNotice}</span>
            </div>
          )}

          {/* TikTok-Style 4-Tab Rider Media & Data Showcase */}
          <section className="bg-white dark:bg-[#191f20] border border-stone-200 dark:border-[#2a3738] rounded-2xl p-3 sm:p-4 space-y-3.5">
            <div className="flex items-center justify-between gap-2 flex-wrap border-b border-stone-200 dark:border-[#2a3738] pb-2">
              <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
                {(
                  [
                    {
                      id: 'videos',
                      label: 'Videos',
                      count: riderClips.filter((c) => !c.isPrivate).length,
                      icon: Film,
                    },
                    {
                      id: 'private_video',
                      label: 'Private Video',
                      count: riderClips.filter((c) => c.isPrivate).length,
                      icon: Lock,
                    },
                    {
                      id: 'saved',
                      label: 'Save',
                      count: riderClips.filter((c) => c.saved).length + savedHotspotIds.length,
                      icon: Bookmark,
                    },
                    {
                      id: 'liked',
                      label: 'Like',
                      count: riderClips.filter((c) => c.liked).length + 3,
                      icon: Heart,
                    },
                  ] as const
                ).map((t) => {
                  const Icon = t.icon;
                  const active = riderShowcaseTab === t.id;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setRiderShowcaseTab(t.id)}
                      className={`inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[38px] text-xs font-semibold rounded-xl border whitespace-nowrap shrink-0 transition-colors ${
                        active
                          ? 'bg-[#0f766e] text-white border-[#0f766e]'
                          : 'bg-stone-50 dark:bg-[#1f2829] text-stone-700 dark:text-stone-300 border-stone-200 dark:border-[#2a3738] hover:border-[#0f766e]'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5" />
                      <span>{t.label}</span>
                      <span
                        className={`font-mono text-[10px] px-1.5 py-0.5 rounded-md tabular-nums ${
                          active
                            ? 'bg-white/20 text-white'
                            : 'bg-stone-200/80 dark:bg-[#2a3738] text-stone-700 dark:text-stone-200'
                        }`}
                      >
                        {t.count}
                      </span>
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={() => setShowClipComposer((v) => !v)}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold bg-[#0f766e] hover:bg-[#115e59] text-white rounded-xl whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{showClipComposer ? 'Close Form' : 'Post Route Clip'}</span>
              </button>
            </div>

            {showClipComposer && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const title = clipTitleDraft.trim();
                  if (!title) return;
                  const newClip: RiderRouteClip = {
                    id: `clip-${Date.now().toString(36)}`,
                    title,
                    zone: clipZoneDraft.trim() || 'Clifton & DHA Phase 6',
                    duration: '0:35',
                    views: clipPrivateDraft ? 1 : 48,
                    likes: 0,
                    shares: 0,
                    liked: false,
                    saved: false,
                    shared: false,
                    isPrivate: clipPrivateDraft,
                    tag: clipPrivateDraft ? 'Private POD' : 'Route Clip',
                    createdAt: 'Just now',
                  };
                  setRiderClips((prev) => [newClip, ...prev]);
                  setClipTitleDraft('');
                  setShowClipComposer(false);
                  setRiderShowcaseTab(clipPrivateDraft ? 'private_video' : 'videos');
                  showRiderToast(
                    clipPrivateDraft
                      ? 'Private POD/dashcam clip saved.'
                      : 'Public route clip published to your rider feed.'
                  );
                }}
                className="p-3 rounded-xl bg-stone-50 dark:bg-[#1f2829]/70 border border-stone-200 dark:border-[#2a3738] space-y-2.5 text-xs"
              >
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <input
                    type="text"
                    value={clipTitleDraft}
                    onChange={(e) => setClipTitleDraft(e.target.value)}
                    placeholder="Clip title (e.g. Fast Shahrah-e-Faisal bypass)"
                    className="px-3 py-2 bg-white dark:bg-[#191f20] border border-stone-200 dark:border-[#2a3738] rounded-xl text-stone-900 dark:text-stone-100"
                  />
                  <input
                    type="text"
                    value={clipZoneDraft}
                    onChange={(e) => setClipZoneDraft(e.target.value)}
                    placeholder="Karachi route zone"
                    className="px-3 py-2 bg-white dark:bg-[#191f20] border border-stone-200 dark:border-[#2a3738] rounded-xl text-stone-900 dark:text-stone-100"
                  />
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="inline-flex items-center gap-2 text-stone-700 dark:text-stone-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={clipPrivateDraft}
                      onChange={(e) => setClipPrivateDraft(e.target.checked)}
                      className="rounded border-stone-300 accent-[#0f766e]"
                    />
                    <span>Save as Private Video (Rider-only POD / Dashcam)</span>
                  </label>
                  <button
                    type="submit"
                    className="px-4 py-2 font-semibold bg-[#0f766e] hover:bg-[#115e59] text-white rounded-xl"
                  >
                    Publish Clip
                  </button>
                </div>
              </form>
            )}

            {/* 1. PUBLIC ROUTE VIDEOS TAB */}
            {riderShowcaseTab === 'videos' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
                {riderClips
                  .filter((c) => !c.isPrivate)
                  .map((clip) => (
                    <article
                      key={clip.id}
                      className="rounded-xl border border-stone-200 dark:border-[#2a3738] bg-stone-50/70 dark:bg-[#1f2829]/50 overflow-hidden flex flex-col justify-between"
                    >
                      <div className="relative aspect-[16/10] bg-gradient-to-br from-[#191f20] via-[#1f2829] to-[#0f766e] p-3 flex flex-col justify-between text-white">
                        <div className="flex items-center justify-between text-[10px] font-mono">
                          <span className="px-2 py-0.5 rounded-md bg-black/40 border border-white/15">
                            {clip.tag}
                          </span>
                          <span className="px-2 py-0.5 rounded-md bg-black/40">{clip.duration}</span>
                        </div>
                        <div className="space-y-1">
                          <p className="text-[11px] text-[#5eead4] font-semibold flex items-center gap-1">
                            <MapPin className="w-3 h-3" />
                            <span>{clip.zone}</span>
                          </p>
                          <p className="text-xs font-semibold line-clamp-2">{clip.title}</p>
                        </div>
                      </div>
                      <div className="p-3 flex flex-wrap items-center justify-between gap-2">
                        <span className="text-[11px] text-stone-500 dark:text-stone-400 inline-flex items-center gap-1 font-mono tabular-nums">
                          <Eye className="w-3.5 h-3.5" />
                          {clip.views.toLocaleString()} · {clip.createdAt}
                        </span>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleToggleLikeClip(clip.id)}
                            aria-label={clip.liked ? `Unlike ${clip.title}` : `Like ${clip.title}`}
                            className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg border text-[11px] font-medium whitespace-nowrap ${
                              clip.liked
                                ? 'bg-rose-600 text-white border-rose-500'
                                : 'bg-white dark:bg-[#191f20] text-stone-700 dark:text-stone-200 border-stone-200 dark:border-[#2a3738] hover:border-[#0f766e]'
                            }`}
                          >
                            <Heart className="w-3 h-3" />
                            <span>Like</span>
                            <span className="font-mono tabular-nums">{clip.likes}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleShareClip(clip)}
                            aria-label={`Share ${clip.title}`}
                            className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg border text-[11px] font-medium whitespace-nowrap ${
                              clip.shared
                                ? 'bg-[#e6f7f4] dark:bg-[#2a3738] text-[#115e59] dark:text-[#5eead4] border-[#0f766e]'
                                : 'bg-white dark:bg-[#191f20] text-stone-700 dark:text-stone-200 border-stone-200 dark:border-[#2a3738] hover:border-[#0f766e]'
                            }`}
                          >
                            <Share2 className="w-3 h-3" />
                            <span>Share</span>
                            <span className="font-mono tabular-nums">{clip.shares}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleToggleSaveClip(clip)}
                            aria-label={clip.saved ? `Unsave ${clip.title}` : `Save ${clip.title}`}
                            className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg border text-[11px] font-medium whitespace-nowrap ${
                              clip.saved
                                ? 'bg-[#0f766e] text-white border-[#0f766e]'
                                : 'bg-white dark:bg-[#191f20] text-stone-700 dark:text-stone-200 border-stone-200 dark:border-[#2a3738] hover:border-[#0f766e]'
                            }`}
                          >
                            <Bookmark className="w-3 h-3" />
                            <span>{clip.saved ? 'Saved' : 'Save'}</span>
                          </button>
                        </div>
                      </div>
                    </article>
                  ))}
              </div>
            )}

            {/* 2. PRIVATE VIDEO & VERIFICATION DOCS TAB */}
            {riderShowcaseTab === 'private_video' && (
              <div className="space-y-4 text-xs">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {riderClips
                    .filter((c) => c.isPrivate)
                    .map((clip) => (
                      <div
                        key={clip.id}
                        className="p-3 rounded-xl border border-stone-200 dark:border-[#2a3738] bg-stone-50 dark:bg-[#1f2829]/60 space-y-2"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <p className="font-semibold text-stone-900 dark:text-stone-100 flex items-center gap-1.5">
                              <Lock className="w-3.5 h-3.5 text-[#0f766e] dark:text-[#5eead4]" />
                              <span>{clip.title}</span>
                            </p>
                            <p className="text-[11px] text-stone-500 dark:text-stone-400 mt-0.5">
                              {clip.zone} · {clip.duration} · {clip.tag} · {clip.createdAt}
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center justify-between pt-2 border-t border-stone-200/70 dark:border-[#2a3738]">
                          <span className="text-[11px] text-stone-500 dark:text-stone-400">
                            Visible only to you &amp; dispute audit
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              setRiderClips((prev) =>
                                prev.map((c) =>
                                  c.id === clip.id ? { ...c, isPrivate: false } : c
                                )
                              );
                              showRiderToast('Clip moved to public Videos.');
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1 bg-[#0f766e] text-white font-semibold rounded-lg"
                          >
                            <Unlock className="w-3 h-3" />
                            <span>Make Public</span>
                          </button>
                        </div>
                      </div>
                    ))}
                </div>

                {/* Essential Private Compliance Cards */}
                <div className="p-3 rounded-xl bg-stone-50 dark:bg-[#1f2829]/70 border border-stone-200 dark:border-[#2a3738] divide-y divide-stone-200 dark:divide-[#2a3738]">
                  <div className="py-2 flex justify-between">
                    <span className="text-stone-500 dark:text-stone-400">
                      CNIC &amp; Driving License
                    </span>
                    <span className="font-semibold text-[#0f766e] dark:text-[#5eead4]">
                      Verified (CNIC 42101-****391-7)
                    </span>
                  </div>
                  <div className="py-2 flex justify-between">
                    <span className="text-stone-500 dark:text-stone-400">Registered Vehicle</span>
                    <span className="font-semibold text-stone-900 dark:text-stone-100">
                      {activeVehiclePlate}
                    </span>
                  </div>
                  <div className="py-2 flex justify-between">
                    <span className="text-stone-500 dark:text-stone-400">Payout Channel</span>
                    <span className="font-mono font-semibold text-stone-900 dark:text-stone-100">
                      {PAYOUT_LABELS[payoutMethod]} · {payoutDestination}
                    </span>
                  </div>
                </div>
              </div>
            )}

            {/* 3. SAVE TAB (Saved Route Clips, Hotspots & Open Flex Requests) */}
            {riderShowcaseTab === 'saved' && (
              <div className="space-y-4 text-xs">
                <div className="space-y-2">
                  <p className="font-semibold text-stone-900 dark:text-stone-100">
                    Saved High-Tip Zones &amp; Pickup Hotspots
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    {[
                      {
                        id: 'hs-clifton',
                        name: 'Clifton Block 4 & Boat Basin',
                        avgTip: 'Avg Fare PKR 240 · Peak 6–11 PM',
                      },
                      {
                        id: 'hs-bahadurabad',
                        name: 'Bahadurabad & Tariq Road',
                        avgTip: 'Avg Fare PKR 210 · High Batching',
                      },
                      {
                        id: 'hs-dha6',
                        name: 'DHA Phase 6 Bukhari Commercial',
                        avgTip: 'Avg Fare PKR 280 · Top Tips',
                      },
                    ].map((hs) => {
                      const isSaved = savedHotspotIds.includes(hs.id);
                      return (
                        <div
                          key={hs.id}
                          className="p-3 rounded-xl border border-stone-200 dark:border-[#2a3738] bg-stone-50 dark:bg-[#1f2829]/60 flex items-start justify-between gap-2"
                        >
                          <div>
                            <p className="font-semibold text-stone-900 dark:text-stone-100">
                              {hs.name}
                            </p>
                            <p className="text-[11px] text-stone-500 dark:text-stone-400 mt-0.5">
                              {hs.avgTip}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              setSavedHotspotIds((prev) =>
                                prev.includes(hs.id)
                                  ? prev.filter((id) => id !== hs.id)
                                  : [...prev, hs.id]
                              )
                            }
                            className={`p-1.5 rounded-lg border shrink-0 ${
                              isSaved
                                ? 'bg-[#0f766e] text-white border-[#0f766e]'
                                : 'bg-white dark:bg-[#191f20] text-stone-500 border-stone-200 dark:border-[#2a3738]'
                            }`}
                            aria-label={`Toggle save ${hs.name}`}
                          >
                            <Bookmark className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div className="space-y-2 pt-3 border-t border-stone-200 dark:border-[#2a3738]">
                  <p className="font-semibold text-stone-900 dark:text-stone-100">
                    Saved Route Clips ({riderClips.filter((c) => c.saved).length})
                  </p>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                    {riderClips
                      .filter((c) => c.saved)
                      .map((clip) => (
                        <div
                          key={clip.id}
                          className="p-3 rounded-xl border border-stone-200 dark:border-[#2a3738] bg-stone-50 dark:bg-[#1f2829]/60 flex flex-wrap items-center justify-between gap-2"
                        >
                          <div className="min-w-0">
                            <p className="font-semibold text-stone-900 dark:text-stone-100 truncate">
                              {clip.title}
                            </p>
                            <p className="text-[11px] text-stone-500 dark:text-stone-400">
                              {clip.zone} · {clip.duration}
                            </p>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              onClick={() => handleToggleLikeClip(clip.id)}
                              className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg border text-[11px] ${
                                clip.liked
                                  ? 'bg-rose-600 text-white border-rose-500'
                                  : 'bg-white dark:bg-[#191f20] text-stone-700 dark:text-stone-200 border-stone-200 dark:border-[#2a3738]'
                              }`}
                            >
                              <Heart className="w-3 h-3" />
                              <span className="font-mono tabular-nums">{clip.likes}</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleShareClip(clip)}
                              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border text-[11px] bg-white dark:bg-[#191f20] text-stone-700 dark:text-stone-200 border-stone-200 dark:border-[#2a3738]"
                            >
                              <Share2 className="w-3 h-3" />
                              <span className="font-mono tabular-nums">{clip.shares}</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleToggleSaveClip(clip)}
                              className="px-2.5 py-1 bg-[#0f766e] text-white border border-[#0f766e] rounded-lg shrink-0"
                            >
                              Saved
                            </button>
                          </div>
                        </div>
                      ))}
                  </div>
                </div>
              </div>
            )}

            {/* 4. LIKE TAB (Liked Clips & 5-Star Customer Compliments) */}
            {riderShowcaseTab === 'liked' && (
              <div className="space-y-4 text-xs">
                <div className="space-y-2">
                  <p className="font-semibold text-stone-900 dark:text-stone-100">
                    5-Star Customer Compliments &amp; Tip Highlights
                  </p>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
                    {[
                      {
                        id: 'cmp-1',
                        zone: 'Clifton Block 4',
                        text: 'Super fast pharmacy pickup & polite OTP handover!',
                        tip: '+PKR 100 tip',
                      },
                      {
                        id: 'cmp-2',
                        zone: 'DHA Phase 6',
                        text: 'Kept frozen groceries chilled and arrived 6 mins early.',
                        tip: '+PKR 150 tip',
                      },
                      {
                        id: 'cmp-3',
                        zone: 'PECHS Block 2',
                        text: 'Found exact hardware adapter in Saddar & shared receipt photo.',
                        tip: '5.0★ Rated',
                      },
                    ].map((cmp) => (
                      <div
                        key={cmp.id}
                        className="p-3 rounded-xl border border-stone-200 dark:border-[#2a3738] bg-[#e6f7f4]/50 dark:bg-[#1f2829]/60 space-y-1.5"
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-semibold text-stone-900 dark:text-stone-100">
                            {cmp.zone}
                          </span>
                          <span className="inline-flex items-center gap-0.5 text-amber-500 font-mono font-bold">
                            <Star className="w-3.5 h-3.5 fill-current" /> 5.0
                          </span>
                        </div>
                        <p className="text-stone-600 dark:text-stone-300">&ldquo;{cmp.text}&rdquo;</p>
                        <p className="font-mono font-semibold text-[#0f766e] dark:text-[#5eead4]">
                          {cmp.tip}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="space-y-2 pt-3 border-t border-stone-200 dark:border-[#2a3738]">
                  <p className="font-semibold text-stone-900 dark:text-stone-100">
                    Liked Route Clips ({riderClips.filter((c) => c.liked).length})
                  </p>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                    {riderClips
                      .filter((c) => c.liked)
                      .map((clip) => (
                        <div
                          key={clip.id}
                          className="p-3 rounded-xl border border-stone-200 dark:border-[#2a3738] bg-stone-50 dark:bg-[#1f2829]/60 flex flex-wrap items-center justify-between gap-2"
                        >
                          <div className="min-w-0">
                            <p className="font-semibold text-stone-900 dark:text-stone-100 truncate">
                              {clip.title}
                            </p>
                            <p className="text-[11px] text-stone-500 dark:text-stone-400">
                              {clip.zone} · {clip.likes} likes
                            </p>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              onClick={() => void handleShareClip(clip)}
                              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border text-[11px] bg-white dark:bg-[#191f20] text-stone-700 dark:text-stone-200 border-stone-200 dark:border-[#2a3738]"
                            >
                              <Share2 className="w-3 h-3" />
                              <span className="font-mono tabular-nums">{clip.shares}</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleToggleSaveClip(clip)}
                              className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg border text-[11px] ${
                                clip.saved
                                  ? 'bg-[#0f766e] text-white border-[#0f766e]'
                                  : 'bg-white dark:bg-[#191f20] text-stone-700 dark:text-stone-200 border-stone-200 dark:border-[#2a3738]'
                              }`}
                            >
                              <Bookmark className="w-3 h-3" />
                              <span>{clip.saved ? 'Saved' : 'Save'}</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleToggleLikeClip(clip.id)}
                              className="px-2.5 py-1 bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-900 rounded-lg shrink-0"
                            >
                              Unlike
                            </button>
                          </div>
                        </div>
                      ))}
                  </div>
                </div>
              </div>
            )}
          </section>
        </div>
      )}

      {/* Rider Settings Modal (opened via Header Settings or Rider Settings button) */}
      {riderSettingsOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Rider settings"
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5"
        >
          <div className="w-full max-w-lg max-h-[90vh] overflow-y-auto bg-white dark:bg-[#191f20] border border-stone-200 dark:border-[#2a3738] rounded-2xl p-4 sm:p-5 space-y-4 text-xs">
            <div className="flex items-center justify-between gap-3 pb-3 border-b border-stone-200 dark:border-[#2a3738]">
              <div>
                <p className="text-[11px] font-semibold text-[#0f766e] dark:text-[#5eead4]">
                  Rider Shift, Vehicle &amp; Payout Settings
                </p>
                <h2 className="text-base font-semibold text-stone-900 dark:text-stone-100">
                  {riderName} · {activeVehiclePlate}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setRiderSettingsOpen(false)}
                aria-label="Close rider settings"
                className="p-2 rounded-xl bg-stone-50 dark:bg-[#1f2829] border border-stone-200 dark:border-[#2a3738] text-stone-600 dark:text-stone-300"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-3 rounded-xl bg-stone-50 dark:bg-[#1f2829]/70 border border-stone-200 dark:border-[#2a3738] flex items-center justify-between gap-2">
              <div>
                <p className="font-semibold text-stone-900 dark:text-stone-100">
                  Shift Availability &amp; Live GPS
                </p>
                <p className="text-[11px] text-stone-500 dark:text-stone-400">
                  {isOnline
                    ? 'Online · Receiving Clifton & DHA Flex requests'
                    : 'Offline · Paused from new requests'}
                </p>
              </div>
              <button
                type="button"
                onClick={onToggleOnline}
                className={`px-3.5 py-2 font-semibold rounded-xl border ${
                  isOnline
                    ? 'bg-[#0f766e] text-white border-[#0f766e]'
                    : 'bg-white dark:bg-[#191f20] text-stone-700 dark:text-stone-200 border-stone-200 dark:border-[#2a3738]'
                }`}
              >
                {isOnline ? 'Online' : 'Offline'}
              </button>
            </div>

            <div className="space-y-1.5">
              <p className="font-semibold text-stone-900 dark:text-stone-100">Active Vehicle Mode</p>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setRiderVehicleMode('bike')}
                  className={`p-2.5 rounded-xl border flex items-center gap-2 font-semibold ${
                    riderVehicleMode === 'bike'
                      ? 'bg-[#e6f7f4] dark:bg-[#1f2829] border-[#0f766e] text-[#115e59] dark:text-[#5eead4]'
                      : 'bg-stone-50 dark:bg-[#1f2829]/40 border-stone-200 dark:border-[#2a3738] text-stone-700 dark:text-stone-300'
                  }`}
                >
                  <Bike className="w-4 h-4" />
                  <span>Motorbike (CD 70)</span>
                </button>
                <button
                  type="button"
                  onClick={() => setRiderVehicleMode('car_van')}
                  className={`p-2.5 rounded-xl border flex items-center gap-2 font-semibold ${
                    riderVehicleMode === 'car_van'
                      ? 'bg-[#e6f7f4] dark:bg-[#1f2829] border-[#0f766e] text-[#115e59] dark:text-[#5eead4]'
                      : 'bg-stone-50 dark:bg-[#1f2829]/40 border-stone-200 dark:border-[#2a3738] text-stone-700 dark:text-stone-300'
                  }`}
                >
                  <Car className="w-4 h-4" />
                  <span>Car / Van (Every)</span>
                </button>
              </div>
            </div>

            <div className="p-3 rounded-xl bg-stone-50 dark:bg-[#1f2829]/70 border border-stone-200 dark:border-[#2a3738] space-y-2.5">
              <div className="flex items-center justify-between">
                <p className="font-semibold text-stone-900 dark:text-stone-100">
                  Instant Earnings Withdrawal
                </p>
                <span className="font-mono font-bold text-[#0f766e] dark:text-[#5eead4] tabular-nums">
                  PKR {riderEarningsPkr.toLocaleString()}
                </span>
              </div>
              <select
                value={payoutMethod}
                onChange={(e) => setPayoutMethod(e.target.value as PayoutMethod)}
                aria-label="Rider settings payout channel"
                className="w-full px-3 py-2 bg-white dark:bg-[#191f20] border border-stone-200 dark:border-[#2a3738] rounded-xl text-stone-900 dark:text-stone-100"
              >
                <option value="jazzcash">JazzCash Mobile Wallet</option>
                <option value="easypaisa">Easypaisa Mobile Wallet</option>
                <option value="bank_transfer">Bank / Raast IBAN</option>
              </select>
              <input
                type="text"
                value={payoutDestination}
                onChange={(e) => setPayoutDestination(e.target.value)}
                placeholder="Account / Mobile / IBAN #"
                className="w-full px-3 py-2 font-mono bg-white dark:bg-[#191f20] border border-stone-200 dark:border-[#2a3738] rounded-xl text-stone-900 dark:text-stone-100"
              />
              <button
                type="button"
                disabled={riderEarningsPkr <= 0 || isWithdrawing}
                onClick={handleWithdraw}
                className="w-full py-2 inline-flex items-center justify-center gap-1.5 font-semibold text-white bg-[#0f766e] hover:bg-[#115e59] disabled:opacity-40 rounded-xl"
              >
                {isWithdrawing && (
                  <Loader2 className="w-3.5 h-3.5 animate-spin motion-reduce:animate-none" />
                )}
                <span>
                  {isWithdrawing
                    ? 'Processing...'
                    : `Withdraw PKR ${riderEarningsPkr.toLocaleString()}`}
                </span>
              </button>
            </div>

            <div className="flex items-center justify-between gap-2 pt-2 border-t border-stone-200 dark:border-[#2a3738]">
              <button
                type="button"
                onClick={() => {
                  setRiderSettingsOpen(false);
                  setActiveTab('history');
                }}
                className="px-3 py-2 font-semibold bg-stone-50 dark:bg-[#1f2829] border border-stone-200 dark:border-[#2a3738] rounded-xl text-stone-800 dark:text-stone-200"
              >
                View Delivery History
              </button>
              <button
                type="button"
                onClick={() => setRiderSettingsOpen(false)}
                className="px-4 py-2 font-semibold bg-[#0f766e] text-white rounded-xl"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Floating Capsule Bottom Navigation */}
      <div className="fixed bottom-3 left-0 right-0 z-40 px-3 pointer-events-none">
        <nav
          aria-label="Rider bottom navigation"
          className="max-w-lg mx-auto pointer-events-auto bg-white/95 dark:bg-[#191f20]/95 backdrop-blur-md rounded-full shadow-[0_10px_30px_rgba(15,23,42,0.12)] border border-black/[0.06] dark:border-white/10 grid grid-cols-5 h-14 px-2"
        >
          {(
            [
              { id: 'home', label: 'Home', icon: Home },
              {
                id: 'deliveries',
                label: 'Deliveries',
                icon: Truck,
                count: activeGigs.length + availableGigs.length,
              },
              { id: 'earnings', label: 'Earnings', icon: DollarSign },
              { id: 'history', label: 'History', icon: History },
              { id: 'account', label: 'Account', icon: UserCheck },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`relative flex flex-col items-center justify-center text-[10px] rounded-full transition-colors ${
                  active
                    ? 'text-[#0E766E] dark:text-[#5eead4] font-bold'
                    : 'text-stone-500 dark:text-stone-400 hover:text-stone-900 dark:hover:text-stone-200 font-medium'
                }`}
              >
                <span className="relative inline-flex items-center justify-center">
                  <Icon className={`w-5 h-5 ${active ? 'stroke-[2.2]' : 'stroke-[1.75]'}`} />
                  {'count' in tab && tab.count > 0 && (
                    <span className="absolute -top-1 -right-2.5 min-w-[16px] h-4 px-1 flex items-center justify-center text-[9px] font-mono font-bold bg-[#0E766E] text-white rounded-full shadow-xs">
                      {tab.count}
                    </span>
                  )}
                </span>
                <span className="mt-0.5 truncate max-w-full px-1">{tab.label}</span>
              </button>
            );
          })}
        </nav>
      </div>
    </div>
  );
};
