import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bell,
  Check,
  Filter,
  GitCompare,
  Heart,
  List,
  Map as MapIcon,
  Minus,
  Plus,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Star,
  Store,
  TrendingUp,
  X,
} from 'lucide-react';
import {
  AppNotification,
  CartItem,
  CategoryMeta,
  FeaturedCollection,
  KarachiZone,
  Product,
  Shop,
} from '../types/dropr';
import { KARACHI_ZONES } from '../data/seedData';
import { ImageWithFallback } from './ImageWithFallback';
import { ProductGridSkeleton, ShopGridSkeleton } from './Skeletons';

interface ExploreMarketplaceProps {
  brandName: string;
  selectedZone: KarachiZone;
  onChangeZone: (zone: KarachiZone) => void;
  categories: CategoryMeta[];
  collections: FeaturedCollection[];
  shops: Shop[];
  products: Product[];
  cart: CartItem[];
  wishlistIds: string[];
  favouriteShopIds: string[];
  recentlyViewedIds: string[];
  priceDropWatchIds: string[];
  searchQuery: string;
  onChangeSearchQuery: (q: string) => void;
  exploreCategory: string;
  onSelectExploreCategory: (catId: string) => void;
  notifications: AppNotification[];
  onMarkNotificationsRead: () => void;
  onUpdateCart: (product: Product, delta: number, variation?: string) => void;
  onBuyNow?: (product: Product, quantity: number, variation?: string) => void;
  onToggleWishlist: (productId: string) => void;
  onToggleFavouriteShop: (shopId: string) => void;
  onTogglePriceDropWatch: (productId: string) => void;
  onOpenProductDetail: (product: Product) => void;
  onOpenShopDetail: (shop: Shop) => void;
  onRequestCustom: (prefill?: string) => void;
  onOpenCategoryTab?: (catId: string) => void;
  isLoading?: boolean;
}

type DiscoveryMode =
  | 'all'
  | 'trending'
  | 'best_sellers'
  | 'new_arrivals'
  | 'deals'
  | 'near_you'
  | 'top_rated'
  | 'lowest_price'
  | 'recently_viewed'
  | 'wishlist';

type ShopFilterTab =
  | 'all'
  | 'groceries'
  | 'food'
  | 'pharmacy'
  | 'electronics'
  | 'fashion'
  | 'open_now'
  | 'top_rated'
  | 'fast_delivery'
  | 'new_shops';

type SortOption =
  | 'relevance'
  | 'popularity'
  | 'price_asc'
  | 'price_desc'
  | 'rating'
  | 'fastest_delivery'
  | 'nearest_shops';

const SHOP_PIN_POSITIONS: Record<string, { x: number; y: number }> = {
  shop_naheed: { x: 24, y: 66 },
  shop_dvago: { x: 34, y: 54 },
  shop_burns: { x: 52, y: 74 },
  shop_zari: { x: 64, y: 60 },
  shop_saddar_tech: { x: 46, y: 34 },
  shop_hardware: { x: 58, y: 26 },
  shop_bloom: { x: 76, y: 32 },
};

const SORT_OPTIONS: { id: SortOption; label: string }[] = [
  { id: 'relevance', label: 'Relevance' },
  { id: 'popularity', label: 'Popularity' },
  { id: 'price_asc', label: 'Price: Low to High' },
  { id: 'price_desc', label: 'Price: High to Low' },
  { id: 'rating', label: 'Highest Rated' },
  { id: 'fastest_delivery', label: 'Fastest Delivery' },
  { id: 'nearest_shops', label: 'Nearest Shops' },
];

export const ExploreMarketplace: React.FC<ExploreMarketplaceProps> = ({
  brandName,
  selectedZone,
  categories,
  shops,
  products,
  cart,
  wishlistIds,
  favouriteShopIds,
  recentlyViewedIds,
  priceDropWatchIds,
  searchQuery,
  onChangeSearchQuery,
  exploreCategory,
  onSelectExploreCategory,
  onOpenCategoryTab,
  onUpdateCart,
  onBuyNow,
  onToggleWishlist,
  onToggleFavouriteShop,
  onTogglePriceDropWatch,
  onOpenProductDetail,
  onOpenShopDetail,
  onRequestCustom,
  isLoading = false,
}) => {
  const [selectedSubcategory, setSelectedSubcategory] = useState<string>('All');
  const [compactView, setCompactView] = useState<boolean>(false);
  const [recentCategoryIds, setRecentCategoryIds] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem('nearfix_recent_explore_categories');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {
      // Ignore storage errors
    }
    return ['groceries', 'food', 'pharmacy', 'electronics'];
  });

  // Shops Discovery state
  const [shopFilter, setShopFilter] = useState<ShopFilterTab>('all');
  const [shopAreaFilter, setShopAreaFilter] = useState<string>('all');
  const [shopViewMode, setShopViewMode] = useState<'list' | 'map'>('list');
  const [selectedMapShopId, setSelectedMapShopId] = useState<string | null>(null);

  // Products Discovery & Brand state
  const [discoveryMode, setDiscoveryMode] = useState<DiscoveryMode>('all');
  const [selectedBrand, setSelectedBrand] = useState<string>('all');
  const [brandQuery, setBrandQuery] = useState('');

  // Advanced Filters Drawer/Panel & Sort popover state
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [sortMenuOpen, setSortMenuOpen] = useState(false);
  const [sortBy, setSortBy] = useState<SortOption>('relevance');
  const [minPrice, setMinPrice] = useState<string>('');
  const [maxPrice, setMaxPrice] = useState<string>('');
  const [maxDistanceKm, setMaxDistanceKm] = useState<number>(0); // 0 = any
  const [minRating, setMinRating] = useState<number>(0);
  const [onlyFastDelivery, setOnlyFastDelivery] = useState(false);
  const [onlyInStock, setOnlyInStock] = useState(false);
  const [onlyDiscounted, setOnlyDiscounted] = useState(false);
  const [onlyOpenShops, setOnlyOpenShops] = useState(false);
  const [specificShopId, setSpecificShopId] = useState<string>('all');
  const sortMenuRef = useRef<HTMLDivElement | null>(null);

  // Compare Products state
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [compareModalOpen, setCompareModalOpen] = useState(false);

  const approvedShops = useMemo(() => shops.filter((s) => s.approved), [shops]);

  useEffect(() => {
    if (!sortMenuOpen) return;
    const onDown = (e: MouseEvent) => {
      if (sortMenuRef.current && !sortMenuRef.current.contains(e.target as Node)) {
        setSortMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, [sortMenuOpen]);

  const activeFilterCount = [
    minPrice !== '',
    maxPrice !== '',
    maxDistanceKm > 0,
    minRating > 0,
    onlyFastDelivery,
    onlyInStock,
    onlyDiscounted,
    onlyOpenShops,
    specificShopId !== 'all',
    selectedBrand !== 'all',
  ].filter(Boolean).length;

  const recordRecentCategory = (catId: string) => {
    if (!catId || catId === 'all') return;
    setRecentCategoryIds((prev) => {
      const next = [catId, ...prev.filter((id) => id !== catId)].slice(0, 6);
      try {
        localStorage.setItem('nearfix_recent_explore_categories', JSON.stringify(next));
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  };

  const recentCategories = useMemo(() => {
    const resolved = recentCategoryIds
      .map((id) => categories.find((c) => c.id === id))
      .filter((c): c is CategoryMeta => Boolean(c));
    if (resolved.length > 0) return resolved;
    return categories.slice(0, 4);
  }, [recentCategoryIds, categories]);

  const clearAllFilters = () => {
    onSelectExploreCategory('all');
    setSelectedSubcategory('All');
    setSelectedBrand('all');
    setDiscoveryMode('all');
    setMinPrice('');
    setMaxPrice('');
    setMaxDistanceKm(0);
    setMinRating(0);
    setOnlyFastDelivery(false);
    setOnlyInStock(false);
    setOnlyDiscounted(false);
    setOnlyOpenShops(false);
    setSpecificShopId('all');
    onChangeSearchQuery('');
  };

  // Filtered Nearby & Category Shops
  const filteredShops = useMemo(() => {
    return approvedShops
      .filter((shop) => {
        if (exploreCategory !== 'all' && shop.category !== exploreCategory) return false;
        if (shopAreaFilter !== 'all' && shop.zone !== shopAreaFilter) return false;
        if (shopFilter === 'open_now' && !shop.isOpen) return false;
        if (shopFilter === 'top_rated' && shop.rating < 4.8) return false;
        if (shopFilter === 'fast_delivery' && shop.etaMinutes > 30) return false;
        if (shopFilter === 'new_shops' && shop.reviewCount > 200) return false;
        if (
          ['groceries', 'food', 'pharmacy', 'electronics', 'fashion'].includes(shopFilter) &&
          shop.category !== shopFilter
        ) {
          return false;
        }
        if (searchQuery.trim()) {
          const q = searchQuery.toLowerCase();
          if (
            !shop.name.toLowerCase().includes(q) &&
            !shop.category.toLowerCase().includes(q) &&
            !shop.zone.toLowerCase().includes(q)
          ) {
            return false;
          }
        }
        return true;
      })
      .sort((a, b) => (a.distanceKm || 1.5) - (b.distanceKm || 1.5));
  }, [approvedShops, exploreCategory, shopAreaFilter, shopFilter, searchQuery]);

  // Brand Aggregation
  const brandCards = useMemo(() => {
    const map = new Map<
      string,
      { brand: string; count: number; hasDeal: boolean; category: string }
    >();
    products.forEach((p) => {
      if (!p.brand) return;
      const prev = map.get(p.brand);
      if (prev) {
        prev.count += 1;
        if (p.discountPricePkr || p.isDeal) prev.hasDeal = true;
      } else {
        map.set(p.brand, {
          brand: p.brand,
          count: 1,
          hasDeal: Boolean(p.discountPricePkr || p.isDeal),
          category: p.category,
        });
      }
    });
    const list = Array.from(map.values());
    if (!brandQuery.trim()) return list;
    return list.filter((b) => b.brand.toLowerCase().includes(brandQuery.toLowerCase()));
  }, [products, brandQuery]);

  // Filtered & Sorted Products
  const filteredProducts = useMemo(() => {
    return products
      .filter((product) => {
        const shop = shops.find((s) => s.id === product.shopId);
        if (shop && !shop.approved) return false;

        // Category & Subcategory
        if (exploreCategory !== 'all' && product.category !== exploreCategory) return false;
        if (
          exploreCategory !== 'all' &&
          selectedSubcategory !== 'All' &&
          (product.subcategory || '').toLowerCase() !== selectedSubcategory.toLowerCase()
        ) {
          return false;
        }

        // Brand filter
        if (selectedBrand !== 'all' && product.brand !== selectedBrand) return false;

        // Discovery Mode
        if (discoveryMode === 'trending' && !product.isTrending) return false;
        if (discoveryMode === 'best_sellers' && !product.isBestSeller) return false;
        if (discoveryMode === 'new_arrivals' && !product.isNewArrival) return false;
        if (
          discoveryMode === 'deals' &&
          !product.discountPricePkr &&
          !product.isDeal &&
          !product.isFlashSale
        ) {
          return false;
        }
        if (discoveryMode === 'near_you' && (shop?.distanceKm || 5) > 1.8) return false;
        if (
          discoveryMode === 'top_rated' &&
          (product.rating || shop?.rating || 4.5) < 4.8
        ) {
          return false;
        }
        if (discoveryMode === 'recently_viewed' && !recentlyViewedIds.includes(product.id)) {
          return false;
        }
        if (discoveryMode === 'wishlist' && !wishlistIds.includes(product.id)) return false;

        // Advanced Filters
        const price = product.discountPricePkr ?? product.pricePkr;
        if (minPrice !== '' && price < Number(minPrice)) return false;
        if (maxPrice !== '' && price > Number(maxPrice)) return false;
        if (maxDistanceKm > 0 && (shop?.distanceKm || 99) > maxDistanceKm) return false;
        if (minRating > 0 && (product.rating || shop?.rating || 0) < minRating) return false;
        if (onlyFastDelivery && (shop?.etaMinutes || 45) > 30) return false;
        if (onlyInStock && !product.inStock) return false;
        if (onlyDiscounted && !product.discountPricePkr && !product.isDeal) return false;
        if (onlyOpenShops && shop && !shop.isOpen) return false;
        if (specificShopId !== 'all' && product.shopId !== specificShopId) return false;

        // Search
        if (searchQuery.trim()) {
          const q = searchQuery.toLowerCase();
          const matchName = product.name.toLowerCase().includes(q);
          const matchBrand = (product.brand || '').toLowerCase().includes(q);
          const matchShop = (shop?.name || '').toLowerCase().includes(q);
          const matchCat = product.category.toLowerCase().includes(q);
          const matchSub = (product.subcategory || '').toLowerCase().includes(q);
          if (!matchName && !matchBrand && !matchShop && !matchCat && !matchSub) return false;
        }
        return true;
      })
      .sort((a, b) => {
        const priceA = a.discountPricePkr ?? a.pricePkr;
        const priceB = b.discountPricePkr ?? b.pricePkr;
        const shopA = shops.find((s) => s.id === a.shopId);
        const shopB = shops.find((s) => s.id === b.shopId);

        if (discoveryMode === 'lowest_price' || sortBy === 'price_asc') return priceA - priceB;
        if (sortBy === 'price_desc') return priceB - priceA;
        if (sortBy === 'popularity') return (b.orderCount || 100) - (a.orderCount || 100);
        if (sortBy === 'rating') {
          return (b.rating || shopB?.rating || 0) - (a.rating || shopA?.rating || 0);
        }
        if (sortBy === 'fastest_delivery') {
          return (shopA?.etaMinutes || 40) - (shopB?.etaMinutes || 40);
        }
        if (sortBy === 'nearest_shops') {
          return (shopA?.distanceKm || 5) - (shopB?.distanceKm || 5);
        }
        return 0;
      });
  }, [
    products,
    shops,
    exploreCategory,
    selectedSubcategory,
    selectedBrand,
    discoveryMode,
    recentlyViewedIds,
    wishlistIds,
    minPrice,
    maxPrice,
    maxDistanceKm,
    minRating,
    onlyFastDelivery,
    onlyInStock,
    onlyDiscounted,
    onlyOpenShops,
    specificShopId,
    searchQuery,
    sortBy,
  ]);

  const activeCategoryMeta = useMemo(
    () => categories.find((c) => c.id === exploreCategory) || null,
    [categories, exploreCategory]
  );

  const getCartQuantity = (productId: string) =>
    cart.filter((c) => c.product.id === productId).reduce((s, c) => s + c.quantity, 0);

  const toggleCompare = (productId: string) => {
    setCompareIds((prev) => {
      if (prev.includes(productId)) return prev.filter((id) => id !== productId);
      if (prev.length >= 3) return [...prev.slice(1), productId];
      return [...prev, productId];
    });
  };

  const compareProducts = products.filter((p) => compareIds.includes(p.id));
  const selectedMapShop =
    filteredShops.find((s) => s.id === selectedMapShopId) || filteredShops[0] || null;

  return (
    <div className="space-y-3 pb-1">
      {/* =====================================================================
          1. INSTAGRAM-STYLE EXPLORE SEARCH BAR WITH FILTER & SORT INSIDE
      ===================================================================== */}
      <section className="space-y-2.5">
        <div className="relative flex items-center gap-1.5 bg-black/[0.055] dark:bg-[#1f2829] border border-transparent focus-within:bg-white dark:focus-within:bg-[#191f20] focus-within:border-stone-300 dark:focus-within:border-[#2a3738] rounded-full pl-3.5 pr-1.5 py-1 transition-colors">
          <Search className="w-4 h-4 text-stone-500 dark:text-stone-400 shrink-0" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onChangeSearchQuery(e.target.value)}
            placeholder="Search"
            aria-label="Search Explore"
            className="flex-1 bg-transparent text-sm text-stone-900 dark:text-stone-100 placeholder:text-stone-500 dark:placeholder:text-stone-400 focus:outline-none min-w-0 py-1.5"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => onChangeSearchQuery('')}
              aria-label="Clear search"
              className="w-8 h-8 rounded-full flex items-center justify-center text-stone-500 hover:text-stone-800 dark:hover:text-stone-200 shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          )}

          {/* Icon-only Filter toggle inside Search Bar */}
          <button
            type="button"
            onClick={() => {
              setSortMenuOpen(false);
              setFiltersOpen((v) => !v);
            }}
            aria-label="Filter Explore results"
            title="Filters"
            className={`relative w-8 h-8 rounded-full flex items-center justify-center transition-colors shrink-0 ${
              filtersOpen || activeFilterCount > 0
                ? 'bg-[#0f766e] text-white'
                : 'text-stone-600 dark:text-stone-300 hover:bg-black/[0.06] dark:hover:bg-[#2a3738]'
            }`}
          >
            <Filter className="w-4 h-4" />
          </button>

          {/* Icon-only Sort menu inside Search Bar */}
          <div ref={sortMenuRef} className="relative shrink-0">
            <button
              type="button"
              onClick={() => setSortMenuOpen((v) => !v)}
              aria-label="Sort Explore results"
              aria-expanded={sortMenuOpen}
              title="Sort"
              className={`w-8 h-8 rounded-full flex items-center justify-center transition-colors shrink-0 ${
                sortMenuOpen || sortBy !== 'relevance'
                  ? 'bg-[#0f766e] text-white'
                  : 'text-stone-600 dark:text-stone-300 hover:bg-black/[0.06] dark:hover:bg-[#2a3738]'
              }`}
            >
              <SlidersHorizontal className="w-4 h-4" />
            </button>

            {sortMenuOpen && (
              <div
                role="menu"
                aria-label="Sort options"
                className="absolute right-0 top-11 z-40 w-48 bg-white dark:bg-[#191f20] border border-stone-200 dark:border-[#2a3738] rounded-2xl shadow-xl p-1.5 space-y-0.5 text-xs"
              >
                {SORT_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    role="menuitemradio"
                    aria-checked={sortBy === opt.id}
                    onClick={() => {
                      setSortBy(opt.id);
                      setSortMenuOpen(false);
                    }}
                    className={`w-full px-3 py-2 rounded-xl text-left flex items-center justify-between gap-2 transition-colors ${
                      sortBy === opt.id
                        ? 'bg-[#e6f7f4] dark:bg-[#182c2a] text-[#0f766e] dark:text-[#5eead4] font-semibold'
                        : 'text-stone-700 dark:text-stone-200 hover:bg-stone-50 dark:hover:bg-[#232a2b]'
                    }`}
                  >
                    <span>{opt.label}</span>
                    {sortBy === opt.id && <Check className="w-3.5 h-3.5 shrink-0" />}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* 6. EXPANDABLE FILTERS PANEL */}
        {filtersOpen && (
          <div className="bg-white dark:bg-[#191f20] border border-stone-200 dark:border-[#2a3738] rounded-2xl p-3 space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5 text-xs">
              <div>
                <label className="block text-stone-500 dark:text-stone-400 font-medium mb-1">
                  Min Price (PKR)
                </label>
                <input
                  type="number"
                  min={0}
                  value={minPrice}
                  onChange={(e) => setMinPrice(e.target.value)}
                  placeholder="0"
                  className="w-full px-3 py-2 bg-stone-50 dark:bg-[#1f2829] border border-stone-200 dark:border-[#2a3738] rounded-lg font-mono text-stone-900 dark:text-stone-100"
                />
              </div>
              <div>
                <label className="block text-stone-500 dark:text-stone-400 font-medium mb-1">
                  Max Price (PKR)
                </label>
                <input
                  type="number"
                  min={0}
                  value={maxPrice}
                  onChange={(e) => setMaxPrice(e.target.value)}
                  placeholder="Any"
                  className="w-full px-3 py-2 bg-stone-50 dark:bg-[#1f2829] border border-stone-200 dark:border-[#2a3738] rounded-lg font-mono text-stone-900 dark:text-stone-100"
                />
              </div>
              <div>
                <label className="block text-stone-500 dark:text-stone-400 font-medium mb-1">
                  Distance
                </label>
                <select
                  value={maxDistanceKm}
                  onChange={(e) => setMaxDistanceKm(Number(e.target.value))}
                  className="w-full px-3 py-2 bg-stone-50 dark:bg-[#1f2829] border border-stone-200 dark:border-[#2a3738] rounded-lg text-stone-900 dark:text-stone-100"
                >
                  <option value={0}>Any distance</option>
                  <option value={1}>Within 1 km</option>
                  <option value={2}>Within 2 km</option>
                  <option value={3.5}>Within 3.5 km</option>
                </select>
              </div>
              <div>
                <label className="block text-stone-500 dark:text-stone-400 font-medium mb-1">
                  Minimum Rating
                </label>
                <select
                  value={minRating}
                  onChange={(e) => setMinRating(Number(e.target.value))}
                  className="w-full px-3 py-2 bg-stone-50 dark:bg-[#1f2829] border border-stone-200 dark:border-[#2a3738] rounded-lg text-stone-900 dark:text-stone-100"
                >
                  <option value={0}>All ratings</option>
                  <option value={3}>3.0+ Stars</option>
                  <option value={4}>4.0+ Stars</option>
                  <option value={4.5}>4.5+ Stars</option>
                  <option value={4.8}>4.8+ Top Rated</option>
                </select>
              </div>
              <div>
                <label className="block text-stone-500 dark:text-stone-400 font-medium mb-1">
                  Specific Merchant
                </label>
                <select
                  value={specificShopId}
                  onChange={(e) => setSpecificShopId(e.target.value)}
                  className="w-full px-3 py-2 bg-stone-50 dark:bg-[#1f2829] border border-stone-200 dark:border-[#2a3738] rounded-lg text-stone-900 dark:text-stone-100"
                >
                  <option value="all">All verified shops</option>
                  {approvedShops.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2.5">
              <div className="flex flex-wrap items-center gap-2">
                {[
                  {
                    label: 'Express / Fast (≤30m)',
                    active: onlyFastDelivery,
                    toggle: () => setOnlyFastDelivery((v) => !v),
                  },
                  {
                    label: 'In Stock Only',
                    active: onlyInStock,
                    toggle: () => setOnlyInStock((v) => !v),
                  },
                  {
                    label: 'Discounted Offers',
                    active: onlyDiscounted,
                    toggle: () => setOnlyDiscounted((v) => !v),
                  },
                  {
                    label: 'Open Now',
                    active: onlyOpenShops,
                    toggle: () => setOnlyOpenShops((v) => !v),
                  },
                ].map((chip) => (
                  <button
                    key={chip.label}
                    type="button"
                    onClick={chip.toggle}
                    className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors ${
                      chip.active
                        ? 'bg-[#0f766e] text-white border-[#0f766e]'
                        : 'bg-stone-50 dark:bg-[#1f2829] text-stone-700 dark:text-stone-300 border-stone-200 dark:border-[#2a3738] hover:border-stone-300'
                    }`}
                  >
                    {chip.label}
                  </button>
                ))}
              </div>

              {activeFilterCount > 0 && (
                <button
                  type="button"
                  onClick={clearAllFilters}
                  className="text-xs font-semibold text-rose-600 hover:underline"
                >
                  Reset all filters
                </button>
              )}
            </div>
          </div>
        )}
      </section>

      {/* =====================================================================
          1A. COMPACT VIEW & RECENTLY VIEWED CHIPS (Matching Reference Picture)
      ===================================================================== */}
      <section className="space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => setCompactView((v) => !v)}
            aria-pressed={compactView}
            className={`text-sm text-[#0f766e] dark:text-[#5eead4] hover:underline whitespace-nowrap ${
              compactView ? 'font-semibold underline underline-offset-4' : 'font-medium'
            }`}
          >
            Compact view
          </button>
          {exploreCategory !== 'all' && (
            <button
              type="button"
              onClick={() => {
                onSelectExploreCategory('all');
                setSelectedSubcategory('All');
              }}
              className="text-xs font-semibold text-[#0f766e] dark:text-[#5eead4] hover:underline whitespace-nowrap"
            >
              All Market
            </button>
          )}
        </div>

        <div className="flex items-center gap-2 overflow-x-auto pb-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          <span className="text-xs sm:text-sm text-stone-500 dark:text-stone-400 whitespace-nowrap shrink-0">
            Recently viewed:
          </span>
          {recentCategories.map((cat) => {
            const active = exploreCategory === cat.id;
            return (
              <button
                key={`recent-${cat.id}`}
                type="button"
                onClick={() => {
                  const nextCat = active ? 'all' : cat.id;
                  onSelectExploreCategory(nextCat);
                  setSelectedSubcategory('All');
                  if (nextCat !== 'all') recordRecentCategory(nextCat);
                }}
                className={`px-3.5 py-1.5 rounded-xl text-xs sm:text-sm font-medium border transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-[#0f766e] text-white border-[#0f766e]'
                    : 'bg-white dark:bg-[#191f20] text-stone-800 dark:text-stone-200 border-stone-200 dark:border-[#2a3738] hover:border-[#0f766e]'
                }`}
              >
                {cat.label}
              </button>
            );
          })}
        </div>
      </section>

      {/* =====================================================================
          1B. BROWSE CATEGORIES (All Market + Category-First Marketplace Grid)
      ===================================================================== */}
      <section className="space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-semibold text-stone-900 dark:text-stone-100">
              Browse Categories
            </h2>
            <p className="text-xs text-stone-500 dark:text-stone-400">
              Category-first marketplace · select any category to inspect subcategories &amp; shops
            </p>
          </div>
          {exploreCategory !== 'all' && (
            <div className="flex items-center gap-2">
              {onOpenCategoryTab && (
                <button
                  type="button"
                  onClick={() => onOpenCategoryTab(exploreCategory)}
                  className="px-3 py-1.5 rounded-xl text-xs font-semibold bg-[#0f766e] text-white hover:bg-[#115e59] transition-colors"
                >
                  Open {activeCategoryMeta?.label || 'Category'} Page
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  onSelectExploreCategory('all');
                  setSelectedSubcategory('All');
                }}
                className="px-3 py-1.5 rounded-xl text-xs font-semibold bg-stone-100 dark:bg-[#1f2829] text-stone-700 dark:text-stone-200 border border-stone-200 dark:border-[#2a3738]"
              >
                All Categories
              </button>
            </div>
          )}
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-2.5 sm:gap-3">
          {/* All Market Card */}
          <button
            type="button"
            onClick={() => {
              onSelectExploreCategory('all');
              setSelectedSubcategory('All');
              setDiscoveryMode('all');
            }}
            className={`text-left rounded-2xl border transition-all min-w-0 ${
              compactView
                ? 'p-2.5 flex items-center gap-2.5'
                : 'p-3.5 flex flex-col justify-between'
            } ${
              exploreCategory === 'all'
                ? 'border-[#0f766e] bg-[#e6f7f4]/70 dark:bg-[#182c2a] ring-1 ring-[#0f766e]'
                : 'border-stone-200 dark:border-[#2a3738] bg-white dark:bg-[#191f20] hover:border-[#0f766e]'
            }`}
          >
            {compactView ? (
              <>
                <div className="w-9 h-9 rounded-lg bg-[#e6f7f4] dark:bg-[#1f2829] text-[#0f766e] dark:text-[#5eead4] flex items-center justify-center shrink-0">
                  <Store className="w-4 h-4" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-semibold text-stone-900 dark:text-stone-100 truncate">
                    All Market
                  </p>
                  <p className="text-[11px] font-mono tabular-nums text-stone-500 dark:text-stone-400 truncate">
                    {products.length} items
                  </p>
                </div>
              </>
            ) : (
              <>
                <div className="flex items-start justify-between gap-2 mb-3">
                  <div className="w-11 h-11 rounded-xl bg-[#e6f7f4] dark:bg-[#1f2829] text-[#0f766e] dark:text-[#5eead4] flex items-center justify-center shrink-0">
                    <Store className="w-5 h-5" />
                  </div>
                  <div className="text-right shrink-0 min-h-[44px] flex flex-col justify-center gap-1.5">
                    <p className="text-[11px] font-semibold text-[#0f766e] dark:text-[#5eead4] leading-none">
                      All
                    </p>
                    <p className="text-[11px] font-mono tabular-nums text-stone-500 dark:text-stone-400 leading-none">
                      {products.length} items
                    </p>
                  </div>
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-stone-900 dark:text-stone-100 truncate">
                    All Market
                  </p>
                  <p className="text-xs text-stone-500 dark:text-stone-400 truncate mt-0.5">
                    {categories.length} categories · {approvedShops.length} shops
                  </p>
                </div>
              </>
            )}
          </button>

          {categories.map((cat) => {
            const active = exploreCategory === cat.id;
            const catItemCount = products.filter((p) => p.category === cat.id).length;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => {
                  const nextCat = active ? 'all' : cat.id;
                  onSelectExploreCategory(nextCat);
                  setSelectedSubcategory('All');
                  if (nextCat !== 'all') recordRecentCategory(nextCat);
                }}
                className={`text-left rounded-2xl border transition-all min-w-0 ${
                  compactView
                    ? 'p-2.5 flex items-center gap-2.5'
                    : 'p-3.5 flex flex-col justify-between'
                } ${
                  active
                    ? 'border-[#0f766e] bg-[#e6f7f4]/70 dark:bg-[#182c2a] ring-1 ring-[#0f766e]'
                    : 'border-stone-200 dark:border-[#2a3738] bg-white dark:bg-[#191f20] hover:border-[#0f766e]'
                }`}
              >
                {compactView ? (
                  <>
                    <div className="w-9 h-9 rounded-lg bg-stone-100 dark:bg-[#232a2b] overflow-hidden shrink-0">
                      <ImageWithFallback
                        src={cat.image}
                        alt={cat.label}
                        category={cat.id}
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-semibold text-stone-900 dark:text-stone-100 truncate">
                        {cat.label}
                      </p>
                      <p className="text-[11px] font-mono tabular-nums text-stone-500 dark:text-stone-400 truncate">
                        {catItemCount} items
                      </p>
                    </div>
                  </>
                ) : (
                  <>
                    <div className="flex items-start justify-between gap-2 mb-3">
                      <div className="w-11 h-11 rounded-xl bg-stone-100 dark:bg-[#232a2b] overflow-hidden shrink-0">
                        <ImageWithFallback
                          src={cat.image}
                          alt={cat.label}
                          category={cat.id}
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <div className="text-right shrink-0 min-h-[44px] flex flex-col justify-center gap-1.5">
                        {cat.popular && (
                          <p className="text-[11px] font-semibold text-[#0f766e] dark:text-[#5eead4] leading-none">
                            Popular
                          </p>
                        )}
                        <p className="text-[11px] font-mono tabular-nums text-stone-500 dark:text-stone-400 leading-none">
                          {catItemCount} items
                        </p>
                      </div>
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-stone-900 dark:text-stone-100 truncate">
                        {cat.label}
                      </p>
                      {cat.subtitle && (
                        <p className="text-xs text-stone-500 dark:text-stone-400 truncate mt-0.5">
                          {cat.subtitle}
                        </p>
                      )}
                    </div>
                  </>
                )}
              </button>
            );
          })}
        </div>

        {activeCategoryMeta?.subcategories && activeCategoryMeta.subcategories.length > 0 && (
          <div className="bg-white dark:bg-[#191f20] border border-stone-200 dark:border-[#2a3738] rounded-2xl p-2.5 flex items-center gap-1.5 overflow-x-auto">
            {['All', ...activeCategoryMeta.subcategories].map((sub) => {
              const subActive = selectedSubcategory === sub;
              return (
                <button
                  key={sub}
                  type="button"
                  onClick={() => setSelectedSubcategory(sub)}
                  className={`px-3 py-1 rounded-full text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                    subActive
                      ? 'bg-[#0f766e] text-white'
                      : 'bg-stone-100 dark:bg-[#1f2829] text-stone-700 dark:text-stone-300 hover:bg-stone-200 dark:hover:bg-[#2a3738]'
                  }`}
                >
                  {sub}
                </button>
              );
            })}
          </div>
        )}
      </section>

      {/* =====================================================================
          2. DISCOVER NEARBY SHOPS + SHOP BY LOCATION + MAP VIEW
      ===================================================================== */}
      <section className="space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div>
            <h2 className="text-lg font-semibold text-stone-900 dark:text-stone-100">
              Nearby Shops ({filteredShops.length})
            </h2>
            <p className="text-xs text-stone-500 dark:text-stone-400">
              Verified Karachi merchants · click any store to browse its full Amazon-style catalog
            </p>
          </div>

          <div className="flex items-center gap-2">
            <select
              value={shopAreaFilter}
              onChange={(e) => setShopAreaFilter(e.target.value)}
              aria-label="Shop by location area"
              className="px-3 py-2 text-xs bg-white dark:bg-[#191f20] border border-stone-200 dark:border-[#2a3738] rounded-xl font-medium text-stone-800 dark:text-stone-100"
            >
              <option value="all">All Karachi Areas</option>
              {KARACHI_ZONES.map((z) => (
                <option key={z.zone} value={z.zone}>
                  {z.zone}
                </option>
              ))}
            </select>

            <div className="inline-flex items-center p-1 bg-white dark:bg-[#191f20] border border-stone-200 dark:border-[#2a3738] rounded-xl">
              <button
                type="button"
                onClick={() => setShopViewMode('list')}
                className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded-lg ${
                  shopViewMode === 'list'
                    ? 'bg-[#0f766e] text-white'
                    : 'text-stone-600 dark:text-stone-300'
                }`}
              >
                <List className="w-3.5 h-3.5" />
                <span>List</span>
              </button>
              <button
                type="button"
                onClick={() => setShopViewMode('map')}
                className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded-lg ${
                  shopViewMode === 'map'
                    ? 'bg-[#0f766e] text-white'
                    : 'text-stone-600 dark:text-stone-300'
                }`}
              >
                <MapIcon className="w-3.5 h-3.5" />
                <span>Map</span>
              </button>
            </div>
          </div>
        </div>

        {/* Shop Filter Pills */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          {(
            [
              { id: 'all', label: 'All Nearby' },
              { id: 'open_now', label: 'Open Now' },
              { id: 'top_rated', label: 'Top Rated (4.8★+)' },
              { id: 'fast_delivery', label: 'Fast Delivery (≤30m)' },
              { id: 'groceries', label: 'Grocery Stores' },
              { id: 'food', label: 'Restaurants' },
              { id: 'pharmacy', label: 'Medical Stores' },
              { id: 'electronics', label: 'Electronics' },
              { id: 'fashion', label: 'Clothing Shops' },
              { id: 'new_shops', label: 'Newly Registered' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setShopFilter(tab.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-xl border whitespace-nowrap shrink-0 transition-colors ${
                shopFilter === tab.id
                  ? 'bg-[#0E766E] text-white border-[#0E766E] shadow-xs'
                  : 'bg-white dark:bg-[#191f20] text-stone-700 dark:text-stone-300 border-stone-200 dark:border-[#2a3738] hover:border-[#0E766E]/40'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Map View or List View */}
        {isLoading ? (
          <ShopGridSkeleton
            count={3}
            columnsClass="grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 sm:gap-3"
          />
        ) : shopViewMode === 'map' ? (
          <div className="bg-white dark:bg-[#191f20] border border-stone-200 dark:border-[#2a3738] rounded-2xl p-3 grid grid-cols-1 lg:grid-cols-12 gap-3">
            <div className="lg:col-span-8 relative h-64 rounded-xl bg-[#e6f7f4]/60 dark:bg-[#1f2829] border border-stone-200 dark:border-[#2a3738] overflow-hidden">
              <div
                className="absolute inset-0 opacity-25"
                style={{
                  backgroundImage:
                    'linear-gradient(to right, #78716c 1px, transparent 1px), linear-gradient(to bottom, #78716c 1px, transparent 1px)',
                  backgroundSize: '36px 36px',
                }}
              />
              <div className="absolute top-3 left-3 bg-white/95 dark:bg-[#191f20]/95 border border-stone-200 dark:border-[#2a3738] px-3 py-1.5 rounded-lg text-[11px] font-medium text-stone-700 dark:text-stone-200">
                Karachi Live Shop Map · {selectedZone}
              </div>

              {filteredShops.map((shop) => {
                const pos = SHOP_PIN_POSITIONS[shop.id] || { x: 50, y: 50 };
                const active = selectedMapShop?.id === shop.id;
                return (
                  <button
                    key={shop.id}
                    type="button"
                    onClick={() => setSelectedMapShopId(shop.id)}
                    style={{ left: `${pos.x}%`, top: `${pos.y}%` }}
                    className={`absolute -translate-x-1/2 -translate-y-1/2 px-2.5 py-1 rounded-full text-[11px] font-semibold shadow-md transition-transform ${
                      active
                        ? 'bg-[#0f766e] text-white scale-110 z-20'
                        : 'bg-white dark:bg-[#191f20] text-stone-900 dark:text-stone-100 border border-stone-300 dark:border-[#2a3738] hover:border-[#0f766e]'
                    }`}
                  >
                    {shop.name.split(' ')[0]} · {shop.distanceKm || 1.2}km
                  </button>
                );
              })}
            </div>

            <div className="lg:col-span-4 flex flex-col justify-between bg-stone-50 dark:bg-[#1f2829] border border-stone-200 dark:border-[#2a3738] rounded-xl p-3.5">
              {selectedMapShop ? (
                <div className="space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-xs font-medium text-[#0f766e] dark:text-[#5eead4]">
                        {selectedMapShop.zone} · {selectedMapShop.distanceKm || 1.2} km away
                      </p>
                      <h3 className="text-base font-semibold text-stone-900 dark:text-stone-100 mt-0.5">
                        {selectedMapShop.name}
                      </h3>
                    </div>
                    {selectedMapShop.cnicVerified && (
                      <ShieldCheck className="w-4 h-4 text-[#0f766e] dark:text-[#5eead4] shrink-0" />
                    )}
                  </div>

                  <p className="text-xs text-stone-600 dark:text-stone-300">
                    {selectedMapShop.rating}★ ({selectedMapShop.reviewCount} reviews) ·{' '}
                    {selectedMapShop.etaMinutes} min ETA · Fee PKR{' '}
                    {selectedMapShop.deliveryFeePkr}
                  </p>
                  <p className="text-xs text-stone-500 dark:text-stone-400">
                    Hours: {selectedMapShop.openingHours} ·{' '}
                    <span
                      className={
                        selectedMapShop.isOpen
                          ? 'text-[#0f766e] dark:text-[#5eead4] font-semibold'
                          : 'text-red-600 dark:text-red-400'
                      }
                    >
                      {selectedMapShop.isOpen ? 'Open Now' : 'Closed'}
                    </span>
                  </p>

                  <button
                    type="button"
                    onClick={() => onOpenShopDetail(selectedMapShop)}
                    className="w-full py-2 text-xs font-semibold text-white bg-[#0f766e] hover:bg-[#115e59] rounded-xl"
                  >
                    Open Storefront
                  </button>
                </div>
              ) : (
                <p className="text-xs text-stone-500 dark:text-stone-400">
                  No shops match the selected filter.
                </p>
              )}
            </div>
          </div>
        ) : (
          <div
            className={
              compactView
                ? 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2'
                : 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 sm:gap-3'
            }
          >
            {filteredShops.map((shop) => {
              const isFav = favouriteShopIds.includes(shop.id);
              const shopItemCount = products.filter((p) => p.shopId === shop.id).length;

              if (compactView) {
                return (
                  <article
                    key={shop.id}
                    className="bg-white dark:bg-[#191f20] border border-stone-200 dark:border-[#2a3738] hover:border-[#0f766e] rounded-2xl p-2.5 flex items-center justify-between gap-2.5 transition-colors"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-10 h-10 rounded-xl bg-[#e6f7f4] dark:bg-[#1f2829] border border-stone-200 dark:border-[#2a3738] overflow-hidden shrink-0">
                        <ImageWithFallback
                          src={shop.image}
                          alt={shop.name}
                          category={shop.category}
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1">
                          <h3 className="text-xs font-semibold text-stone-900 dark:text-stone-100 truncate">
                            {shop.name}
                          </h3>
                          {shop.cnicVerified && (
                            <ShieldCheck
                              className="w-3 h-3 text-[#0f766e] dark:text-[#5eead4] shrink-0"
                              aria-label="Verified Merchant"
                            />
                          )}
                        </div>
                        <p className="text-[11px] text-stone-500 dark:text-stone-400 truncate tabular-nums">
                          {shop.rating}★ · {shop.etaMinutes}m · {shopItemCount} items
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => onOpenShopDetail(shop)}
                      className="px-3 py-1.5 text-xs font-semibold text-white bg-[#0E766E] hover:bg-[#095c55] rounded-xl whitespace-nowrap shrink-0 transition-colors"
                    >
                      Open
                    </button>
                  </article>
                );
              }

              return (
                <article
                  key={shop.id}
                  className="bg-white dark:bg-[#191f20] border border-stone-200 dark:border-[#2a3738] hover:border-[#0f766e] rounded-2xl p-3 flex flex-col justify-between gap-2 transition-colors"
                >
                  <div className="flex items-start justify-between gap-2.5">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-12 h-12 rounded-xl bg-[#e6f7f4] dark:bg-[#1f2829] border border-stone-200 dark:border-[#2a3738] overflow-hidden shrink-0">
                        <ImageWithFallback
                          src={shop.image}
                          alt={shop.name}
                          category={shop.category}
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <h3 className="text-sm font-semibold text-stone-900 dark:text-stone-100 truncate">
                            {shop.name}
                          </h3>
                          {shop.cnicVerified && (
                            <ShieldCheck
                              className="w-3.5 h-3.5 text-[#0f766e] dark:text-[#5eead4] shrink-0"
                              aria-label="Verified Merchant"
                            />
                          )}
                        </div>
                        <p className="text-xs text-stone-500 dark:text-stone-400 capitalize truncate">
                          {shop.category.replace('_', ' ')} · {shop.zone} · {shopItemCount} items
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => onToggleFavouriteShop(shop.id)}
                      aria-label={`Favourite ${shop.name}`}
                      className="p-1.5 text-stone-400 hover:text-rose-500 shrink-0"
                    >
                      <Heart className={`w-4 h-4 ${isFav ? 'fill-rose-500 text-rose-500' : ''}`} />
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-stone-600 dark:text-stone-300">
                    <span>{shop.distanceKm || 1.2} km</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-medium text-stone-900 dark:text-stone-100">
                      {shop.rating}★ ({shop.reviewCount})
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{shop.etaMinutes} min</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">Fee PKR {shop.deliveryFeePkr}</span>
                  </div>

                  <div className="flex items-center justify-between pt-2 border-t border-stone-100 dark:border-[#2a3738]">
                    <span
                      className={`text-xs font-semibold ${
                        shop.isOpen
                          ? 'text-[#0f766e] dark:text-[#5eead4]'
                          : 'text-red-600 dark:text-red-400'
                      }`}
                    >
                      {shop.isOpen ? 'Open Now' : 'Closed'} · {shop.openingHours}
                    </span>
                    <button
                      type="button"
                      onClick={() => onOpenShopDetail(shop)}
                      className="px-3.5 py-1.5 text-xs font-semibold text-white bg-[#0E766E] hover:bg-[#095c55] rounded-xl whitespace-nowrap transition-colors"
                    >
                      Open Store
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* =====================================================================
          4, 6 & 9. DISCOVER PRODUCTS + COMPARE + PRICE DROP ALERTS
      ===================================================================== */}
      <section className="space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div>
            <h2 className="text-lg font-semibold text-stone-900 dark:text-stone-100">
              Discover Products &amp; Services ({filteredProducts.length})
            </h2>
            <p className="text-xs text-stone-500 dark:text-stone-400">
              {selectedBrand !== 'all'
                ? `Brand: ${selectedBrand}`
                : 'Trending, deals, top-rated & lowest-price picks across Karachi'}
            </p>
          </div>

          <div className="flex items-center gap-2">
            {compareIds.length > 0 && (
              <button
                type="button"
                onClick={() => setCompareModalOpen(true)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#0f766e] hover:bg-[#115e59] rounded-xl"
              >
                <GitCompare className="w-3.5 h-3.5" />
                <span>Compare ({compareIds.length}/3)</span>
              </button>
            )}
            {(selectedBrand !== 'all' || discoveryMode !== 'all') && (
              <button
                type="button"
                onClick={clearAllFilters}
                className="text-xs font-semibold text-[#0f766e] dark:text-[#5eead4] hover:underline"
              >
                Reset view
              </button>
            )}
          </div>
        </div>

        {/* Discovery Mode Strip */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          {(
            [
              { id: 'all', label: 'All Listings' },
              { id: 'trending', label: 'Trending' },
              { id: 'best_sellers', label: 'Best Selling' },
              { id: 'new_arrivals', label: 'New Arrivals' },
              { id: 'deals', label: 'Discounted' },
              { id: 'near_you', label: 'Near You' },
              { id: 'top_rated', label: 'Top Rated' },
              { id: 'lowest_price', label: 'Lowest Price' },
              { id: 'recently_viewed', label: `Recently Viewed (${recentlyViewedIds.length})` },
              { id: 'wishlist', label: `Wishlist (${wishlistIds.length})` },
            ] as const
          ).map((mode) => (
            <button
              key={mode.id}
              type="button"
              onClick={() => setDiscoveryMode(mode.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-xl border whitespace-nowrap shrink-0 transition-colors ${
                discoveryMode === mode.id
                  ? 'bg-[#0f766e] text-white border-[#0f766e]'
                  : 'bg-white dark:bg-[#191f20] text-stone-700 dark:text-stone-300 border-stone-200 dark:border-[#2a3738] hover:border-stone-300'
              }`}
            >
              {mode.label}
            </button>
          ))}
        </div>

        {isLoading ? (
          <ProductGridSkeleton
            count={6}
            columnsClass="grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 sm:gap-3"
          />
        ) : filteredProducts.length === 0 ? (
          <div className="bg-white dark:bg-[#191f20] border border-stone-200 dark:border-[#2a3738] rounded-2xl p-6 text-center space-y-2.5">
            <p className="text-base font-semibold text-stone-900 dark:text-stone-100">
              No product matches these Explore filters
            </p>
            <p className="text-sm text-stone-500 dark:text-stone-400 max-w-md mx-auto">
              Clear filters or use {brandName} (+) Custom Order to source any exact brand or item.
            </p>
            <div className="flex items-center justify-center gap-2.5">
              <button
                type="button"
                onClick={clearAllFilters}
                className="px-4 py-2 text-xs font-semibold text-stone-800 dark:text-stone-200 bg-stone-100 dark:bg-[#1f2829] hover:bg-stone-200 dark:hover:bg-[#2a3738] rounded-xl"
              >
                Clear Filters
              </button>
              <button
                type="button"
                onClick={() => onRequestCustom(searchQuery)}
                className="px-4 py-2 text-xs font-semibold text-white bg-[#0f766e] hover:bg-[#115e59] rounded-xl"
              >
                Request via {brandName} (+)
              </button>
            </div>
          </div>
        ) : (
          <div
            className={
              compactView
                ? 'grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2'
                : 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3'
            }
          >
            {filteredProducts.map((product) => {
              const shop = shops.find((s) => s.id === product.shopId);
              const qty = getCartQuantity(product.id);
              const effectivePrice = product.discountPricePkr ?? product.pricePkr;
              const savingsPct = product.discountPricePkr
                ? Math.round(
                    ((product.pricePkr - product.discountPricePkr) / product.pricePkr) * 100
                  )
                : 0;
              const isFav = wishlistIds.includes(product.id);
              const isComparing = compareIds.includes(product.id);
              const isWatchingPrice = priceDropWatchIds.includes(product.id);
              const isService = product.listingType === 'service';
              const rating = product.rating || shop?.rating || 4.8;
              const orderCount = product.orderCount || 180;
              const defaultVar = product.variations?.[0];

              if (compactView) {
                return (
                  <article
                    key={product.id}
                    className="bg-white dark:bg-[#191f20] border border-stone-200 dark:border-[#2a3738] hover:border-[#0f766e] rounded-2xl p-2.5 flex items-center gap-3 transition-colors"
                  >
                    <button
                      type="button"
                      onClick={() => onOpenProductDetail(product)}
                      className="w-16 h-16 rounded-xl bg-stone-100 dark:bg-[#1f2829] overflow-hidden shrink-0"
                    >
                      <ImageWithFallback
                        src={product.image}
                        alt={product.name}
                        category={product.category}
                        label={product.name}
                        className="w-full h-full object-cover"
                      />
                    </button>

                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex items-center justify-between gap-2 text-[11px] text-stone-500 dark:text-stone-400">
                        <span className="truncate font-medium text-[#0f766e] dark:text-[#5eead4]">
                          {shop?.name}
                        </span>
                        <span className="shrink-0 tabular-nums">{rating.toFixed(1)}★</span>
                      </div>

                      <button
                        type="button"
                        onClick={() => onOpenProductDetail(product)}
                        className="text-left block w-full"
                      >
                        <h3 className="text-xs font-semibold text-stone-900 dark:text-stone-100 truncate">
                          {product.name}
                        </h3>
                      </button>

                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-bold font-mono tabular-nums text-stone-900 dark:text-stone-100">
                          PKR {effectivePrice.toLocaleString()}
                        </span>

                        {!product.inStock ? (
                          <span className="text-[11px] text-stone-400">Out of stock</span>
                        ) : qty === 0 ? (
                          <button
                            type="button"
                            onClick={() => onUpdateCart(product, 1, defaultVar)}
                            className="px-3 py-1 rounded-lg bg-[#0f766e] hover:bg-[#115e59] text-white text-xs font-semibold whitespace-nowrap shrink-0"
                          >
                            Add
                          </button>
                        ) : (
                          <div className="inline-flex items-center gap-1.5 bg-[#e6f7f4] dark:bg-[#1f2829] rounded-lg px-1.5 py-0.5 border border-[#b5e9df] dark:border-[#2a3738]">
                            <button
                              type="button"
                              onClick={() => onUpdateCart(product, -1, defaultVar)}
                              aria-label={`Remove one ${product.name}`}
                              className="w-5 h-5 flex items-center justify-center rounded bg-white dark:bg-[#191f20] text-stone-700 dark:text-stone-200"
                            >
                              <Minus className="w-3 h-3" />
                            </button>
                            <span className="text-xs font-mono tabular-nums font-bold text-stone-900 dark:text-stone-100">
                              {qty}
                            </span>
                            <button
                              type="button"
                              onClick={() => onUpdateCart(product, 1, defaultVar)}
                              aria-label={`Add one ${product.name}`}
                              className="w-5 h-5 flex items-center justify-center rounded bg-white dark:bg-[#191f20] text-stone-700 dark:text-stone-200"
                            >
                              <Plus className="w-3 h-3" />
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  </article>
                );
              }

              return (
                <article
                  key={product.id}
                  className="bg-white dark:bg-[#191f20] border border-stone-200 dark:border-[#2a3738] hover:border-[#0f766e] rounded-2xl overflow-hidden flex flex-col transition-transform duration-150 hover:-translate-y-0.5"
                >
                  <div
                    role="button"
                    tabIndex={0}
                    onClick={() => onOpenProductDetail(product)}
                    onKeyDown={(e) => e.key === 'Enter' && onOpenProductDetail(product)}
                    className="aspect-[4/3] bg-stone-100 dark:bg-[#1f2829] overflow-hidden relative cursor-pointer"
                  >
                    <ImageWithFallback
                      src={product.image}
                      alt={product.name}
                      category={product.category}
                      label={product.name}
                      className="w-full h-full object-cover"
                    />
                    {savingsPct > 0 ? (
                      <span className="absolute top-2.5 left-2.5 px-2 py-0.5 text-[11px] font-bold bg-rose-600 text-white rounded-md shadow-xs tabular-nums">
                        -{savingsPct}% Deal
                      </span>
                    ) : isService ? (
                      <span className="absolute top-2.5 left-2.5 px-2 py-0.5 text-[11px] font-semibold bg-[#0f766e] text-white rounded-md shadow-xs">
                        Verified Service
                      </span>
                    ) : null}
                    <div className="absolute top-2.5 right-2.5 flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onTogglePriceDropWatch(product.id);
                        }}
                        aria-label={`Price drop alert for ${product.name}`}
                        title="Notify me on price drop"
                        className={`w-8 h-8 rounded-full flex items-center justify-center shadow-sm ${
                          isWatchingPrice
                            ? 'bg-[#0f766e] text-white'
                            : 'bg-white/95 dark:bg-[#191f20]/90 text-stone-600 dark:text-stone-300 hover:text-[#0f766e]'
                        }`}
                      >
                        <Bell className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onToggleWishlist(product.id);
                        }}
                        aria-label={`Favourite ${product.name}`}
                        className="w-8 h-8 rounded-full bg-white/95 dark:bg-[#191f20]/90 flex items-center justify-center text-stone-600 dark:text-stone-300 hover:text-rose-500 shadow-sm"
                      >
                        <Heart className={`w-4 h-4 ${isFav ? 'fill-rose-500 text-rose-500' : ''}`} />
                      </button>
                    </div>
                  </div>

                  <div className="p-3.5 flex-1 flex flex-col justify-between gap-2.5">
                    <div className="space-y-1">
                      <div className="flex items-center justify-between gap-2 text-[11px] text-stone-500 dark:text-stone-400">
                        <button
                          type="button"
                          onClick={() => shop && onOpenShopDetail(shop)}
                          className="truncate font-semibold text-[#0f766e] dark:text-[#5eead4] hover:underline"
                        >
                          {shop?.name}
                        </button>
                        <span className="whitespace-nowrap">
                          {isService
                            ? product.serviceDuration || '45 min visit'
                            : `${shop?.etaMinutes || 25} min`}
                        </span>
                      </div>

                      <button
                        type="button"
                        onClick={() => onOpenProductDetail(product)}
                        className="text-left block w-full"
                      >
                        <h3 className="text-[15px] font-semibold text-stone-900 dark:text-stone-100 leading-snug line-clamp-2 hover:text-[#0f766e] dark:hover:text-[#5eead4]">
                          {product.name}
                        </h3>
                      </button>

                      {/* Amazon-style Ratings + Bought/Booked Count */}
                      <div className="flex items-center gap-1.5 text-xs">
                        <div className="inline-flex items-center gap-0.5 text-amber-500" aria-label={`Rated ${rating} out of 5`}>
                          <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-500" />
                          <span className="font-semibold text-stone-800 dark:text-stone-200 tabular-nums">
                            {rating.toFixed(1)}
                          </span>
                        </div>
                        <span className="text-stone-400">·</span>
                        <span className="text-[11px] text-stone-500 dark:text-stone-400 tabular-nums">
                          {orderCount.toLocaleString()}+ {isService ? 'booked' : 'bought'}
                        </span>
                      </div>

                      <p className="text-xs text-stone-500 dark:text-stone-400 line-clamp-1">
                        {product.highlights?.[0] || `${product.brand ? `${product.brand} · ` : ''}${product.unit}`}
                      </p>
                    </div>

                    <div className="space-y-2.5 pt-2 border-t border-stone-100 dark:border-[#2a3738]">
                      <div>
                        <div className="flex items-baseline gap-1.5 flex-wrap">
                          <span className="text-lg font-bold font-mono tabular-nums text-stone-900 dark:text-stone-100">
                            PKR {effectivePrice.toLocaleString()}
                          </span>
                          {product.discountPricePkr && (
                            <span className="text-xs font-mono tabular-nums text-stone-400 dark:text-stone-500 line-through">
                              PKR {product.pricePkr.toLocaleString()}
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-stone-500 dark:text-stone-400">
                          {product.deliveryNote ||
                            (shop ? `Delivered in ${shop.etaMinutes}m · Fee PKR ${shop.deliveryFeePkr}` : product.unit)}
                        </p>
                      </div>

                      {!product.inStock ? (
                        <div className="text-xs font-medium text-stone-400 dark:text-stone-500 py-1.5">
                          Currently out of stock
                        </div>
                      ) : (
                        <div className="flex items-center gap-2">
                          {qty === 0 ? (
                            <button
                              type="button"
                              onClick={() => onUpdateCart(product, 1, defaultVar)}
                              className="flex-1 py-2 px-3 rounded-xl bg-[#0f766e] hover:bg-[#115e59] text-white text-xs font-semibold transition-colors whitespace-nowrap"
                            >
                              {isService ? 'Add Booking' : 'Add to Bag'}
                            </button>
                          ) : (
                            <div className="flex-1 inline-flex items-center justify-between bg-[#e6f7f4] dark:bg-[#1f2829]/40 rounded-xl p-1 border border-[#b5e9df] dark:border-[#2a3738]">
                              <button
                                type="button"
                                onClick={() => onUpdateCart(product, -1, defaultVar)}
                                aria-label={`Remove one ${product.name}`}
                                className="w-7 h-7 flex items-center justify-center bg-white dark:bg-[#191f20] rounded-lg text-stone-700 dark:text-stone-200 border border-stone-200 dark:border-[#2a3738]"
                              >
                                <Minus className="w-3 h-3" />
                              </button>
                              <span className="text-xs font-mono tabular-nums font-bold text-stone-900 dark:text-stone-100">
                                {qty}
                              </span>
                              <button
                                type="button"
                                onClick={() => onUpdateCart(product, 1, defaultVar)}
                                aria-label={`Add one ${product.name}`}
                                className="w-7 h-7 flex items-center justify-center bg-white dark:bg-[#191f20] rounded-lg text-stone-700 dark:text-stone-200 border border-stone-200 dark:border-[#2a3738]"
                              >
                                <Plus className="w-3 h-3" />
                              </button>
                            </div>
                          )}
                          <button
                            type="button"
                            onClick={() =>
                              onBuyNow
                                ? onBuyNow(product, 1, defaultVar)
                                : onUpdateCart(product, 1, defaultVar)
                            }
                            className="px-3 py-2 rounded-xl bg-amber-400 hover:bg-amber-500 text-stone-950 text-xs font-semibold transition-colors whitespace-nowrap"
                          >
                            {isService ? 'Book Now' : 'Buy Now'}
                          </button>
                        </div>
                      )}

                      <div className="flex items-center justify-between text-[11px] text-stone-500 dark:text-stone-400">
                        <button
                          type="button"
                          onClick={() => toggleCompare(product.id)}
                          className={`inline-flex items-center gap-1 font-medium ${
                            isComparing
                              ? 'text-[#0f766e] dark:text-[#5eead4]'
                              : 'hover:text-stone-800 dark:hover:text-stone-200'
                          }`}
                        >
                          {isComparing ? (
                            <Check className="w-3 h-3" />
                          ) : (
                            <GitCompare className="w-3 h-3" />
                          )}
                          <span>{isComparing ? 'Added to compare' : 'Compare'}</span>
                        </button>
                        {isWatchingPrice && (
                          <span className="text-[#0f766e] dark:text-[#5eead4] font-medium">
                            Price alert on
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* =====================================================================
          4. BRAND DISCOVERY
      ===================================================================== */}
      <section className="bg-white dark:bg-[#191f20] border border-stone-200 dark:border-[#2a3738] rounded-2xl p-3 sm:p-3.5 space-y-2.5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div>
            <h2 className="text-lg font-semibold text-stone-900 dark:text-stone-100">
              Brand Discovery
            </h2>
            <p className="text-xs text-stone-500 dark:text-stone-400">
              Shop popular &amp; featured brands with verified batch quality
            </p>
          </div>
          <div className="flex items-center gap-2 bg-stone-50 dark:bg-[#1f2829] border border-stone-200 dark:border-[#2a3738] rounded-xl px-3 py-2 sm:w-64">
            <Search className="w-3.5 h-3.5 text-stone-400 dark:text-stone-500" />
            <input
              type="text"
              value={brandQuery}
              onChange={(e) => setBrandQuery(e.target.value)}
              placeholder="Search brands..."
              className="flex-1 bg-transparent text-xs text-stone-900 dark:text-stone-100 placeholder:text-stone-400 dark:placeholder:text-stone-500 focus:outline-none"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-2.5">
          {brandCards.map((b) => {
            const active = selectedBrand === b.brand;
            return (
              <button
                key={b.brand}
                type="button"
                onClick={() => setSelectedBrand(active ? 'all' : b.brand)}
                className={`text-left p-3 rounded-xl border transition-colors flex items-center gap-2.5 ${
                  active
                    ? 'border-[#0f766e] bg-[#e6f7f4] dark:bg-[#1f2829]/40'
                    : 'border-stone-200 dark:border-[#2a3738] bg-stone-50 dark:bg-[#1f2829] hover:border-[#0f766e]'
                }`}
              >
                <div className="w-9 h-9 rounded-lg bg-white dark:bg-[#191f20] border border-stone-200 dark:border-[#2a3738] flex items-center justify-center font-display font-bold text-xs text-[#0f766e] dark:text-[#5eead4] shrink-0">
                  {b.brand.slice(0, 2).toUpperCase()}
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-stone-900 dark:text-stone-100 truncate">
                    {b.brand}
                  </p>
                  <p className="text-[10px] text-stone-500 dark:text-stone-400">
                    {b.count} items {b.hasDeal ? '· Offers' : ''}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* =====================================================================
          9. COMPARE PRODUCTS MODAL
      ===================================================================== */}
      {compareModalOpen && compareProducts.length > 0 && (
        <div
          className="fixed inset-0 z-50 bg-stone-950/40 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Compare products"
        >
          <div className="bg-white dark:bg-[#191f20] border border-stone-200 dark:border-[#2a3738] rounded-2xl max-w-3xl w-full p-4 space-y-3 max-h-[85vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-stone-200 dark:border-[#2a3738] pb-3">
              <div className="flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-[#0f766e] dark:text-[#5eead4]" />
                <h3 className="text-base font-semibold text-stone-900 dark:text-stone-100">
                  Compare Products ({compareProducts.length})
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setCompareModalOpen(false)}
                className="p-1.5 text-stone-500 dark:text-stone-400 hover:text-stone-900 dark:hover:text-stone-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-stone-200 dark:border-[#2a3738] text-stone-500 dark:text-stone-400">
                    <th className="py-2 pr-4 font-medium">Attribute</th>
                    {compareProducts.map((p) => (
                      <th key={p.id} className="py-2 px-3 font-semibold text-stone-900 dark:text-stone-100">
                        {p.name}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100 dark:divide-[#2a3738] text-stone-700 dark:text-stone-300">
                  <tr>
                    <td className="py-2.5 pr-4 text-stone-500 dark:text-stone-400">Price</td>
                    {compareProducts.map((p) => (
                      <td
                        key={p.id}
                        className="py-2.5 px-3 font-mono font-semibold text-stone-900 dark:text-stone-100 tabular-nums"
                      >
                        PKR {(p.discountPricePkr ?? p.pricePkr).toLocaleString()}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-2.5 pr-4 text-stone-500 dark:text-stone-400">Brand</td>
                    {compareProducts.map((p) => (
                      <td key={p.id} className="py-2.5 px-3">
                        {p.brand || 'Local Store'}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-2.5 pr-4 text-stone-500 dark:text-stone-400">Shop &amp; ETA</td>
                    {compareProducts.map((p) => {
                      const s = shops.find((shop) => shop.id === p.shopId);
                      return (
                        <td key={p.id} className="py-2.5 px-3">
                          {s?.name} · {s?.etaMinutes} min
                        </td>
                      );
                    })}
                  </tr>
                  <tr>
                    <td className="py-2.5 pr-4 text-stone-500 dark:text-stone-400">Rating</td>
                    {compareProducts.map((p) => {
                      const s = shops.find((shop) => shop.id === p.shopId);
                      return (
                        <td key={p.id} className="py-2.5 px-3">
                          <span className="inline-flex items-center gap-1 tabular-nums">
                            <Star className="w-3.5 h-3.5 text-amber-500 fill-current" />
                            <span>{p.rating || s?.rating || 4.8}</span>
                          </span>
                        </td>
                      );
                    })}
                  </tr>
                  <tr>
                    <td className="py-2.5 pr-4 text-stone-500 dark:text-stone-400">Pack / Unit</td>
                    {compareProducts.map((p) => (
                      <td key={p.id} className="py-2.5 px-3">
                        {p.unit}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-2.5 pr-4 text-stone-500 dark:text-stone-400">Action</td>
                    {compareProducts.map((p) => (
                      <td key={p.id} className="py-2.5 px-3">
                        <button
                          type="button"
                          onClick={() => onUpdateCart(p, 1, p.variations?.[0])}
                          className="px-3 py-1.5 text-xs font-semibold text-white bg-[#0f766e] hover:bg-[#115e59] rounded-lg"
                        >
                          Add to Bag
                        </button>
                      </td>
                    ))}
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
