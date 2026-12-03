import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  X,
  Heart,
  Clock,
  MapPin,
  Star,
  Plus,
  Minus,
  Search,
  ShieldCheck,
  ShoppingBag,
  Zap,
  Wrench,
  Store,
  Phone,
  CheckCircle2,
  Award,
  Truck,
} from 'lucide-react';
import { CartItem, Product, Shop } from '../types/dropr';
import { ImageWithFallback } from './ImageWithFallback';

interface ShopDetailModalProps {
  shop: Shop | null;
  products: Product[];
  cart?: CartItem[];
  wishlistIds?: string[];
  isFavourite: boolean;
  pageMode?: boolean;
  onClose: () => void;
  onToggleFavourite: (shopId: string) => void;
  onAddProduct: (product: Product, variation?: string) => void;
  onUpdateCart?: (product: Product, delta: number, variation?: string) => void;
  onToggleWishlist?: (productId: string) => void;
  onOpenProduct?: (product: Product) => void;
  onBuyNow?: (product: Product, quantity: number, variation?: string) => void;
}

type CatalogFilter = 'all' | 'product' | 'service' | 'deals';
type CatalogSort = 'featured' | 'price_asc' | 'price_desc' | 'rating' | 'popular';

export const ShopDetailModal: React.FC<ShopDetailModalProps> = ({
  shop,
  products,
  cart = [],
  wishlistIds = [],
  isFavourite,
  pageMode = false,
  onClose,
  onToggleFavourite,
  onAddProduct,
  onUpdateCart,
  onToggleWishlist,
  onOpenProduct,
  onBuyNow,
}) => {
  const [activeView, setActiveView] = useState<'catalog' | 'seller_profile'>('catalog');
  const [searchTerm, setSearchTerm] = useState('');
  const [filterType, setFilterType] = useState<CatalogFilter>('all');
  const [sortBy, setSortBy] = useState<CatalogSort>('featured');
  const [selectedVariations, setSelectedVariations] = useState<Record<string, string>>({});

  useEffect(() => {
    setActiveView('catalog');
    setSearchTerm('');
    setFilterType('all');
    if (pageMode && typeof window !== 'undefined') {
      window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
    }
  }, [shop?.id, pageMode]);

  const shopProducts = useMemo(
    () => (shop ? products.filter((p) => p.shopId === shop.id) : []),
    [shop, products]
  );

  const counts = useMemo(() => {
    const services = shopProducts.filter((p) => p.listingType === 'service').length;
    const itemProducts = shopProducts.length - services;
    const deals = shopProducts.filter(
      (p) => Boolean(p.discountPricePkr) || p.isDeal || p.isFlashSale
    ).length;
    return { total: shopProducts.length, services, products: itemProducts, deals };
  }, [shopProducts]);

  const filteredProducts = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    const list = shopProducts.filter((p) => {
      if (filterType === 'product' && p.listingType === 'service') return false;
      if (filterType === 'service' && p.listingType !== 'service') return false;
      if (filterType === 'deals' && !p.discountPricePkr && !p.isDeal && !p.isFlashSale) {
        return false;
      }
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        (p.brand || '').toLowerCase().includes(q) ||
        (p.description || '').toLowerCase().includes(q) ||
        (p.subcategory || '').toLowerCase().includes(q)
      );
    });

    return [...list].sort((a, b) => {
      const priceA = a.discountPricePkr ?? a.pricePkr;
      const priceB = b.discountPricePkr ?? b.pricePkr;
      if (sortBy === 'price_asc') return priceA - priceB;
      if (sortBy === 'price_desc') return priceB - priceA;
      if (sortBy === 'rating') return (b.rating ?? 4.7) - (a.rating ?? 4.7);
      if (sortBy === 'popular') return (b.orderCount ?? 100) - (a.orderCount ?? 100);
      return Number(Boolean(b.isBestSeller || b.isTrending)) - Number(Boolean(a.isBestSeller || a.isTrending));
    });
  }, [shopProducts, filterType, searchTerm, sortBy]);

  if (!shop) return null;

  const getProductQty = (productId: string, variation?: string) => {
    if (variation) {
      return (
        cart.find((c) => c.product.id === productId && c.selectedVariation === variation)
          ?.quantity || 0
      );
    }
    return cart.filter((c) => c.product.id === productId).reduce((s, c) => s + c.quantity, 0);
  };

  const offeringLabel =
    shop.offeringType === 'services'
      ? 'Services Provider'
      : shop.offeringType === 'both'
      ? 'Products & Services'
      : 'Products Store';

  return (
    <div
      className={
        pageMode
          ? 'w-full pb-24'
          : 'fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-stone-950/55 backdrop-blur-[2px]'
      }
      role={pageMode ? undefined : 'dialog'}
      aria-modal={pageMode ? undefined : 'true'}
      aria-label={`${shop.name} storefront`}
    >
      <div
        className={
          pageMode
            ? 'w-full bg-[#f5f6f8] dark:bg-[#111718] border border-black/[0.05] dark:border-white/10 rounded-3xl shadow-[0_2px_14px_rgba(15,23,42,0.04)] overflow-hidden flex flex-col'
            : 'w-full max-w-5xl bg-[#f5f6f8] dark:bg-[#111718] border border-stone-200 dark:border-[#2a3738] rounded-2xl shadow-2xl overflow-hidden max-h-[92vh] flex flex-col'
        }
      >
        {/* Storefront Banner Header */}
        <div className="bg-white dark:bg-[#191f20] border-b border-stone-200 dark:border-[#2a3738] p-3.5 sm:p-5 space-y-3 shrink-0">
          {pageMode && (
            <div className="flex items-center justify-between gap-2 pb-1 border-b border-stone-100 dark:border-white/10">
              <button
                type="button"
                onClick={onClose}
                aria-label="Back"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-stone-100 dark:bg-[#232a2b] hover:bg-stone-200 text-xs font-semibold text-stone-900 dark:text-stone-100"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Back</span>
              </button>
              <span className="text-[11px] font-semibold text-[#0f766e] dark:text-[#5eead4]">
                Storefront · {shop.zone}
              </span>
            </div>
          )}
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-3 sm:gap-4 min-w-0">
              <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl bg-[#0f766e] text-white overflow-hidden flex items-center justify-center font-bold text-lg shrink-0 shadow-xs border border-stone-200 dark:border-[#2a3738]">
                <ImageWithFallback
                  src={shop.image}
                  alt={shop.name}
                  category={shop.category}
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-2 text-xs text-stone-500 dark:text-stone-400">
                  <span
                    className={`font-semibold ${
                      shop.isOpen ? 'text-[#0f766e] dark:text-[#5eead4]' : 'text-rose-600 dark:text-rose-400'
                    }`}
                  >
                    {shop.isOpen ? 'Open Now' : 'Closed'}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{shop.openingHours}</span>
                  <span aria-hidden="true">·</span>
                  <span className="inline-flex items-center gap-1 font-medium text-stone-700 dark:text-stone-200">
                    <ShieldCheck className="w-3.5 h-3.5 text-[#0f766e] dark:text-[#5eead4]" />
                    {offeringLabel}
                  </span>
                </div>

                <h2 className="text-lg sm:text-2xl font-bold text-stone-900 dark:text-stone-100 leading-tight truncate">
                  {shop.name}
                </h2>

                {shop.tagline && (
                  <p className="text-xs text-stone-600 dark:text-stone-300 line-clamp-1">
                    {shop.tagline}
                  </p>
                )}

                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-stone-600 dark:text-stone-300 pt-0.5">
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5 text-[#0f766e] dark:text-[#5eead4]" />
                    {shop.zone}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5 text-stone-400" />
                    <span className="tabular-nums">{shop.etaMinutes} min</span>
                  </span>
                  <span className="inline-flex items-center gap-1 font-medium">
                    <Star className="w-3.5 h-3.5 text-amber-500 fill-current" />
                    <span className="tabular-nums">
                      {shop.rating} ({shop.reviewCount} reviews)
                    </span>
                  </span>
                  <span className="font-mono tabular-nums">
                    Min PKR {shop.minOrderPkr} · Fee PKR {shop.deliveryFeePkr}
                  </span>
                  {shop.ownerName && (
                    <span className="text-stone-500 dark:text-stone-400">
                      Seller: <strong className="text-stone-800 dark:text-stone-200">{shop.ownerName}</strong>
                    </span>
                  )}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => onToggleFavourite(shop.id)}
                aria-label="Favourite shop"
                className="p-2 rounded-xl border border-stone-200 dark:border-[#2a3738] hover:bg-stone-100 dark:hover:bg-[#1f2829]"
              >
                <Heart
                  className={`w-4 h-4 ${
                    isFavourite ? 'fill-rose-500 text-rose-500' : 'text-stone-600 dark:text-stone-300'
                  }`}
                />
              </button>
              {!pageMode && (
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close shop details"
                  className="p-2 rounded-xl border border-stone-200 dark:border-[#2a3738] hover:bg-stone-100 dark:hover:bg-[#1f2829]"
                >
                  <X className="w-4 h-4 text-stone-600 dark:text-stone-300" />
                </button>
              )}
            </div>
          </div>

          {/* Storefront Tabs + Amazon-style Search & Filter Strip */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pt-1">
            <div className="inline-flex items-center gap-1 p-1 bg-stone-100 dark:bg-[#1f2829] rounded-xl w-fit">
              <button
                type="button"
                onClick={() => setActiveView('catalog')}
                className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
                  activeView === 'catalog'
                    ? 'bg-[#0f766e] text-white shadow-xs'
                    : 'text-stone-600 dark:text-stone-300 hover:text-stone-900 dark:hover:text-white'
                }`}
              >
                Store Catalog ({counts.total})
              </button>
              <button
                type="button"
                onClick={() => setActiveView('seller_profile')}
                className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
                  activeView === 'seller_profile'
                    ? 'bg-[#0f766e] text-white shadow-xs'
                    : 'text-stone-600 dark:text-stone-300 hover:text-stone-900 dark:hover:text-white'
                }`}
              >
                Seller Profile &amp; Policies
              </button>
            </div>

            {activeView === 'catalog' && (
              <div className="flex flex-wrap items-center gap-2 flex-1 sm:justify-end">
                <div className="relative flex-1 sm:max-w-xs min-w-[180px]">
                  <Search className="w-3.5 h-3.5 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    placeholder={`Search in ${shop.name}...`}
                    className="w-full pl-8 pr-3 py-1.5 text-xs bg-stone-50 dark:bg-[#111718] border border-stone-200 dark:border-[#2a3738] rounded-xl text-stone-900 dark:text-stone-100 focus:outline-none focus:border-[#0f766e]"
                  />
                </div>
                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as CatalogSort)}
                  aria-label="Sort store items"
                  className="px-3 py-1.5 text-xs bg-stone-50 dark:bg-[#111718] border border-stone-200 dark:border-[#2a3738] rounded-xl text-stone-800 dark:text-stone-200"
                >
                  <option value="featured">Sort: Featured</option>
                  <option value="popular">Most Ordered</option>
                  <option value="rating">Top Rated</option>
                  <option value="price_asc">Price: Low to High</option>
                  <option value="price_desc">Price: High to Low</option>
                </select>
              </div>
            )}
          </div>
        </div>

        {/* Modal Body */}
        <div className="p-3.5 sm:p-5 overflow-y-auto flex-1 space-y-4">
          {activeView === 'catalog' ? (
            <>
              {/* Filter Pills */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  {(
                    [
                      { id: 'all', label: `All Listings (${counts.total})` },
                      { id: 'product', label: `Products (${counts.products})` },
                      { id: 'service', label: `Services (${counts.services})` },
                      { id: 'deals', label: `Today's Deals (${counts.deals})` },
                    ] as { id: CatalogFilter; label: string }[]
                  )
                    .filter((f) => f.id === 'all' || f.id === 'deals' || (f.id === 'service' ? counts.services > 0 : counts.products > 0))
                    .map((f) => (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => setFilterType(f.id)}
                        className={`px-3 py-1.5 text-xs font-semibold rounded-xl border transition-colors whitespace-nowrap ${
                          filterType === f.id
                            ? 'bg-[#0f766e] text-white border-[#0f766e]'
                            : 'bg-white dark:bg-[#191f20] text-stone-700 dark:text-stone-300 border-stone-200 dark:border-[#2a3738] hover:border-[#0f766e]'
                        }`}
                      >
                        {f.label}
                      </button>
                    ))}
                </div>
                <span className="text-xs text-stone-500 dark:text-stone-400 tabular-nums">
                  Showing {filteredProducts.length} of {counts.total} items
                </span>
              </div>

              {/* Amazon-Style Product & Service Cards Grid */}
              {filteredProducts.length === 0 ? (
                <div className="bg-white dark:bg-[#191f20] border border-stone-200 dark:border-[#2a3738] rounded-2xl py-12 text-center space-y-2">
                  <p className="text-sm font-semibold text-stone-900 dark:text-stone-100">
                    No matching products or services in {shop.name}
                  </p>
                  <p className="text-xs text-stone-500 dark:text-stone-400">
                    Try clearing your search or switching catalog filters above.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 sm:gap-3.5">
                  {filteredProducts.map((p) => {
                    const activeVar = selectedVariations[p.id] ?? p.variations?.[0];
                    const qty = getProductQty(p.id, activeVar);
                    const effectivePrice = p.discountPricePkr ?? p.pricePkr;
                    const discountPct =
                      p.discountPricePkr && p.pricePkr > p.discountPricePkr
                        ? Math.round(((p.pricePkr - p.discountPricePkr) / p.pricePkr) * 100)
                        : 0;
                    const isService = p.listingType === 'service';
                    const isFav = wishlistIds.includes(p.id);
                    const ratingVal = p.rating ?? shop.rating;
                    const boughtCount = p.orderCount ?? 140;

                    return (
                      <article
                        key={p.id}
                        className="bg-white dark:bg-[#191f20] border border-stone-200 dark:border-[#2a3738] rounded-2xl overflow-hidden flex flex-col justify-between hover:border-[#0f766e] dark:hover:border-[#14b8a6] transition-colors shadow-2xs"
                      >
                        <div>
                          {/* Product Photo Area */}
                          <div
                            role="button"
                            tabIndex={0}
                            onClick={() => onOpenProduct?.(p)}
                            onKeyDown={(e) => e.key === 'Enter' && onOpenProduct?.(p)}
                            className="relative aspect-[4/3] bg-stone-100 dark:bg-[#1f2829] overflow-hidden cursor-pointer group"
                          >
                            <ImageWithFallback
                              src={p.image}
                              alt={p.name}
                              category={p.category}
                              label={p.name}
                              className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                            />

                            {discountPct > 0 ? (
                              <span className="absolute top-2.5 left-2.5 px-2 py-0.5 text-[11px] font-bold bg-rose-600 text-white rounded-md tabular-nums shadow-xs">
                                -{discountPct}% Deal
                              </span>
                            ) : isService ? (
                              <span className="absolute top-2.5 left-2.5 inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-semibold bg-[#0f766e] text-white rounded-md shadow-xs">
                                <Wrench className="w-3 h-3" />
                                Service
                              </span>
                            ) : null}

                            <div className="absolute top-2.5 right-2.5 flex items-center gap-1.5">
                              {onToggleWishlist && (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    onToggleWishlist(p.id);
                                  }}
                                  aria-label={`Wishlist ${p.name}`}
                                  className="w-8 h-8 rounded-full bg-white/95 dark:bg-[#191f20]/90 flex items-center justify-center text-stone-600 dark:text-stone-300 hover:text-rose-500 shadow-xs"
                                >
                                  <Heart className={`w-4 h-4 ${isFav ? 'fill-rose-500 text-rose-500' : ''}`} />
                                </button>
                              )}
                            </div>
                          </div>

                          {/* Amazon-Style Product Info Block */}
                          <div className="p-3.5 space-y-2">
                            <div className="flex items-center justify-between gap-2 text-[11px] text-stone-500 dark:text-stone-400">
                              <span className="font-medium text-[#0f766e] dark:text-[#5eead4] truncate">
                                {p.brand || shop.name}
                              </span>
                              <span className="whitespace-nowrap tabular-nums">
                                {isService
                                  ? p.serviceDuration || '45–60 min service'
                                  : p.unit}
                              </span>
                            </div>

                            <button
                              type="button"
                              onClick={() => onOpenProduct?.(p)}
                              className="text-left block w-full"
                            >
                              <h3 className="text-sm font-semibold text-stone-900 dark:text-stone-100 leading-snug line-clamp-2 hover:text-[#0f766e] dark:hover:text-[#5eead4]">
                                {p.name}
                              </h3>
                            </button>

                            <div className="flex items-center gap-1.5 text-xs">
                              <div className="flex items-center text-amber-500" aria-label={`Rated ${ratingVal} out of 5`}>
                                {Array.from({ length: 5 }).map((_, idx) => (
                                  <Star
                                    key={idx}
                                    className={`w-3.5 h-3.5 ${
                                      idx < Math.round(ratingVal)
                                        ? 'fill-current text-amber-500'
                                        : 'text-stone-300 dark:text-stone-600'
                                    }`}
                                  />
                                ))}
                              </div>
                              <span className="font-semibold text-stone-800 dark:text-stone-200 tabular-nums">
                                {ratingVal.toFixed(1)}
                              </span>
                              <span className="text-stone-500 dark:text-stone-400 tabular-nums">
                                ({boughtCount}+ {isService ? 'booked' : 'bought'})
                              </span>
                            </div>

                            {p.highlights && p.highlights.length > 0 && (
                              <ul className="space-y-0.5 text-[11px] text-stone-600 dark:text-stone-300">
                                {p.highlights.slice(0, 2).map((hl) => (
                                  <li key={hl} className="flex items-start gap-1.5">
                                    <CheckCircle2 className="w-3 h-3 text-[#0f766e] dark:text-[#5eead4] shrink-0 mt-0.5" />
                                    <span className="line-clamp-1">{hl}</span>
                                  </li>
                                ))}
                              </ul>
                            )}

                            {p.variations && p.variations.length > 0 && (
                              <div className="flex flex-wrap gap-1 pt-0.5">
                                {p.variations.slice(0, 3).map((v) => (
                                  <button
                                    key={v}
                                    type="button"
                                    onClick={() =>
                                      setSelectedVariations((prev) => ({ ...prev, [p.id]: v }))
                                    }
                                    className={`px-2 py-0.5 text-[11px] rounded-md border transition-colors ${
                                      activeVar === v
                                        ? 'border-[#0f766e] bg-[#e6f7f4] dark:bg-[#1f2829] text-[#115e59] dark:text-[#5eead4] font-semibold'
                                        : 'border-stone-200 dark:border-[#2a3738] text-stone-600 dark:text-stone-400'
                                    }`}
                                  >
                                    {v}
                                  </button>
                                ))}
                              </div>
                            )}
                          </div>
                        </div>

                        <div className="px-2.5 sm:px-3.5 pb-3 pt-2 border-t border-stone-100 dark:border-[#1f2829] space-y-2">
                          <div>
                            <div className="flex items-baseline gap-1.5 flex-wrap">
                              <span className="text-sm sm:text-base font-bold font-mono tabular-nums text-stone-900 dark:text-stone-100">
                                PKR {effectivePrice.toLocaleString()}
                              </span>
                              {p.discountPricePkr && (
                                <span className="text-[10px] sm:text-xs font-mono tabular-nums text-stone-400 dark:text-stone-500 line-through">
                                  PKR {p.pricePkr.toLocaleString()}
                                </span>
                              )}
                            </div>
                            <p className="text-[10px] sm:text-[11px] text-stone-600 dark:text-stone-400 flex items-center gap-1 mt-0.5 truncate">
                              <Zap className="w-3 h-3 text-amber-500 shrink-0" />
                              <span className="truncate">
                                {p.deliveryNote ||
                                  (isService
                                    ? `Visit in ${shop.etaMinutes}–45m`
                                    : `${shop.etaMinutes}m · ${shop.zone}`)}
                              </span>
                            </p>
                          </div>

                          {!p.inStock ? (
                            <div className="w-full py-1.5 text-center text-[11px] font-semibold text-stone-400 bg-stone-100 dark:bg-[#1f2829] rounded-xl">
                              Unavailable
                            </div>
                          ) : (
                            <div className="grid grid-cols-2 gap-1.5">
                              {qty === 0 ? (
                                <button
                                  type="button"
                                  onClick={() => {
                                    if (onUpdateCart) {
                                      onUpdateCart(p, 1, activeVar);
                                    } else {
                                      onAddProduct(p, activeVar);
                                    }
                                  }}
                                  className="inline-flex items-center justify-center gap-1 h-8 px-2 text-[11px] font-semibold text-white bg-[#0f766e] hover:bg-[#115e59] rounded-xl transition-colors whitespace-nowrap"
                                >
                                  <ShoppingBag className="w-3 h-3 shrink-0" />
                                  <span>{isService ? 'Book' : 'Add'}</span>
                                </button>
                              ) : (
                                <div className="inline-flex items-center justify-between h-8 px-1 bg-[#e6f7f4] dark:bg-[#1f2829] border border-[#0f766e] rounded-xl">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      onUpdateCart
                                        ? onUpdateCart(p, -1, activeVar)
                                        : onAddProduct(p, activeVar)
                                    }
                                    aria-label={`Decrease ${p.name}`}
                                    className="w-5 h-5 flex items-center justify-center bg-white dark:bg-[#191f20] rounded-md text-stone-800 dark:text-stone-100 border border-stone-200 dark:border-[#2a3738]"
                                  >
                                    <Minus className="w-2.5 h-2.5" />
                                  </button>
                                  <span className="text-[11px] font-mono font-bold tabular-nums text-[#115e59] dark:text-[#5eead4]">
                                    {qty}
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      onUpdateCart
                                        ? onUpdateCart(p, 1, activeVar)
                                        : onAddProduct(p, activeVar)
                                    }
                                    aria-label={`Increase ${p.name}`}
                                    className="w-5 h-5 flex items-center justify-center bg-white dark:bg-[#191f20] rounded-md text-stone-800 dark:text-stone-100 border border-stone-200 dark:border-[#2a3738]"
                                  >
                                    <Plus className="w-2.5 h-2.5" />
                                  </button>
                                </div>
                              )}

                              <button
                                type="button"
                                onClick={() => {
                                  if (onBuyNow) {
                                    onBuyNow(p, 1, activeVar);
                                  } else if (onUpdateCart) {
                                    onUpdateCart(p, 1, activeVar);
                                    onClose();
                                  } else {
                                    onAddProduct(p, activeVar);
                                    onClose();
                                  }
                                }}
                                className="inline-flex items-center justify-center h-8 px-2 text-[11px] font-bold text-stone-950 bg-amber-400 hover:bg-amber-500 rounded-xl transition-colors whitespace-nowrap"
                              >
                                {isService ? 'Book' : 'Buy'}
                              </button>
                            </div>
                          )}
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </>
          ) : (
            /* Seller Profile & Storefront Policies View */
            <div className="space-y-4">
              <div className="bg-gradient-to-br from-[#074742] via-[#0b615a] to-[#0E766E] text-white rounded-2xl p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4 border border-teal-400/25 shadow-sm">
                <div className="flex items-center gap-3.5 min-w-0">
                  <div className="w-12 h-12 rounded-2xl bg-white/15 border border-white/20 flex items-center justify-center shrink-0">
                    <Store className="w-6 h-6 text-white" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-teal-100">
                      Verified Seller &amp; Business Profile
                    </p>
                    <h3 className="text-lg font-bold truncate">
                      {shop.ownerName || shop.name} · {shop.name}
                    </h3>
                    <p className="text-xs text-teal-100/90 truncate">
                      {offeringLabel} · Member in {shop.zone}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2 text-xs font-semibold text-[#5eead4]">
                  <Award className="w-4 h-4" />
                  <span>{shop.cnicVerified ? 'CNIC & NTN Verified Merchant' : 'Verification Pending'}</span>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                <div className="bg-white dark:bg-[#191f20] border border-stone-200 dark:border-[#2a3738] rounded-xl p-3.5">
                  <p className="text-stone-500 dark:text-stone-400">Orders Fulfilled</p>
                  <p className="text-lg font-bold font-mono tabular-nums text-stone-900 dark:text-stone-100 mt-0.5">
                    {(shop.fulfilledCount ?? shop.reviewCount * 3).toLocaleString()}+
                  </p>
                </div>
                <div className="bg-white dark:bg-[#191f20] border border-stone-200 dark:border-[#2a3738] rounded-xl p-3.5">
                  <p className="text-stone-500 dark:text-stone-400">Seller Response Rate</p>
                  <p className="text-lg font-bold font-mono tabular-nums text-[#0f766e] dark:text-[#5eead4] mt-0.5">
                    {shop.responseRatePct ?? 98}%
                  </p>
                </div>
                <div className="bg-white dark:bg-[#191f20] border border-stone-200 dark:border-[#2a3738] rounded-xl p-3.5">
                  <p className="text-stone-500 dark:text-stone-400">Storefront Rating</p>
                  <p className="text-lg font-bold font-mono tabular-nums text-amber-600 dark:text-amber-400 mt-0.5">
                    {shop.rating} / 5.0
                  </p>
                </div>
                <div className="bg-white dark:bg-[#191f20] border border-stone-200 dark:border-[#2a3738] rounded-xl p-3.5">
                  <p className="text-stone-500 dark:text-stone-400">Active Catalog</p>
                  <p className="text-lg font-bold font-mono tabular-nums text-stone-900 dark:text-stone-100 mt-0.5">
                    {counts.products} Items · {counts.services} Services
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 text-xs">
                <div className="bg-white dark:bg-[#191f20] border border-stone-200 dark:border-[#2a3738] rounded-2xl p-4 space-y-2.5">
                  <h4 className="text-sm font-semibold text-stone-900 dark:text-stone-100">
                    Storefront &amp; Contact Information
                  </h4>
                  <div className="space-y-2 text-stone-600 dark:text-stone-300">
                    <p className="flex items-start gap-2">
                      <MapPin className="w-4 h-4 text-[#0f766e] dark:text-[#5eead4] shrink-0 mt-0.5" />
                      <span>{shop.address || `${shop.zone}, Karachi`}</span>
                    </p>
                    <p className="flex items-center gap-2">
                      <Phone className="w-4 h-4 text-[#0f766e] dark:text-[#5eead4] shrink-0" />
                      <span className="font-mono">{shop.phone || '+92 300 0000000'}</span>
                    </p>
                    <p className="flex items-center gap-2">
                      <Clock className="w-4 h-4 text-[#0f766e] dark:text-[#5eead4] shrink-0" />
                      <span>Operating Hours: {shop.openingHours}</span>
                    </p>
                    <p className="flex items-center gap-2">
                      <ShieldCheck className="w-4 h-4 text-[#0f766e] dark:text-[#5eead4] shrink-0" />
                      <span>Tax / Business Registration: {shop.businessNtn || 'Verified Local Store'}</span>
                    </p>
                  </div>
                </div>

                <div className="bg-white dark:bg-[#191f20] border border-stone-200 dark:border-[#2a3738] rounded-2xl p-4 space-y-2.5">
                  <h4 className="text-sm font-semibold text-stone-900 dark:text-stone-100">
                    Fulfillment &amp; Buyer Protection
                  </h4>
                  <ul className="space-y-2 text-stone-600 dark:text-stone-300">
                    <li className="flex items-start gap-2">
                      <Truck className="w-4 h-4 text-[#0f766e] dark:text-[#5eead4] shrink-0 mt-0.5" />
                      <span>
                        {shop.supportsOwnDelivery
                          ? 'Dual dispatch: Store Direct Riders & NearFix Verified Fleet available.'
                          : 'Fulfilled exclusively by NearFix Verified Riders with OTP drop-off.'}
                      </span>
                    </li>
                    <li className="flex items-start gap-2">
                      <CheckCircle2 className="w-4 h-4 text-[#0f766e] dark:text-[#5eead4] shrink-0 mt-0.5" />
                      <span>
                        Instant wallet refund protection for damaged, missing, or unfulfilled items/services.
                      </span>
                    </li>
                  </ul>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
