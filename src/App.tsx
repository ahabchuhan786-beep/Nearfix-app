import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { APIProvider } from '@vis.gl/react-google-maps';
import {
  AlertTriangle,
  Bell,
  Briefcase,
  ChevronRight,
  Crosshair,
  HelpCircle,
  LogIn,
  LogOut,
  MapPin,
  Moon,
  Navigation,
  Package,
  Plus,
  Settings,
  ShieldCheck,
  ShoppingBag,
  Store,
  Sun,
  Truck,
  UserCheck,
  UserPlus,
  Wallet,
  WifiOff,
  X,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import {
  AccountPanelId,
  AccountSession,
  ActiveLocationState,
  AppNotification,
  CartItem,
  CategoryMeta,
  CustomerProfile,
  CustomerTab,
  CustomQuote,
  DeliveryFleetMode,
  DeliverySpeed,
  FamilyMember,
  FeaturedCollection,
  FleetStrategy,
  FlexVehicleType,
  KarachiZone,
  LiveTrackingSnapshot,
  MerchantTab,
  NotificationPreferences,
  Order,
  OrderingModel,
  PaymentMethod,
  PricingMode,
  Product,
  PromoCode,
  ReferralRecord,
  RefundRecord,
  RiderFlexOffer,
  SavedAddress,
  SavedPaymentMethod,
  SellerPayoutRecord,
  Shop,
  SupportTicket,
  SystemApp,
  WalletActionResult,
  WalletBuckets,
  WalletTransaction,
} from './types/dropr';
import {
  INITIAL_ADDRESSES,
  INITIAL_CATEGORIES,
  INITIAL_COLLECTIONS,
  INITIAL_FAMILY_MEMBERS,
  INITIAL_NOTIFICATION_PREFS,
  INITIAL_NOTIFICATIONS,
  INITIAL_ORDERS,
  INITIAL_PAYMENT_METHODS,
  INITIAL_PRODUCTS,
  INITIAL_PROFILE,
  INITIAL_PROMOS,
  INITIAL_REFERRALS,
  INITIAL_REFUNDS,
  INITIAL_SESSIONS,
  INITIAL_SHOPS,
  INITIAL_TICKETS,
  INITIAL_WALLET_BUCKETS,
  INITIAL_WALLET_TXNS,
} from './data/seedData';
import { ZONE_COORDS, haversineMeters } from './data/geoCoords';
import {
  acceptSyncedRiderOffer,
  advanceMerchantSyncedOrder,
  approveSyncedCustomQuote,
  cancelSyncedOrder,
  claimSyncedOrder,
  completeOrderWithTrackingStop,
  completeSyncedWalletTransaction,
  createSyncedOrder,
  createSyncedProduct,
  createSyncedShop,
  declineSyncedRiderOffer,
  ensureUserWalletInitialized,
  executeSyncedWalletMutation,
  formatFirebaseAuthError,
  negotiateSyncedCustomQuote,
  raiseSyncedFlexOffer,
  sendResetPasswordEmail,
  sendSyncedOrderMessage,
  signInWithEmailPassword,
  signInWithGoogleAccount,
  signOutAccount,
  signUpWithEmailPassword,
  submitSyncedCustomQuote,
  submitSyncedRiderOffer,
  subscribeAuthUser,
  subscribeAvailableDispatchOrders,
  subscribeCustomerOrders,
  subscribeLiveProducts,
  subscribeLiveShops,
  subscribeMerchantOrders,
  subscribeRiderOrders,
  subscribeUserProfile,
  subscribeUserWallet,
  syncUserProfile,
  testFirestoreConnection,
  updateSyncedOrderStatus,
  updateSyncedProduct,
  updateSyncedShop,
} from './firebase';
import { useRiderGpsTracker } from './services/locationTracker';
import { CustomerWorkspace } from './components/CustomerWorkspace';
import { AnythingRequestPayload } from './components/DroprPlusScreen';
import { FlexDeliveryPayload } from './components/FlexDeliveryScreen';
import { MerchantWorkspace } from './components/MerchantWorkspace';
import { RiderWorkspace } from './components/RiderWorkspace';
import { HeaderMessagesBox } from './components/HeaderMessagesBox';
import { CartDrawer } from './components/CartDrawer';
import { WalletModal } from './components/WalletModal';
import { AuthModal, BuyerSignupInput, SellerSignupInput } from './components/AuthModal';
import { GlobalLoadingOverlay } from './components/GlobalLoadingOverlay';
import { PWAInstallButton } from './components/PWAInstallButton';
import { OfflineIndicator } from './components/OfflineIndicator';

const MAPS_API_KEY = import.meta.env.VITE_GOOGLE_MAPS_API_KEY || '';

const STORAGE_KEY = 'nearfix_superapp_state_v2';
const LEGACY_STORAGE_KEY = 'dropr_superapp_state_v2';

interface PersistedState {
  brandName: string;
  selectedZone: KarachiZone;
  savedAddresses: SavedAddress[];
  activeAddressId: string;
  categories: CategoryMeta[];
  collections?: FeaturedCollection[];
  shops: Shop[];
  products: Product[];
  orders: Order[];
  promoCodes: PromoCode[];
  supportTickets: SupportTicket[];
  refunds?: RefundRecord[];
  profile?: CustomerProfile;
  walletBuckets?: WalletBuckets;
  paymentMethods?: SavedPaymentMethod[];
  familyMembers?: FamilyMember[];
  referrals?: ReferralRecord[];
  notifPrefs?: NotificationPreferences;
  sessions?: AccountSession[];
  walletBalancePkr: number;
  walletTxns: WalletTransaction[];
  hasDroprPlus: boolean;
  wishlistIds: string[];
  favouriteShopIds: string[];
  priceDropWatchIds?: string[];
  riderEarningsPkr: number;
  orderingModel: OrderingModel;
  fleetStrategy: FleetStrategy;
  activeShopId?: string;
  sellerPayouts?: SellerPayoutRecord[];
  myStoreProductIds?: string[];
  activeLocation?: ActiveLocationState | null;
}

function loadInitialState(): PersistedState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY) || localStorage.getItem(LEGACY_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as PersistedState;
      const mergedCategories = (parsed.categories || INITIAL_CATEGORIES).map((c) => {
        const seed = INITIAL_CATEGORIES.find((sc) => sc.id === c.id);
        return seed
          ? {
              ...seed,
              ...c,
              subcategories: c.subcategories || seed.subcategories,
              popular: c.popular ?? seed.popular,
            }
          : c;
      });
      const migratedOrders = (parsed.orders || INITIAL_ORDERS).map((o) => ({
        ...o,
        fleetMode:
          (o.fleetMode as string) === 'dropr_fleet'
            ? ('nearfix_fleet' as const)
            : o.fleetMode,
      }));
      const migratedPromos = parsed.promoCodes?.some((p) => p.code === 'NEARFIX100')
        ? parsed.promoCodes
        : [INITIAL_PROMOS[0], ...(parsed.promoCodes || [])];
      return {
        ...parsed,
        brandName:
          !parsed.brandName || parsed.brandName === 'Dropr' ? 'NearFix' : parsed.brandName,
        fleetStrategy:
          (parsed.fleetStrategy as string) === 'dropr_only'
            ? 'nearfix_only'
            : parsed.fleetStrategy || 'dual_fleet',
        orders: migratedOrders,
        promoCodes: migratedPromos,
        categories: mergedCategories,
        collections: parsed.collections || INITIAL_COLLECTIONS,
        refunds: parsed.refunds || INITIAL_REFUNDS,
        profile: parsed.profile ? { ...INITIAL_PROFILE, ...parsed.profile } : INITIAL_PROFILE,
        walletBuckets: parsed.walletBuckets || INITIAL_WALLET_BUCKETS,
        paymentMethods: (parsed.paymentMethods || INITIAL_PAYMENT_METHODS).map((pm) =>
          pm.id === 'pm_wallet'
            ? { ...pm, label: 'NearFix Wallet', provider: 'NearFix Pay' }
            : pm
        ),
        familyMembers: parsed.familyMembers || INITIAL_FAMILY_MEMBERS,
        referrals: parsed.referrals || INITIAL_REFERRALS,
        notifPrefs: parsed.notifPrefs || INITIAL_NOTIFICATION_PREFS,
        sessions: parsed.sessions || INITIAL_SESSIONS,
        priceDropWatchIds: parsed.priceDropWatchIds || [],
        activeShopId: parsed.activeShopId || INITIAL_SHOPS[0]?.id,
        sellerPayouts: parsed.sellerPayouts || [],
        myStoreProductIds: parsed.myStoreProductIds || [],
        activeLocation: parsed.activeLocation || null,
      };
    }
  } catch {
    // Fallback to seed data
  }
  return {
    brandName: 'NearFix',
    selectedZone: 'Clifton Block 4',
    savedAddresses: INITIAL_ADDRESSES,
    activeAddressId: INITIAL_ADDRESSES[0].id,
    categories: INITIAL_CATEGORIES,
    collections: INITIAL_COLLECTIONS,
    shops: INITIAL_SHOPS,
    products: INITIAL_PRODUCTS,
    orders: INITIAL_ORDERS,
    promoCodes: INITIAL_PROMOS,
    supportTickets: INITIAL_TICKETS,
    refunds: INITIAL_REFUNDS,
    profile: INITIAL_PROFILE,
    walletBuckets: INITIAL_WALLET_BUCKETS,
    paymentMethods: INITIAL_PAYMENT_METHODS,
    familyMembers: INITIAL_FAMILY_MEMBERS,
    referrals: INITIAL_REFERRALS,
    notifPrefs: INITIAL_NOTIFICATION_PREFS,
    sessions: INITIAL_SESSIONS,
    walletBalancePkr: 4250,
    walletTxns: INITIAL_WALLET_TXNS,
    hasDroprPlus: false,
    wishlistIds: ['prod_mangoes'],
    favouriteShopIds: ['shop_naheed', 'shop_burns'],
    priceDropWatchIds: ['prod_headphones'],
    riderEarningsPkr: 1480,
    orderingModel: 'hybrid',
    fleetStrategy: 'dual_fleet',
    activeShopId: INITIAL_SHOPS[0]?.id,
    sellerPayouts: [],
    myStoreProductIds: [],
    activeLocation: null,
  };
}

function deductWalletBuckets(buckets: WalletBuckets, amount: number): WalletBuckets {
  let remaining = Math.max(0, amount);
  const take = (val: number) => {
    const used = Math.min(val, remaining);
    remaining -= used;
    return val - used;
  };
  const promoCreditPkr = take(buckets.promoCreditPkr);
  const cashbackPkr = take(buckets.cashbackPkr);
  const refundCreditPkr = take(buckets.refundCreditPkr);
  const withdrawablePkr = take(buckets.withdrawablePkr);
  return { promoCreditPkr, cashbackPkr, refundCreditPkr, withdrawablePkr };
}

const SYSTEM_NAV: { id: SystemApp; label: string }[] = [
  { id: 'customer', label: 'Customer' },
  { id: 'merchant', label: 'Merchant' },
  { id: 'rider', label: 'Rider' },
];

export default function App() {
  const [initial] = useState<PersistedState>(() => loadInitialState());
  const [activeSystem, setActiveSystem] = useState<SystemApp>('customer');
  const [brandName, setBrandName] = useState<string>(initial.brandName);
  const [selectedZone, setSelectedZone] = useState<KarachiZone>(initial.selectedZone);
  const [savedAddresses, setSavedAddresses] = useState<SavedAddress[]>(initial.savedAddresses);
  const [activeAddressId, setActiveAddressId] = useState<string>(initial.activeAddressId);
  const [categories, setCategories] = useState<CategoryMeta[]>(initial.categories);
  const [collections, setCollections] = useState<FeaturedCollection[]>(
    initial.collections || INITIAL_COLLECTIONS
  );
  const [shops, setShops] = useState<Shop[]>(initial.shops);
  const [products, setProducts] = useState<Product[]>(initial.products);
  const [orders, setOrders] = useState<Order[]>(initial.orders);
  const [promoCodes, setPromoCodes] = useState<PromoCode[]>(initial.promoCodes);
  const [supportTickets, setSupportTickets] = useState<SupportTicket[]>(initial.supportTickets);
  const [refunds, setRefunds] = useState<RefundRecord[]>(initial.refunds || INITIAL_REFUNDS);
  const [profile, setProfile] = useState<CustomerProfile>(initial.profile || INITIAL_PROFILE);
  const [walletBuckets, setWalletBuckets] = useState<WalletBuckets>(
    initial.walletBuckets || INITIAL_WALLET_BUCKETS
  );
  const [paymentMethods, setPaymentMethods] = useState<SavedPaymentMethod[]>(
    initial.paymentMethods || INITIAL_PAYMENT_METHODS
  );
  const [familyMembers, setFamilyMembers] = useState<FamilyMember[]>(
    initial.familyMembers || INITIAL_FAMILY_MEMBERS
  );
  const [referrals, setReferrals] = useState<ReferralRecord[]>(
    initial.referrals || INITIAL_REFERRALS
  );
  const [notifPrefs, setNotifPrefs] = useState<NotificationPreferences>(
    initial.notifPrefs || INITIAL_NOTIFICATION_PREFS
  );
  const [sessions, setSessions] = useState<AccountSession[]>(
    initial.sessions || INITIAL_SESSIONS
  );
  const [cart, setCart] = useState<CartItem[]>([]);
  const [walletBalancePkr, setWalletBalancePkr] = useState<number>(initial.walletBalancePkr);
  const [walletTxns, setWalletTxns] = useState<WalletTransaction[]>(initial.walletTxns);
  const [hasDroprPlus, setHasDroprPlus] = useState<boolean>(initial.hasDroprPlus);
  const [wishlistIds, setWishlistIds] = useState<string[]>(initial.wishlistIds);
  const [favouriteShopIds, setFavouriteShopIds] = useState<string[]>(initial.favouriteShopIds);
  const [priceDropWatchIds, setPriceDropWatchIds] = useState<string[]>(
    initial.priceDropWatchIds || []
  );
  const [riderEarningsPkr, setRiderEarningsPkr] = useState<number>(initial.riderEarningsPkr);
  const [orderingModel, setOrderingModel] = useState<OrderingModel>(initial.orderingModel);
  const [fleetStrategy, setFleetStrategy] = useState<FleetStrategy>(initial.fleetStrategy);
  const [activeShopId, setActiveShopId] = useState<string>(
    initial.activeShopId || initial.shops[0]?.id || 'shop_naheed'
  );
  const [sellerPayouts, setSellerPayouts] = useState<SellerPayoutRecord[]>(
    initial.sellerPayouts || []
  );
  const [myStoreProductIds, setMyStoreProductIds] = useState<string[]>(
    initial.myStoreProductIds || []
  );
  const [activeLocation, setActiveLocation] = useState<ActiveLocationState | null>(
    initial.activeLocation || null
  );
  const [isDetectingLocation, setIsDetectingLocation] = useState(false);
  const [isContinuousGps, setIsContinuousGps] = useState(false);
  const [locationError, setLocationError] = useState<string | null>(null);
  const [permissionsPromptDismissed, setPermissionsPromptDismissed] = useState<boolean>(() => {
    try {
      return localStorage.getItem('nearfix_permissions_prompt_dismissed') === 'true';
    } catch {
      return false;
    }
  });
  const [notificationPermission, setNotificationPermission] = useState<
    NotificationPermission | 'unsupported'
  >(() => {
    if (typeof window === 'undefined' || !('Notification' in window)) return 'unsupported';
    return window.Notification.permission;
  });

  const [isCartOpen, setIsCartOpen] = useState(false);
  const [isWalletOpen, setIsWalletOpen] = useState(false);
  const [headerSettingsOpen, setHeaderSettingsOpen] = useState(false);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [authModalTab, setAuthModalTab] = useState<'signin' | 'signup'>('signin');
  const [authModalRole, setAuthModalRole] = useState<'buyer' | 'seller'>('buyer');
  const [authModalError, setAuthModalError] = useState<string | null>(null);
  const [storeCloneToast, setStoreCloneToast] = useState<string | null>(null);
  const [isInitialLoading, setIsInitialLoading] = useState(true);
  const [globalLoadingMessage, setGlobalLoadingMessage] = useState<string | null>(null);
  const [notifications, setNotifications] = useState<AppNotification[]>(INITIAL_NOTIFICATIONS);
  const [recentlyViewedIds, setRecentlyViewedIds] = useState<string[]>([
    'prod_mangoes',
    'prod_biryani',
    'prod_panadol',
  ]);

  // Firebase Auth & Real-Time Firestore Sync State
  const [authUser, setAuthUser] = useState<User | null>(null);
  const [isAuthBusy, setIsAuthBusy] = useState(false);
  const [authBannerError, setAuthBannerError] = useState<string | null>(null);
  const [isOffline, setIsOffline] = useState<boolean>(
    typeof navigator !== 'undefined' ? !navigator.onLine : false
  );
  const [syncedCustomerOrders, setSyncedCustomerOrders] = useState<Order[]>([]);
  const [syncedRiderOrders, setSyncedRiderOrders] = useState<Order[]>([]);
  const [syncedMerchantOrders, setSyncedMerchantOrders] = useState<Order[]>([]);
  const [syncedDispatchOrders, setSyncedDispatchOrders] = useState<Order[]>([]);
  const [liveSyncedShops, setLiveSyncedShops] = useState<Shop[]>([]);
  const [liveSyncedProducts, setLiveSyncedProducts] = useState<Product[]>([]);
  const [syncedWalletBalancePkr, setSyncedWalletBalancePkr] = useState<number | null>(null);
  const [syncedWalletBuckets, setSyncedWalletBuckets] = useState<WalletBuckets | null>(null);
  const [syncedWalletTxns, setSyncedWalletTxns] = useState<WalletTransaction[] | null>(null);
  const [riderOnline, setRiderOnline] = useState(true);
  const [settingsSignal, setSettingsSignal] = useState(0);
  const [customerNavSignal, setCustomerNavSignal] = useState<{
    tab: CustomerTab;
    orderId?: string;
    plusMode?: 'anything' | 'flex';
    accountPanel?: AccountPanelId;
    openSettings?: boolean;
    seq: number;
  } | null>(null);
  const [merchantNavSignal, setMerchantNavSignal] = useState<{
    tab?: MerchantTab;
    focusAddFromMarket?: boolean;
    seq: number;
  } | null>(null);

  // Google Maps Case A Quota Exceeded Banner State
  const [mapsQuotaExceeded, setMapsQuotaExceeded] = useState(false);
  const [quotaBannerDismissed, setQuotaBannerDismissed] = useState(false);
  const gpsWatchRef = useRef<number | null>(null);

  useEffect(() => {
    const onQuotaExceeded = () => setMapsQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', onQuotaExceeded);
    return () => window.removeEventListener('gmp-quota-exceeded', onQuotaExceeded);
  }, []);

  useEffect(() => {
    const handleOnline = () => setIsOffline(false);
    const handleOffline = () => setIsOffline(true);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    void testFirestoreConnection().then((res) => {
      if (res.offline) setIsOffline(true);
    });
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  useEffect(() => {
    const unsub = subscribeAuthUser((user) => {
      setAuthUser(user);
      if (!user) {
        setSyncedCustomerOrders([]);
        setSyncedRiderOrders([]);
        setSyncedMerchantOrders([]);
        setSyncedDispatchOrders([]);
        setSyncedWalletBalancePkr(null);
        setSyncedWalletBuckets(null);
        setSyncedWalletTxns(null);
      }
    });
    return () => unsub();
  }, []);

  useEffect(() => {
    if (!authUser) return;
    const role =
      activeSystem === 'rider' ? 'rider' : activeSystem === 'merchant' ? 'merchant' : 'customer';
    void syncUserProfile(authUser, role, profile.phone, {
      selectedZone,
      liveAreaLabel: activeLocation?.label ?? null,
      liveDetail: activeLocation?.detail ?? null,
      liveLat: activeLocation?.lat ?? null,
      liveLng: activeLocation?.lng ?? null,
    });
  }, [authUser, activeSystem, profile.phone, selectedZone, activeLocation]);

  useEffect(() => {
    const unsubShops = subscribeLiveShops(setLiveSyncedShops);
    const unsubProds = subscribeLiveProducts(setLiveSyncedProducts);
    return () => {
      unsubShops();
      unsubProds();
    };
  }, []);

  useEffect(() => {
    if (!authUser) return;
    void ensureUserWalletInitialized(authUser, walletBuckets, riderEarningsPkr);
    const unsubCust = subscribeCustomerOrders(authUser.uid, setSyncedCustomerOrders);
    const unsubRider = subscribeRiderOrders(authUser.uid, setSyncedRiderOrders);
    const unsubMerch = subscribeMerchantOrders(authUser.uid, setSyncedMerchantOrders);
    const unsubDispatch = subscribeAvailableDispatchOrders(setSyncedDispatchOrders);
    const unsubUserProfile = subscribeUserProfile(authUser.uid, (data) => {
      if (!data) return;
      if (typeof data.liveLat === 'number' && typeof data.liveLng === 'number') {
        setActiveLocation((prev) =>
          prev || {
            mode: 'live',
            label: data.liveAreaLabel || data.selectedZone || selectedZone,
            detail: data.liveDetail || 'Synced Live GPS Coordinates',
            lat: data.liveLat || undefined,
            lng: data.liveLng || undefined,
          }
        );
      }
    });
    const unsubWallet = subscribeUserWallet(
      authUser.uid,
      (wState) => {
        if (!wState) return;
        setSyncedWalletBuckets(wState.buckets);
        setSyncedWalletBalancePkr(wState.totalBalancePkr);
        setRiderEarningsPkr(wState.riderEarningsPkr);
      },
      (txns) => {
        setSyncedWalletTxns(txns);
      }
    );
    return () => {
      unsubCust();
      unsubRider();
      unsubMerch();
      unsubDispatch();
      unsubUserProfile();
      unsubWallet();
    };
  }, [authUser]);

  const effectiveWalletBuckets =
    authUser && syncedWalletBuckets ? syncedWalletBuckets : walletBuckets;
  const effectiveWalletBalancePkr =
    authUser && syncedWalletBalancePkr !== null ? syncedWalletBalancePkr : walletBalancePkr;
  const effectiveWalletTxns =
    authUser && syncedWalletTxns !== null ? syncedWalletTxns : walletTxns;

  const mergedShops = useMemo(() => {
    const map: Record<string, Shop> = {};
    shops.forEach((s) => {
      map[s.id] = s;
    });
    liveSyncedShops.forEach((s) => {
      map[s.id] = s;
    });
    return Object.values(map);
  }, [shops, liveSyncedShops]);

  const mergedProducts = useMemo(() => {
    const map: Record<string, Product> = {};
    products.forEach((p) => {
      map[p.id] = p;
    });
    liveSyncedProducts.forEach((p) => {
      map[p.id] = p;
    });
    return Object.values(map);
  }, [products, liveSyncedProducts]);

  const mergedOrders = useMemo(() => {
    const syncedMap: Record<string, Order> = {};
    [
      ...syncedCustomerOrders,
      ...syncedRiderOrders,
      ...syncedMerchantOrders,
      ...syncedDispatchOrders,
    ].forEach((o) => {
      syncedMap[o.id] = o;
    });
    const syncedList = Object.values(syncedMap).sort(
      (a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0)
    );
    const localNonDup = orders.filter((o) => !syncedMap[o.id]);
    return [...syncedList, ...localNonDup];
  }, [
    syncedCustomerOrders,
    syncedRiderOrders,
    syncedMerchantOrders,
    syncedDispatchOrders,
    orders,
  ]);

  const activeRiderName = authUser?.displayName || 'Bilal Ahmed';
  const activeRiderOrderIds = useMemo(
    () =>
      mergedOrders
        .filter((o) => {
          if (o.status === 'delivered' || o.status === 'cancelled') return false;
          if (o.isSynced) {
            return Boolean(authUser) && o.riderUid === authUser?.uid;
          }
          return o.riderName === 'Bilal Ahmed' || o.riderName === activeRiderName;
        })
        .map((o) => o.id),
    [mergedOrders, authUser, activeRiderName]
  );

  const activeSyncedRiderOrderIds = useMemo(
    () =>
      mergedOrders
        .filter(
          (o) =>
            o.isSynced &&
            o.status !== 'delivered' &&
            o.status !== 'cancelled' &&
            Boolean(authUser) &&
            o.riderUid === authUser?.uid
        )
        .map((o) => o.id),
    [mergedOrders, authUser]
  );

  const gpsState = useRiderGpsTracker({
    enabled: riderOnline && !isOffline,
    riderUid: authUser?.uid || null,
    activeOrderIds: activeRiderOrderIds,
    syncedOrderIds: activeSyncedRiderOrderIds,
  });

  const localTrackingSnapshot: LiveTrackingSnapshot | null = useMemo(() => {
    if (gpsState.status === 'active' && gpsState.coords) {
      return {
        riderUid: authUser?.uid || 'local_rider',
        active: true,
        gpsStatus: 'active',
        lat: gpsState.coords.lat,
        lng: gpsState.coords.lng,
        accuracy: gpsState.coords.accuracy,
        heading: gpsState.coords.heading,
        speed: gpsState.coords.speed,
        updatedAtMs: gpsState.lastFixAtMs || Date.now(),
      };
    }
    if (
      gpsState.status === 'permission_denied' ||
      gpsState.status === 'unavailable' ||
      gpsState.status === 'timeout'
    ) {
      return {
        riderUid: authUser?.uid || 'local_rider',
        active: false,
        gpsStatus: gpsState.status,
        lat: null,
        lng: null,
        accuracy: null,
        heading: null,
        speed: null,
        updatedAtMs: Date.now(),
      };
    }
    return null;
  }, [authUser, gpsState]);

  const applyDetectedCoordinates = useCallback(
    (lat: number, lng: number, accuracy?: number | null) => {
      let nearestZone: KarachiZone = selectedZone;
      let minDist = Number.POSITIVE_INFINITY;
      (Object.keys(ZONE_COORDS) as KarachiZone[]).forEach((z) => {
        const d = haversineMeters({ lat, lng }, ZONE_COORDS[z]);
        if (d < minDist) {
          minDist = d;
          nearestZone = z;
        }
      });
      setSelectedZone(nearestZone);
      const nextLoc: ActiveLocationState = {
        mode: 'live',
        label: nearestZone,
        detail: `${lat.toFixed(4)}, ${lng.toFixed(4)}${accuracy ? ` (±${Math.round(accuracy)}m)` : ''}`,
        lat,
        lng,
        accuracy: accuracy ?? null,
        continuous: isContinuousGps,
        updatedAt: 'Just now',
      };
      setActiveLocation(nextLoc);
      setProfile((prev) => ({ ...prev, locationPermission: true }));
      setLocationError(null);
    },
    [selectedZone, isContinuousGps]
  );

  const handleDetectLiveLocation = useCallback(async () => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setLocationError('GPS geolocation is not supported on this device/browser.');
      return;
    }
    setIsDetectingLocation(true);
    setLocationError(null);
    await new Promise<void>((resolve) => {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          applyDetectedCoordinates(
            pos.coords.latitude,
            pos.coords.longitude,
            pos.coords.accuracy
          );
          setIsDetectingLocation(false);
          resolve();
        },
        (err) => {
          setLocationError(
            err.code === 1
              ? 'Location permission denied. Enable GPS access in browser settings or pick a custom pin.'
              : 'Unable to lock live GPS coordinates right now.'
          );
          setIsDetectingLocation(false);
          resolve();
        },
        { enableHighAccuracy: true, timeout: 9000, maximumAge: 15000 }
      );
    });
  }, [applyDetectedCoordinates]);

  useEffect(() => {
    if (!isContinuousGps || typeof navigator === 'undefined' || !navigator.geolocation) {
      if (gpsWatchRef.current !== null && typeof navigator !== 'undefined' && navigator.geolocation) {
        navigator.geolocation.clearWatch(gpsWatchRef.current);
        gpsWatchRef.current = null;
      }
      return;
    }
    gpsWatchRef.current = navigator.geolocation.watchPosition(
      (pos) => {
        applyDetectedCoordinates(
          pos.coords.latitude,
          pos.coords.longitude,
          pos.coords.accuracy
        );
      },
      () => {},
      { enableHighAccuracy: true, maximumAge: 10000 }
    );
    return () => {
      if (gpsWatchRef.current !== null && navigator.geolocation) {
        navigator.geolocation.clearWatch(gpsWatchRef.current);
        gpsWatchRef.current = null;
      }
    };
  }, [isContinuousGps, applyDetectedCoordinates]);

  const handleSetCustomLocation = (label: string, detail?: string) => {
    const cleanLabel = label.trim() || selectedZone;
    setActiveLocation({
      mode: 'custom',
      label: cleanLabel,
      detail: detail?.trim() || 'Custom Drop-off Pin',
      updatedAt: 'Just now',
    });
    setLocationError(null);
  };

  const handleRequestLivePermissions = async () => {
    await handleDetectLiveLocation();
    if (typeof window !== 'undefined' && 'Notification' in window) {
      try {
        const perm = await window.Notification.requestPermission();
        setNotificationPermission(perm);
      } catch {
        // Ignore notification API restrictions
      }
    }
    setPermissionsPromptDismissed(true);
    try {
      localStorage.setItem('nearfix_permissions_prompt_dismissed', 'true');
    } catch {
      // Ignore storage failures
    }
  };

  const showToastMessage = (msg: string) => {
    setStoreCloneToast(msg);
    window.setTimeout(() => {
      setStoreCloneToast((curr) => (curr === msg ? null : curr));
    }, 3200);
  };

  const openAuthModal = (
    tab: 'signin' | 'signup' = 'signin',
    role: 'buyer' | 'seller' = 'buyer'
  ) => {
    setAuthModalTab(tab);
    setAuthModalRole(role);
    setAuthModalError(null);
    setIsAuthModalOpen(true);
  };

  const handleSignInGoogle = async (
    accountRole: 'buyer' | 'seller' = activeSystem === 'merchant' ? 'seller' : 'buyer',
    sellerSetup?: Omit<SellerSignupInput, 'email' | 'password'>
  ) => {
    if (isAuthBusy) return;
    setIsAuthBusy(true);
    setAuthBannerError(null);
    setAuthModalError(null);
    try {
      const user = await signInWithGoogleAccount();
      if (accountRole === 'seller') {
        const targetShopName = sellerSetup?.shopName?.trim();
        if (targetShopName) {
          const shopId = `shop_${Date.now()}`;
          const newShop: Shop = {
            id: shopId,
            ownerUid: user.uid,
            isSynced: true,
            name: targetShopName,
            category: sellerSetup?.category || 'groceries',
            zone: sellerSetup?.zone || selectedZone,
            phone: sellerSetup?.phone || profile.phone,
            ownerName: sellerSetup?.ownerName || user.displayName || 'Partner Merchant',
            etaMinutes: 25,
            minOrderPkr: 300,
            deliveryFeePkr: 99,
            openingHours: '9:00 AM - 11:00 PM',
            isOpen: true,
            approved: true,
            rating: 5.0,
            reviewCount: 1,
            plan: 'growth',
            commissionRate: 0.1,
            supportsOwnDelivery: false,
            featured: false,
            cnicVerified: true,
          };
          setShops((prev) => [newShop, ...prev]);
          setActiveShopId(shopId);
          await createSyncedShop(newShop, user.uid).catch(() => {});
        }
        await syncUserProfile(user, 'merchant', sellerSetup?.phone || profile.phone);
        setActiveSystem('merchant');
      } else {
        await syncUserProfile(user, 'customer', profile.phone);
        setProfile((prev) => ({
          ...prev,
          name: user.displayName || prev.name,
          email: user.email || prev.email,
          avatarUrl: user.photoURL || prev.avatarUrl,
          verified: true,
        }));
        setActiveSystem('customer');
      }
      setIsAuthModalOpen(false);
      showToastMessage(
        `Signed in as ${user.displayName || user.email || 'NearFix User'} (${
          accountRole === 'seller' ? 'Seller Portal' : 'Buyer Mode'
        }).`
      );
    } catch (err) {
      const msg = formatFirebaseAuthError(err);
      setAuthBannerError(msg);
      setAuthModalError(msg);
    } finally {
      setIsAuthBusy(false);
    }
  };

  const handleSignInEmail = async (
    email: string,
    password: string,
    accountRole: 'buyer' | 'seller'
  ) => {
    if (isAuthBusy) return;
    setIsAuthBusy(true);
    setAuthModalError(null);
    setAuthBannerError(null);
    try {
      const user = await signInWithEmailPassword(email, password);
      const role = accountRole === 'seller' ? 'merchant' : 'customer';
      await syncUserProfile(user, role, profile.phone);
      setProfile((prev) => ({
        ...prev,
        name: user.displayName || prev.name,
        email: user.email || email,
        verified: true,
      }));
      setActiveSystem(accountRole === 'seller' ? 'merchant' : 'customer');
      setIsAuthModalOpen(false);
      showToastMessage(
        `Welcome back! Switched to ${accountRole === 'seller' ? 'Seller Portal' : 'Buyer Mode'}.`
      );
    } catch (err) {
      setAuthModalError(formatFirebaseAuthError(err));
    } finally {
      setIsAuthBusy(false);
    }
  };

  const handleSignUpBuyer = async (payload: BuyerSignupInput) => {
    if (isAuthBusy) return;
    setIsAuthBusy(true);
    setAuthModalError(null);
    setAuthBannerError(null);
    try {
      const user = await signUpWithEmailPassword(payload.email, payload.password, payload.name);
      await syncUserProfile(user, 'customer', payload.phone, { selectedZone: payload.zone });
      setProfile((prev) => ({
        ...prev,
        name: payload.name,
        phone: payload.phone,
        email: payload.email,
        verified: true,
      }));
      setSelectedZone(payload.zone);
      setActiveSystem('customer');
      setIsAuthModalOpen(false);
      showToastMessage(`Buyer account created for ${payload.name}.`);
    } catch (err) {
      setAuthModalError(formatFirebaseAuthError(err));
    } finally {
      setIsAuthBusy(false);
    }
  };

  const handleSignUpSeller = async (payload: SellerSignupInput) => {
    if (isAuthBusy) return;
    setIsAuthBusy(true);
    setAuthModalError(null);
    setAuthBannerError(null);
    try {
      const user = await signUpWithEmailPassword(
        payload.email,
        payload.password,
        payload.ownerName
      );
      await syncUserProfile(user, 'merchant', payload.phone, { selectedZone: payload.zone });
      const shopId = `shop_${Date.now()}`;
      const newShop: Shop = {
        id: shopId,
        ownerUid: user.uid,
        isSynced: true,
        name: payload.shopName,
        category: payload.category,
        zone: payload.zone,
        phone: payload.phone,
        ownerName: payload.ownerName,
        etaMinutes: 25,
        minOrderPkr: 300,
        deliveryFeePkr: 99,
        openingHours: '9:00 AM - 11:00 PM',
        isOpen: true,
        approved: true,
        rating: 5.0,
        reviewCount: 1,
        plan: 'growth',
        commissionRate: 0.1,
        supportsOwnDelivery: false,
        featured: false,
        cnicVerified: true,
      };
      setShops((prev) => [newShop, ...prev]);
      setActiveShopId(shopId);
      await createSyncedShop(newShop, user.uid).catch(() => {});
      setProfile((prev) => ({
        ...prev,
        name: payload.ownerName,
        phone: payload.phone,
        email: payload.email,
        verified: true,
      }));
      setSelectedZone(payload.zone);
      setActiveSystem('merchant');
      setIsAuthModalOpen(false);
      showToastMessage(`Seller store "${payload.shopName}" opened!`);
    } catch (err) {
      setAuthModalError(formatFirebaseAuthError(err));
    } finally {
      setIsAuthBusy(false);
    }
  };

  const handleForgotPassword = async (email: string) => {
    try {
      await sendResetPasswordEmail(email);
    } catch (err) {
      const msg = formatFirebaseAuthError(err);
      setAuthModalError(msg);
      throw new Error(msg);
    }
  };

  const handleSignOutGoogle = async () => {
    if (isAuthBusy) return;
    setIsAuthBusy(true);
    try {
      await signOutAccount();
      showToastMessage('Signed out of cloud sync.');
    } finally {
      setIsAuthBusy(false);
    }
  };

  useEffect(() => {
    const timer = window.setTimeout(() => setIsInitialLoading(false), 480);
    return () => window.clearTimeout(timer);
  }, []);

  const triggerBriefSkeletonLoad = (durationMs = 360) => {
    setIsInitialLoading(true);
    window.setTimeout(() => setIsInitialLoading(false), durationMs);
  };

  const handleSwitchSystem = (sys: SystemApp) => {
    if (sys === activeSystem) return;
    setActiveSystem(sys);
    triggerBriefSkeletonLoad(320);
  };

  const runWithGlobalLoading = async (
    message: string,
    fn: () => void | Promise<void>,
    delayMs = 420
  ): Promise<void> => {
    setGlobalLoadingMessage(message);
    try {
      await new Promise<void>((resolve) => window.setTimeout(resolve, delayMs));
      await fn();
    } finally {
      setGlobalLoadingMessage(null);
    }
  };

  useEffect(() => {
    document.documentElement.classList.toggle('dark', profile.appearance === 'dark');
  }, [profile.appearance]);

  useEffect(() => {
    try {
      const payload: PersistedState = {
        brandName,
        selectedZone,
        savedAddresses,
        activeAddressId,
        categories,
        collections,
        shops,
        products,
        orders,
        promoCodes,
        supportTickets,
        refunds,
        profile,
        walletBuckets,
        paymentMethods,
        familyMembers,
        referrals,
        notifPrefs,
        sessions,
        walletBalancePkr,
        walletTxns,
        hasDroprPlus,
        wishlistIds,
        favouriteShopIds,
        priceDropWatchIds,
        riderEarningsPkr,
        orderingModel,
        fleetStrategy,
        activeShopId,
        sellerPayouts,
        myStoreProductIds,
        activeLocation,
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Ignore storage quota errors
    }
  }, [
    brandName,
    selectedZone,
    savedAddresses,
    activeAddressId,
    categories,
    collections,
    shops,
    products,
    orders,
    promoCodes,
    supportTickets,
    refunds,
    profile,
    walletBuckets,
    paymentMethods,
    familyMembers,
    referrals,
    notifPrefs,
    sessions,
    walletBalancePkr,
    walletTxns,
    hasDroprPlus,
    wishlistIds,
    favouriteShopIds,
    priceDropWatchIds,
    riderEarningsPkr,
    orderingModel,
    fleetStrategy,
    activeShopId,
    sellerPayouts,
    myStoreProductIds,
    activeLocation,
  ]);

  const handleUpdateCart = (product: Product, delta: number, variation?: string) => {
    setCart((prev) => {
      const targetVar = variation ?? product.variations?.[0];
      const existing = prev.find(
        (i) => i.product.id === product.id && i.selectedVariation === targetVar
      );
      if (!existing && delta > 0) {
        return [...prev, { product, selectedVariation: targetVar, quantity: delta }];
      }
      if (!existing) return prev;
      const nextQty = existing.quantity + delta;
      if (nextQty <= 0) {
        return prev.filter(
          (i) => !(i.product.id === product.id && i.selectedVariation === targetVar)
        );
      }
      return prev.map((i) =>
        i.product.id === product.id && i.selectedVariation === targetVar
          ? { ...i, quantity: nextQty }
          : i
      );
    });
  };

  const handleUpdateCartById = (
    productId: string,
    variation: string | undefined,
    delta: number
  ) => {
    const product = products.find((p) => p.id === productId);
    if (product) handleUpdateCart(product, delta, variation);
  };

  const handleBuyNow = (product: Product, quantity: number, variation?: string) => {
    handleUpdateCart(product, quantity, variation);
    setIsCartOpen(true);
  };

  // Multi-shop cart splits into separate merchant orders sharing a checkoutGroupId
  const handlePlaceMarketplaceOrder = async (payload: {
    street: string;
    speed: DeliverySpeed;
    scheduledSlot?: string;
    paymentMethod: PaymentMethod;
    promoCode?: string;
    discountPkr: number;
    contactless: boolean;
    instructions: string;
    pricingMode: PricingMode;
    vehicleType: FlexVehicleType;
    offeredDeliveryFeePkr?: number;
  }): Promise<void> => {
    if (cart.length === 0) return;

    const isFlex = payload.pricingMode === 'flex';
    const flexFee = Math.max(50, Math.round(payload.offeredDeliveryFeePkr || 150));

    await runWithGlobalLoading(
      isFlex ? 'Broadcasting Flex delivery offer to nearby riders...' : `Placing your ${brandName} order...`,
      async () => {
        const groupedByShop = cart.reduce<Record<string, CartItem[]>>((acc, item) => {
          const sId = item.product.shopId;
          if (!acc[sId]) acc[sId] = [];
          acc[sId].push(item);
          return acc;
        }, {});

        const shopIds = Object.keys(groupedByShop);
        const checkoutGroupId =
          shopIds.length > 1 ? `CHK-${Math.floor(100 + Math.random() * 899)}` : undefined;
        const newOrders: Order[] = [];
        let grandTotalPkr = 0;

        shopIds.forEach((shopId, index) => {
          const shop = shops.find((s) => s.id === shopId);
          const shopItems = groupedByShop[shopId];
          const subtotalPkr = shopItems.reduce(
            (sum, i) => sum + (i.product.discountPricePkr ?? i.product.pricePkr) * i.quantity,
            0
          );
          const deliveryFeePkr = isFlex
            ? index === 0
              ? flexFee
              : 0
            : hasDroprPlus && payload.speed !== 'express'
            ? 0
            : shop?.deliveryFeePkr || 99;
          const expressFeePkr = !isFlex && payload.speed === 'express' && index === 0 ? 150 : 0;
          const serviceFeePkr = index === 0 ? 25 : 0;
          const appliedDiscount = index === 0 ? payload.discountPkr : 0;
          const commissionPkr = Math.round(subtotalPkr * (shop?.commissionRate || 0.1));
          const totalPkr = Math.max(
            0,
            subtotalPkr + deliveryFeePkr + expressFeePkr + serviceFeePkr - appliedDiscount
          );
          grandTotalPkr += totalPkr;

          const orderId = `NFX-${Math.floor(5100 + Math.random() * 4899)}`;
          newOrders.push({
            id: orderId,
            checkoutGroupId,
            type: 'marketplace',
            pricingMode: payload.pricingMode,
            vehicleType: payload.vehicleType,
            offeredDeliveryFeePkr: isFlex ? (index === 0 ? flexFee : 0) : undefined,
            customerUid: authUser?.uid,
            customerName: authUser?.displayName || profile.name,
            customerAddress: selectedZone,
            customerStreet: payload.street,
            shopId,
            shopName: shop?.name || 'Partner Shop',
            items: shopItems.map(({ product, selectedVariation, quantity }) => ({
              productId: product.id,
              name: product.name,
              shopId,
              shopName: shop?.name || 'Partner Shop',
              quantity,
              unitPricePkr: product.discountPricePkr ?? product.pricePkr,
              variation: selectedVariation,
            })),
            subtotalPkr,
            deliveryFeePkr,
            expressFeePkr,
            serviceFeePkr,
            discountPkr: appliedDiscount,
            promoCodeUsed: index === 0 ? payload.promoCode : undefined,
            commissionPkr,
            totalPkr,
            deliverySpeed: payload.speed,
            scheduledSlot: payload.scheduledSlot,
            contactless: payload.contactless,
            deliveryInstructions: payload.instructions,
            fleetMode: fleetStrategy === 'merchant_only' && !isFlex ? 'shop_own' : 'nearfix_fleet',
            paymentMethod: payload.paymentMethod,
            status: 'placed',
            estimatedArrivalLabel: isFlex ? 'Receiving rider offers' : undefined,
            deliveryOtp: String(Math.floor(1000 + Math.random() * 9000)),
            createdAt: 'Just now',
            createdAtMs: Date.now(),
            riderProgress: 10,
            isSynced: Boolean(authUser),
          });
        });

        if (authUser) {
          try {
            await Promise.all(newOrders.map((o) => createSyncedOrder(o, authUser)));
          } catch (err) {
            setAuthBannerError(
              err instanceof Error ? err.message : 'Could not sync new order to cloud.'
            );
          }
        } else {
          setOrders((prev) => [...newOrders, ...prev]);
        }

        if (payload.paymentMethod === 'wallet') {
          setWalletBalancePkr((b) => Math.max(0, b - grandTotalPkr));
          setWalletBuckets((wb) => deductWalletBuckets(wb, grandTotalPkr));
          setWalletTxns((prev) => [
            {
              id: `TXN-${Date.now().toString().slice(-4)}`,
              label: checkoutGroupId
                ? `Multi-Shop Checkout (${checkoutGroupId})`
                : `Order #${newOrders[0].id} Checkout`,
              amountPkr: grandTotalPkr,
              type: 'debit',
              date: 'Just now',
            },
            ...prev,
          ]);
        }

        setNotifications((prev) => [
          {
            id: `NOTIF-ORD-${Date.now()}`,
            title: isFlex
              ? `Flex Offer Live (#${newOrders[0].id})`
              : `Order #${newOrders[0].id} Placed`,
            body: isFlex
              ? `Your PKR ${flexFee.toLocaleString()} delivery offer is live for nearby riders in ${selectedZone}.`
              : `${newOrders.length > 1 ? `${newOrders.length} split shop orders` : newOrders[0].shopName} confirmed for ${selectedZone}.`,
            time: 'Just now',
            unread: true,
          },
          ...prev,
        ]);
        setCart([]);
      }
    );
  };

  const handleSubmitAnythingRequest = async (
    payload: AnythingRequestPayload
  ): Promise<void> => {
    await runWithGlobalLoading('Submitting Anything Request...', async () => {
      const expressFeePkr = payload.speed === 'express' ? 150 : 0;
      const deliveryFeePkr = 150;
      const serviceFeePkr = 35;
      const newOrderId = `NFX-${Math.floor(5100 + Math.random() * 4899)}`;
      const newOrder: Order = {
        id: newOrderId,
        type: 'anything_request',
        customerUid: authUser?.uid,
        customerName: authUser?.displayName || profile.name,
        customerAddress: payload.zone,
        customerStreet: payload.street,
        items: [],
        requestMethod: payload.requestMethod,
        customFulfillmentMode: payload.customFulfillmentMode,
        productName: payload.productName,
        brandPreference: payload.brandPreference,
        colourSize: payload.colourSize,
        anythingPrompt: payload.prompt,
        anythingPickupHint: payload.pickupHint,
        anythingQuantity: payload.quantity,
        allowAlternative: payload.allowAlternative,
        hasPhotoAttachment: payload.hasPhoto,
        photoPreviewUrl: payload.photoPreviewUrl,
        voiceNoteDuration: payload.voiceNoteDuration,
        budgetCapPkr: payload.budgetCapPkr,
        deliveryInstructions: payload.deliveryInstructions,
        customStage:
          payload.customFulfillmentMode === 'buy_for_me'
            ? 'Searching for Product'
            : 'Submitted',
        expiresInMinutes: 15,
        chatMessages: [
          {
            id: `MSG-${Date.now()}`,
            sender: 'support',
            text: `${brandName} Concierge: Your request for "${payload.productName}" is live across nearby ${payload.zone} stores.`,
            time: 'Just now',
          },
        ],
        subtotalPkr: 0,
        deliveryFeePkr,
        expressFeePkr,
        serviceFeePkr,
        discountPkr: 0,
        commissionPkr: Math.round(payload.budgetCapPkr * 0.08),
        totalPkr: deliveryFeePkr + expressFeePkr + serviceFeePkr,
        deliverySpeed: payload.speed,
        scheduledSlot: payload.scheduledSlot,
        fleetMode: 'nearfix_fleet',
        paymentMethod: 'cod',
        status: 'placed',
        deliveryOtp: String(Math.floor(1000 + Math.random() * 9000)),
        createdAt: 'Just now',
        createdAtMs: Date.now(),
        orderTimestamp: 'Today, Just now',
        estimatedArrivalLabel:
          payload.speed === 'express' ? '25–35 mins' : '45–60 mins',
        riderProgress: 10,
        isSynced: Boolean(authUser),
      };

      if (authUser) {
        try {
          await createSyncedOrder(newOrder, authUser);
        } catch (err) {
          setAuthBannerError(
            err instanceof Error ? err.message : 'Could not sync custom request to cloud.'
          );
        }
      } else {
        setOrders((prev) => [newOrder, ...prev]);
      }

      setNotifications((prev) => [
        {
          id: `NOTIF-CR-${Date.now()}`,
          title: 'Custom Request Submitted',
          body: `#${newOrderId}: Searching nearby shops for ${payload.productName}.`,
          time: 'Just now',
          unread: true,
        },
        ...prev,
      ]);
    });
  };

  const handleSendCustomQuote = (
    orderId: string,
    shopId: string,
    shopName: string,
    quotedPricePkr: number,
    note: string
  ) => {
    setOrders((prev) =>
      prev.map((o) => {
        if (o.id !== orderId) return o;
        const delivery = 120;
        const service = 35;
        const shopObj = shops.find((s) => s.id === shopId);
        const newQuote: CustomQuote = {
          shopId,
          shopName,
          quotedPricePkr,
          etaMinutes: shopObj?.etaMinutes || 35,
          note,
        };
        const existingQuotes = o.quotes || (o.quote ? [o.quote] : []);
        const updatedQuotes = [
          ...existingQuotes.filter((q) => q.shopId !== shopId),
          newQuote,
        ];
        return {
          ...o,
          shopId,
          shopName,
          quote: newQuote,
          quotes: updatedQuotes,
          customStage: 'Waiting for Approval',
          subtotalPkr: quotedPricePkr,
          deliveryFeePkr: delivery,
          serviceFeePkr: service,
          commissionPkr: Math.round(quotedPricePkr * 0.1),
          totalPkr: quotedPricePkr + delivery + service + o.expressFeePkr,
          status: 'quote_received',
        };
      })
    );
  };

  const handleApproveQuote = async (
    orderId: string,
    selectedQuote: CustomQuote,
    paymentMethod: PaymentMethod
  ): Promise<void> => {
    const target = orders.find((o) => o.id === orderId);
    if (!target) return;

    await runWithGlobalLoading(`Confirming quote with ${selectedQuote.shopName}...`, () => {
      const totalPkr =
        selectedQuote.quotedPricePkr +
        target.deliveryFeePkr +
        target.serviceFeePkr +
        target.expressFeePkr;

      if (paymentMethod === 'wallet') {
        setWalletBalancePkr((b) => Math.max(0, b - totalPkr));
        setWalletBuckets((wb) => deductWalletBuckets(wb, totalPkr));
        setWalletTxns((prev) => [
          {
            id: `TXN-${Date.now().toString().slice(-4)}`,
            label: `Custom Order #${target.id} (${selectedQuote.shopName})`,
            amountPkr: totalPkr,
            type: 'debit',
            date: 'Just now',
          },
          ...prev,
        ]);
      }

      setOrders((prev) =>
        prev.map((o) =>
          o.id === orderId
            ? {
                ...o,
                shopId: selectedQuote.shopId,
                shopName: selectedQuote.shopName,
                quote: selectedQuote,
                subtotalPkr: selectedQuote.quotedPricePkr,
                commissionPkr: Math.round(selectedQuote.quotedPricePkr * 0.1),
                totalPkr,
                paymentMethod,
                customStage: 'Preparing',
                status: 'ready_for_pickup',
                riderProgress: 35,
              }
            : o
        )
      );
      setNotifications((prev) => [
        {
          id: `NOTIF-QA-${Date.now()}`,
          title: `Quote Approved (#${target.id})`,
          body: `${selectedQuote.shopName} is preparing your item for rider pickup.`,
          time: 'Just now',
          unread: true,
        },
        ...prev,
      ]);
    });
  };

  const handleNegotiateQuote = (
    orderId: string,
    shopId: string,
    counterOfferPkr: number
  ) => {
    setOrders((prev) =>
      prev.map((o) => {
        if (o.id !== orderId) return o;
        const list = o.quotes || (o.quote ? [o.quote] : []);
        const updatedQuotes = list.map((q) => {
          if (q.shopId !== shopId) return q;
          const autoAccept = counterOfferPkr >= Math.round(q.quotedPricePkr * 0.88);
          return {
            ...q,
            quotedPricePkr: autoAccept ? counterOfferPkr : q.quotedPricePkr,
            counterOfferPkr,
            counterStatus: (autoAccept ? 'accepted' : 'pending') as 'accepted' | 'pending',
          };
        });
        const primaryQuote = updatedQuotes[0] || o.quote;
        return {
          ...o,
          quotes: updatedQuotes,
          quote: primaryQuote,
        };
      })
    );
  };

  const handleToggleFavouriteRequest = (orderId: string) => {
    setOrders((prev) =>
      prev.map((o) =>
        o.id === orderId ? { ...o, isFavouriteRequest: !o.isFavouriteRequest } : o
      )
    );
  };

  const handleSendRequestChat = (
    orderId: string,
    target: 'merchant' | 'rider' | 'support',
    message: string
  ) => {
    const existing = mergedOrders.find((o) => o.id === orderId);
    if (
      existing?.isSynced &&
      authUser &&
      target === 'rider' &&
      (existing.customerUid === authUser.uid || existing.riderUid === authUser.uid)
    ) {
      const role =
        existing.riderUid === authUser.uid && activeSystem === 'rider' ? 'rider' : 'customer';
      void sendSyncedOrderMessage(existing, authUser, role, message).catch((err) => {
        setAuthBannerError(err instanceof Error ? err.message : 'Unable to send synced message.');
      });
      return;
    }

    setOrders((prev) =>
      prev.map((o) => {
        if (o.id !== orderId) return o;
        const replyText =
          target === 'merchant'
            ? `${o.shopName || 'Shopkeeper'}: Received! Confirming item packing & dispatch for #${o.id}.`
            : target === 'rider'
            ? `${o.riderName || 'Rider'}: Got your note! On route to ${o.customerStreet}.`
            : `${brandName} Support: Thanks! Our team is assisting with order #${o.id}.`;
        const nextMsgs = [
          ...(o.chatMessages || []),
          {
            id: `MSG-${Date.now()}`,
            sender: 'customer' as const,
            text: message,
            time: 'Just now',
          },
          {
            id: `MSG-R-${Date.now() + 1}`,
            sender: target,
            text: replyText,
            time: 'Just now',
          },
        ];
        return { ...o, chatMessages: nextMsgs };
      })
    );
  };

  const handleHeaderSendMessage = async (
    order: Order,
    target: 'merchant' | 'rider' | 'support',
    text: string
  ) => {
    if (
      order.isSynced &&
      authUser &&
      target === 'rider' &&
      (order.customerUid === authUser.uid || order.riderUid === authUser.uid)
    ) {
      const role =
        order.riderUid === authUser.uid && activeSystem === 'rider' ? 'rider' : 'customer';
      await sendSyncedOrderMessage(order, authUser, role, text);
      return;
    }
    handleSendRequestChat(order.id, target, text);
  };

  const handleSendRiderChat = async (order: Order, text: string) => {
    if (order.isSynced && authUser && order.riderUid === authUser.uid) {
      await sendSyncedOrderMessage(order, authUser, 'rider', text);
      return;
    }
    setOrders((prev) =>
      prev.map((o) =>
        o.id === order.id
          ? {
              ...o,
              chatMessages: [
                ...(o.chatMessages || []),
                {
                  id: `MSG-RD-${Date.now()}`,
                  sender: 'rider' as const,
                  senderName: o.riderName || activeRiderName,
                  text,
                  time: 'Just now',
                },
              ],
            }
          : o
      )
    );
  };

  const handleCancelOrder = (orderId: string, reason?: string) => {
    const target = mergedOrders.find((o) => o.id === orderId);
    if (!target || target.status === 'cancelled') return;

    if (target.isSynced && authUser) {
      void cancelSyncedOrder(orderId).catch((err) => {
        setAuthBannerError(err instanceof Error ? err.message : 'Unable to cancel synced order.');
      });
    }

    const isPrepaid = target.paymentMethod !== 'cod';
    const nextRefundStatus =
      target.paymentMethod === 'wallet' ? ('completed' as const) : ('processing' as const);

    if (target.paymentMethod === 'wallet') {
      setWalletBalancePkr((b) => b + target.totalPkr);
      setWalletBuckets((wb) => ({
        ...wb,
        refundCreditPkr: wb.refundCreditPkr + target.totalPkr,
      }));
      setWalletTxns((prev) => [
        {
          id: `TXN-${Date.now().toString().slice(-4)}`,
          label: `Refund · Cancelled Order #${target.id}`,
          amountPkr: target.totalPkr,
          type: 'credit',
          date: 'Just now',
        },
        ...prev,
      ]);
    }

    if (isPrepaid && target.totalPkr > 0) {
      setRefunds((prev) => [
        {
          id: `REF-${Math.floor(910 + Math.random() * 89)}`,
          orderId: target.id,
          shopName: target.shopName || `${brandName} Concierge`,
          amountPkr: target.totalPkr,
          method:
            target.paymentMethod === 'wallet'
              ? `${brandName} Wallet`
              : target.paymentMethod.toUpperCase(),
          transactionId: `RFD-TXN-${Math.floor(10000 + Math.random() * 89999)}`,
          reason: reason || 'Customer cancelled order before dispatch',
          status: nextRefundStatus,
          createdAt: 'Just now',
        },
        ...prev,
      ]);
    }

    setOrders((prev) =>
      prev.map((o) =>
        o.id === orderId
          ? {
              ...o,
              status: 'cancelled',
              customStage: 'Cancelled',
              cancellationReason: reason || 'Customer cancelled prior to pickup',
              cancelledBy: 'customer',
              refundEligible: isPrepaid,
              refundStatus: isPrepaid ? nextRefundStatus : undefined,
            }
          : o
      )
    );
  };

  const handleCancelPartialItem = (orderId: string, productId: string) => {
    const target = orders.find((o) => o.id === orderId);
    if (!target || target.items.length <= 1) return;
    const removed = target.items.find((i) => i.productId === productId);
    if (!removed) return;

    const removedAmount = removed.unitPricePkr * removed.quantity;
    const nextItems = target.items.filter((i) => i.productId !== productId);
    const nextSubtotal = nextItems.reduce((sum, i) => sum + i.unitPricePkr * i.quantity, 0);
    const shopObj = shops.find((s) => s.id === target.shopId);
    const nextCommission = Math.round(nextSubtotal * (shopObj?.commissionRate || 0.1));
    const nextTotal = Math.max(
      0,
      nextSubtotal +
        target.deliveryFeePkr +
        target.expressFeePkr +
        target.serviceFeePkr -
        target.discountPkr
    );

    if (target.paymentMethod === 'wallet') {
      setWalletBalancePkr((b) => b + removedAmount);
      setWalletBuckets((wb) => ({
        ...wb,
        refundCreditPkr: wb.refundCreditPkr + removedAmount,
      }));
      setWalletTxns((prev) => [
        {
          id: `TXN-${Date.now().toString().slice(-4)}`,
          label: `Partial Item Refund · ${removed.name} (#${target.id})`,
          amountPkr: removedAmount,
          type: 'credit',
          date: 'Just now',
        },
        ...prev,
      ]);
    }

    if (target.paymentMethod !== 'cod') {
      setRefunds((prev) => [
        {
          id: `REF-${Math.floor(910 + Math.random() * 89)}`,
          orderId: target.id,
          shopName: target.shopName || 'Partner Shop',
          amountPkr: removedAmount,
          method:
            target.paymentMethod === 'wallet'
              ? `${brandName} Wallet`
              : target.paymentMethod.toUpperCase(),
          transactionId: `RFD-TXN-${Math.floor(10000 + Math.random() * 89999)}`,
          reason: `Partial cancellation: ${removed.name}`,
          status: target.paymentMethod === 'wallet' ? 'completed' : 'processing',
          createdAt: 'Just now',
        },
        ...prev,
      ]);
    }

    setOrders((prev) =>
      prev.map((o) =>
        o.id === orderId
          ? {
              ...o,
              items: nextItems,
              subtotalPkr: nextSubtotal,
              commissionPkr: nextCommission,
              totalPkr: nextTotal,
            }
          : o
      )
    );
  };

  const handleToggleRecurringOrder = (
    orderId: string,
    interval: 'Weekly' | 'Bi-Weekly' | 'Monthly'
  ) => {
    setOrders((prev) =>
      prev.map((o) =>
        o.id === orderId
          ? {
              ...o,
              isRecurring: !o.isRecurring,
              recurringInterval: !o.isRecurring ? interval : undefined,
            }
          : o
      )
    );
  };

  const handleRequestRefund = (order: Order, amountPkr: number, reason: string) => {
    const newRefund: RefundRecord = {
      id: `REF-${Math.floor(910 + Math.random() * 89)}`,
      orderId: order.id,
      shopName: order.shopName || `${brandName} Concierge`,
      amountPkr,
      method:
        order.paymentMethod === 'cod'
          ? `${brandName} Wallet Credit`
          : order.paymentMethod === 'wallet'
          ? `${brandName} Wallet`
          : order.paymentMethod.toUpperCase(),
      transactionId: `RFD-TXN-${Math.floor(10000 + Math.random() * 89999)}`,
      reason,
      status: 'processing',
      createdAt: 'Just now',
    };
    setRefunds((prev) => [newRefund, ...prev]);
    setNotifications((prev) => [
      {
        id: `NOTIF-RF-${Date.now()}`,
        title: `Refund Requested (#${newRefund.id})`,
        body: `PKR ${amountPkr.toLocaleString()} refund for order #${order.id} is now processing.`,
        time: 'Just now',
        unread: true,
      },
      ...prev,
    ]);
  };

  const handleReorder = (order: Order) => {
    order.items.forEach((item) => {
      const prod = products.find((p) => p.id === item.productId);
      if (prod) handleUpdateCart(prod, item.quantity, item.variation);
    });
    setIsCartOpen(true);
  };

  const handleTopUpWallet = async (
    amountPkr: number,
    methodLabel = 'JazzCash / Raast',
    referenceNote?: string
  ): Promise<WalletActionResult> => {
    const cleanAmt = Math.round(amountPkr);
    if (!Number.isFinite(cleanAmt) || cleanAmt < 100 || cleanAmt > 250000) {
      return {
        ok: false,
        error: 'Enter a valid deposit amount between PKR 100 and PKR 250,000.',
      };
    }

    const referenceId = `DEP-${Math.floor(100000 + Math.random() * 899999)}`;
    const txnId = `TXN-${Date.now().toString().slice(-5)}`;
    const label = referenceNote
      ? `Deposit via ${methodLabel} (${referenceNote})`
      : `Deposit via ${methodLabel}`;

    if (authUser && !isOffline) {
      try {
        const res = await executeSyncedWalletMutation(
          authUser,
          effectiveWalletBuckets,
          riderEarningsPkr,
          {
            kind: 'deposit',
            amountPkr: cleanAmt,
            methodLabel,
            label,
            referenceId,
            initialStatus: 'completed',
          }
        );
        setWalletBuckets(res.buckets);
        setWalletBalancePkr(res.totalBalancePkr);
        return { ok: true, referenceId, status: 'completed' };
      } catch (err) {
        return {
          ok: false,
          error: err instanceof Error ? err.message : 'Unable to process cloud wallet deposit.',
        };
      }
    }

    setWalletBalancePkr((b) => b + cleanAmt);
    setWalletBuckets((wb) => ({ ...wb, withdrawablePkr: wb.withdrawablePkr + cleanAmt }));
    setWalletTxns((prev) => [
      {
        id: txnId,
        label,
        amountPkr: cleanAmt,
        type: 'credit',
        date: 'Just now',
        method: methodLabel,
        referenceId,
        category: 'deposit',
        status: 'completed',
        createdAtMs: Date.now(),
      },
      ...prev,
    ]);
    setNotifications((prev) => [
      {
        id: `NOTIF-DEP-${Date.now()}`,
        title: `Wallet Credited · PKR ${cleanAmt.toLocaleString()}`,
        body: `Added via ${methodLabel} (Ref: ${referenceId}).`,
        time: 'Just now',
        unread: true,
      },
      ...prev,
    ]);
    return { ok: true, referenceId, status: 'completed' };
  };

  const handleWithdrawWallet = async (
    amountPkr: number,
    destination: string
  ): Promise<WalletActionResult> => {
    const cleanAmt = Math.round(amountPkr);
    const cleanDest = destination.trim();
    const avail = effectiveWalletBuckets.withdrawablePkr;
    if (!Number.isFinite(cleanAmt) || cleanAmt < 100) {
      return { ok: false, error: 'Minimum withdrawal is PKR 100.' };
    }
    if (cleanAmt > avail) {
      return {
        ok: false,
        error: `Insufficient withdrawable balance (Available: PKR ${avail.toLocaleString()}).`,
      };
    }
    if (!cleanDest) {
      return { ok: false, error: 'Enter a valid JazzCash / Easypaisa or IBAN destination.' };
    }

    const referenceId = `WDR-${Math.floor(100000 + Math.random() * 899999)}`;
    const txnId = `TXN-${Date.now().toString().slice(-5)}`;
    const methodLabel = cleanDest.toLowerCase().includes('easypaisa')
      ? 'Easypaisa'
      : cleanDest.toLowerCase().includes('iban') || cleanDest.toLowerCase().includes('raast')
      ? 'Bank Raast'
      : 'JazzCash';

    if (authUser && !isOffline) {
      try {
        const res = await executeSyncedWalletMutation(
          authUser,
          effectiveWalletBuckets,
          riderEarningsPkr,
          {
            kind: 'withdrawal',
            amountPkr: cleanAmt,
            methodLabel,
            destination: cleanDest,
            label: `Withdrawal to ${cleanDest}`,
            referenceId,
            initialStatus: 'processing',
          }
        );
        setWalletBuckets(res.buckets);
        setWalletBalancePkr(res.totalBalancePkr);
        window.setTimeout(() => {
          void completeSyncedWalletTransaction(authUser.uid, res.txnId).catch(() => {});
        }, 1200);
        return { ok: true, referenceId, status: 'processing' };
      } catch (err) {
        return {
          ok: false,
          error: err instanceof Error ? err.message : 'Withdrawal could not be processed.',
        };
      }
    }

    setWalletBuckets((wb) => ({
      ...wb,
      withdrawablePkr: Math.max(0, wb.withdrawablePkr - cleanAmt),
    }));
    setWalletBalancePkr((b) => Math.max(0, b - cleanAmt));
    setWalletTxns((prev) => [
      {
        id: txnId,
        label: `Withdrawal to ${cleanDest}`,
        amountPkr: cleanAmt,
        type: 'debit',
        date: 'Just now',
        method: methodLabel,
        destination: cleanDest,
        referenceId,
        category: 'withdrawal',
        status: 'processing',
        createdAtMs: Date.now(),
      },
      ...prev,
    ]);
    window.setTimeout(() => {
      setWalletTxns((prev) =>
        prev.map((t) => (t.id === txnId ? { ...t, status: 'completed' as const } : t))
      );
    }, 1200);
    setNotifications((prev) => [
      {
        id: `NOTIF-WDR-${Date.now()}`,
        title: `Withdrawal Initiated · PKR ${cleanAmt.toLocaleString()}`,
        body: `Instant payout to ${cleanDest} (Ref: ${referenceId}).`,
        time: 'Just now',
        unread: true,
      },
      ...prev,
    ]);
    return { ok: true, referenceId, status: 'processing' };
  };

  const handleRedeemPoints = (points: number) => {
    if (profile.rewardPoints < points) return;
    setProfile((prev) => ({ ...prev, rewardPoints: prev.rewardPoints - points }));
    setWalletBuckets((wb) => ({ ...wb, cashbackPkr: wb.cashbackPkr + points }));
    setWalletBalancePkr((b) => b + points);
    setWalletTxns((prev) => [
      {
        id: `TXN-${Date.now().toString().slice(-4)}`,
        label: `Redeemed ${points} Reward Points`,
        amountPkr: points,
        type: 'credit',
        date: 'Just now',
        category: 'cashback',
        status: 'completed',
      },
      ...prev,
    ]);
  };

  const handleSubmitReview = (
    orderId: string,
    shopRating: number,
    riderRating: number,
    comment: string
  ) => {
    const target = mergedOrders.find((o) => o.id === orderId);
    if (target?.isSynced && authUser) {
      const uid = authUser.uid;
      void import('./firebase').then(({ submitSyncedOrderReview }) =>
        submitSyncedOrderReview(orderId, uid, shopRating, riderRating, comment).catch(() => {})
      );
    }
    setOrders((prev) =>
      prev.map((o) =>
        o.id === orderId
          ? { ...o, rating: shopRating, riderRating, reviewComment: comment }
          : o
      )
    );
    if (target?.shopId) {
      setShops((prev) =>
        prev.map((s) => {
          if (s.id !== target.shopId) return s;
          const nextCount = s.reviewCount + 1;
          const nextRating = Number(
            ((s.rating * s.reviewCount + shopRating) / nextCount).toFixed(1)
          );
          return { ...s, reviewCount: nextCount, rating: nextRating };
        })
      );
    }
  };

  const handleRegisterShop = (shopData: Omit<Shop, 'id' | 'rating' | 'reviewCount'>): string => {
    const newId = `shop_${Date.now()}`;
    const newShop: Shop = {
      ...shopData,
      id: newId,
      ownerUid: authUser?.uid,
      isSynced: Boolean(authUser),
      rating: 5.0,
      reviewCount: 1,
    };
    setShops((prev) => [newShop, ...prev]);
    setActiveShopId(newId);
    if (authUser && !isOffline) {
      void createSyncedShop(newShop, authUser.uid).catch(() => {});
    }
    return newId;
  };

  const handleUpdateShopSettings = (
    shopId: string,
    patch: Partial<
      Pick<
        Shop,
        | 'openingHours'
        | 'deliveryFeePkr'
        | 'minOrderPkr'
        | 'supportsOwnDelivery'
        | 'tagline'
        | 'address'
        | 'phone'
        | 'ownerName'
        | 'offeringType'
        | 'payoutMethod'
        | 'payoutAccount'
        | 'businessNtn'
      >
    >
  ) => {
    setShops((prev) => prev.map((s) => (s.id === shopId ? { ...s, ...patch } : s)));
    if (authUser && !isOffline) {
      void updateSyncedShop(shopId, patch).catch(() => {});
    }
  };

  const handleAddProduct = (prodData: Omit<Product, 'id'>) => {
    const newProd: Product = {
      ...prodData,
      id: `prod_${Date.now()}`,
      ownerUid: authUser?.uid,
      isSynced: Boolean(authUser),
    };
    setProducts((prev) => [newProd, ...prev]);
    if (authUser && !isOffline) {
      void createSyncedProduct(newProd, authUser.uid).catch(() => {});
    }
  };

  const handleUpdateProduct = (productId: string, patch: Partial<Product>) => {
    setProducts((prev) => prev.map((p) => (p.id === productId ? { ...p, ...patch } : p)));
    if (authUser && !isOffline) {
      void updateSyncedProduct(productId, patch).catch(() => {});
    }
  };

  const handleRemoveProduct = (productId: string) => {
    setProducts((prev) => prev.filter((p) => p.id !== productId));
    if (authUser && !isOffline) {
      void updateSyncedProduct(productId, { isPublic: false }).catch(() => {});
    }
  };

  const handleToggleAddToStore = (product: Product, targetShopId?: string) => {
    const shopId = targetShopId || activeShopId || mergedShops[0]?.id;
    const targetShop = mergedShops.find((s) => s.id === shopId);
    if (!shopId || !targetShop) return;

    const alreadyAdded = myStoreProductIds.includes(product.id);
    if (alreadyAdded) {
      setMyStoreProductIds((prev) => prev.filter((id) => id !== product.id));
      setProducts((prev) =>
        prev.filter((p) => !(p.shopId === shopId && p.sourceProductId === product.id))
      );
      showToastMessage(`Removed ${product.name} from ${targetShop.name}`);
      return;
    }

    const cloned: Product = {
      ...product,
      id: `prod_store_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
      shopId,
      ownerUid: authUser?.uid,
      sourceProductId: product.id,
      sourceShopId: product.shopId,
      sourceShopName: mergedShops.find((s) => s.id === product.shopId)?.name,
    };
    setMyStoreProductIds((prev) => [...prev, product.id]);
    setProducts((prev) => [cloned, ...prev]);
    if (authUser && !isOffline) {
      void createSyncedProduct(cloned, authUser.uid).catch(() => {});
    }
    showToastMessage(`Added ${product.name} to ${targetShop.name}`);
  };

  const handleWithdrawSellerEarnings = (
    shop: Shop,
    amountPkr: number,
    method: 'jazzcash' | 'easypaisa' | 'bank_transfer',
    destination: string
  ) => {
    const cleanAmt = Math.max(100, Math.round(amountPkr));
    const payout: SellerPayoutRecord = {
      id: `PAY-${Date.now().toString().slice(-4)}`,
      shopId: shop.id,
      shopName: shop.name,
      amountPkr: cleanAmt,
      method,
      destination,
      referenceId: `SP-${Math.floor(100000 + Math.random() * 899999)}`,
      status: 'completed',
      createdAt: 'Just now',
    };
    setSellerPayouts((prev) => [payout, ...prev]);
    setShops((prev) =>
      prev.map((s) =>
        s.id === shop.id ? { ...s, withdrawnPkr: (s.withdrawnPkr || 0) + cleanAmt } : s
      )
    );
    showToastMessage(`Payout of PKR ${cleanAmt.toLocaleString()} sent to ${destination}`);
  };

  const handleAdvanceMerchantOrder = (
    orderId: string,
    nextStatus: Order['status'],
    fleetMode?: DeliveryFleetMode
  ) => {
    const existing = mergedOrders.find((o) => o.id === orderId);
    const nextProgress =
      nextStatus === 'accepted'
        ? 22
        : nextStatus === 'ready_for_pickup'
        ? 38
        : nextStatus === 'picked_up'
        ? 65
        : nextStatus === 'delivered'
        ? 100
        : existing?.riderProgress || 15;

    if (existing?.isSynced && authUser) {
      void updateSyncedOrderStatus(orderId, nextStatus, nextProgress).catch((err) => {
        setAuthBannerError(err instanceof Error ? err.message : 'Unable to update order.');
      });
    }

    setOrders((prev) =>
      prev.map((o) => {
        if (o.id !== orderId) return o;
        const nextStage =
          nextStatus === 'accepted'
            ? ('Preparing' as const)
            : nextStatus === 'picked_up'
            ? ('Picked Up' as const)
            : nextStatus === 'delivered'
            ? ('Delivered' as const)
            : o.customStage;
        return {
          ...o,
          status: nextStatus,
          customStage: nextStage,
          fleetMode: fleetMode || o.fleetMode,
          riderName: fleetMode === 'shop_own' ? 'Shop Direct Rider' : o.riderName,
          riderProgress: nextProgress,
        };
      })
    );
    if (existing) {
      if (nextStatus === 'delivered' && existing.status !== 'delivered') {
        const pts = Math.max(10, Math.floor(existing.totalPkr / 100) * 5);
        setProfile((p) => ({ ...p, rewardPoints: p.rewardPoints + pts }));
      }
      setNotifications((prev) => [
        {
          id: `NOTIF-M-${Date.now()}`,
          title: `Order #${orderId} ${nextStatus === 'delivered' ? 'Delivered' : 'Updated'}`,
          body:
            nextStatus === 'accepted'
              ? `${existing.shopName || 'Merchant'} accepted and started preparing your order.`
              : nextStatus === 'ready_for_pickup'
              ? `Order #${orderId} is packed and awaiting rider pickup.`
              : nextStatus === 'picked_up'
              ? `Order #${orderId} is on the way to ${existing.customerAddress}.`
              : `Order #${orderId} has been delivered!`,
          time: 'Just now',
          unread: true,
        },
        ...prev,
      ]);
    }
  };

  const handleClaimGig = async (orderId: string, riderName: string) => {
    const existing = mergedOrders.find((o) => o.id === orderId);
    if (existing?.isSynced) {
      if (!authUser) {
        setAuthBannerError('Sign in with Google to claim live synced orders.');
        return;
      }
      try {
        await claimSyncedOrder(orderId, authUser, '+92 321 9841203');
      } catch (err) {
        setAuthBannerError(err instanceof Error ? err.message : 'Unable to claim synced order.');
        return;
      }
    } else {
      setOrders((prev) =>
        prev.map((o) => {
          if (o.id !== orderId) return o;
          return {
            ...o,
            riderName,
            status: 'rider_assigned',
            customStage: 'Rider Assigned',
            riderProgress: 35,
          };
        })
      );
    }
    setNotifications((prev) => [
      {
        id: `NOTIF-RC-${Date.now()}`,
        title: `Rider Assigned (#${orderId})`,
        body: `${riderName} has accepted your delivery and is heading to pickup.`,
        time: 'Just now',
        unread: true,
      },
      ...prev,
    ]);
  };

  const handleUpdateRiderProgress = async (
    orderId: string,
    status: Order['status'],
    progress: number,
    actualSourcedPkr?: number
  ) => {
    const existing = mergedOrders.find((o) => o.id === orderId);
    if (existing?.isSynced) {
      if (!authUser || existing.riderUid !== authUser.uid) {
        setAuthBannerError('Only the assigned rider account may update this live order.');
        return;
      }
      try {
        if (status === 'delivered') {
          await completeOrderWithTrackingStop(orderId, authUser.uid);
        } else {
          const updatedSubtotal =
            actualSourcedPkr !== undefined ? actualSourcedPkr : existing.subtotalPkr;
          const updatedTotal =
            actualSourcedPkr !== undefined
              ? actualSourcedPkr +
                existing.deliveryFeePkr +
                existing.expressFeePkr +
                existing.serviceFeePkr
              : existing.totalPkr;
          await updateSyncedOrderStatus(orderId, status, progress, {
            actualSourcedPkr,
            subtotalPkr: updatedSubtotal,
            totalPkr: updatedTotal,
            estimatedArrivalLabel:
              status === 'arriving_soon'
                ? 'Arriving in 2–5 mins'
                : status === 'on_the_way'
                ? 'On the way to drop-off'
                : status === 'picked_up'
                ? 'Picked up from shop'
                : undefined,
          });
        }
      } catch (err) {
        setAuthBannerError(err instanceof Error ? err.message : 'Failed to sync rider status.');
        return;
      }
    }

    if (existing && status === 'delivered' && existing.status !== 'delivered') {
      setRiderEarningsPkr(
        (e) => e + existing.deliveryFeePkr + Math.round(existing.expressFeePkr * 0.7)
      );
      const finalTotal =
        actualSourcedPkr !== undefined
          ? actualSourcedPkr +
            existing.deliveryFeePkr +
            existing.expressFeePkr +
            existing.serviceFeePkr
          : existing.totalPkr;
      const pts = Math.max(10, Math.floor(finalTotal / 100) * 5);
      setProfile((p) => ({ ...p, rewardPoints: p.rewardPoints + pts }));
    }

    if (!existing?.isSynced) {
      setOrders((prev) =>
        prev.map((o) => {
          if (o.id !== orderId) return o;
          const updatedSubtotal = actualSourcedPkr !== undefined ? actualSourcedPkr : o.subtotalPkr;
          const updatedTotal =
            actualSourcedPkr !== undefined
              ? actualSourcedPkr + o.deliveryFeePkr + o.expressFeePkr + o.serviceFeePkr
              : o.totalPkr;

          const nextStage =
            status === 'picked_up'
              ? ('Picked Up' as const)
              : status === 'on_the_way'
              ? ('On the Way' as const)
              : status === 'arriving_soon'
              ? ('Arriving Soon' as const)
              : status === 'delivered'
              ? ('Delivered' as const)
              : o.customStage;

          return {
            ...o,
            status,
            customStage: nextStage,
            riderProgress: progress,
            actualSourcedPkr: actualSourcedPkr ?? o.actualSourcedPkr,
            subtotalPkr: updatedSubtotal,
            totalPkr: updatedTotal,
          };
        })
      );
    }

    if (existing && status === 'delivered' && existing.status !== 'delivered') {
      setNotifications((prev) => [
        {
          id: `NOTIF-RD-${Date.now()}`,
          title: `Delivered (#${orderId})`,
          body: `Your order has arrived at ${existing.customerStreet}. Enjoy & rate your experience!`,
          time: 'Just now',
          unread: true,
        },
        ...prev,
      ]);
    }
  };

  const handleWithdrawRiderEarnings = (amountPkr: number) => {
    setRiderEarningsPkr((e) => Math.max(0, e - amountPkr));
  };

  const handleSubmitFlexDelivery = async (payload: FlexDeliveryPayload): Promise<void> => {
    await runWithGlobalLoading('Broadcasting Flex request to nearby riders...', async () => {
      const offeredFeePkr = Math.max(50, Math.round(payload.offeredFeePkr));
      const serviceFeePkr = 20;
      const totalPkr = offeredFeePkr + serviceFeePkr;
      const newOrderId = `NFX-${Math.floor(5100 + Math.random() * 4899)}`;
      const fullPickup = `${payload.pickupAddress}, ${payload.pickupZone}`;

      const newOrder: Order = {
        id: newOrderId,
        type: payload.orderType,
        pricingMode: 'flex',
        vehicleType: payload.vehicleType,
        offeredDeliveryFeePkr: offeredFeePkr,
        flexOffers: [],
        distanceKm: payload.distanceKm,
        estimatedMins: payload.estimatedMins,
        customerUid: authUser?.uid,
        customerName: authUser?.displayName || profile.name,
        customerAddress: payload.dropoffZone,
        customerStreet: payload.dropoffStreet,
        dropoffLat: payload.dropoffLat,
        dropoffLng: payload.dropoffLng,
        pickupAddress: fullPickup,
        pickupLat: payload.pickupLat,
        pickupLng: payload.pickupLng,
        items: [],
        productName: payload.itemSummary,
        anythingPrompt: payload.itemSummary,
        anythingPickupHint: fullPickup,
        deliveryInstructions: payload.instructions,
        subtotalPkr: 0,
        deliveryFeePkr: offeredFeePkr,
        expressFeePkr: 0,
        serviceFeePkr,
        discountPkr: 0,
        commissionPkr: Math.round(offeredFeePkr * 0.1),
        totalPkr,
        deliverySpeed: 'standard',
        fleetMode: 'nearfix_fleet',
        paymentMethod: payload.paymentMethod,
        status: 'placed',
        customStage: 'Submitted',
        estimatedArrivalLabel: payload.estimatedMins
          ? `~${payload.estimatedMins} min route · Receiving rider offers`
          : 'Receiving rider offers',
        deliveryOtp: String(Math.floor(1000 + Math.random() * 9000)),
        createdAt: 'Just now',
        createdAtMs: Date.now(),
        riderProgress: 10,
        isSynced: Boolean(authUser),
      };

      if (authUser) {
        try {
          await createSyncedOrder(newOrder, authUser);
        } catch (err) {
          setAuthBannerError(
            err instanceof Error ? err.message : 'Could not sync Flex request to cloud.'
          );
        }
      } else {
        setOrders((prev) => [newOrder, ...prev]);
      }

      if (payload.paymentMethod === 'wallet') {
        setWalletBalancePkr((b) => Math.max(0, b - totalPkr));
        setWalletBuckets((wb) => deductWalletBuckets(wb, totalPkr));
        setWalletTxns((prev) => [
          {
            id: `TXN-${Date.now().toString().slice(-4)}`,
            label: `Flex Delivery Offer (#${newOrderId})`,
            amountPkr: totalPkr,
            type: 'debit',
            date: 'Just now',
          },
          ...prev,
        ]);
      }

      setNotifications((prev) => [
        {
          id: `NOTIF-FX-${Date.now()}`,
          title: `Flex Request Live (#${newOrderId})`,
          body: `Offer of PKR ${offeredFeePkr.toLocaleString()} sent to nearby ${payload.pickupZone} riders.`,
          time: 'Just now',
          unread: true,
        },
        ...prev,
      ]);
    });
  };

  const handleSubmitRiderFlexOffer = async (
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
  ): Promise<void> => {
    if (order.isSynced) {
      if (!authUser) {
        setAuthBannerError('Sign in with Google to send live rider offers.');
        return;
      }
      try {
        await submitSyncedRiderOffer(order, authUser, payload);
      } catch (err) {
        setAuthBannerError(err instanceof Error ? err.message : 'Could not submit rider offer.');
        return;
      }
    } else {
      const localRiderId = `rider_${payload.riderName.toLowerCase().replace(/[^a-z0-9]+/g, '_')}`;
      const nextOffer: RiderFlexOffer = {
        id: localRiderId,
        orderId: order.id,
        riderUid: localRiderId,
        riderName: payload.riderName,
        riderPhone: payload.riderPhone,
        riderRating: payload.riderRating,
        vehicleType: payload.vehicleType,
        vehiclePlate: payload.vehiclePlate,
        offeredFeePkr: Math.max(50, Math.round(payload.offeredFeePkr)),
        originalCustomerOfferPkr: order.offeredDeliveryFeePkr ?? order.deliveryFeePkr,
        etaMinutes: Math.max(1, Math.round(payload.etaMinutes)),
        note: payload.note,
        status: 'pending',
        createdAt: 'Just now',
        createdAtMs: Date.now(),
      };
      setOrders((prev) =>
        prev.map((o) => {
          if (o.id !== order.id) return o;
          const existing = o.flexOffers || [];
          const updated = [
            ...existing.filter((f) => f.id !== nextOffer.id),
            nextOffer,
          ].sort((a, b) => a.offeredFeePkr - b.offeredFeePkr);
          return { ...o, flexOffers: updated };
        })
      );
    }

    setNotifications((prev) => [
      {
        id: `NOTIF-BID-${Date.now()}`,
        title: `Rider Offer Received (#${order.id})`,
        body: `${payload.riderName} (${payload.riderRating.toFixed(1)}★) offered PKR ${payload.offeredFeePkr.toLocaleString()} · ETA ${payload.etaMinutes} min.`,
        time: 'Just now',
        unread: true,
      },
      ...prev,
    ]);
  };

  const handleSelectFlexOffer = async (order: Order, offer: RiderFlexOffer): Promise<void> => {
    await runWithGlobalLoading(`Confirming ${offer.riderName}...`, async () => {
      const nextTotal = Math.max(
        0,
        order.subtotalPkr + offer.offeredFeePkr + order.expressFeePkr + order.serviceFeePkr - order.discountPkr
      );
      const delta = nextTotal - order.totalPkr;

      if (order.isSynced && authUser) {
        try {
          await acceptSyncedRiderOffer(order, offer);
        } catch (err) {
          setAuthBannerError(err instanceof Error ? err.message : 'Unable to select rider offer.');
          return;
        }
      } else {
        setOrders((prev) =>
          prev.map((o) => {
            if (o.id !== order.id) return o;
            const nextOffers = (o.flexOffers || []).map((f) => ({
              ...f,
              status: f.id === offer.id ? ('accepted' as const) : ('declined' as const),
            }));
            return {
              ...o,
              riderName: offer.riderName,
              riderPhone: offer.riderPhone,
              riderRating: offer.riderRating,
              riderVehicle: offer.vehiclePlate,
              vehicleType: offer.vehicleType,
              deliveryFeePkr: offer.offeredFeePkr,
              totalPkr: nextTotal,
              status: 'rider_assigned',
              customStage: 'Rider Assigned',
              riderProgress: 35,
              estimatedArrivalLabel: `Rider arriving in ${offer.etaMinutes} mins`,
              flexOffers: nextOffers,
            };
          })
        );
      }

      if (order.paymentMethod === 'wallet' && delta !== 0) {
        if (delta > 0) {
          setWalletBalancePkr((b) => Math.max(0, b - delta));
          setWalletBuckets((wb) => deductWalletBuckets(wb, delta));
        } else {
          const refundDelta = Math.abs(delta);
          setWalletBalancePkr((b) => b + refundDelta);
          setWalletBuckets((wb) => ({ ...wb, refundCreditPkr: wb.refundCreditPkr + refundDelta }));
        }
        setWalletTxns((prev) => [
          {
            id: `TXN-${Date.now().toString().slice(-4)}`,
            label: `Flex Fare Adjustment (#${order.id})`,
            amountPkr: Math.abs(delta),
            type: delta > 0 ? 'debit' : 'credit',
            date: 'Just now',
          },
          ...prev,
        ]);
      }

      setNotifications((prev) => [
        {
          id: `NOTIF-SEL-${Date.now()}`,
          title: `Rider Assigned (#${order.id})`,
          body: `${offer.riderName} accepted for PKR ${offer.offeredFeePkr.toLocaleString()} (ETA ${offer.etaMinutes} min).`,
          time: 'Just now',
          unread: true,
        },
        ...prev,
      ]);
    });
  };

  const handleDeclineFlexOffer = async (order: Order, offer: RiderFlexOffer): Promise<void> => {
    if (order.isSynced && authUser) {
      try {
        await declineSyncedRiderOffer(order.id, offer.riderUid || offer.id);
      } catch (err) {
        setAuthBannerError(err instanceof Error ? err.message : 'Unable to decline rider offer.');
      }
      return;
    }

    setOrders((prev) =>
      prev.map((o) => {
        if (o.id !== order.id) return o;
        return {
          ...o,
          flexOffers: (o.flexOffers || []).map((f) =>
            f.id === offer.id ? { ...f, status: 'declined' as const } : f
          ),
        };
      })
    );
  };

  const handleRaiseFlexOffer = async (orderId: string, newFeePkr: number): Promise<void> => {
    const target = mergedOrders.find((o) => o.id === orderId);
    if (!target) return;
    const cleanFee = Math.max(50, Math.round(newFeePkr));
    const nextTotal = Math.max(
      0,
      target.subtotalPkr + cleanFee + target.expressFeePkr + target.serviceFeePkr - target.discountPkr
    );
    const delta = nextTotal - target.totalPkr;

    if (target.isSynced && authUser) {
      try {
        await raiseSyncedFlexOffer(target, cleanFee);
      } catch (err) {
        setAuthBannerError(err instanceof Error ? err.message : 'Unable to update offered fare.');
        return;
      }
    } else {
      setOrders((prev) =>
        prev.map((o) =>
          o.id === orderId
            ? {
                ...o,
                offeredDeliveryFeePkr: cleanFee,
                deliveryFeePkr: cleanFee,
                totalPkr: nextTotal,
              }
            : o
        )
      );
    }

    if (target.paymentMethod === 'wallet' && delta > 0) {
      setWalletBalancePkr((b) => Math.max(0, b - delta));
      setWalletBuckets((wb) => deductWalletBuckets(wb, delta));
      setWalletTxns((prev) => [
        {
          id: `TXN-${Date.now().toString().slice(-4)}`,
          label: `Increased Flex Offer (#${target.id})`,
          amountPkr: delta,
          type: 'debit',
          date: 'Just now',
        },
        ...prev,
      ]);
    }
  };

  const totalBagCount = cart.reduce((sum, i) => sum + i.quantity, 0);
  const activeSellerShop =
    mergedShops.find((s) => s.id === activeShopId) || mergedShops[0] || null;
  const userInitials = (authUser?.displayName || profile.name || 'AC')
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('');

  const appShell = (
    <div className="min-h-screen flex flex-col text-stone-900 dark:text-stone-100 transition-colors">
      {/* Sticky Google Maps Quota Exceeded Banner */}
      {mapsQuotaExceeded && !quotaBannerDismissed && (
        <div className="sticky top-0 z-50 bg-amber-50 dark:bg-amber-950 border-b border-amber-300 dark:border-amber-800 px-3 sm:px-5 py-2 text-xs text-amber-950 dark:text-amber-100 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 min-w-0">
            <AlertTriangle className="w-4 h-4 text-amber-700 dark:text-amber-300 shrink-0" />
            <p>
              Map requests temporarily exceeded quota. Please review your API key limits on the{' '}
              <a
                href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
                target="_blank"
                rel="noopener noreferrer"
                className="underline font-medium"
              >
                maps developer site
              </a>
              .
            </p>
          </div>
          <button
            type="button"
            onClick={() => setQuotaBannerDismissed(true)}
            aria-label="Dismiss quota warning"
            className="p-1 rounded-lg hover:bg-amber-200/60 dark:hover:bg-amber-900 shrink-0"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Clean Minimal Top Header (Deep Teal Brand + Sign In / Settings / Messages / Bag) */}
      <header className="sticky top-0 z-40 bg-[#dff5f1]/85 dark:bg-[#112322]/90 backdrop-blur-md border-b border-teal-950/[0.06] dark:border-white/10">
        <div className="max-w-7xl mx-auto px-3 sm:px-5 lg:px-6 h-13 flex items-center justify-between gap-2.5">
          <button
            type="button"
            onClick={() => handleSwitchSystem('customer')}
            className="inline-flex items-center gap-2 font-display text-lg sm:text-xl font-bold tracking-tight text-stone-950 dark:text-white whitespace-nowrap shrink-0 text-left"
          >
            <span className="w-2.5 h-2.5 rounded-full bg-[#0E766E] shrink-0" aria-hidden="true" />
            <span>{brandName}</span>
          </button>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {isOffline && (
              <span className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium rounded-lg bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800 whitespace-nowrap shrink-0">
                <WifiOff className="w-3 h-3" />
                <span className="hidden sm:inline">Offline</span>
              </span>
            )}

            <PWAInstallButton compact />

            {authUser ? (
              <button
                type="button"
                onClick={() => openAuthModal('signin', activeSystem === 'merchant' ? 'seller' : 'buyer')}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 min-h-[36px] rounded-full bg-white/90 dark:bg-[#191f20] border border-stone-200 dark:border-[#2a3738] text-xs font-semibold text-stone-800 dark:text-stone-100 hover:border-[#0E766E] transition-colors whitespace-nowrap shrink-0"
                title={authUser.email || 'Signed in'}
              >
                <span className="w-5 h-5 rounded-full bg-[#0E766E] text-white text-[10px] font-bold flex items-center justify-center">
                  {userInitials}
                </span>
                <span className="hidden sm:inline max-w-[100px] truncate">
                  {authUser.displayName || authUser.email?.split('@')[0] || 'Account'}
                </span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => openAuthModal('signin', activeSystem === 'merchant' ? 'seller' : 'buyer')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[36px] rounded-full bg-white/90 dark:bg-[#191f20] border border-stone-200 dark:border-[#2a3738] text-xs font-semibold text-stone-800 dark:text-stone-100 hover:border-[#0E766E] transition-colors whitespace-nowrap shrink-0"
              >
                <LogIn className="w-3.5 h-3.5 text-[#0E766E] dark:text-[#5eead4]" />
                <span>Sign In</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setHeaderSettingsOpen(true)}
              aria-label="Settings menu"
              aria-expanded={headerSettingsOpen}
              className={`w-9 h-9 rounded-full border flex items-center justify-center transition-colors shrink-0 ${
                headerSettingsOpen
                  ? 'bg-[#0E766E] text-white border-[#0E766E]'
                  : 'bg-white/90 dark:bg-[#191f20] text-stone-700 dark:text-stone-200 border-stone-200 dark:border-[#2a3738] hover:border-[#0E766E]'
              }`}
            >
              <Settings className="w-4 h-4" />
            </button>

            <HeaderMessagesBox
              brandName={brandName}
              orders={mergedOrders}
              authUser={authUser}
              onSendMessage={handleHeaderSendMessage}
              onOpenOrder={(orderId) => {
                setActiveSystem('customer');
                setCustomerNavSignal({ tab: 'orders', orderId, seq: Date.now() });
              }}
            />

            <button
              type="button"
              onClick={() => setIsCartOpen(true)}
              aria-label={`Shopping Bag (${totalBagCount})`}
              className="relative inline-flex items-center justify-center w-9 h-9 rounded-full text-white bg-[#0E766E] hover:bg-[#095c55] transition-colors shrink-0 shadow-xs"
            >
              <ShoppingBag className="w-4 h-4" />
              {totalBagCount > 0 && (
                <span className="absolute -top-1 -right-1 min-w-[17px] h-[17px] px-1 rounded-full bg-amber-400 text-stone-950 text-[10px] font-mono font-bold flex items-center justify-center tabular-nums">
                  {totalBagCount}
                </span>
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-3 sm:px-5 lg:px-6 pt-2 pb-16">
        {!permissionsPromptDismissed && !activeLocation && (
          <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 bg-white/90 dark:bg-[#191f20] border border-teal-900/10 dark:border-[#2a3738] rounded-2xl shadow-xs text-xs">
            <div className="flex items-center gap-2 min-w-0">
              <span className="w-2 h-2 rounded-full bg-[#0E766E] shrink-0" />
              <p className="text-stone-700 dark:text-stone-200 truncate">
                Enable live GPS &amp; instant order notifications for real-time delivery updates.
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                disabled={isDetectingLocation}
                onClick={() => void handleRequestLivePermissions()}
                className="px-3 py-1.5 rounded-full bg-[#0E766E] hover:bg-[#095c55] text-white font-semibold text-xs transition-colors"
              >
                {isDetectingLocation ? 'Detecting...' : 'Allow GPS & Alerts'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setPermissionsPromptDismissed(true);
                  try {
                    localStorage.setItem('nearfix_permissions_prompt_dismissed', 'true');
                  } catch {
                    // ignore
                  }
                }}
                aria-label="Dismiss real-time permissions prompt"
                className="p-1 text-stone-400 hover:text-stone-700 dark:hover:text-stone-200"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}

        {authBannerError && (
          <div className="mb-3 flex items-center justify-between gap-2 px-3.5 py-2 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/50 rounded-xl text-xs text-red-800 dark:text-red-200">
            <span>{authBannerError}</span>
            <button
              type="button"
              onClick={() => setAuthBannerError(null)}
              className="text-red-600 dark:text-red-300 hover:underline shrink-0"
            >
              Dismiss
            </button>
          </div>
        )}

        {activeSystem === 'customer' && (
          <CustomerWorkspace
            isLoading={isInitialLoading}
            brandName={brandName}
            selectedZone={selectedZone}
            onChangeZone={setSelectedZone}
            activeLocation={activeLocation}
            isDetectingLocation={isDetectingLocation}
            isContinuousGps={isContinuousGps}
            onToggleContinuousGps={() => setIsContinuousGps((v) => !v)}
            locationError={locationError}
            onDetectLiveLocation={handleDetectLiveLocation}
            onSetCustomLocation={handleSetCustomLocation}
            savedAddresses={savedAddresses}
            activeAddressId={activeAddressId}
            onSelectAddress={(addr) => {
              setActiveAddressId(addr.id);
              setSelectedZone(addr.zone);
            }}
            onAddAddress={(addr) => {
              const created: SavedAddress = { ...addr, id: `addr_${Date.now()}` };
              setSavedAddresses((prev) =>
                addr.isDefault
                  ? [...prev.map((a) => ({ ...a, isDefault: false })), created]
                  : [...prev, created]
              );
              setActiveAddressId(created.id);
              setSelectedZone(created.zone);
            }}
            onUpdateAddress={(updated) => {
              setSavedAddresses((prev) =>
                prev.map((a) =>
                  a.id === updated.id
                    ? updated
                    : updated.isDefault
                    ? { ...a, isDefault: false }
                    : a
                )
              );
              if (updated.isDefault) {
                setActiveAddressId(updated.id);
                setSelectedZone(updated.zone);
              }
            }}
            onDeleteAddress={(addrId) => {
              setSavedAddresses((prev) => {
                const next = prev.filter((a) => a.id !== addrId);
                if (activeAddressId === addrId && next[0]) {
                  setActiveAddressId(next[0].id);
                  setSelectedZone(next[0].zone);
                }
                return next;
              });
            }}
            profile={profile}
            onUpdateProfile={(patch) => setProfile((prev) => ({ ...prev, ...patch }))}
            walletBuckets={effectiveWalletBuckets}
            walletTxns={effectiveWalletTxns}
            onTopUpWallet={handleTopUpWallet}
            onWithdrawWallet={handleWithdrawWallet}
            onRedeemPoints={handleRedeemPoints}
            paymentMethods={paymentMethods}
            onSetDefaultPayment={(id) =>
              setPaymentMethods((prev) =>
                prev.map((pm) => ({ ...pm, isDefault: pm.id === id }))
              )
            }
            onAddPaymentMethod={(pm) =>
              setPaymentMethods((prev) => [...prev, { ...pm, id: `pm_${Date.now()}` }])
            }
            onDeletePaymentMethod={(id) =>
              setPaymentMethods((prev) => prev.filter((pm) => pm.id !== id))
            }
            promoCodes={promoCodes}
            referrals={referrals}
            onInviteFriend={(friendName) =>
              setReferrals((prev) => [
                {
                  id: `REF-FR-${Date.now().toString().slice(-3)}`,
                  friendName,
                  status: 'pending',
                  rewardPkr: 250,
                  date: 'Just now',
                },
                ...prev,
              ])
            }
            familyMembers={familyMembers}
            onAddFamilyMember={(member) =>
              setFamilyMembers((prev) => [...prev, { ...member, id: `fam_${Date.now()}` }])
            }
            onToggleFamilyMember={(id) =>
              setFamilyMembers((prev) =>
                prev.map((fm) => (fm.id === id ? { ...fm, active: !fm.active } : fm))
              )
            }
            notifPrefs={notifPrefs}
            onToggleNotifPref={(key) =>
              setNotifPrefs((prev) => ({ ...prev, [key]: !prev[key] }))
            }
            sessions={sessions}
            onRevokeSession={(id) =>
              setSessions((prev) => prev.filter((s) => s.id !== id))
            }
            onClearCache={() => setRecentlyViewedIds([])}
            categories={categories}
            collections={collections}
            shops={mergedShops}
            products={mergedProducts}
            cart={cart}
            onUpdateCart={handleUpdateCart}
            onBuyNow={handleBuyNow}
            orders={mergedOrders}
            refunds={refunds}
            walletBalancePkr={effectiveWalletBalancePkr}
            hasDroprPlus={hasDroprPlus}
            onToggleDroprPlus={() => setHasDroprPlus((v) => !v)}
            wishlistIds={wishlistIds}
            favouriteShopIds={favouriteShopIds}
            priceDropWatchIds={priceDropWatchIds}
            onToggleWishlist={(pid) =>
              setWishlistIds((prev) =>
                prev.includes(pid) ? prev.filter((id) => id !== pid) : [...prev, pid]
              )
            }
            onToggleFavouriteShop={(sid) =>
              setFavouriteShopIds((prev) =>
                prev.includes(sid) ? prev.filter((id) => id !== sid) : [...prev, sid]
              )
            }
            onTogglePriceDropWatch={(pid) => {
              const adding = !priceDropWatchIds.includes(pid);
              setPriceDropWatchIds((prev) =>
                prev.includes(pid) ? prev.filter((id) => id !== pid) : [...prev, pid]
              );
              if (adding) {
                const prod = mergedProducts.find((p) => p.id === pid);
                if (prod) {
                  setNotifications((prev) => [
                    {
                      id: `NOTIF-PD-${Date.now()}`,
                      title: 'Price Drop Alert Active',
                      body: `You will be notified immediately if ${prod.name} drops in price.`,
                      time: 'Just now',
                      unread: true,
                    },
                    ...prev,
                  ]);
                }
              }
            }}
            supportTickets={supportTickets}
            onSubmitTicket={(t) =>
              setSupportTickets((prev) => [
                {
                  ...t,
                  id: `SUP-${Math.floor(300 + Math.random() * 699)}`,
                  status: 'open',
                  createdAt: 'Just now',
                },
                ...prev,
              ])
            }
            onOpenWallet={() => setIsWalletOpen(true)}
            onOpenCart={() => setIsCartOpen(true)}
            notifications={notifications}
            onMarkNotificationsRead={() =>
              setNotifications((prev) => prev.map((n) => ({ ...n, unread: false })))
            }
            recentlyViewedIds={recentlyViewedIds}
            onTrackProductView={(pid) =>
              setRecentlyViewedIds((prev) => [pid, ...prev.filter((id) => id !== pid)].slice(0, 6))
            }
            onSubmitAnythingRequest={handleSubmitAnythingRequest}
            onApproveQuote={handleApproveQuote}
            onNegotiateQuote={handleNegotiateQuote}
            onToggleFavouriteRequest={handleToggleFavouriteRequest}
            onSendRequestChat={handleSendRequestChat}
            onCancelOrder={handleCancelOrder}
            onCancelPartialItem={handleCancelPartialItem}
            onToggleRecurringOrder={handleToggleRecurringOrder}
            onReorder={handleReorder}
            onSubmitReview={handleSubmitReview}
            onRequestRefund={handleRequestRefund}
            onSubmitFlexDelivery={handleSubmitFlexDelivery}
            onSelectFlexOffer={handleSelectFlexOffer}
            onDeclineFlexOffer={handleDeclineFlexOffer}
            onRaiseFlexOffer={handleRaiseFlexOffer}
            authUser={authUser}
            isAuthBusy={isAuthBusy}
            isOffline={isOffline}
            onSignInGoogle={() => void handleSignInGoogle('buyer')}
            onSignOutGoogle={handleSignOutGoogle}
            onOpenAuthModal={openAuthModal}
            localRiderTracking={localTrackingSnapshot}
            navSignal={customerNavSignal}
            settingsSignal={settingsSignal}
            onSwitchToMerchant={() => handleSwitchSystem('merchant')}
            sellerShops={mergedShops}
            activeSellerShopId={activeShopId}
            onSelectActiveSellerShopId={setActiveShopId}
            myStoreProductIds={myStoreProductIds}
            onToggleAddToStore={handleToggleAddToStore}
          />
        )}

        {activeSystem === 'merchant' && (
          <MerchantWorkspace
            isLoading={isInitialLoading}
            shops={mergedShops}
            activeShopId={activeShopId}
            onSelectShopId={setActiveShopId}
            categories={categories}
            products={mergedProducts}
            orders={mergedOrders}
            sellerPayouts={sellerPayouts}
            onRegisterShop={handleRegisterShop}
            onUpdateShopSettings={handleUpdateShopSettings}
            onToggleShopOpen={(sid) =>
              setShops((prev) =>
                prev.map((s) => (s.id === sid ? { ...s, isOpen: !s.isOpen } : s))
              )
            }
            onAddProduct={handleAddProduct}
            onUpdateProduct={handleUpdateProduct}
            onRemoveProduct={handleRemoveProduct}
            onToggleAddToStore={handleToggleAddToStore}
            myStoreProductIds={myStoreProductIds}
            onToggleStock={(pid) =>
              setProducts((prev) =>
                prev.map((p) => (p.id === pid ? { ...p, inStock: !p.inStock } : p))
              )
            }
            onAdvanceMerchantOrder={handleAdvanceMerchantOrder}
            onSendCustomQuote={handleSendCustomQuote}
            onWithdrawSellerEarnings={handleWithdrawSellerEarnings}
            onSwitchToBuyer={() => handleSwitchSystem('customer')}
            onBackToAccount={() => {
              setActiveSystem('customer');
              setCustomerNavSignal({ tab: 'account', seq: Date.now() });
            }}
            authUser={authUser}
            isOffline={isOffline}
            onSignInGoogle={() => void handleSignInGoogle('seller')}
            settingsSignal={settingsSignal}
            navSignal={merchantNavSignal}
          />
        )}

        {activeSystem === 'rider' && (
          <RiderWorkspace
            isLoading={isInitialLoading}
            orders={mergedOrders}
            riderEarningsPkr={riderEarningsPkr}
            authUser={authUser}
            onSignInGoogle={() => void handleSignInGoogle('buyer')}
            isOffline={isOffline}
            isOnline={riderOnline}
            onToggleOnline={() => setRiderOnline((v) => !v)}
            gpsState={gpsState}
            localTrackingSnapshot={localTrackingSnapshot}
            onClaimGig={handleClaimGig}
            onSubmitFlexOffer={handleSubmitRiderFlexOffer}
            onUpdateRiderProgress={handleUpdateRiderProgress}
            onSendRiderChat={handleSendRiderChat}
            onWithdrawRiderEarnings={handleWithdrawRiderEarnings}
            settingsSignal={settingsSignal}
          />
        )}
      </main>

      <CartDrawer
        isOpen={isCartOpen}
        onClose={() => setIsCartOpen(false)}
        items={cart}
        shops={mergedShops}
        selectedZone={selectedZone}
        savedAddresses={savedAddresses}
        activeAddressId={activeAddressId}
        onSelectAddress={(addr) => {
          setActiveAddressId(addr.id);
          setSelectedZone(addr.zone);
        }}
        walletBalancePkr={effectiveWalletBalancePkr}
        hasDroprPlus={hasDroprPlus}
        promoCodes={promoCodes}
        onOpenWallet={() => {
          setIsCartOpen(false);
          setIsWalletOpen(true);
        }}
        onUpdateQty={handleUpdateCartById}
        onClearCart={() => setCart([])}
        onPlaceOrder={handlePlaceMarketplaceOrder}
      />

      <WalletModal
        isOpen={isWalletOpen}
        onClose={() => setIsWalletOpen(false)}
        balancePkr={effectiveWalletBalancePkr}
        withdrawablePkr={effectiveWalletBuckets.withdrawablePkr}
        transactions={effectiveWalletTxns}
        paymentMethods={paymentMethods}
        onTopUp={handleTopUpWallet}
        onWithdraw={handleWithdrawWallet}
        isCloudSynced={Boolean(authUser)}
        onConnectCloudSync={() => {
          setIsWalletOpen(false);
          openAuthModal('signin', 'buyer');
        }}
        onOpenFullWallet={() => {
          setActiveSystem('customer');
          setCustomerNavSignal({
            tab: 'account',
            accountPanel: 'wallet',
            openSettings: true,
            seq: Date.now(),
          });
        }}
      />

      <AuthModal
        isOpen={isAuthModalOpen}
        initialTab={authModalTab}
        initialAccountRole={authModalRole}
        brandName={brandName}
        categories={categories}
        defaultZone={selectedZone}
        isBusy={isAuthBusy}
        errorMessage={authModalError}
        onClose={() => setIsAuthModalOpen(false)}
        onClearError={() => setAuthModalError(null)}
        onSignInGoogle={handleSignInGoogle}
        onSignInEmail={handleSignInEmail}
        onSignUpBuyer={handleSignUpBuyer}
        onSignUpSeller={handleSignUpSeller}
        onForgotPassword={handleForgotPassword}
      />

      {/* TikTok-Style Side Settings Drawer */}
      {headerSettingsOpen && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-black/45 backdrop-blur-[2px] animate-fade-in"
          role="dialog"
          aria-modal="true"
          aria-label="Settings and privacy"
        >
          <div
            className="flex-1"
            onClick={() => setHeaderSettingsOpen(false)}
            aria-hidden="true"
          />
          <aside className="w-[88vw] max-w-sm bg-white dark:bg-[#141a1b] border-l border-stone-200 dark:border-white/10 shadow-2xl flex flex-col h-full animate-slide-in-right">
            {/* Drawer Header */}
            <div className="px-4 py-3.5 border-b border-stone-200/80 dark:border-white/10 flex items-center justify-between gap-3 shrink-0">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-9 h-9 rounded-full bg-[#0E766E] text-white text-xs font-bold flex items-center justify-center shrink-0">
                  {userInitials}
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-bold text-stone-950 dark:text-white truncate">
                    {authUser?.displayName || profile.name}
                  </p>
                  <p className="text-[11px] text-stone-500 dark:text-stone-400 truncate capitalize">
                    {profile.accountMode} Mode · {selectedZone}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setHeaderSettingsOpen(false)}
                aria-label="Close settings drawer"
                className="w-8 h-8 rounded-full bg-stone-100 dark:bg-[#1f2829] hover:bg-stone-200 dark:hover:bg-[#2a3738] text-stone-600 dark:text-stone-300 flex items-center justify-center shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Scrollable Settings Sections */}
            <div className="flex-1 overflow-y-auto px-4 py-3.5 space-y-4">
              {/* Section 1: Account & Workspace */}
              <div className="space-y-1.5">
                <p className="text-[10px] font-bold uppercase tracking-wider text-stone-400 dark:text-stone-500 px-1">
                  Account &amp; Workspace
                </p>
                <div className="rounded-2xl border border-stone-200/80 dark:border-white/10 bg-stone-50/70 dark:bg-[#191f20] divide-y divide-stone-200/70 dark:divide-white/10 overflow-hidden">
                  <button
                    type="button"
                    onClick={() => {
                      setHeaderSettingsOpen(false);
                      handleSwitchSystem(activeSystem === 'merchant' ? 'customer' : 'merchant');
                    }}
                    className="w-full px-3.5 py-2.5 flex items-center justify-between gap-2.5 text-left hover:bg-stone-100/80 dark:hover:bg-white/5 transition-colors"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <Store className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-stone-900 dark:text-stone-100 truncate">
                          {activeSystem === 'merchant'
                            ? 'Switch to Buyer Mode'
                            : 'Switch to Seller Mode'}
                        </p>
                        <p className="text-[11px] text-stone-500 dark:text-stone-400 truncate">
                          {activeSystem === 'merchant'
                            ? 'Seller Portal → Buyer Home, Explore & Orders'
                            : 'Buyer Mode → Seller Portal, catalog & orders'}
                        </p>
                      </div>
                    </div>
                    <ChevronRight className="w-4 h-4 text-stone-400 shrink-0" />
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setHeaderSettingsOpen(false);
                      handleSwitchSystem(activeSystem === 'rider' ? 'customer' : 'rider');
                    }}
                    className="w-full px-3.5 py-2.5 flex items-center justify-between gap-2.5 text-left hover:bg-stone-100/80 dark:hover:bg-white/5 transition-colors"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <Truck className="w-4 h-4 text-[#0E766E] dark:text-[#5eead4] shrink-0" />
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-stone-900 dark:text-stone-100 truncate">
                          {activeSystem === 'rider' ? 'Exit Rider Mode' : 'Rider Mode'}
                        </p>
                        <p className="text-[11px] text-stone-500 dark:text-stone-400 truncate">
                          Deliveries, live route &amp; payouts
                        </p>
                      </div>
                    </div>
                    <ChevronRight className="w-4 h-4 text-stone-400 shrink-0" />
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setHeaderSettingsOpen(false);
                      setActiveSystem('merchant');
                      setMerchantNavSignal({
                        tab: 'products',
                        focusAddFromMarket: true,
                        seq: Date.now(),
                      });
                    }}
                    className="w-full px-3.5 py-2.5 flex items-center justify-between gap-2.5 text-left hover:bg-stone-100/80 dark:hover:bg-white/5 transition-colors"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <Plus className="w-4 h-4 text-[#0E766E] dark:text-[#5eead4] shrink-0" />
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-stone-900 dark:text-stone-100 truncate">
                          Products Add to My Store
                        </p>
                        <p className="text-[11px] text-stone-500 dark:text-stone-400 truncate">
                          Open &amp; add items to {activeSellerShop?.name || 'My Store'}
                        </p>
                      </div>
                    </div>
                    <ChevronRight className="w-4 h-4 text-stone-400 shrink-0" />
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      setProfile((p) => ({
                        ...p,
                        accountMode: p.accountMode === 'personal' ? 'business' : 'personal',
                      }))
                    }
                    className="w-full px-3.5 py-2.5 flex items-center justify-between gap-2.5 text-left hover:bg-stone-100/80 dark:hover:bg-white/5 transition-colors"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <Briefcase className="w-4 h-4 text-[#0E766E] dark:text-[#5eead4] shrink-0" />
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-stone-900 dark:text-stone-100">
                          Personal / Business Mode
                        </p>
                        <p className="text-[11px] text-stone-500 dark:text-stone-400 capitalize">
                          Active: <span className="text-[#0E766E] dark:text-[#5eead4] font-semibold">{profile.accountMode}</span>
                        </p>
                      </div>
                    </div>
                    <span
                      className={`w-9 h-5 rounded-full p-0.5 transition-colors shrink-0 ${
                        profile.accountMode === 'business'
                          ? 'bg-[#0E766E]'
                          : 'bg-stone-300 dark:bg-stone-700'
                      }`}
                    >
                      <span
                        className={`block w-4 h-4 rounded-full bg-white shadow-xs transition-transform ${
                          profile.accountMode === 'business' ? 'translate-x-4' : 'translate-x-0'
                        }`}
                      />
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      setProfile((p) => ({
                        ...p,
                        appearance: p.appearance === 'dark' ? 'light' : 'dark',
                      }))
                    }
                    className="w-full px-3.5 py-2.5 flex items-center justify-between gap-2.5 text-left hover:bg-stone-100/80 dark:hover:bg-white/5 transition-colors"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      {profile.appearance === 'dark' ? (
                        <Moon className="w-4 h-4 text-[#5eead4] shrink-0" />
                      ) : (
                        <Sun className="w-4 h-4 text-amber-500 shrink-0" />
                      )}
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-stone-900 dark:text-stone-100">
                          Dark Mode
                        </p>
                        <p className="text-[11px] text-stone-500 dark:text-stone-400">
                          {profile.appearance === 'dark'
                            ? 'Dark theme enabled'
                            : 'Light theme enabled'}
                        </p>
                      </div>
                    </div>
                    <span
                      className={`w-9 h-5 rounded-full p-0.5 transition-colors shrink-0 ${
                        profile.appearance === 'dark'
                          ? 'bg-[#0E766E]'
                          : 'bg-stone-300 dark:bg-stone-700'
                      }`}
                    >
                      <span
                        className={`block w-4 h-4 rounded-full bg-white shadow-xs transition-transform ${
                          profile.appearance === 'dark' ? 'translate-x-4' : 'translate-x-0'
                        }`}
                      />
                    </span>
                  </button>
                </div>
              </div>

              {/* Section 2: Wallet & Activity */}
              <div className="space-y-1.5">
                <p className="text-[10px] font-bold uppercase tracking-wider text-stone-400 dark:text-stone-500 px-1">
                  Wallet &amp; Activity
                </p>
                <div className="rounded-2xl border border-stone-200/80 dark:border-white/10 bg-stone-50/70 dark:bg-[#191f20] divide-y divide-stone-200/70 dark:divide-white/10 overflow-hidden">
                  <button
                    type="button"
                    onClick={() => {
                      setHeaderSettingsOpen(false);
                      setActiveSystem('customer');
                      setSettingsSignal((s) => s + 1);
                      setCustomerNavSignal({
                        tab: 'account',
                        openSettings: true,
                        seq: Date.now(),
                      });
                    }}
                    className="w-full px-3.5 py-2.5 flex items-center justify-between gap-2.5 text-left hover:bg-stone-100/80 dark:hover:bg-white/5 transition-colors"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <UserCheck className="w-4 h-4 text-stone-600 dark:text-stone-300 shrink-0" />
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-stone-900 dark:text-stone-100">
                          Wallet &amp; Settings
                        </p>
                        <p className="text-[11px] text-stone-500 dark:text-stone-400 truncate">
                          Payments, privacy, cards &amp; account hub
                        </p>
                      </div>
                    </div>
                    <ChevronRight className="w-4 h-4 text-stone-400 shrink-0" />
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setHeaderSettingsOpen(false);
                      setIsWalletOpen(true);
                    }}
                    className="w-full px-3.5 py-2.5 flex items-center justify-between gap-2.5 text-left hover:bg-stone-100/80 dark:hover:bg-white/5 transition-colors"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <Wallet className="w-4 h-4 text-[#0E766E] dark:text-[#5eead4] shrink-0" />
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-stone-900 dark:text-stone-100">
                          Quick Wallet Top-Up &amp; Withdraw
                        </p>
                        <p className="text-[11px] text-stone-500 dark:text-stone-400 truncate">
                          JazzCash, Easypaisa &amp; Raast
                        </p>
                      </div>
                    </div>
                    <span className="font-mono text-xs font-bold text-[#0E766E] dark:text-[#5eead4] tabular-nums shrink-0">
                      PKR {effectiveWalletBalancePkr.toLocaleString()}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setHeaderSettingsOpen(false);
                      setActiveSystem('customer');
                      setCustomerNavSignal({ tab: 'orders', seq: Date.now() });
                    }}
                    className="w-full px-3.5 py-2.5 flex items-center justify-between gap-2.5 text-left hover:bg-stone-100/80 dark:hover:bg-white/5 transition-colors"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <Package className="w-4 h-4 text-stone-600 dark:text-stone-300 shrink-0" />
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-stone-900 dark:text-stone-100">
                          My Orders &amp; Tracking
                        </p>
                        <p className="text-[11px] text-stone-500 dark:text-stone-400 truncate">
                          Live tracking, OTP &amp; receipts
                        </p>
                      </div>
                    </div>
                    <ChevronRight className="w-4 h-4 text-stone-400 shrink-0" />
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setHeaderSettingsOpen(false);
                      setActiveSystem('customer');
                      setCustomerNavSignal({
                        tab: 'account',
                        accountPanel: 'addresses',
                        openSettings: true,
                        seq: Date.now(),
                      });
                    }}
                    className="w-full px-3.5 py-2.5 flex items-center justify-between gap-2.5 text-left hover:bg-stone-100/80 dark:hover:bg-white/5 transition-colors"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <MapPin className="w-4 h-4 text-stone-600 dark:text-stone-300 shrink-0" />
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-stone-900 dark:text-stone-100">
                          Saved Addresses
                        </p>
                        <p className="text-[11px] text-stone-500 dark:text-stone-400 truncate">
                          {savedAddresses.length} saved drop-off locations
                        </p>
                      </div>
                    </div>
                    <ChevronRight className="w-4 h-4 text-stone-400 shrink-0" />
                  </button>
                </div>
              </div>

              {/* Section 3: Real-Time GPS & Alerts */}
              <div className="space-y-1.5">
                <p className="text-[10px] font-bold uppercase tracking-wider text-stone-400 dark:text-stone-500 px-1">
                  Real-Time GPS &amp; Alerts
                </p>
                <div className="rounded-2xl border border-stone-200/80 dark:border-white/10 bg-stone-50/70 dark:bg-[#191f20] divide-y divide-stone-200/70 dark:divide-white/10 overflow-hidden">
                  <button
                    type="button"
                    onClick={() => void handleRequestLivePermissions()}
                    className="w-full px-3.5 py-2.5 flex items-center justify-between gap-2.5 text-left hover:bg-stone-100/80 dark:hover:bg-white/5 transition-colors"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <Crosshair className="w-4 h-4 text-[#0E766E] dark:text-[#5eead4] shrink-0" />
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-stone-900 dark:text-stone-100">
                          Allow / Refresh GPS &amp; Alerts
                        </p>
                        <p className="text-[11px] text-stone-500 dark:text-stone-400 truncate">
                          GPS: {activeLocation ? activeLocation.label : 'Default'} · Alerts:{' '}
                          {notificationPermission === 'granted' ? 'On' : 'Off'}
                        </p>
                      </div>
                    </div>
                    <ChevronRight className="w-4 h-4 text-stone-400 shrink-0" />
                  </button>

                  <button
                    type="button"
                    onClick={() => setIsContinuousGps((v) => !v)}
                    className="w-full px-3.5 py-2.5 flex items-center justify-between gap-2.5 text-left hover:bg-stone-100/80 dark:hover:bg-white/5 transition-colors"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <Navigation className="w-4 h-4 text-stone-600 dark:text-stone-300 shrink-0" />
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-stone-900 dark:text-stone-100">
                          Auto-Update Live GPS
                        </p>
                        <p className="text-[11px] text-stone-500 dark:text-stone-400 truncate">
                          Continuously track coordinates while moving
                        </p>
                      </div>
                    </div>
                    <span
                      className={`w-9 h-5 rounded-full p-0.5 transition-colors shrink-0 ${
                        isContinuousGps ? 'bg-[#0E766E]' : 'bg-stone-300 dark:bg-stone-700'
                      }`}
                    >
                      <span
                        className={`block w-4 h-4 rounded-full bg-white shadow-xs transition-transform ${
                          isContinuousGps ? 'translate-x-4' : 'translate-x-0'
                        }`}
                      />
                    </span>
                  </button>
                </div>
              </div>

              {/* Section 4: Support & Cloud Sync */}
              <div className="space-y-1.5">
                <p className="text-[10px] font-bold uppercase tracking-wider text-stone-400 dark:text-stone-500 px-1">
                  Support &amp; Cloud Sync
                </p>
                <div className="rounded-2xl border border-stone-200/80 dark:border-white/10 bg-stone-50/70 dark:bg-[#191f20] divide-y divide-stone-200/70 dark:divide-white/10 overflow-hidden">
                  <button
                    type="button"
                    onClick={() => {
                      setHeaderSettingsOpen(false);
                      setActiveSystem('customer');
                      setCustomerNavSignal({
                        tab: 'account',
                        accountPanel: 'support',
                        openSettings: true,
                        seq: Date.now(),
                      });
                    }}
                    className="w-full px-3.5 py-2.5 flex items-center justify-between gap-2.5 text-left hover:bg-stone-100/80 dark:hover:bg-white/5 transition-colors"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <HelpCircle className="w-4 h-4 text-stone-600 dark:text-stone-300 shrink-0" />
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-stone-900 dark:text-stone-100">
                          Help &amp; Support
                        </p>
                        <p className="text-[11px] text-stone-500 dark:text-stone-400 truncate">
                          24/7 order &amp; refund assistance
                        </p>
                      </div>
                    </div>
                    <ChevronRight className="w-4 h-4 text-stone-400 shrink-0" />
                  </button>

                  {authUser ? (
                    <div className="p-3 flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-stone-900 dark:text-stone-100 truncate">
                          Signed in · {authUser.displayName || authUser.email}
                        </p>
                        <p className="text-[11px] text-[#0E766E] dark:text-[#5eead4] truncate">
                          Cloud Sync Active
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={isAuthBusy}
                        onClick={() => void handleSignOutGoogle()}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-white dark:bg-[#111718] border border-stone-200 dark:border-white/10 text-[11px] font-semibold text-stone-800 dark:text-stone-100 hover:border-red-400 shrink-0"
                      >
                        <LogOut className="w-3 h-3" />
                        <span>Sign Out</span>
                      </button>
                    </div>
                  ) : (
                    <div className="p-3 space-y-2">
                      <button
                        type="button"
                        onClick={() => {
                          setHeaderSettingsOpen(false);
                          openAuthModal('signin', activeSystem === 'merchant' ? 'seller' : 'buyer');
                        }}
                        className="w-full flex items-center justify-between gap-2 text-left"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <LogIn className="w-4 h-4 text-[#0E766E] dark:text-[#5eead4] shrink-0" />
                          <div className="min-w-0">
                            <p className="text-xs font-semibold text-stone-900 dark:text-stone-100">
                              Sign In / Sign Up
                            </p>
                            <p className="text-[11px] text-stone-500 dark:text-stone-400 truncate">
                              Buyer Account &amp; Seller Account sync
                            </p>
                          </div>
                        </div>
                        <ChevronRight className="w-4 h-4 text-stone-400 shrink-0" />
                      </button>
                      <div className="grid grid-cols-2 gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => {
                            setHeaderSettingsOpen(false);
                            openAuthModal('signup', 'buyer');
                          }}
                          className="min-h-[38px] px-2.5 py-1.5 rounded-xl border border-stone-200 dark:border-white/10 bg-white dark:bg-[#1f2829] hover:border-[#0E766E] text-[11px] font-semibold text-stone-800 dark:text-stone-100 inline-flex items-center justify-center gap-1.5 transition-colors"
                        >
                          <UserPlus className="w-3.5 h-3.5 text-[#0E766E] dark:text-[#5eead4]" />
                          <span>Buyer Sign Up</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setHeaderSettingsOpen(false);
                            openAuthModal('signup', 'seller');
                          }}
                          className="min-h-[38px] px-2.5 py-1.5 rounded-xl border border-stone-200 dark:border-white/10 bg-white dark:bg-[#1f2829] hover:border-[#0E766E] text-[11px] font-semibold text-stone-800 dark:text-stone-100 inline-flex items-center justify-center gap-1.5 transition-colors"
                        >
                          <Store className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                          <span>Seller Sign Up</span>
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                <div className="pt-1">
                  <PWAInstallButton />
                </div>
              </div>
            </div>

            {/* Footer */}
            <div className="px-4 py-3 border-t border-stone-200/80 dark:border-white/10 flex items-center justify-between text-[11px] text-stone-500 dark:text-stone-400 shrink-0">
              <span className="font-semibold text-stone-700 dark:text-stone-300">
                {brandName} · v2.8.0
              </span>
              <span className="inline-flex items-center gap-1 text-[#0E766E] dark:text-[#5eead4] font-medium">
                <ShieldCheck className="w-3.5 h-3.5" />
                Buyer Protection
              </span>
            </div>
          </aside>
        </div>
      )}

      {storeCloneToast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-20 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-full bg-gradient-to-r from-[#095c55] to-[#0E766E] text-white text-xs font-semibold shadow-lg whitespace-nowrap"
        >
          {storeCloneToast}
        </div>
      )}

      <GlobalLoadingOverlay
        visible={Boolean(globalLoadingMessage)}
        message={globalLoadingMessage}
      />

      <OfflineIndicator />
    </div>
  );

  if (!MAPS_API_KEY) {
    return appShell;
  }

  return (
    <APIProvider apiKey={MAPS_API_KEY} libraries={['routes', 'marker', 'places']}>
      {appShell}
    </APIProvider>
  );
}
