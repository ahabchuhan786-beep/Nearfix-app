import React, { useEffect, useMemo, useState } from 'react';
import { APIProvider } from '@vis.gl/react-google-maps';
import { AlertTriangle, ShoppingBag, WifiOff, X } from 'lucide-react';
import type { User } from 'firebase/auth';
import {
  AccountPanelId,
  AccountSession,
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
  Shop,
  SupportTicket,
  SystemApp,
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
import {
  acceptSyncedRiderOffer,
  cancelSyncedOrder,
  claimSyncedOrder,
  completeOrderWithTrackingStop,
  createSyncedOrder,
  declineSyncedRiderOffer,
  raiseSyncedFlexOffer,
  sendSyncedOrderMessage,
  signInWithGoogleAccount,
  signOutAccount,
  submitSyncedRiderOffer,
  subscribeAuthUser,
  subscribeAvailableDispatchOrders,
  subscribeCustomerOrders,
  subscribeRiderOrders,
  syncUserProfile,
  testFirestoreConnection,
  updateSyncedOrderStatus,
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

  const [isCartOpen, setIsCartOpen] = useState(false);
  const [isWalletOpen, setIsWalletOpen] = useState(false);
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
  const [syncedDispatchOrders, setSyncedDispatchOrders] = useState<Order[]>([]);
  const [riderOnline, setRiderOnline] = useState(true);
  const [customerNavSignal, setCustomerNavSignal] = useState<{
    tab: CustomerTab;
    orderId?: string;
    plusMode?: 'anything' | 'flex';
    accountPanel?: AccountPanelId;
    seq: number;
  } | null>(null);

  // Google Maps Case A Quota Exceeded Banner State
  const [mapsQuotaExceeded, setMapsQuotaExceeded] = useState(false);
  const [quotaBannerDismissed, setQuotaBannerDismissed] = useState(false);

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
        setSyncedDispatchOrders([]);
      }
    });
    return () => unsub();
  }, []);

  useEffect(() => {
    if (!authUser) return;
    const role =
      activeSystem === 'rider' ? 'rider' : activeSystem === 'merchant' ? 'merchant' : 'customer';
    void syncUserProfile(authUser, role, profile.phone);
  }, [authUser, activeSystem, profile.phone]);

  useEffect(() => {
    if (!authUser) return;
    const unsubCust = subscribeCustomerOrders(authUser.uid, setSyncedCustomerOrders);
    const unsubRider = subscribeRiderOrders(authUser.uid, setSyncedRiderOrders);
    const unsubDispatch = subscribeAvailableDispatchOrders(setSyncedDispatchOrders);
    return () => {
      unsubCust();
      unsubRider();
      unsubDispatch();
    };
  }, [authUser]);

  const mergedOrders = useMemo(() => {
    const syncedMap: Record<string, Order> = {};
    [...syncedCustomerOrders, ...syncedRiderOrders, ...syncedDispatchOrders].forEach((o) => {
      syncedMap[o.id] = o;
    });
    const syncedList = Object.values(syncedMap).sort(
      (a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0)
    );
    const localNonDup = orders.filter((o) => !syncedMap[o.id]);
    return [...syncedList, ...localNonDup];
  }, [syncedCustomerOrders, syncedRiderOrders, syncedDispatchOrders, orders]);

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

  const handleSignInGoogle = async () => {
    if (isAuthBusy) return;
    setIsAuthBusy(true);
    setAuthBannerError(null);
    try {
      await signInWithGoogleAccount();
    } catch (err) {
      setAuthBannerError(
        err instanceof Error ? err.message : 'Google Sign-In could not be completed.'
      );
    } finally {
      setIsAuthBusy(false);
    }
  };

  const handleSignOutGoogle = async () => {
    if (isAuthBusy) return;
    setIsAuthBusy(true);
    try {
      await signOutAccount();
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

  const handleTopUpWallet = (amountPkr: number) => {
    setWalletBalancePkr((b) => b + amountPkr);
    setWalletBuckets((wb) => ({ ...wb, withdrawablePkr: wb.withdrawablePkr + amountPkr }));
    setWalletTxns((prev) => [
      {
        id: `TXN-${Date.now().toString().slice(-4)}`,
        label: 'Wallet Top-Up via JazzCash / Raast',
        amountPkr,
        type: 'credit',
        date: 'Just now',
      },
      ...prev,
    ]);
  };

  const handleWithdrawWallet = (amountPkr: number, destination: string) => {
    setWalletBuckets((wb) => ({
      ...wb,
      withdrawablePkr: Math.max(0, wb.withdrawablePkr - amountPkr),
    }));
    setWalletBalancePkr((b) => Math.max(0, b - amountPkr));
    setWalletTxns((prev) => [
      {
        id: `TXN-${Date.now().toString().slice(-4)}`,
        label: `Withdrawal to ${destination}`,
        amountPkr,
        type: 'debit',
        date: 'Just now',
      },
      ...prev,
    ]);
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
    const target = orders.find((o) => o.id === orderId);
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
      rating: 5.0,
      reviewCount: 1,
    };
    setShops((prev) => [newShop, ...prev]);
    return newId;
  };

  const handleUpdateShopSettings = (
    shopId: string,
    patch: Partial<Pick<Shop, 'openingHours' | 'deliveryFeePkr' | 'minOrderPkr' | 'supportsOwnDelivery'>>
  ) => {
    setShops((prev) => prev.map((s) => (s.id === shopId ? { ...s, ...patch } : s)));
  };

  const handleAddProduct = (prodData: Omit<Product, 'id'>) => {
    const newProd: Product = {
      ...prodData,
      id: `prod_${Date.now()}`,
    };
    setProducts((prev) => [newProd, ...prev]);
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

  const appShell = (
    <div className="min-h-screen flex flex-col bg-[#faf8f3] dark:bg-stone-950 text-neutral-900 dark:text-stone-100 transition-colors">
      {/* Sticky Google Maps Quota Exceeded Banner (Case A Quota Defense) */}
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

      {/* Strict 3-Zone Top Bar */}
      <header className="sticky top-0 z-40 bg-white/95 dark:bg-stone-900/95 backdrop-blur-sm border-b border-neutral-200 dark:border-stone-800">
        <div className="max-w-7xl mx-auto px-3 sm:px-5 lg:px-6 h-13 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => handleSwitchSystem('customer')}
            className="font-display text-lg sm:text-xl font-bold tracking-tight text-neutral-900 dark:text-stone-100 whitespace-nowrap shrink-0 text-left"
          >
            {brandName}
          </button>

          <nav
            aria-label="3 Connected Systems"
            className="hidden md:flex items-center gap-5 text-sm font-medium"
          >
            {SYSTEM_NAV.map((item) => {
              const active = activeSystem === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleSwitchSystem(item.id)}
                  className={`py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'border-[#4d7c0f] text-neutral-900 dark:text-stone-100 font-semibold'
                      : 'border-transparent text-neutral-500 dark:text-stone-400 hover:text-neutral-900 dark:hover:text-stone-200'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            {isOffline && (
              <span className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium rounded-lg bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800 whitespace-nowrap shrink-0">
                <WifiOff className="w-3 h-3" />
                <span className="hidden sm:inline">Offline</span>
              </span>
            )}

            <PWAInstallButton compact />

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
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[#4d7c0f] hover:bg-[#3f6212] rounded-xl transition-colors whitespace-nowrap shrink-0 min-h-[36px]"
            >
              <ShoppingBag className="w-3.5 h-3.5" />
              <span className="font-mono tabular-nums">Bag · {totalBagCount}</span>
            </button>
          </div>
        </div>
      </header>

      {/* Mobile System Switcher */}
      <div className="md:hidden bg-white dark:bg-stone-900 border-b border-neutral-200 dark:border-stone-800 px-3 py-1.5 flex items-center gap-1.5 overflow-x-auto">
        {SYSTEM_NAV.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => handleSwitchSystem(item.id)}
            className={`px-3 py-1.5 text-xs font-medium rounded-lg whitespace-nowrap shrink-0 ${
              activeSystem === item.id
                ? 'bg-[#4d7c0f] text-white'
                : 'bg-neutral-100 dark:bg-stone-800 text-neutral-600 dark:text-stone-300'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {/* Main Content */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-3 sm:px-5 lg:px-6 pt-1.5 sm:pt-2 pb-16">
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
            walletBuckets={walletBuckets}
            walletTxns={walletTxns}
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
            shops={shops}
            products={products}
            cart={cart}
            onUpdateCart={handleUpdateCart}
            onBuyNow={handleBuyNow}
            orders={mergedOrders}
            refunds={refunds}
            walletBalancePkr={walletBalancePkr}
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
                const prod = products.find((p) => p.id === pid);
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
            onSignInGoogle={handleSignInGoogle}
            onSignOutGoogle={handleSignOutGoogle}
            localRiderTracking={localTrackingSnapshot}
            navSignal={customerNavSignal}
          />
        )}

        {activeSystem === 'merchant' && (
          <MerchantWorkspace
            isLoading={isInitialLoading}
            shops={shops}
            categories={categories}
            products={products}
            orders={mergedOrders}
            onRegisterShop={handleRegisterShop}
            onUpdateShopSettings={handleUpdateShopSettings}
            onToggleShopOpen={(sid) =>
              setShops((prev) =>
                prev.map((s) => (s.id === sid ? { ...s, isOpen: !s.isOpen } : s))
              )
            }
            onAddProduct={handleAddProduct}
            onToggleStock={(pid) =>
              setProducts((prev) =>
                prev.map((p) => (p.id === pid ? { ...p, inStock: !p.inStock } : p))
              )
            }
            onAdvanceMerchantOrder={handleAdvanceMerchantOrder}
            onSendCustomQuote={handleSendCustomQuote}
          />
        )}

        {activeSystem === 'rider' && (
          <RiderWorkspace
            isLoading={isInitialLoading}
            orders={mergedOrders}
            riderEarningsPkr={riderEarningsPkr}
            authUser={authUser}
            onSignInGoogle={handleSignInGoogle}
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
          />
        )}
      </main>

      <CartDrawer
        isOpen={isCartOpen}
        onClose={() => setIsCartOpen(false)}
        items={cart}
        shops={shops}
        selectedZone={selectedZone}
        savedAddresses={savedAddresses}
        activeAddressId={activeAddressId}
        onSelectAddress={(addr) => {
          setActiveAddressId(addr.id);
          setSelectedZone(addr.zone);
        }}
        walletBalancePkr={walletBalancePkr}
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
        balancePkr={walletBalancePkr}
        transactions={walletTxns}
        onTopUp={handleTopUpWallet}
        onOpenFullWallet={() => {
          setActiveSystem('customer');
          setCustomerNavSignal({
            tab: 'account',
            accountPanel: 'wallet',
            seq: Date.now(),
          });
        }}
      />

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
