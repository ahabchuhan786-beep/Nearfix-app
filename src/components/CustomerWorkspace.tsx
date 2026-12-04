import React, { useEffect, useMemo, useRef, useState } from 'react';
import type { User as FirebaseUser } from 'firebase/auth';
import {
  MapPin,
  Search,
  Wallet,
  Plus,
  Minus,
  ArrowLeft,
  ArrowRight,
  ShoppingCart,
  ShoppingBasket,
  Utensils,
  HeartPulse,
  Home,
  Compass,
  PlusCircle,
  Clapperboard,
  User,
  Heart,
  SlidersHorizontal,
  Sparkles,
  Mic,
  Bell,
  Crosshair,
  Loader2,
  X,
  Laptop,
  Shirt,
  Sofa,
  LayoutGrid,
  Headphones,
  Navigation,
  ShoppingBag,
  Star,
  TrendingUp,
  Trophy,
  Wrench,
} from 'lucide-react';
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
  FamilyMember,
  FeaturedCollection,
  KarachiZone,
  LiveTrackingSnapshot,
  NotificationPreferences,
  Order,
  PaymentMethod,
  Product,
  PromoCode,
  ReferralRecord,
  RefundRecord,
  RiderFlexOffer,
  SavedAddress,
  SavedPaymentMethod,
  Shop,
  SupportTicket,
  WalletActionResult,
  WalletBuckets,
  WalletTransaction,
} from '../types/dropr';
import { KARACHI_ZONES } from '../data/seedData';
import { DEMO_IMAGES } from '../data/demoImages';
import { ImageWithFallback } from './ImageWithFallback';
import { ProductDetailModal } from './ProductDetailModal';
import { ShopDetailModal } from './ShopDetailModal';
import { ExploreMarketplace } from './ExploreMarketplace';
import { AnythingRequestPayload, DroprPlusScreen } from './DroprPlusScreen';
import { FlexDeliveryPayload } from './FlexDeliveryScreen';
import { OrdersScreen } from './OrdersScreen';
import { ReelsScreen } from './ReelsScreen';
import { StoriesStrip } from './StoriesStrip';
import { AccountScreen } from './AccountScreen';
import {
  CategoryStripSkeleton,
  ProductGridSkeleton,
  ShopGridSkeleton,
} from './Skeletons';

interface CustomerWorkspaceProps {
  brandName: string;
  selectedZone: KarachiZone;
  onChangeZone: (zone: KarachiZone) => void;
  activeLocation?: ActiveLocationState | null;
  isDetectingLocation?: boolean;
  isContinuousGps?: boolean;
  onToggleContinuousGps?: () => void;
  locationError?: string | null;
  onDetectLiveLocation?: () => Promise<void> | void;
  onSetCustomLocation?: (label: string, detail?: string) => void;
  savedAddresses: SavedAddress[];
  activeAddressId: string;
  onSelectAddress: (addr: SavedAddress) => void;
  onAddAddress: (addr: Omit<SavedAddress, 'id'>) => void;
  onUpdateAddress: (addr: SavedAddress) => void;
  onDeleteAddress: (addrId: string) => void;
  profile: CustomerProfile;
  onUpdateProfile: (patch: Partial<CustomerProfile>) => void;
  walletBuckets: WalletBuckets;
  walletTxns: WalletTransaction[];
  onTopUpWallet: (
    amountPkr: number,
    methodLabel?: string,
    referenceNote?: string
  ) => Promise<WalletActionResult> | WalletActionResult | void;
  onWithdrawWallet: (
    amountPkr: number,
    destination: string
  ) => Promise<WalletActionResult> | WalletActionResult | void;
  onRedeemPoints: (points: number) => void;
  paymentMethods: SavedPaymentMethod[];
  onSetDefaultPayment: (id: string) => void;
  onAddPaymentMethod: (pm: Omit<SavedPaymentMethod, 'id'>) => void;
  onDeletePaymentMethod: (id: string) => void;
  promoCodes: PromoCode[];
  referrals: ReferralRecord[];
  onInviteFriend: (friendName: string) => void;
  familyMembers: FamilyMember[];
  onAddFamilyMember: (member: Omit<FamilyMember, 'id'>) => void;
  onToggleFamilyMember: (id: string) => void;
  notifPrefs: NotificationPreferences;
  onToggleNotifPref: (key: keyof NotificationPreferences) => void;
  sessions: AccountSession[];
  onRevokeSession: (id: string) => void;
  onClearCache: () => void;
  categories: CategoryMeta[];
  collections: FeaturedCollection[];
  shops: Shop[];
  products: Product[];
  cart: CartItem[];
  onUpdateCart: (product: Product, delta: number, variation?: string) => void;
  onBuyNow: (product: Product, quantity: number, variation?: string) => void;
  orders: Order[];
  refunds: RefundRecord[];
  walletBalancePkr: number;
  hasDroprPlus: boolean;
  onToggleDroprPlus: () => void;
  wishlistIds: string[];
  favouriteShopIds: string[];
  priceDropWatchIds: string[];
  onToggleWishlist: (productId: string) => void;
  onToggleFavouriteShop: (shopId: string) => void;
  onTogglePriceDropWatch: (productId: string) => void;
  supportTickets: SupportTicket[];
  onSubmitTicket: (ticket: Omit<SupportTicket, 'id' | 'status' | 'createdAt'>) => void;
  onOpenWallet: () => void;
  onOpenCart: () => void;
  notifications: AppNotification[];
  onMarkNotificationsRead: () => void;
  recentlyViewedIds: string[];
  onTrackProductView: (productId: string) => void;
  onSubmitAnythingRequest: (payload: AnythingRequestPayload) => Promise<void> | void;
  onApproveQuote: (
    orderId: string,
    selectedQuote: CustomQuote,
    paymentMethod: PaymentMethod
  ) => Promise<void> | void;
  onNegotiateQuote: (
    orderId: string,
    shopId: string,
    counterOfferPkr: number,
    quoteObj?: CustomQuote
  ) => void;
  onToggleFavouriteRequest: (orderId: string) => void;
  onSendRequestChat: (orderId: string, target: 'merchant' | 'rider' | 'support', message: string) => void;
  onCancelOrder: (orderId: string, reason?: string) => void;
  onCancelPartialItem: (orderId: string, productId: string) => void;
  onToggleRecurringOrder: (orderId: string, interval: 'Weekly' | 'Bi-Weekly' | 'Monthly') => void;
  onReorder: (order: Order) => void;
  onSubmitReview: (orderId: string, shopRating: number, riderRating: number, comment: string) => void;
  onRequestRefund: (order: Order, amountPkr: number, reason: string) => void;
  onSubmitFlexDelivery: (payload: FlexDeliveryPayload) => Promise<void> | void;
  onSelectFlexOffer: (order: Order, offer: RiderFlexOffer) => Promise<void> | void;
  onDeclineFlexOffer: (order: Order, offer: RiderFlexOffer) => Promise<void> | void;
  onRaiseFlexOffer: (orderId: string, newFeePkr: number) => Promise<void> | void;
  authUser?: FirebaseUser | null;
  isAuthBusy?: boolean;
  isOffline?: boolean;
  onSignInGoogle?: () => void;
  onSignOutGoogle?: () => void;
  onOpenAuthModal?: (tab?: 'signin' | 'signup', role?: 'buyer' | 'seller') => void;
  localRiderTracking?: LiveTrackingSnapshot | null;
  navSignal?: {
    tab: CustomerTab;
    orderId?: string;
    plusMode?: 'anything' | 'flex';
    accountPanel?: AccountPanelId;
    openSettings?: boolean;
    seq: number;
  } | null;
  settingsSignal?: number;
  onActiveTabChange?: (tab: CustomerTab) => void;
  onSwitchToMerchant?: () => void;
  sellerShops?: Shop[];
  activeSellerShopId?: string;
  onSelectActiveSellerShopId?: (shopId: string) => void;
  myStoreProductIds?: string[];
  onToggleAddToStore?: (product: Product, targetShopId?: string) => void;
  isLoading?: boolean;
}

const HOME_8_CATEGORIES = [
  { id: 'groceries', label: 'Groceries', sub: 'Fruits, veg, dairy', icon: ShoppingBasket },
  { id: 'food', label: 'Food', sub: 'Restaurants, fast food', icon: Utensils },
  { id: 'pharmacy', label: 'Pharmacy', sub: 'Medicines, surgical', icon: HeartPulse },
  { id: 'electronics', label: 'Electronics', sub: 'Mobiles, accessories', icon: Laptop },
  { id: 'fashion', label: 'Fashion', sub: 'Clothes, shoes', icon: Shirt },
  { id: 'beauty', label: 'Beauty', sub: 'Cosmetics, skincare', icon: Sparkles },
  { id: 'home_living', label: 'Home', sub: 'Furniture, household', icon: Sofa },
  { id: 'more', label: 'More', sub: 'All categories', icon: LayoutGrid },
];

const HOME_BANNERS = [
  {
    id: 'banner_first',
    kicker: 'First Order Discount · Code NEARFIX100',
    title: 'Get PKR 100 Off Your First Order!',
    subtitle: 'Valid across groceries, food, and pharmacy in Clifton, DHA & PECHS.',
    cta: 'Order Now',
    bgClass: 'bg-[#e6f7f4]/90 dark:bg-[#1f2829]/90',
    actionType: 'explore_deals' as const,
    image: DEMO_IMAGES.groceries,
  },
  {
    id: 'banner_free_del',
    kicker: 'Free Delivery Promotion',
    title: 'Free Standard Delivery with NearFix Plus.',
    subtitle: 'Zero delivery fees across all verified Karachi partner shops.',
    cta: 'Activate Plus',
    bgClass: 'bg-sky-50/90 dark:bg-[#1f2829]/90',
    actionType: 'account_plus' as const,
    image: DEMO_IMAGES.heroDelivery,
  },
  {
    id: 'banner_weekend',
    kicker: 'Weekend & Seasonal Deals',
    title: 'Mirpurkhas Sindhri Mangoes & BBQ Combos.',
    subtitle: 'Fresh farm crates and hot charcoal seekh kebabs in 25 mins.',
    cta: 'Shop Deals',
    bgClass: 'bg-amber-50/90 dark:bg-[#1f2829]/90',
    actionType: 'cat_groceries' as const,
    image: DEMO_IMAGES.food,
  },
  {
    id: 'banner_sponsored',
    kicker: 'Sponsored Shop · 18 min Express',
    title: 'Dvago Care Pharmacy — Open 24 Hours.',
    subtitle: 'Sealed medicines, thermometers & surgical care delivered discreetly.',
    cta: 'Visit Store',
    bgClass: 'bg-rose-50/80 dark:bg-[#1f2829]/90',
    actionType: 'shop_dvago' as const,
    image: DEMO_IMAGES.pharmacy,
  },
];

type HomeSectionFilter =
  | 'best_sellers'
  | 'recommended'
  | 'trending'
  | 'deals_flash'
  | 'new_arrivals'
  | 'fast_delivery'
  | 'recent_buy_again';

const HOME_SECTION_TABS: { id: HomeSectionFilter; label: string }[] = [
  { id: 'best_sellers', label: 'Best Sellers' },
  { id: 'recommended', label: 'Recommended For You' },
  { id: 'trending', label: 'Trending Near You' },
  { id: 'deals_flash', label: 'Best Deals & Flash Sales' },
  { id: 'new_arrivals', label: 'New Arrivals' },
  { id: 'fast_delivery', label: 'Fast Delivery' },
  { id: 'recent_buy_again', label: 'Recently Viewed & Buy Again' },
];

const TRENDING_SEARCHES = ['Sindhri Mangoes', 'Chicken Biryani', 'Panadol', '30W Charger'];

const STATUS_LABELS: Record<Order['status'], string> = {
  awaiting_quote: 'Awaiting Shop Quote',
  quote_received: 'Quotation Ready',
  placed: 'Confirmed',
  accepted: 'Preparing',
  sourcing: 'Rider Sourcing Item',
  ready_for_pickup: 'Preparing',
  rider_assigned: 'Rider Assigned',
  picked_up: 'Picked Up',
  on_the_way: 'On the Way',
  arriving_soon: 'Arriving Soon',
  delivered: 'Delivered',
  cancelled: 'Cancelled',
};

export const CustomerWorkspace: React.FC<CustomerWorkspaceProps> = ({
  brandName,
  selectedZone,
  onChangeZone,
  activeLocation = null,
  isDetectingLocation = false,
  isContinuousGps = false,
  onToggleContinuousGps,
  locationError = null,
  onDetectLiveLocation,
  onSetCustomLocation,
  savedAddresses,
  activeAddressId,
  onSelectAddress,
  onAddAddress,
  onUpdateAddress,
  onDeleteAddress,
  profile,
  onUpdateProfile,
  walletBuckets,
  walletTxns,
  onTopUpWallet,
  onWithdrawWallet,
  onRedeemPoints,
  paymentMethods,
  onSetDefaultPayment,
  onAddPaymentMethod,
  onDeletePaymentMethod,
  promoCodes,
  referrals,
  onInviteFriend,
  familyMembers,
  onAddFamilyMember,
  onToggleFamilyMember,
  notifPrefs,
  onToggleNotifPref,
  sessions,
  onRevokeSession,
  onClearCache,
  categories,
  collections,
  shops,
  products,
  cart,
  onUpdateCart,
  onBuyNow,
  orders,
  refunds,
  walletBalancePkr,
  hasDroprPlus,
  onToggleDroprPlus,
  wishlistIds,
  favouriteShopIds,
  priceDropWatchIds,
  onToggleWishlist,
  onToggleFavouriteShop,
  onTogglePriceDropWatch,
  supportTickets,
  onSubmitTicket,
  onOpenWallet,
  onOpenCart,
  notifications,
  onMarkNotificationsRead,
  recentlyViewedIds,
  onTrackProductView,
  onSubmitAnythingRequest,
  onApproveQuote,
  onNegotiateQuote,
  onToggleFavouriteRequest,
  onSendRequestChat,
  onCancelOrder,
  onCancelPartialItem,
  onToggleRecurringOrder,
  onReorder,
  onSubmitReview,
  onRequestRefund,
  onSubmitFlexDelivery,
  onSelectFlexOffer,
  onDeclineFlexOffer,
  onRaiseFlexOffer,
  authUser = null,
  isAuthBusy = false,
  isOffline = false,
  onSignInGoogle,
  onSignOutGoogle,
  onOpenAuthModal,
  localRiderTracking = null,
  navSignal = null,
  settingsSignal = 0,
  onActiveTabChange,
  onSwitchToMerchant,
  sellerShops = [],
  activeSellerShopId = '',
  onSelectActiveSellerShopId,
  myStoreProductIds = [],
  onToggleAddToStore,
  isLoading = false,
}) => {
  const [activeTab, setActiveTab] = useState<CustomerTab>('home');
  const [plusMode, setPlusMode] = useState<'anything' | 'flex'>('anything');
  const [accountPanelSignal, setAccountPanelSignal] = useState<{
    panel: AccountPanelId;
    seq: number;
  } | null>(null);
  const [openSettingsSeq, setOpenSettingsSeq] = useState(0);
  const [bannerIndex, setBannerIndex] = useState(0);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const [recentSearches, setRecentSearches] = useState<string[]>([
    'Whole Milk',
    'Seekh Kebabs',
    'Thermometer',
  ]);
  const [voiceActive, setVoiceActive] = useState(false);
  const [voiceNotice, setVoiceNotice] = useState<string | null>(null);
  const searchRecognitionRef = useRef<{ stop: () => void } | null>(null);
  const [notifOpen, setNotifOpen] = useState(false);
  const [locationMenuOpen, setLocationMenuOpen] = useState(false);
  const [customLocInput, setCustomLocInput] = useState('');
  const [customLocDetailInput, setCustomLocDetailInput] = useState('');
  const [showAllHomeShops, setShowAllHomeShops] = useState(false);
  const [homeSection, setHomeSection] = useState<HomeSectionFilter>('best_sellers');
  const [homeCustomInput, setHomeCustomInput] = useState('');
  const bannerScrollRef = useRef<HTMLDivElement | null>(null);
  const categoryReturnTabRef = useRef<CustomerTab>('home');
  const sectionReturnTabRef = useRef<CustomerTab>('home');
  const productReturnTabRef = useRef<CustomerTab>('home');
  const shopReturnTabRef = useRef<CustomerTab>('home');

  // Explore, Category & Section Page state
  const [exploreCategory, setExploreCategory] = useState<string>('all');
  const [categorySubFilter, setCategorySubFilter] = useState<string>('All');
  const [categorySortBy, setCategorySortBy] = useState<
    'popular' | 'price_asc' | 'price_desc' | 'rating'
  >('popular');
  const [sectionPageKind, setSectionPageKind] = useState<
    'home_section' | 'trending' | 'categories' | 'stores'
  >('home_section');
  const [sectionSortBy, setSectionSortBy] = useState<
    'popular' | 'price_asc' | 'price_desc' | 'rating'
  >('popular');

  // Detail Pages (Full-Page Views)
  const [detailProduct, setDetailProduct] = useState<Product | null>(null);
  const [detailShop, setDetailShop] = useState<Shop | null>(null);

  // Custom Order (Dropr +) prefill state
  const [anythingPrompt, setAnythingPrompt] = useState('');

  // Orders Tab selected order
  const [selectedOrderId, setSelectedOrderId] = useState<string>(orders[0]?.id || '');

  useEffect(() => {
    onActiveTabChange?.(activeTab);
    setLocationMenuOpen(false);
    setNotifOpen(false);
    setSearchFocused(false);
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
    }
  }, [activeTab, onActiveTabChange]);

  useEffect(() => {
    if (!locationMenuOpen && !notifOpen && !searchFocused) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setLocationMenuOpen(false);
        setNotifOpen(false);
        setSearchFocused(false);
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [locationMenuOpen, notifOpen, searchFocused]);

  useEffect(() => {
    if (!navSignal) return;
    setActiveTab(navSignal.tab);
    if (navSignal.orderId) setSelectedOrderId(navSignal.orderId);
    if (navSignal.plusMode) setPlusMode(navSignal.plusMode);
    if (navSignal.accountPanel) {
      setAccountPanelSignal({ panel: navSignal.accountPanel, seq: navSignal.seq });
    }
    if (navSignal.openSettings) {
      setOpenSettingsSeq((s) => s + 1);
    }
  }, [navSignal?.seq]);

  useEffect(() => {
    return () => {
      try {
        searchRecognitionRef.current?.stop();
      } catch {
        // Ignore cleanup errors
      }
    };
  }, []);

  const unreadNotifCount = notifications.filter((n) => n.unread).length;
  const activeOrdersList = orders.filter(
    (o) => o.status !== 'delivered' && o.status !== 'cancelled'
  );
  const primaryActiveOrder = activeOrdersList[0];
  const totalBagCount = cart.reduce((sum, i) => sum + i.quantity, 0);

  const openProductDetail = (p: Product) => {
    onTrackProductView(p.id);
    if (activeTab !== 'product') {
      productReturnTabRef.current = activeTab;
    }
    setDetailProduct(p);
    setActiveTab('product');
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
    }
  };

  const openShopDetail = (shop: Shop) => {
    if (activeTab !== 'shop') {
      shopReturnTabRef.current = activeTab;
    }
    setDetailShop(shop);
    setActiveTab('shop');
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
    }
  };

  const openSectionPage = (
    kind: 'home_section' | 'trending' | 'categories' | 'stores',
    overrideHomeSection?: HomeSectionFilter
  ) => {
    if (overrideHomeSection) {
      setHomeSection(overrideHomeSection);
    }
    if (activeTab !== 'section') {
      sectionReturnTabRef.current = activeTab === 'product' || activeTab === 'shop' ? 'home' : activeTab;
    }
    setSectionPageKind(kind);
    setActiveTab('section');
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
    }
  };

  const openExploreCategory = (catId: string) => {
    setExploreCategory(catId);
    setCategorySubFilter('All');
    if (catId === 'all') {
      setActiveTab('explore');
    } else {
      if (activeTab !== 'category') {
        categoryReturnTabRef.current =
          activeTab === 'explore' || activeTab === 'section' ? activeTab : 'home';
      }
      setActiveTab('category');
    }
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
    }
  };

  const commitSearchTerm = (term: string) => {
    const clean = term.trim();
    if (!clean) return;
    setSearchQuery(clean);
    setRecentSearches((prev) => [clean, ...prev.filter((t) => t !== clean)].slice(0, 5));
    setSearchFocused(false);
    setActiveTab('explore');
  };

  const handleVoiceSearch = () => {
    setVoiceNotice(null);
    if (voiceActive) {
      try {
        searchRecognitionRef.current?.stop();
      } catch {
        // Ignore
      }
      setVoiceActive(false);
      return;
    }

    const win = window as unknown as {
      SpeechRecognition?: new () => {
        lang: string;
        interimResults: boolean;
        maxAlternatives: number;
        onresult: (ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
        onerror: (ev: { error?: string }) => void;
        onend: () => void;
        start: () => void;
        stop: () => void;
      };
      webkitSpeechRecognition?: new () => {
        lang: string;
        interimResults: boolean;
        maxAlternatives: number;
        onresult: (ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
        onerror: (ev: { error?: string }) => void;
        onend: () => void;
        start: () => void;
        stop: () => void;
      };
    };

    const SpeechCtor = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!SpeechCtor) {
      setVoiceNotice('Voice search is unavailable in this browser. Type your search query above.');
      return;
    }

    const rec = new SpeechCtor();
    rec.lang = 'en-PK';
    rec.interimResults = false;
    rec.maxAlternatives = 1;
    searchRecognitionRef.current = rec;

    rec.onresult = (event) => {
      const transcript = event.results?.[0]?.[0]?.transcript?.trim();
      if (transcript) {
        setSearchQuery(transcript);
        setSearchFocused(true);
      }
    };
    rec.onerror = () => {
      setVoiceActive(false);
      setVoiceNotice('Could not capture voice input. Please type your search query.');
    };
    rec.onend = () => setVoiceActive(false);

    try {
      setVoiceActive(true);
      rec.start();
    } catch {
      setVoiceActive(false);
      setVoiceNotice('Unable to access microphone right now.');
    }
  };

  const handleBannerAction = (actionType: (typeof HOME_BANNERS)[number]['actionType']) => {
    if (actionType === 'explore_deals') {
      openSectionPage('home_section', 'deals_flash');
    } else if (actionType === 'account_plus') {
      setActiveTab('account');
      setAccountPanelSignal({ panel: 'rewards', seq: Date.now() });
    } else if (actionType === 'cat_groceries') {
      openExploreCategory('groceries');
    } else if (actionType === 'shop_dvago') {
      const dvago = shops.find((s) => s.id === 'shop_dvago');
      if (dvago) openShopDetail(dvago);
    }
  };

  const getCartQuantity = (productId: string) =>
    cart.filter((c) => c.product.id === productId).reduce((s, c) => s + c.quantity, 0);

  // Instant search matches for dropdown
  const instantProductMatches = searchQuery.trim()
    ? products
        .filter((p) => {
          const q = searchQuery.toLowerCase();
          return (
            p.name.toLowerCase().includes(q) ||
            (p.brand || '').toLowerCase().includes(q) ||
            p.category.toLowerCase().includes(q)
          );
        })
        .slice(0, 4)
    : [];

  const instantShopMatches = searchQuery.trim()
    ? shops
        .filter((s) => s.name.toLowerCase().includes(searchQuery.toLowerCase()))
        .slice(0, 3)
    : [];

  // Home special section products
  const previouslyBoughtIds = new Set(
    orders.flatMap((o) => o.items.map((i) => i.productId))
  );

  const allApprovedProducts = useMemo(
    () =>
      products.filter((p) => {
        const shop = shops.find((s) => s.id === p.shopId);
        return !shop || shop.approved;
      }),
    [products, shops]
  );

  const allBestSellerProducts = useMemo(() => {
    const picked = allApprovedProducts.filter(
      (p) =>
        p.isBestSeller ||
        p.isTrending ||
        (p.orderCount ?? 0) >= 120 ||
        (p.rating ?? 0) >= 4.7
    );
    const list = picked.length >= 6 ? picked : allApprovedProducts;
    return [...list].sort(
      (a, b) =>
        (b.isBestSeller ? 2 : b.isTrending ? 1 : 0) -
          (a.isBestSeller ? 2 : a.isTrending ? 1 : 0) ||
        (b.orderCount ?? 0) - (a.orderCount ?? 0)
    );
  }, [allApprovedProducts]);

  const trendingProductsList = useMemo(() => {
    const picked = allApprovedProducts.filter(
      (p) => p.isTrending || p.isBestSeller || (p.rating ?? 0) >= 4.7
    );
    return (picked.length >= 4 ? picked : allApprovedProducts).slice(0, 12);
  }, [allApprovedProducts]);

  const homeSectionProducts = useMemo(() => {
    if (homeSection === 'best_sellers') return allBestSellerProducts;
    if (homeSection === 'recommended') return allApprovedProducts.filter((p) => p.inStock);
    if (homeSection === 'trending') return trendingProductsList;
    if (homeSection === 'deals_flash') {
      return allApprovedProducts.filter(
        (p) => p.isDeal || p.isFlashSale || Boolean(p.discountPricePkr)
      );
    }
    if (homeSection === 'new_arrivals') {
      return allApprovedProducts.filter((p) => p.isNewArrival || !p.image);
    }
    if (homeSection === 'fast_delivery') {
      return allApprovedProducts.filter((p) => {
        const shop = shops.find((s) => s.id === p.shopId);
        return (shop?.etaMinutes || 40) <= 28;
      });
    }
    if (homeSection === 'recent_buy_again') {
      return allApprovedProducts.filter(
        (p) => recentlyViewedIds.includes(p.id) || previouslyBoughtIds.has(p.id)
      );
    }
    return allApprovedProducts;
  }, [
    allApprovedProducts,
    allBestSellerProducts,
    trendingProductsList,
    homeSection,
    shops,
    recentlyViewedIds,
    previouslyBoughtIds,
  ]);

  const activeCategoryMeta = useMemo(
    () => categories.find((c) => c.id === exploreCategory) || null,
    [categories, exploreCategory]
  );

  const categoryTabShops = useMemo(
    () =>
      shops.filter(
        (s) => s.approved && (exploreCategory === 'all' || s.category === exploreCategory)
      ),
    [shops, exploreCategory]
  );

  const categoryTabProducts = useMemo(() => {
    const base = allApprovedProducts.filter((p) => {
      if (exploreCategory !== 'all' && p.category !== exploreCategory) return false;
      if (categorySubFilter !== 'All' && p.subcategory !== categorySubFilter) return false;
      return true;
    });
    return [...base].sort((a, b) => {
      if (categorySortBy === 'price_asc') {
        return (a.discountPricePkr ?? a.pricePkr) - (b.discountPricePkr ?? b.pricePkr);
      }
      if (categorySortBy === 'price_desc') {
        return (b.discountPricePkr ?? b.pricePkr) - (a.discountPricePkr ?? a.pricePkr);
      }
      if (categorySortBy === 'rating') {
        return (b.rating ?? 4.8) - (a.rating ?? 4.8);
      }
      return (b.orderCount ?? 0) - (a.orderCount ?? 0);
    });
  }, [allApprovedProducts, exploreCategory, categorySubFilter, categorySortBy]);

  const currentAddrObj = savedAddresses.find((a) => a.id === activeAddressId);
  const displayLocationTitle = activeLocation
    ? activeLocation.label
    : currentAddrObj
    ? `${currentAddrObj.label} · ${currentAddrObj.street}`
    : selectedZone;
  const displayLocationStatus =
    activeLocation?.mode === 'live'
      ? `Real-Time GPS · ${activeLocation.updatedAt || 'Live'}`
      : activeLocation?.mode === 'custom'
      ? 'Custom Location'
      : 'Real-Time Location Available';

  const sectionPageProducts = useMemo(() => {
    const base =
      sectionPageKind === 'trending' ? trendingProductsList : homeSectionProducts;
    return [...base].sort((a, b) => {
      if (sectionSortBy === 'price_asc') {
        return (a.discountPricePkr ?? a.pricePkr) - (b.discountPricePkr ?? b.pricePkr);
      }
      if (sectionSortBy === 'price_desc') {
        return (b.discountPricePkr ?? b.pricePkr) - (a.discountPricePkr ?? a.pricePkr);
      }
      if (sectionSortBy === 'rating') {
        return (b.rating ?? 4.8) - (a.rating ?? 4.8);
      }
      return (b.orderCount ?? 0) - (a.orderCount ?? 0);
    });
  }, [sectionPageKind, trendingProductsList, homeSectionProducts, sectionSortBy]);

  const renderProductCard = (
    product: Product,
    layout: 'rail' | 'trending_compact' | 'grid' = 'grid'
  ) => {
    const shop = shops.find((s) => s.id === product.shopId);
    const categoryLabel =
      categories.find((c) => c.id === product.category)?.label || product.category;
    const qty = getCartQuantity(product.id);
    const effectivePrice = product.discountPricePkr ?? product.pricePkr;
    const isFav = wishlistIds.includes(product.id);
    const discountPct =
      product.discountPricePkr && product.pricePkr > product.discountPricePkr
        ? Math.round(((product.pricePkr - product.discountPricePkr) / product.pricePkr) * 100)
        : 0;
    const isService = product.listingType === 'service';
    const ratingVal = product.rating ?? shop?.rating ?? 4.8;
    const boughtCount = product.orderCount ?? 130;

    if (layout === 'trending_compact') {
      return (
        <article
          key={product.id}
          className="w-[43vw] min-w-[152px] max-w-[172px] sm:w-[176px] shrink-0 snap-start bg-white dark:bg-[#191f20] border border-black/[0.06] dark:border-white/10 rounded-2xl p-2.5 flex flex-col justify-between transition-all duration-150 hover:border-[#0d9488]/60 shadow-[0_2px_10px_rgba(15,23,42,0.04)]"
        >
          <div>
            <button
              type="button"
              onClick={() => openProductDetail(product)}
              className="text-left block w-full"
            >
              <h3 className="text-xs font-bold text-stone-950 dark:text-white leading-tight line-clamp-1 hover:text-[#0d9488] dark:hover:text-[#5eead4]">
                {product.name}
              </h3>
            </button>
            <div className="flex items-baseline gap-1 mt-0.5">
              <span className="text-xs font-bold font-mono tabular-nums text-[#0f766e] dark:text-[#5eead4]">
                PKR {effectivePrice.toLocaleString()}
              </span>
              {product.discountPricePkr && (
                <span className="text-[10px] font-mono tabular-nums text-stone-400 line-through">
                  {product.pricePkr.toLocaleString()}
                </span>
              )}
            </div>

            <div
              role="button"
              tabIndex={0}
              onClick={() => openProductDetail(product)}
              onKeyDown={(e) => e.key === 'Enter' && openProductDetail(product)}
              className="mt-2 h-24 sm:h-28 bg-[#f5f6f8] dark:bg-[#232a2b] rounded-xl overflow-hidden relative cursor-pointer group"
            >
              <ImageWithFallback
                src={product.image}
                alt={product.name}
                category={product.category}
                label={product.name}
                className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
              />
              {discountPct > 0 && (
                <span className="absolute top-1.5 left-1.5 px-1.5 py-0.5 text-[9px] font-bold bg-[#0E766E] text-white rounded-md tabular-nums shadow-xs">
                  -{discountPct}%
                </span>
              )}
            </div>
          </div>

          <div className="mt-2 flex items-center justify-between gap-1.5">
            <div className="min-w-0 text-[10px] text-stone-500 dark:text-stone-400 leading-tight">
              <p className="font-semibold text-stone-700 dark:text-stone-300 truncate tabular-nums">
                {ratingVal.toFixed(1)}★ · {isService ? 'Today' : `${shop?.etaMinutes || 22}m`}
              </p>
              <p className="truncate">{shop?.name}</p>
            </div>

            {!product.inStock ? (
              <span className="text-[10px] font-medium text-stone-400 shrink-0">Out</span>
            ) : qty === 0 ? (
              <button
                type="button"
                onClick={() => onUpdateCart(product, 1, product.variations?.[0])}
                aria-label={`Add ${product.name}`}
                className="w-7 h-7 rounded-full bg-[#0d9488] hover:bg-[#0f766e] text-white flex items-center justify-center shrink-0 shadow-xs transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            ) : (
              <div className="inline-flex items-center gap-1 bg-[#e6f7f4] dark:bg-[#182c2a] border border-[#0d9488] rounded-full px-1 h-7 shrink-0">
                <button
                  type="button"
                  onClick={() => onUpdateCart(product, -1, product.variations?.[0])}
                  aria-label={`Remove one ${product.name}`}
                  className="w-4 h-4 flex items-center justify-center text-stone-800 dark:text-stone-100"
                >
                  <Minus className="w-2.5 h-2.5" />
                </button>
                <span className="text-[10px] font-mono font-bold tabular-nums text-[#0f766e] dark:text-[#5eead4]">
                  {qty}
                </span>
                <button
                  type="button"
                  onClick={() => onUpdateCart(product, 1, product.variations?.[0])}
                  aria-label={`Add one ${product.name}`}
                  className="w-4 h-4 flex items-center justify-center text-stone-800 dark:text-stone-100"
                >
                  <Plus className="w-2.5 h-2.5" />
                </button>
              </div>
            )}
          </div>
        </article>
      );
    }

    const isRail = layout === 'rail';

    return (
      <article
        key={product.id}
        className={`bg-white dark:bg-[#191f20] border border-black/[0.05] dark:border-white/10 rounded-2xl overflow-hidden flex flex-col justify-between transition-all duration-150 hover:-translate-y-0.5 hover:border-[#0E766E]/45 hover:shadow-[0_8px_22px_rgba(14,118,110,0.08)] shadow-[0_2px_12px_rgba(15,23,42,0.04)] ${
          isRail ? 'w-[48vw] min-w-[174px] max-w-[208px] sm:w-[208px] shrink-0 snap-start' : ''
        }`}
      >
        <div className="p-2 pb-0">
          <div
            role="button"
            tabIndex={0}
            onClick={() => openProductDetail(product)}
            onKeyDown={(e) => e.key === 'Enter' && openProductDetail(product)}
            className={`${
              isRail ? 'h-28 sm:h-32' : 'aspect-[4/3]'
            } bg-[#f2f3f5] dark:bg-[#232a2b] rounded-xl overflow-hidden relative cursor-pointer group`}
          >
            <ImageWithFallback
              src={product.image}
              alt={product.name}
              category={product.category}
              label={product.name}
              className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
            />
            {discountPct > 0 ? (
              <span className="absolute top-2 left-2 px-1.5 py-0.5 text-[10px] font-bold bg-[#0E766E] text-white rounded-md tabular-nums shadow-xs">
                -{discountPct}%
              </span>
            ) : isService ? (
              <span className="absolute top-2 left-2 inline-flex items-center gap-1 px-1.5 py-0.5 text-[10px] font-semibold bg-[#0d9488] text-white rounded-md shadow-xs">
                <Wrench className="w-2.5 h-2.5" />
                Service
              </span>
            ) : (
              <span className="absolute top-2 left-2 px-1.5 py-0.5 text-[10px] font-semibold bg-white/90 dark:bg-[#191f20]/90 text-stone-800 dark:text-stone-100 rounded-md shadow-xs">
                {categoryLabel}
              </span>
            )}
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onToggleWishlist(product.id);
              }}
              aria-label={`Favourite ${product.name}`}
              className="absolute top-2 right-2 w-7 h-7 rounded-full bg-white/95 dark:bg-[#191f20]/90 flex items-center justify-center text-stone-600 dark:text-stone-300 hover:text-rose-500 shadow-sm"
            >
              <Heart className={`w-3.5 h-3.5 ${isFav ? 'fill-rose-500 text-rose-500' : ''}`} />
            </button>
          </div>

          <div className="px-0.5 pt-2 pb-1.5 space-y-1">
            <div className="flex items-center justify-between gap-1.5 text-[10px] sm:text-[11px] text-stone-500 dark:text-stone-400">
              <button
                type="button"
                onClick={() => shop && openShopDetail(shop)}
                className="truncate font-semibold text-[#0d9488] dark:text-[#5eead4] hover:underline"
              >
                {shop?.name}
              </button>
              <span className="whitespace-nowrap tabular-nums">
                {isService ? product.serviceDuration || 'Today' : `${shop?.etaMinutes}m`}
              </span>
            </div>

            <button
              type="button"
              onClick={() => openProductDetail(product)}
              className="text-left block w-full"
            >
              <h3 className="text-xs sm:text-[13px] font-semibold text-stone-900 dark:text-stone-100 leading-snug line-clamp-2 min-h-[2.1rem] hover:text-[#0d9488] dark:hover:text-[#5eead4]">
                {product.name}
              </h3>
            </button>

            <div className="flex items-center gap-1 text-[10px]">
              <div className="flex items-center text-amber-500">
                <Star className="w-3 h-3 fill-current" />
              </div>
              <span className="font-semibold text-stone-700 dark:text-stone-300 tabular-nums">
                {ratingVal.toFixed(1)}
              </span>
              <span className="text-stone-400 dark:text-stone-500 tabular-nums">
                ({boughtCount}+)
              </span>
              <span className="text-stone-400 dark:text-stone-500 truncate">
                · {product.unit}
              </span>
            </div>
          </div>
        </div>

        <div className="px-2.5 pb-2.5 pt-2 border-t border-stone-100 dark:border-white/10 space-y-1.5">
          <div className="flex items-baseline gap-1.5 flex-wrap">
            <span className="text-[13px] sm:text-sm font-bold font-mono tabular-nums text-stone-950 dark:text-white whitespace-nowrap">
              PKR {effectivePrice.toLocaleString()}
            </span>
            {product.discountPricePkr && (
              <span className="text-[10px] font-mono tabular-nums text-stone-400 dark:text-stone-500 line-through whitespace-nowrap">
                PKR {product.pricePkr.toLocaleString()}
              </span>
            )}
          </div>

          {!product.inStock ? (
            <span className="block text-[11px] font-medium text-stone-400 dark:text-stone-500">
              Out of stock
            </span>
          ) : (
            <div className="grid grid-cols-2 gap-1.5">
              {qty === 0 ? (
                <button
                  type="button"
                  onClick={() => onUpdateCart(product, 1, product.variations?.[0])}
                  className="inline-flex items-center justify-center gap-1 h-7 sm:h-8 px-1.5 text-[11px] font-semibold text-white bg-[#0E766E] hover:bg-[#095c55] rounded-lg transition-colors whitespace-nowrap shadow-2xs"
                >
                  <Plus className="w-3 h-3 shrink-0" />
                  <span>{isService ? 'Book' : 'Add'}</span>
                </button>
              ) : (
                <div className="inline-flex items-center justify-between h-7 sm:h-8 px-1 bg-[#e6f7f4] dark:bg-[#182c2a] border border-[#0d9488] rounded-lg">
                  <button
                    type="button"
                    onClick={() => onUpdateCart(product, -1, product.variations?.[0])}
                    aria-label={`Remove one ${product.name}`}
                    className="w-5 h-5 flex items-center justify-center bg-white dark:bg-[#191f20] rounded-md text-stone-700 dark:text-stone-200 border border-stone-200 dark:border-white/10"
                  >
                    <Minus className="w-2.5 h-2.5" />
                  </button>
                  <span className="text-[11px] font-mono tabular-nums font-bold text-[#0f766e] dark:text-[#5eead4]">
                    {qty}
                  </span>
                  <button
                    type="button"
                    onClick={() => onUpdateCart(product, 1, product.variations?.[0])}
                    aria-label={`Add one ${product.name}`}
                    className="w-5 h-5 flex items-center justify-center bg-white dark:bg-[#191f20] rounded-md text-stone-700 dark:text-stone-200 border border-stone-200 dark:border-white/10"
                  >
                    <Plus className="w-2.5 h-2.5" />
                  </button>
                </div>
              )}
              <button
                type="button"
                onClick={() => onBuyNow(product, 1, product.variations?.[0])}
                className="inline-flex items-center justify-center h-7 sm:h-8 px-1.5 text-[11px] font-semibold text-[#0f766e] dark:text-[#5eead4] bg-[#e6f7f4] dark:bg-[#182c2a] hover:bg-[#ccfbf1] dark:hover:bg-[#1f3b38] rounded-lg transition-colors whitespace-nowrap"
              >
                {isService ? 'Book' : 'Buy'}
              </button>
            </div>
          )}
        </div>
      </article>
    );
  };

  return (
    <div
      className={
        activeTab === 'reels' || activeTab === 'product' || activeTab === 'dropr_custom'
          ? 'flex flex-col gap-3'
          : 'flex flex-col gap-3 pb-8'
      }
    >
      {/* 0. HOME STORIES STRIP (Shown right under top bar where system switcher used to sit) */}
      {activeTab === 'home' && (
        <StoriesStrip
          brandName={brandName}
          profile={profile}
          shops={shops}
          products={products}
          onOpenShopDetail={openShopDetail}
          onOpenProductDetail={openProductDetail}
          onUpdateCart={onUpdateCart}
        />
      )}

      {/* 1. HERO TOP BAR: REAL-TIME & CUSTOM LOCATION + PILL SEARCH + FILTER PILLS */}
      {activeTab === 'home' && (
        <section className="relative pt-1 pb-1.5 flex flex-col gap-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            {/* Real-Time & Custom Location Trigger */}
            <div className="relative flex items-center gap-2.5 min-w-0">
              <button
                type="button"
                onClick={() => setLocationMenuOpen((v) => !v)}
                aria-label="Choose live or custom location"
                className="w-9 h-9 rounded-full bg-white/95 dark:bg-[#1e2627] shadow-[0_2px_10px_rgba(15,23,42,0.06)] border border-white/80 dark:border-white/10 flex items-center justify-center shrink-0 hover:scale-[1.03] transition-transform"
              >
                {activeLocation?.mode === 'live' ? (
                  <Crosshair className="w-4 h-4 text-[#0d9488] dark:text-[#5eead4]" />
                ) : (
                  <MapPin className="w-4 h-4 text-[#0d9488] dark:text-[#5eead4]" />
                )}
              </button>
              <button
                type="button"
                onClick={() => setLocationMenuOpen((v) => !v)}
                className="min-w-0 text-left group"
              >
                <div className="flex items-center gap-1.5 text-[11px] text-stone-600 dark:text-stone-300">
                  <span className="font-semibold text-[#0f766e] dark:text-[#5eead4]">
                    {displayLocationStatus}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="underline decoration-stone-400/70 group-hover:text-stone-950 dark:group-hover:text-white">
                    Live / Custom
                  </span>
                </div>
                <p className="text-sm font-semibold text-stone-950 dark:text-white truncate max-w-[215px] sm:max-w-sm">
                  {displayLocationTitle}
                </p>
              </button>

              {locationMenuOpen && (
                <div className="absolute left-0 top-12 z-40 w-[310px] sm:w-80 bg-white dark:bg-[#191f20] border border-stone-200/80 dark:border-white/10 rounded-3xl shadow-2xl p-3.5 space-y-3">
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-bold text-stone-950 dark:text-white">
                      Delivery Location
                    </p>
                    <button
                      type="button"
                      onClick={() => setLocationMenuOpen(false)}
                      aria-label="Close location picker"
                      className="p-1 rounded-full text-stone-400 hover:text-stone-700 dark:hover:text-stone-200"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {/* Real-Time Location Detection */}
                  <div className="p-2.5 rounded-2xl bg-[#e6f7f4] dark:bg-[#182c2a] border border-[#b5e9df] dark:border-[#2a4d49] space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-semibold text-[#0f766e] dark:text-[#5eead4]">
                        Real-Time Location Available
                      </span>
                      {activeLocation?.mode === 'live' && (
                        <span className="text-[10px] font-mono text-[#0f766e] dark:text-[#5eead4] tabular-nums">
                          {activeLocation.accuracy
                            ? `Live · ±${Math.round(activeLocation.accuracy)}m`
                            : 'Active'}
                          {activeLocation.updatedAt ? ` · ${activeLocation.updatedAt}` : ''}
                        </span>
                      )}
                    </div>
                    {activeLocation?.mode === 'live' && (
                      <p className="text-[11px] text-stone-700 dark:text-stone-200 leading-snug">
                        {activeLocation.detail}
                      </p>
                    )}
                    <button
                      type="button"
                      disabled={isDetectingLocation}
                      onClick={() => {
                        void onDetectLiveLocation?.();
                      }}
                      className="w-full inline-flex items-center justify-center gap-1.5 py-2 px-3 text-xs font-semibold text-white bg-[#0E766E] hover:bg-[#095c55] rounded-full transition-colors disabled:opacity-60"
                    >
                      {isDetectingLocation ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Crosshair className="w-3.5 h-3.5" />
                      )}
                      <span>
                        {isDetectingLocation
                          ? 'Detecting live location...'
                          : 'Use My Real-Time Location'}
                      </span>
                    </button>
                    {onToggleContinuousGps && (
                      <label className="flex items-center justify-between gap-2 pt-1 text-[11px] text-stone-700 dark:text-stone-200 cursor-pointer">
                        <span>Auto-update GPS live as I move</span>
                        <input
                          type="checkbox"
                          checked={isContinuousGps}
                          onChange={() => onToggleContinuousGps()}
                          className="rounded border-stone-300 accent-[#0d9488]"
                        />
                      </label>
                    )}
                    {locationError && (
                      <p className="text-[11px] text-amber-800 dark:text-amber-300">
                        {locationError}
                      </p>
                    )}
                  </div>

                  {/* Custom Location Entry */}
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (!customLocInput.trim()) return;
                      onSetCustomLocation?.(customLocInput, customLocDetailInput);
                      setCustomLocInput('');
                      setCustomLocDetailInput('');
                      setLocationMenuOpen(false);
                    }}
                    className="space-y-2 pt-1 border-t border-stone-100 dark:border-white/10"
                  >
                    <p className="text-[11px] font-semibold text-stone-700 dark:text-stone-300">
                      Custom Location
                    </p>
                    <input
                      type="text"
                      value={customLocInput}
                      onChange={(e) => setCustomLocInput(e.target.value)}
                      placeholder="Area, neighborhood or city (e.g. Gulberg III)"
                      className="w-full px-3 py-2 text-xs bg-stone-50 dark:bg-[#232a2b] border border-stone-200 dark:border-white/10 rounded-xl text-stone-900 dark:text-stone-100 focus:outline-none focus:border-[#0d9488]"
                    />
                    <div className="flex items-center gap-1.5">
                      <input
                        type="text"
                        value={customLocDetailInput}
                        onChange={(e) => setCustomLocDetailInput(e.target.value)}
                        placeholder="Street / House # (optional)"
                        className="flex-1 min-w-0 px-3 py-2 text-xs bg-stone-50 dark:bg-[#232a2b] border border-stone-200 dark:border-white/10 rounded-xl text-stone-900 dark:text-stone-100 focus:outline-none focus:border-[#0d9488]"
                      />
                      <button
                        type="submit"
                        disabled={!customLocInput.trim()}
                        className="px-3.5 py-2 text-xs font-semibold text-white bg-[#0d9488] hover:bg-[#0f766e] disabled:opacity-40 rounded-xl whitespace-nowrap"
                      >
                        Set
                      </button>
                    </div>
                  </form>

                  {/* Saved Addresses */}
                  <div className="space-y-1.5 pt-1 border-t border-stone-100 dark:border-white/10 max-h-40 overflow-y-auto">
                    <p className="text-[11px] font-semibold text-stone-500 dark:text-stone-400">
                      Saved Addresses &amp; Zones
                    </p>
                    {savedAddresses.map((addr) => (
                      <button
                        key={addr.id}
                        type="button"
                        onClick={() => {
                          onSelectAddress(addr);
                          setLocationMenuOpen(false);
                        }}
                        className={`w-full text-left p-2 rounded-2xl text-xs border transition-colors ${
                          !activeLocation && addr.id === activeAddressId
                            ? 'border-[#0d9488] bg-[#e6f7f4] dark:bg-[#182c2a]'
                            : 'border-stone-200/80 dark:border-white/10 hover:bg-stone-50 dark:hover:bg-[#232a2b]'
                        }`}
                      >
                        <p className="font-semibold text-stone-900 dark:text-stone-100">
                          {addr.label} · {addr.zone}
                        </p>
                        <p className="text-stone-500 dark:text-stone-400 truncate">{addr.street}</p>
                      </button>
                    ))}
                    <select
                      value={selectedZone}
                      onChange={(e) => {
                        onChangeZone(e.target.value as KarachiZone);
                        setLocationMenuOpen(false);
                      }}
                      aria-label="Choose Karachi delivery zone"
                      className="w-full px-3 py-2 text-xs bg-stone-50 dark:bg-[#232a2b] border border-stone-200 dark:border-white/10 rounded-xl text-stone-900 dark:text-stone-100"
                    >
                      {KARACHI_ZONES.map((z) => (
                        <option key={z.zone} value={z.zone}>
                          {z.zone} ({z.phaseLabel})
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              )}
            </div>

            {/* Right Utilities: Wallet Pill & Notification Bell */}
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={onOpenWallet}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white/90 dark:bg-[#1e2627] hover:bg-white border border-white/80 dark:border-white/10 rounded-full shadow-[0_2px_10px_rgba(15,23,42,0.05)] text-xs font-medium min-h-[36px]"
              >
                <Wallet className="w-3.5 h-3.5 text-[#0d9488] dark:text-[#5eead4]" />
                <span className="font-mono tabular-nums font-semibold text-stone-950 dark:text-white">
                  PKR {walletBalancePkr.toLocaleString()}
                </span>
              </button>

              <button
                type="button"
                onClick={onOpenCart}
                aria-label="Open bag"
                className="relative w-9 h-9 rounded-full border border-white/80 dark:border-white/10 bg-white/90 dark:bg-[#1e2627] hover:bg-white shadow-[0_2px_10px_rgba(15,23,42,0.05)] flex items-center justify-center text-stone-800 dark:text-stone-100"
              >
                <ShoppingCart className="w-4 h-4" />
                {totalBagCount > 0 && (
                  <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-[#0E766E] text-white text-[10px] font-mono font-bold flex items-center justify-center">
                    {totalBagCount}
                  </span>
                )}
              </button>

              <div className="relative">
                <button
                  type="button"
                  onClick={() => setNotifOpen((v) => !v)}
                  aria-label="Open notifications"
                  className="relative w-9 h-9 rounded-full border border-white/80 dark:border-white/10 bg-white/90 dark:bg-[#1e2627] hover:bg-white shadow-[0_2px_10px_rgba(15,23,42,0.05)] flex items-center justify-center text-stone-800 dark:text-stone-100"
                >
                  <Bell className="w-4 h-4" />
                  {unreadNotifCount > 0 && (
                    <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-rose-600 text-white text-[10px] font-mono font-bold flex items-center justify-center">
                      {unreadNotifCount}
                    </span>
                  )}
                </button>

                {notifOpen && (
                  <div className="absolute right-0 top-11 z-30 w-80 bg-white dark:bg-[#191f20] border border-stone-200/80 dark:border-white/10 rounded-3xl shadow-2xl p-3.5 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-stone-900 dark:text-stone-100">
                        Notifications
                      </span>
                      <button
                        type="button"
                        onClick={onMarkNotificationsRead}
                        className="text-[11px] font-medium text-[#0d9488] dark:text-[#5eead4] hover:underline"
                      >
                        Mark all read
                      </button>
                    </div>
                    <div className="divide-y divide-stone-100 dark:divide-white/10 max-h-64 overflow-y-auto">
                      {notifications.map((n) => (
                        <button
                          key={n.id}
                          type="button"
                          onClick={() => {
                            onMarkNotificationsRead();
                            setNotifOpen(false);
                            const match = `${n.title} ${n.body}`.match(/#((?:DRP|NFX)-\d+)/i);
                            if (match) {
                              setSelectedOrderId(match[1].toUpperCase());
                              setActiveTab('orders');
                            } else if (/quote|request/i.test(`${n.title} ${n.body}`)) {
                              setActiveTab('dropr_custom');
                            } else {
                              setActiveTab('orders');
                            }
                          }}
                          className="w-full text-left py-2 px-1.5 rounded-xl hover:bg-stone-50 dark:hover:bg-[#232a2b] text-xs transition-colors"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span
                              className={`font-semibold ${
                                n.unread
                                  ? 'text-stone-900 dark:text-stone-100'
                                  : 'text-stone-500 dark:text-stone-400'
                              }`}
                            >
                              {n.title}
                            </span>
                            <span className="text-[10px] text-stone-400 shrink-0">{n.time}</span>
                          </div>
                          <p className="text-stone-600 dark:text-stone-300 mt-0.5">{n.body}</p>
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* 2. ROUNDED PILL SEARCH BAR */}
          <div className="relative">
            <div className="flex items-center gap-2 bg-white/95 dark:bg-[#1e2627] border border-white/80 dark:border-white/10 shadow-[0_2px_14px_rgba(15,23,42,0.06)] rounded-full px-4 py-2 focus-within:ring-2 focus-within:ring-[#0E766E]/25">
              <Search className="w-4 h-4 text-stone-500 dark:text-stone-400 shrink-0" />
              <input
                type="text"
                value={searchQuery}
                onFocus={() => setSearchFocused(true)}
                onChange={(e) => setSearchQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    commitSearchTerm(searchQuery);
                  }
                }}
                placeholder={`Search ${brandName}...`}
                className="flex-1 bg-transparent text-sm text-stone-900 dark:text-stone-100 placeholder:text-stone-400 dark:placeholder:text-stone-500 focus:outline-none min-w-0"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Clear search"
                  className="p-1 text-stone-400 hover:text-stone-700 dark:hover:text-stone-200"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
              <button
                type="button"
                onClick={handleVoiceSearch}
                aria-label="Voice search"
                className={`p-1.5 rounded-full transition-colors ${
                  voiceActive
                    ? 'bg-[#0E766E] text-white'
                    : 'text-stone-600 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-[#2a3233]'
                }`}
              >
                <Mic className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('explore')}
                aria-label="Open search filters"
                className="p-1.5 rounded-full text-stone-600 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-[#2a3233] transition-colors"
              >
                <SlidersHorizontal className="w-4 h-4" />
              </button>
            </div>
            {voiceNotice && (
              <p className="mt-1.5 text-[11px] text-amber-800 dark:text-amber-300 px-2">
                {voiceNotice}
              </p>
            )}

            {searchFocused && (
              <div className="absolute left-0 right-0 top-12 z-30 bg-white dark:bg-[#191f20] border border-stone-200/80 dark:border-white/10 rounded-3xl shadow-2xl p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-stone-900 dark:text-stone-100">
                    {searchQuery.trim() ? 'Instant Suggestions' : 'Recent & Trending Searches'}
                  </span>
                  <button
                    type="button"
                    onClick={() => setSearchFocused(false)}
                    className="text-xs text-stone-500 dark:text-stone-400 hover:text-stone-900 dark:hover:text-stone-100"
                  >
                    Close
                  </button>
                </div>

                {searchQuery.trim() ? (
                  <div className="space-y-2.5">
                    {instantProductMatches.map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => {
                          setSearchFocused(false);
                          openProductDetail(p);
                        }}
                        className="w-full text-left flex items-center justify-between py-1.5 text-xs text-stone-900 dark:text-stone-100 hover:text-[#0d9488] dark:hover:text-[#5eead4]"
                      >
                        <span className="font-medium">
                          {p.name}{' '}
                          <span className="text-stone-400 dark:text-stone-500">· {p.brand || p.category}</span>
                        </span>
                        <span className="font-mono font-semibold">
                          PKR {(p.discountPricePkr ?? p.pricePkr).toLocaleString()}
                        </span>
                      </button>
                    ))}
                    {instantShopMatches.map((s) => (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => {
                          setSearchFocused(false);
                          openShopDetail(s);
                        }}
                        className="w-full text-left flex items-center justify-between py-1.5 text-xs text-[#0d9488] dark:text-[#5eead4]"
                      >
                        <span className="font-semibold">Shop: {s.name}</span>
                        <span>{s.etaMinutes} min</span>
                      </button>
                    ))}
                    {instantProductMatches.length === 0 && instantShopMatches.length === 0 && (
                      <div className="flex items-center justify-between text-xs py-1">
                        <span className="text-stone-500 dark:text-stone-400">
                          Not in catalog — try Custom Request
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            setAnythingPrompt(searchQuery);
                            setSearchFocused(false);
                            setActiveTab('dropr_custom');
                          }}
                          className="font-semibold text-[#0d9488] dark:text-[#5eead4]"
                        >
                          Request &ldquo;{searchQuery}&rdquo;
                        </button>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                    <div>
                      <p className="text-stone-500 dark:text-stone-400 font-medium mb-1.5">Recent Searches</p>
                      <div className="flex flex-wrap gap-1.5">
                        {recentSearches.map((term) => (
                          <button
                            key={term}
                            type="button"
                            onClick={() => commitSearchTerm(term)}
                            className="px-3 py-1 bg-stone-100 dark:bg-[#232a2b] hover:bg-stone-200 dark:hover:bg-[#2d3638] rounded-full text-stone-800 dark:text-stone-200"
                          >
                            {term}
                          </button>
                        ))}
                      </div>
                    </div>
                    <div>
                      <p className="text-stone-500 dark:text-stone-400 font-medium mb-1.5">
                        Trending on {brandName}
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {TRENDING_SEARCHES.map((term) => (
                          <button
                            key={term}
                            type="button"
                            onClick={() => commitSearchTerm(term)}
                            className="px-3 py-1 bg-[#e6f7f4] dark:bg-[#182c2a] hover:bg-[#ccfbf1] dark:hover:bg-[#1f3b38] rounded-full text-[#0f766e] dark:text-[#5eead4] font-medium"
                          >
                            {term}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* 3. TOP HORIZONTAL FILTER PILLS (Matching Screenshot: Best Sellers, New Arrivals, Trending...) */}
          {activeTab === 'home' && (
            <div className="flex items-center gap-2 overflow-x-auto pt-0.5 pb-1">
              {HOME_SECTION_TABS.map((sec) => {
                const active = homeSection === sec.id;
                const PillIcon =
                  sec.id === 'best_sellers'
                    ? Trophy
                    : sec.id === 'new_arrivals'
                    ? Sparkles
                    : sec.id === 'trending'
                    ? TrendingUp
                    : null;
                return (
                  <button
                    key={sec.id}
                    type="button"
                    onClick={() => setHomeSection(sec.id)}
                    className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-full transition-all whitespace-nowrap shrink-0 ${
                      active
                        ? 'bg-[#0E766E] text-white shadow-[0_4px_14px_rgba(14,118,110,0.28)]'
                        : 'bg-white/90 dark:bg-[#1e2627] text-stone-800 dark:text-stone-200 shadow-[0_1px_6px_rgba(15,23,42,0.05)] hover:bg-white'
                    }`}
                  >
                    {PillIcon && <PillIcon className="w-3.5 h-3.5" />}
                    <span>{sec.label}</span>
                  </button>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* Desktop 5-Tab Customer Switcher (Hidden in Full-Screen Reels & Opened Product Detail) */}
      {activeTab !== 'reels' && activeTab !== 'product' && (
        <nav
          aria-label="Customer App Tabs"
          className="hidden md:flex items-center justify-between gap-2 bg-white/90 dark:bg-[#191f20] border border-black/[0.05] dark:border-white/10 rounded-full p-1 shadow-[0_2px_12px_rgba(15,23,42,0.04)]"
        >
          {(
            [
              { id: 'home', label: 'Home', icon: Home },
              { id: 'explore', label: 'Explore', icon: Compass },
              { id: 'dropr_custom', label: `${brandName} (+) · Flex`, icon: PlusCircle },
              { id: 'reels', label: 'Reels', icon: Clapperboard },
              { id: 'account', label: 'Account', icon: User },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            const active =
              tab.id === 'explore'
                ? activeTab === 'explore' ||
                  activeTab === 'category' ||
                  activeTab === 'section' ||
                  activeTab === 'shop'
                : activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`flex-1 inline-flex items-center justify-center gap-2 py-2 px-3.5 text-xs font-semibold rounded-full transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-[#0E766E] text-white shadow-[0_4px_12px_rgba(14,118,110,0.25)]'
                    : 'text-stone-600 dark:text-stone-300 hover:text-stone-950 dark:hover:text-white hover:bg-stone-100/80 dark:hover:bg-[#232a2b]'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </nav>
      )}

      {/* =====================================================================
          FEATURE 01: HOME SCREEN (Screenshot Bento + Pill Categories + Trending)
      ===================================================================== */}
      {activeTab === 'home' && (
        <div key="tab-home" className="space-y-5">
          {/* A. BEST SELLERS & SECTION SHOWCASE — Horizontal Side-Swipe Across All Categories */}
          {!isLoading && homeSectionProducts.length > 0 && (
            <section className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h2 className="text-xl font-bold text-stone-950 dark:text-white">
                    {HOME_SECTION_TABS.find((t) => t.id === homeSection)?.label || 'Best Sellers'}
                  </h2>
                  <p className="text-[11px] text-stone-500 dark:text-stone-400">
                    All categories ({homeSectionProducts.length} items) · swipe to browse
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => openSectionPage('home_section')}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-stone-700 dark:text-stone-300 hover:text-stone-950 dark:hover:text-white whitespace-nowrap shrink-0"
                >
                  <span>Shop all</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="flex items-stretch gap-2.5 sm:gap-3 overflow-x-auto snap-x snap-mandatory px-0.5 pb-1">
                {homeSectionProducts.map((p) => renderProductCard(p, 'rail'))}
              </div>
            </section>
          )}

          {/* B. CATEGORIES ("Get inspired" Pill Strip — NO Scrollbar Line Until Swiped) */}
          <section className="space-y-2.5">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-stone-950 dark:text-white">Categories</h2>
              <button
                type="button"
                onClick={() => openSectionPage('categories')}
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#0f766e] dark:text-[#5eead4] hover:underline whitespace-nowrap"
              >
                <span>View All ({categories.length})</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            {isLoading ? (
              <CategoryStripSkeleton count={8} />
            ) : (
              <div className="flex items-center gap-2.5 overflow-x-auto py-0.5">
                {HOME_8_CATEGORIES.map((cat) => {
                  const Icon = cat.icon;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() =>
                        cat.id === 'more'
                          ? openExploreCategory('all')
                          : openExploreCategory(cat.id)
                      }
                      className="group bg-white dark:bg-[#191f20] border border-black/[0.04] dark:border-white/10 hover:border-[#0d9488] rounded-full pl-1.5 pr-4 py-1.5 shadow-[0_2px_10px_rgba(15,23,42,0.04)] flex items-center gap-2.5 shrink-0 transition-all"
                    >
                      <span className="w-9 h-9 rounded-full bg-[#e6f7f4] dark:bg-[#182c2a] flex items-center justify-center shrink-0">
                        <Icon className="w-4 h-4 text-[#0d9488] dark:text-[#5eead4] stroke-[1.9]" />
                      </span>
                      <span className="text-xs font-semibold text-stone-900 dark:text-stone-100 whitespace-nowrap">
                        {cat.label}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </section>

          {/* C. TRENDING AT NEARFIX (Compact Side-Swipe Rail with Edge Peek) */}
          <section className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="text-lg font-bold text-stone-950 dark:text-white">
                  Trending at {brandName}
                </h2>
                <p className="text-[11px] text-stone-500 dark:text-stone-400">
                  Swipe sideways to compare trending items across stores
                </p>
              </div>
              <button
                type="button"
                onClick={() => openSectionPage('trending')}
                className="inline-flex items-center gap-1 text-xs font-semibold text-stone-700 dark:text-stone-300 hover:text-stone-950 dark:hover:text-white whitespace-nowrap shrink-0"
              >
                <span>Shop all</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            {isLoading ? (
              <ProductGridSkeleton count={6} />
            ) : (
              <div className="flex items-stretch gap-2.5 overflow-x-auto snap-x snap-mandatory px-0.5 pb-1">
                {trendingProductsList.map((p) => renderProductCard(p, 'trending_compact'))}
              </div>
            )}
          </section>

          {/* D. SPONSOR SECTION (Best Sellers-Style Header + Side-Swipeable Sponsor Cards) */}
          <section className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="text-xl font-bold text-stone-950 dark:text-white">
                  Sponsor
                </h2>
                <p className="text-[11px] text-stone-500 dark:text-stone-400">
                  Featured partner offers ({HOME_BANNERS.length} sponsors) · swipe to browse
                </p>
              </div>
              <button
                type="button"
                onClick={() => openSectionPage('stores')}
                className="inline-flex items-center gap-1 text-xs font-semibold text-stone-700 dark:text-stone-300 hover:text-stone-950 dark:hover:text-white whitespace-nowrap shrink-0"
              >
                <span>Shop all</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            <div
              ref={bannerScrollRef}
              onScroll={(e) => {
                const el = e.currentTarget;
                if (!el.clientWidth) return;
                const nextIdx = Math.round(el.scrollLeft / el.clientWidth);
                if (nextIdx >= 0 && nextIdx < HOME_BANNERS.length && nextIdx !== bannerIndex) {
                  setBannerIndex(nextIdx);
                }
              }}
              className="flex items-stretch overflow-x-auto snap-x snap-mandatory gap-3 scroll-smooth"
            >
              {HOME_BANNERS.map((banner) => (
                <div
                  key={banner.id}
                  className="w-full shrink-0 snap-center bg-white dark:bg-[#191f20] border border-black/[0.04] dark:border-white/10 shadow-[0_2px_14px_rgba(15,23,42,0.04)] rounded-3xl overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch"
                >
                  <div className="lg:col-span-5 h-36 sm:h-44 lg:h-auto lg:min-h-[165px] bg-[#f2f3f5] dark:bg-[#232a2b]">
                    <ImageWithFallback
                      src={banner.image}
                      alt={banner.title}
                      className="w-full h-full object-cover"
                    />
                  </div>

                  <div className="lg:col-span-7 p-4 sm:p-5 flex flex-col justify-between gap-3">
                    <div className="space-y-1.5">
                      <p className="text-xs font-semibold text-[#0d9488] dark:text-[#5eead4]">
                        {banner.kicker}
                      </p>
                      <h3 className="text-lg sm:text-2xl font-bold text-stone-950 dark:text-white leading-tight text-balance">
                        {banner.title}
                      </h3>
                      <p className="text-xs sm:text-sm text-stone-600 dark:text-stone-300 max-w-xl">
                        {banner.subtitle}
                      </p>
                    </div>

                    <div className="flex items-end justify-between gap-3">
                      <div className="space-y-1">
                        <p className="text-[11px] font-semibold uppercase tracking-wider text-stone-500 dark:text-stone-400">
                          Sponsor
                        </p>
                        <button
                          type="button"
                          onClick={() => handleBannerAction(banner.actionType)}
                          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[#0E766E] hover:bg-[#095c55] rounded-full shadow-[0_6px_16px_rgba(14,118,110,0.26)] transition-colors whitespace-nowrap min-h-[38px]"
                        >
                          <span>{banner.cta}</span>
                          <ArrowRight className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      <span className="text-[11px] font-medium text-stone-400 dark:text-stone-500 whitespace-nowrap pb-1">
                        Swipe for more →
                      </span>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            <div className="flex items-center justify-center gap-1.5">
              {HOME_BANNERS.map((b, idx) => (
                <button
                  key={b.id}
                  type="button"
                  onClick={() => {
                    setBannerIndex(idx);
                    const el = bannerScrollRef.current;
                    if (el) {
                      el.scrollTo({ left: idx * el.clientWidth, behavior: 'smooth' });
                    }
                  }}
                  aria-label={`Select banner ${idx + 1}`}
                  className={`h-1.5 rounded-full transition-all ${
                    bannerIndex === idx
                      ? 'w-5 bg-[#0E766E]'
                      : 'w-1.5 bg-stone-300 dark:bg-stone-600'
                  }`}
                />
              ))}
            </div>
          </section>

          {/* E. NEARBY SHOPS ("Stores Near You") */}
          <section className="space-y-2.5">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-lg font-bold text-stone-950 dark:text-white">
                  Stores Near You
                </h2>
                <p className="text-xs text-stone-500 dark:text-stone-400">
                  Distance, rating, delivery time, fee &amp; live open status
                </p>
              </div>
              <button
                type="button"
                onClick={() => openSectionPage('stores')}
                className="text-xs font-semibold text-[#0f766e] dark:text-[#5eead4] hover:underline whitespace-nowrap"
              >
                See all ({shops.filter((s) => s.approved).length})
              </button>
            </div>

            {isLoading ? (
              <ShopGridSkeleton count={4} />
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                {shops
                  .filter((s) => s.approved)
                  .slice(0, showAllHomeShops ? shops.length : 4)
                  .map((shop) => (
                    <button
                      key={shop.id}
                      type="button"
                      onClick={() => openShopDetail(shop)}
                      className="text-left bg-white dark:bg-[#191f20] border border-black/[0.04] dark:border-white/10 hover:border-[#0d9488] rounded-3xl p-3.5 shadow-[0_2px_14px_rgba(15,23,42,0.04)] transition-colors flex flex-col justify-between gap-2.5"
                    >
                      <div className="flex items-center gap-2.5">
                        <div className="w-11 h-11 rounded-2xl bg-[#f2f3f5] dark:bg-[#232a2b] overflow-hidden shrink-0">
                          <ImageWithFallback
                            src={shop.image}
                            alt={shop.name}
                            category={shop.category}
                            className="w-full h-full object-cover"
                          />
                        </div>
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-stone-950 dark:text-white truncate">
                            {shop.name}
                          </p>
                          <p className="text-xs text-stone-500 dark:text-stone-400 mt-0.5 truncate">
                            {shop.distanceKm || 1.2} km · {shop.rating}★ ·{' '}
                            <span
                              className={
                                shop.isOpen
                                  ? 'text-[#0d9488] dark:text-[#5eead4] font-semibold'
                                  : 'text-rose-600 dark:text-rose-400'
                              }
                            >
                              {shop.isOpen ? 'Open' : 'Closed'}
                            </span>
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center justify-between text-xs text-stone-600 dark:text-stone-400 pt-2 border-t border-stone-100 dark:border-white/10">
                        <span>{shop.etaMinutes} min ETA</span>
                        <span className="font-mono tabular-nums font-medium">
                          Fee PKR {shop.deliveryFeePkr}
                        </span>
                      </div>
                    </button>
                  ))}
              </div>
            )}
          </section>

          {/* F. ANYTHING REQUEST & FLEX PRICE */}
          <section className="bg-white dark:bg-[#191f20] border border-black/[0.04] dark:border-white/10 shadow-[0_2px_14px_rgba(15,23,42,0.04)] rounded-3xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="space-y-0.5 max-w-xl">
              <p className="text-xs font-semibold text-[#0d9488] dark:text-[#5eead4]">
                {brandName} Exclusive
              </p>
              <h2 className="text-base sm:text-lg font-bold text-stone-950 dark:text-white">
                Can&apos;t find it? Tell us what you need.
              </h2>
              <p className="text-xs text-stone-600 dark:text-stone-400">
                Type an item name, or send a photo or voice note in Custom Order — nearby shops send quotes or riders arrange it.
              </p>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (homeCustomInput.trim()) setAnythingPrompt(homeCustomInput.trim());
                setPlusMode('anything');
                setActiveTab('dropr_custom');
              }}
              className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 lg:w-[440px] shrink-0"
            >
              <input
                type="text"
                value={homeCustomInput}
                onChange={(e) => setHomeCustomInput(e.target.value)}
                placeholder="What are you looking for?"
                className="flex-1 min-w-0 px-3.5 py-2 text-sm bg-stone-50 dark:bg-[#232a2b] border border-stone-200 dark:border-white/10 rounded-full text-stone-900 dark:text-stone-100 placeholder:text-stone-400 focus:bg-white dark:focus:bg-[#191f20] focus:outline-none focus:border-[#0d9488] min-h-[38px]"
              />
              <div className="grid grid-cols-2 sm:flex items-center gap-2 shrink-0">
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-semibold text-white bg-[#0E766E] hover:bg-[#095c55] rounded-full whitespace-nowrap min-h-[38px] text-center shadow-xs transition-colors"
                >
                  Request Anything
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPlusMode('flex');
                    setActiveTab('dropr_custom');
                  }}
                  className="px-4 py-2 text-xs font-semibold text-[#0f766e] dark:text-[#5eead4] bg-[#e6f7f4] dark:bg-[#182c2a] hover:bg-[#ccfbf1] rounded-full whitespace-nowrap min-h-[38px] text-center"
                >
                  Flex Price
                </button>
              </div>
            </form>
          </section>

          {/* G. ACTIVE ORDER MINI-CARD & SUPPORT SHORTCUT */}
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-3">
            {primaryActiveOrder && (
              <div className="lg:col-span-8 bg-white dark:bg-[#191f20] border border-black/[0.04] dark:border-white/10 shadow-[0_2px_14px_rgba(15,23,42,0.04)] rounded-3xl p-4 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-full bg-[#e6f7f4] dark:bg-[#182c2a] flex items-center justify-center shrink-0">
                    <Navigation className="w-5 h-5 text-[#0d9488] dark:text-[#5eead4]" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-[#0d9488] dark:text-[#5eead4]">
                      Active Order · #{primaryActiveOrder.id}
                    </p>
                    <p className="text-sm font-semibold text-stone-950 dark:text-white truncate">
                      {STATUS_LABELS[primaryActiveOrder.status]} ·{' '}
                      {primaryActiveOrder.riderProgress}% route complete
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedOrderId(primaryActiveOrder.id);
                    setActiveTab('orders');
                  }}
                  className="px-4 py-2 text-xs font-semibold text-white bg-[#0E766E] hover:bg-[#095c55] rounded-full whitespace-nowrap shadow-xs transition-colors"
                >
                  Track Live
                </button>
              </div>
            )}

            <div
              className={`${
                primaryActiveOrder ? 'lg:col-span-4' : 'lg:col-span-12'
              } bg-white dark:bg-[#191f20] border border-black/[0.04] dark:border-white/10 shadow-[0_2px_14px_rgba(15,23,42,0.04)] rounded-3xl p-4 flex items-center justify-between gap-3`}
            >
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-stone-100 dark:bg-[#232a2b] flex items-center justify-center shrink-0">
                  <Headphones className="w-5 h-5 text-stone-700 dark:text-stone-300" />
                </div>
                <div>
                  <p className="text-xs font-semibold text-stone-950 dark:text-white">Need Help?</p>
                  <p className="text-[11px] text-stone-500 dark:text-stone-400">
                    24/7 order &amp; refund support
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setActiveTab('account');
                  setAccountPanelSignal({ panel: 'support', seq: Date.now() });
                }}
                className="px-4 py-2 text-xs font-semibold text-stone-800 dark:text-stone-200 bg-stone-100 dark:bg-[#232a2b] hover:bg-stone-200 rounded-full whitespace-nowrap"
              >
                Support
              </button>
            </div>
          </section>
        </div>
      )}

      {/* TAB 2: FEATURE 02 — EXPLORE SCREEN */}
      {activeTab === 'explore' && (
        <div key="tab-explore">
          <ExploreMarketplace
            brandName={brandName}
            selectedZone={selectedZone}
            onChangeZone={onChangeZone}
            categories={categories}
            collections={collections}
            shops={shops}
            products={products}
            cart={cart}
            wishlistIds={wishlistIds}
            favouriteShopIds={favouriteShopIds}
            recentlyViewedIds={recentlyViewedIds}
            priceDropWatchIds={priceDropWatchIds}
            searchQuery={searchQuery}
            onChangeSearchQuery={setSearchQuery}
            exploreCategory={exploreCategory}
            onSelectExploreCategory={setExploreCategory}
            onOpenCategoryTab={openExploreCategory}
            notifications={notifications}
            onMarkNotificationsRead={onMarkNotificationsRead}
            onUpdateCart={onUpdateCart}
            onBuyNow={onBuyNow}
            onToggleWishlist={onToggleWishlist}
            onToggleFavouriteShop={onToggleFavouriteShop}
            onTogglePriceDropWatch={onTogglePriceDropWatch}
            onOpenProductDetail={openProductDetail}
            onOpenShopDetail={openShopDetail}
            onRequestCustom={(prefill) => {
              if (prefill) setAnythingPrompt(prefill);
              setActiveTab('dropr_custom');
            }}
            isLoading={isLoading}
          />
        </div>
      )}

      {/* TAB 2B: DEDICATED CATEGORY TAB (Opens cleanly whenever a category is tapped) */}
      {activeTab === 'category' && (
        <div key={`tab-category-${exploreCategory}`} className="space-y-4">
          {/* Category Tab Header */}
          <section className="bg-white dark:bg-[#191f20] border border-black/[0.05] dark:border-white/10 rounded-3xl p-3.5 sm:p-4 shadow-[0_2px_14px_rgba(15,23,42,0.04)] space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2.5">
              <div className="flex items-center gap-2.5 min-w-0">
                <button
                  type="button"
                  onClick={() => setActiveTab(categoryReturnTabRef.current || 'home')}
                  aria-label="Back"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-stone-100 dark:bg-[#232a2b] hover:bg-stone-200 text-xs font-semibold text-stone-800 dark:text-stone-100 shrink-0"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Back</span>
                </button>
                <div className="min-w-0">
                  <h1 className="text-lg sm:text-xl font-bold text-stone-950 dark:text-white truncate">
                    {activeCategoryMeta?.label || 'Category'}
                  </h1>
                  <p className="text-[11px] text-stone-500 dark:text-stone-400 truncate">
                    {categoryTabProducts.length} items · {categoryTabShops.length} verified stores in{' '}
                    {selectedZone}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <select
                  value={categorySortBy}
                  onChange={(e) =>
                    setCategorySortBy(
                      e.target.value as 'popular' | 'price_asc' | 'price_desc' | 'rating'
                    )
                  }
                  aria-label="Sort category products"
                  className="px-3 py-1.5 rounded-full text-xs font-medium bg-stone-100 dark:bg-[#232a2b] border border-black/[0.05] dark:border-white/10 text-stone-800 dark:text-stone-100"
                >
                  <option value="popular">Popular</option>
                  <option value="rating">Top Rated</option>
                  <option value="price_asc">Price: Low to High</option>
                  <option value="price_desc">Price: High to Low</option>
                </select>

                <button
                  type="button"
                  onClick={() => {
                    setExploreCategory('all');
                    setActiveTab('explore');
                  }}
                  className="px-3 py-1.5 rounded-full text-xs font-semibold text-[#0f766e] dark:text-[#5eead4] bg-[#e6f7f4] dark:bg-[#182c2a] whitespace-nowrap"
                >
                  All Explore
                </button>
              </div>
            </div>

            {/* Category Switcher Tabs */}
            <div className="flex items-center gap-2 overflow-x-auto pt-0.5 pb-0.5">
              {categories.map((cat) => {
                const active = cat.id === exploreCategory;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => openExploreCategory(cat.id)}
                    className={`px-3.5 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                      active
                        ? 'bg-[#0E766E] text-white shadow-xs'
                        : 'bg-stone-100 dark:bg-[#232a2b] text-stone-700 dark:text-stone-300 hover:bg-stone-200'
                    }`}
                  >
                    {cat.label}
                  </button>
                );
              })}
            </div>

            {/* Subcategories Strip */}
            {activeCategoryMeta?.subcategories && activeCategoryMeta.subcategories.length > 0 && (
              <div className="flex items-center gap-1.5 overflow-x-auto pt-1 border-t border-stone-100 dark:border-white/10">
                {['All', ...activeCategoryMeta.subcategories].map((sub) => (
                  <button
                    key={sub}
                    type="button"
                    onClick={() => setCategorySubFilter(sub)}
                    className={`px-3 py-1 rounded-full text-[11px] font-semibold whitespace-nowrap shrink-0 transition-colors ${
                      categorySubFilter === sub
                        ? 'bg-[#0d9488] text-white'
                        : 'bg-stone-50 dark:bg-[#1f2829] text-stone-600 dark:text-stone-300 border border-stone-200 dark:border-[#2a3738]'
                    }`}
                  >
                    {sub}
                  </button>
                ))}
              </div>
            )}
          </section>

          {/* Stores in this Category */}
          {categoryTabShops.length > 0 && (
            <section className="space-y-2">
              <h2 className="text-sm font-bold text-stone-900 dark:text-stone-100 px-0.5">
                Stores in {activeCategoryMeta?.label || 'Category'} ({categoryTabShops.length})
              </h2>
              <div className="flex items-stretch gap-2.5 overflow-x-auto snap-x snap-mandatory pb-1">
                {categoryTabShops.map((shop) => (
                  <button
                    key={shop.id}
                    type="button"
                    onClick={() => openShopDetail(shop)}
                    className="w-[220px] shrink-0 snap-start bg-white dark:bg-[#191f20] border border-black/[0.05] dark:border-white/10 hover:border-[#0d9488] rounded-2xl p-2.5 text-left flex items-center gap-2.5 shadow-[0_2px_10px_rgba(15,23,42,0.04)]"
                  >
                    <div className="w-11 h-11 rounded-xl overflow-hidden bg-stone-100 dark:bg-[#232a2b] shrink-0">
                      <ImageWithFallback
                        src={shop.image}
                        alt={shop.name}
                        category={shop.category}
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-stone-950 dark:text-white truncate">
                        {shop.name}
                      </p>
                      <p className="text-[11px] text-stone-500 dark:text-stone-400 truncate">
                        {shop.etaMinutes}m · {shop.rating}★ · Fee PKR {shop.deliveryFeePkr}
                      </p>
                    </div>
                  </button>
                ))}
              </div>
            </section>
          )}

          {/* Category Products Grid */}
          <section className="space-y-2.5">
            {categoryTabProducts.length === 0 ? (
              <div className="bg-white dark:bg-[#191f20] border border-black/[0.05] dark:border-white/10 rounded-3xl p-8 text-center space-y-2">
                <p className="text-sm font-semibold text-stone-900 dark:text-stone-100">
                  No matching items in this subcategory yet
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setCategorySubFilter('All');
                    setAnythingPrompt(
                      `Find ${activeCategoryMeta?.label || 'item'} from nearby shops`
                    );
                    setActiveTab('dropr_custom');
                  }}
                  className="px-4 py-2 text-xs font-semibold text-white bg-[#0d9488] rounded-full"
                >
                  Request via {brandName}+ Custom Order
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2.5 sm:gap-3">
                {categoryTabProducts.map((p) => renderProductCard(p, 'grid'))}
              </div>
            )}
          </section>
        </div>
      )}

      {/* TAB 2C: DEDICATED FULL-SIZE SECTION PAGE (Shop All / View All / See All) */}
      {activeTab === 'section' && (
        <div key={`tab-section-${sectionPageKind}-${homeSection}`} className="space-y-4">
          <section className="bg-white dark:bg-[#191f20] border border-black/[0.05] dark:border-white/10 rounded-3xl p-3.5 sm:p-4 shadow-[0_2px_14px_rgba(15,23,42,0.04)] flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex items-center gap-2.5 min-w-0">
              <button
                type="button"
                onClick={() => setActiveTab(sectionReturnTabRef.current || 'home')}
                aria-label="Back"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-stone-100 dark:bg-[#232a2b] hover:bg-stone-200 text-xs font-semibold text-stone-800 dark:text-stone-100 shrink-0"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Back</span>
              </button>
              <div className="min-w-0">
                <h1 className="text-lg sm:text-xl font-bold text-stone-950 dark:text-white truncate">
                  {sectionPageKind === 'trending'
                    ? `Trending at ${brandName}`
                    : sectionPageKind === 'categories'
                    ? 'All Categories'
                    : sectionPageKind === 'stores'
                    ? `Stores Near You · ${selectedZone}`
                    : HOME_SECTION_TABS.find((t) => t.id === homeSection)?.label || 'Best Sellers'}
                </h1>
                <p className="text-[11px] text-stone-500 dark:text-stone-400 truncate">
                  {sectionPageKind === 'categories'
                    ? `${categories.length} marketplace categories`
                    : sectionPageKind === 'stores'
                    ? `${shops.filter((s) => s.approved).length} verified partner stores`
                    : `${sectionPageProducts.length} items across all categories`}
                </p>
              </div>
            </div>

            {(sectionPageKind === 'home_section' || sectionPageKind === 'trending') && (
              <select
                value={sectionSortBy}
                onChange={(e) =>
                  setSectionSortBy(
                    e.target.value as 'popular' | 'price_asc' | 'price_desc' | 'rating'
                  )
                }
                aria-label="Sort section items"
                className="px-3 py-1.5 rounded-full text-xs font-medium bg-stone-100 dark:bg-[#232a2b] border border-black/[0.05] dark:border-white/10 text-stone-800 dark:text-stone-100"
              >
                <option value="popular">Popular</option>
                <option value="rating">Top Rated</option>
                <option value="price_asc">Price: Low to High</option>
                <option value="price_desc">Price: High to Low</option>
              </select>
            )}
          </section>

          {sectionPageKind === 'categories' ? (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
              {categories.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => openExploreCategory(cat.id)}
                  className="bg-white dark:bg-[#191f20] border border-black/[0.05] dark:border-white/10 hover:border-[#0d9488] rounded-2xl overflow-hidden text-left shadow-[0_2px_10px_rgba(15,23,42,0.04)] transition-all"
                >
                  <div className="aspect-[4/3] bg-stone-100 dark:bg-[#232a2b]">
                    <ImageWithFallback
                      src={cat.image}
                      alt={cat.label}
                      category={cat.id}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="p-3">
                    <p className="text-sm font-bold text-stone-950 dark:text-white truncate">
                      {cat.label}
                    </p>
                    <p className="text-[11px] text-stone-500 dark:text-stone-400 truncate mt-0.5">
                      {(cat.subcategories || []).slice(0, 3).join(' · ')}
                    </p>
                  </div>
                </button>
              ))}
            </div>
          ) : sectionPageKind === 'stores' ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {shops
                .filter((s) => s.approved)
                .map((shop) => (
                  <button
                    key={shop.id}
                    type="button"
                    onClick={() => openShopDetail(shop)}
                    className="text-left bg-white dark:bg-[#191f20] border border-black/[0.05] dark:border-white/10 hover:border-[#0d9488] rounded-2xl p-3.5 shadow-[0_2px_12px_rgba(15,23,42,0.04)] flex flex-col justify-between gap-2.5"
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-12 h-12 rounded-xl overflow-hidden bg-stone-100 dark:bg-[#232a2b] shrink-0">
                        <ImageWithFallback
                          src={shop.image}
                          alt={shop.name}
                          category={shop.category}
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-stone-950 dark:text-white truncate">
                          {shop.name}
                        </p>
                        <p className="text-xs text-stone-500 dark:text-stone-400 truncate">
                          {shop.zone} · {shop.rating}★ ({shop.reviewCount})
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center justify-between text-xs text-stone-600 dark:text-stone-400 pt-2 border-t border-stone-100 dark:border-white/10">
                      <span>{shop.etaMinutes} min ETA</span>
                      <span className="font-mono tabular-nums font-medium">
                        Fee PKR {shop.deliveryFeePkr}
                      </span>
                    </div>
                  </button>
                ))}
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2.5 sm:gap-3">
              {sectionPageProducts.map((p) => renderProductCard(p, 'grid'))}
            </div>
          )}
        </div>
      )}

      {/* TAB 2D: FULL-SIZE PRODUCT & SERVICE DETAIL PAGE */}
      {activeTab === 'product' && detailProduct && (
        <ProductDetailModal
          pageMode={true}
          product={detailProduct}
          shop={shops.find((s) => s.id === detailProduct.shopId)}
          isWishlisted={wishlistIds.includes(detailProduct.id)}
          cartQuantity={getCartQuantity(detailProduct.id)}
          relatedProducts={allApprovedProducts.filter(
            (p) => p.id !== detailProduct.id && p.category === detailProduct.category
          )}
          onClose={() => {
            setDetailProduct(null);
            setActiveTab(productReturnTabRef.current || 'home');
          }}
          onOpenShop={(shop) => openShopDetail(shop)}
          onSelectRelated={(p) => openProductDetail(p)}
          onToggleWishlist={onToggleWishlist}
          onAddToCart={(p, q, v) => onUpdateCart(p, q, v)}
          onBuyNow={(p, q, v) => {
            onBuyNow(p, q, v);
          }}
          myStoreProductIds={myStoreProductIds}
          sellerShops={sellerShops}
          activeSellerShopId={activeSellerShopId}
          onSelectActiveSellerShopId={onSelectActiveSellerShopId}
          onToggleAddToStore={onToggleAddToStore}
        />
      )}

      {/* TAB 2E: FULL-SIZE STOREFRONT DETAIL PAGE */}
      {activeTab === 'shop' && detailShop && (
        <ShopDetailModal
          pageMode={true}
          shop={detailShop}
          products={products}
          cart={cart}
          wishlistIds={wishlistIds}
          isFavourite={favouriteShopIds.includes(detailShop.id)}
          onClose={() => {
            setDetailShop(null);
            setActiveTab(shopReturnTabRef.current || 'home');
          }}
          onToggleFavourite={onToggleFavouriteShop}
          onAddProduct={(p, v) => onUpdateCart(p, 1, v ?? p.variations?.[0])}
          onUpdateCart={onUpdateCart}
          onToggleWishlist={onToggleWishlist}
          onOpenProduct={(p) => openProductDetail(p)}
          onBuyNow={(p, q, v) => {
            onBuyNow(p, q, v);
          }}
        />
      )}

      {/* TAB 3: FEATURE 03 — NEARFIX (+) ANYTHING REQUEST & FLEX OFFER PRICE */}
      {activeTab === 'dropr_custom' && (
        <div key="tab-dropr-custom">
          <DroprPlusScreen
            brandName={brandName}
            selectedZone={selectedZone}
            savedAddresses={savedAddresses}
            activeAddressId={activeAddressId}
            shops={shops}
            products={products}
            orders={orders}
            walletBalancePkr={walletBalancePkr}
            cartCount={totalBagCount}
            initialPrompt={anythingPrompt}
            initialMode={plusMode}
            onChangeMode={setPlusMode}
            authUser={authUser}
            isLoading={isLoading}
            onOpenCart={onOpenCart}
            onSubmitAnythingRequest={onSubmitAnythingRequest}
            onApproveQuote={onApproveQuote}
            onNegotiateQuote={onNegotiateQuote}
            onCancelOrder={onCancelOrder}
            onToggleFavouriteRequest={onToggleFavouriteRequest}
            onSendRequestChat={onSendRequestChat}
            onOpenOrderInOrdersTab={(orderId) => {
              setSelectedOrderId(orderId);
              setActiveTab('orders');
            }}
            onSubmitFlexDelivery={onSubmitFlexDelivery}
            onSelectFlexOffer={onSelectFlexOffer}
            onDeclineFlexOffer={onDeclineFlexOffer}
            onRaiseFlexOffer={onRaiseFlexOffer}
            onBack={() => setActiveTab('home')}
          />
        </div>
      )}

      {/* TAB 4A: FEATURE 04 — FULL-SCREEN INSTAGRAM-STYLE SHOPPABLE REELS */}
      {activeTab === 'reels' && (
        <div key="tab-reels">
          <ReelsScreen
            brandName={brandName}
            shops={shops}
            products={products}
            cart={cart}
            wishlistIds={wishlistIds}
            favouriteShopIds={favouriteShopIds}
            onToggleWishlist={onToggleWishlist}
            onToggleFavouriteShop={onToggleFavouriteShop}
            onUpdateCart={onUpdateCart}
            onOpenProductDetail={openProductDetail}
            onOpenShopDetail={openShopDetail}
            onOpenOrders={() => setActiveTab('orders')}
            onBack={() => setActiveTab('home')}
          />
        </div>
      )}

      {/* TAB 4B: ORDERS & TRACKING (Accessible from Account & Header Settings) */}
      {activeTab === 'orders' && (
        <div key="tab-orders">
          <OrdersScreen
            brandName={brandName}
            orders={orders}
            shops={shops}
            products={products}
            refunds={refunds}
            notifications={notifications}
            selectedOrderId={selectedOrderId}
            onSelectOrderId={setSelectedOrderId}
            onMarkNotificationsRead={onMarkNotificationsRead}
            onCancelOrder={onCancelOrder}
            onCancelPartialItem={onCancelPartialItem}
            onToggleRecurringOrder={onToggleRecurringOrder}
            onReorder={onReorder}
            onSubmitReview={onSubmitReview}
            onSubmitTicket={onSubmitTicket}
            onRequestRefund={onRequestRefund}
            onSendOrderChat={onSendRequestChat}
            onOpenShopDetail={openShopDetail}
            onSelectFlexOffer={onSelectFlexOffer}
            onDeclineFlexOffer={onDeclineFlexOffer}
            onRaiseFlexOffer={onRaiseFlexOffer}
            authUser={authUser}
            localRiderTracking={localRiderTracking}
            isLoading={isLoading}
          />
        </div>
      )}

      {/* TAB 5: FEATURE 05 — ACCOUNT SCREEN */}
      {activeTab === 'account' && (
        <div key="tab-account">
          <AccountScreen
            brandName={brandName}
            profile={profile}
            onUpdateProfile={onUpdateProfile}
            walletBuckets={walletBuckets}
            walletBalancePkr={walletBalancePkr}
            walletTxns={walletTxns}
            onTopUpWallet={onTopUpWallet}
            onWithdrawWallet={onWithdrawWallet}
            onRedeemPoints={onRedeemPoints}
            savedAddresses={savedAddresses}
            activeAddressId={activeAddressId}
            onSelectAddress={onSelectAddress}
            onAddAddress={onAddAddress}
            onUpdateAddress={onUpdateAddress}
            onDeleteAddress={onDeleteAddress}
            paymentMethods={paymentMethods}
            onSetDefaultPayment={onSetDefaultPayment}
            onAddPaymentMethod={onAddPaymentMethod}
            onDeletePaymentMethod={onDeletePaymentMethod}
            hasDroprPlus={hasDroprPlus}
            onToggleDroprPlus={onToggleDroprPlus}
            promoCodes={promoCodes}
            referrals={referrals}
            onInviteFriend={onInviteFriend}
            familyMembers={familyMembers}
            onAddFamilyMember={onAddFamilyMember}
            onToggleFamilyMember={onToggleFamilyMember}
            notifPrefs={notifPrefs}
            onToggleNotifPref={onToggleNotifPref}
            sessions={sessions}
            onRevokeSession={onRevokeSession}
            orders={orders}
            refunds={refunds}
            shops={shops}
            products={products}
            wishlistIds={wishlistIds}
            favouriteShopIds={favouriteShopIds}
            priceDropWatchIds={priceDropWatchIds}
            onToggleWishlist={onToggleWishlist}
            onToggleFavouriteShop={onToggleFavouriteShop}
            onTogglePriceDropWatch={onTogglePriceDropWatch}
            onToggleFavouriteRequest={onToggleFavouriteRequest}
            recentlyViewedIds={recentlyViewedIds}
            supportTickets={supportTickets}
            onSubmitTicket={onSubmitTicket}
            onUpdateCart={onUpdateCart}
            onReorder={onReorder}
            onOpenShopDetail={openShopDetail}
            onOpenProductDetail={openProductDetail}
            onNavigateTab={setActiveTab}
            onClearCache={onClearCache}
            onSwitchToMerchant={onSwitchToMerchant}
            authUser={authUser}
            isAuthBusy={isAuthBusy}
            isOffline={isOffline}
            onSignInGoogle={onSignInGoogle}
            onSignOutGoogle={onSignOutGoogle}
            onOpenAuthModal={onOpenAuthModal}
            initialPanelSignal={accountPanelSignal}
            settingsSignal={settingsSignal}
            openSettingsSignal={openSettingsSeq}
            isLoading={isLoading}
          />
        </div>
      )}

      {/* Compact Floating Bag Shortcut (Desktop) */}
      {totalBagCount > 0 &&
        activeTab !== 'orders' &&
        activeTab !== 'reels' &&
        activeTab !== 'product' &&
        activeTab !== 'dropr_custom' && (
        <div className="hidden md:flex fixed bottom-20 right-5 z-40 animate-slide-up">
          <button
            type="button"
            onClick={onOpenCart}
            className="inline-flex items-center gap-2 px-4 py-2 bg-[#0E766E] hover:bg-[#095c55] text-white rounded-full shadow-[0_8px_24px_rgba(14,118,110,0.32)] text-xs font-semibold transition-transform hover:scale-[1.03] whitespace-nowrap"
          >
            <ShoppingBag className="w-3.5 h-3.5 shrink-0" />
            <span className="font-mono tabular-nums">Bag · {totalBagCount}</span>
          </button>
        </div>
      )}

      {/* 10. FLOATING WHITE CAPSULE BOTTOM NAV + DETACHED DEEP TEAL CIRCULAR ACTION BUTTON (Hidden in Full-Screen Reels, Product Detail & Custom Requests) */}
      {activeTab !== 'reels' && activeTab !== 'product' && activeTab !== 'dropr_custom' && (
        <div className="fixed bottom-3 left-0 right-0 z-40 px-3 pointer-events-none">
          <div className="max-w-lg mx-auto flex items-center justify-center gap-2.5 pointer-events-auto">
            <nav
              aria-label="Customer bottom navigation"
              className="flex-1 bg-white/95 dark:bg-[#191f20]/95 backdrop-blur-md rounded-full shadow-[0_10px_30px_rgba(15,23,42,0.12)] border border-black/[0.06] dark:border-white/10 grid grid-cols-4 h-14 px-2"
            >
              {(
                [
                  { id: 'home', label: 'Home', icon: Home },
                  { id: 'explore', label: 'Explore', icon: Compass },
                  { id: 'reels', label: 'Reels', icon: Clapperboard },
                  { id: 'account', label: 'Account', icon: User },
                ] as const
              ).map((tab) => {
                const Icon = tab.icon;
                const active =
                  tab.id === 'explore'
                    ? activeTab === 'explore' ||
                      activeTab === 'category' ||
                      activeTab === 'section' ||
                      activeTab === 'shop'
                    : activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => {
                      if (tab.id === 'account') {
                        setAccountPanelSignal(null);
                        setOpenSettingsSeq(0);
                      }
                      setActiveTab(tab.id);
                    }}
                    className={`relative flex flex-col items-center justify-center text-[10px] rounded-full transition-colors ${
                      active
                        ? 'text-[#0E766E] dark:text-[#5eead4] font-bold'
                        : 'text-stone-500 dark:text-stone-400 hover:text-stone-900 dark:hover:text-stone-200 font-medium'
                    }`}
                  >
                    <span className="relative inline-flex items-center justify-center">
                      <Icon className={`w-5 h-5 ${active ? 'stroke-[2.2]' : 'stroke-[1.75]'}`} />
                    </span>
                    <span className="mt-0.5 truncate max-w-full px-1">{tab.label}</span>
                  </button>
                );
              })}
            </nav>

            <button
              type="button"
              onClick={() => setActiveTab('dropr_custom')}
              aria-label={`${brandName} Plus & Flex`}
              title={`${brandName}+ Custom & Flex`}
              className="w-14 h-14 rounded-full flex items-center justify-center shadow-[0_10px_28px_rgba(14,118,110,0.36)] transition-all active:scale-95 hover:scale-[1.03] shrink-0 bg-[#0E766E] hover:bg-[#095c55] text-white"
            >
              <Sparkles className="w-5 h-5" />
            </button>
          </div>
        </div>
      )}

      {activeTab !== 'product' && (
        <ProductDetailModal
          product={detailProduct}
          shop={shops.find((s) => s.id === detailProduct?.shopId)}
          isWishlisted={detailProduct ? wishlistIds.includes(detailProduct.id) : false}
          onClose={() => setDetailProduct(null)}
          onToggleWishlist={onToggleWishlist}
          onAddToCart={(p, q, v) => onUpdateCart(p, q, v)}
          onBuyNow={(p, q, v) => {
            onBuyNow(p, q, v);
            setDetailProduct(null);
          }}
          myStoreProductIds={myStoreProductIds}
          sellerShops={sellerShops}
          activeSellerShopId={activeSellerShopId}
          onSelectActiveSellerShopId={onSelectActiveSellerShopId}
          onToggleAddToStore={onToggleAddToStore}
        />
      )}

      {activeTab !== 'shop' && (
        <ShopDetailModal
          shop={detailShop}
          products={products}
          cart={cart}
          wishlistIds={wishlistIds}
          isFavourite={detailShop ? favouriteShopIds.includes(detailShop.id) : false}
          onClose={() => setDetailShop(null)}
          onToggleFavourite={onToggleFavouriteShop}
          onAddProduct={(p, v) => onUpdateCart(p, 1, v ?? p.variations?.[0])}
          onUpdateCart={onUpdateCart}
          onToggleWishlist={onToggleWishlist}
          onOpenProduct={(p) => {
            openProductDetail(p);
          }}
          onBuyNow={(p, q, v) => {
            setDetailShop(null);
            onBuyNow(p, q, v);
          }}
        />
      )}
    </div>
  );
};
