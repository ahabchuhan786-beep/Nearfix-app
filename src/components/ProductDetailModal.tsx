import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  X,
  Heart,
  Plus,
  Minus,
  ShoppingBag,
  Star,
  Zap,
  CheckCircle2,
  ShieldCheck,
  Wrench,
  Store,
  ChevronRight,
  ListPlus,
  Check,
} from 'lucide-react';
import { Product, Shop } from '../types/dropr';
import { ImageWithFallback } from './ImageWithFallback';

interface ProductDetailModalProps {
  product: Product | null;
  shop: Shop | undefined;
  isWishlisted: boolean;
  pageMode?: boolean;
  cartQuantity?: number;
  relatedProducts?: Product[];
  onClose: () => void;
  onOpenShop?: (shop: Shop) => void;
  onSelectRelated?: (product: Product) => void;
  onToggleWishlist: (productId: string) => void;
  onAddToCart: (product: Product, quantity: number, variation?: string) => void;
  onBuyNow: (product: Product, quantity: number, variation?: string) => void;
  myStoreProductIds?: string[];
  sellerShops?: Shop[];
  activeSellerShopId?: string;
  onSelectActiveSellerShopId?: (shopId: string) => void;
  onToggleAddToStore?: (product: Product, targetShopId?: string) => void;
  hidePurchaseActions?: boolean;
}

export const ProductDetailModal: React.FC<ProductDetailModalProps> = ({
  product,
  shop,
  isWishlisted,
  pageMode = false,
  cartQuantity = 0,
  relatedProducts = [],
  onClose,
  onOpenShop,
  onSelectRelated,
  onToggleWishlist,
  onAddToCart,
  onBuyNow,
  myStoreProductIds = [],
  sellerShops = [],
  activeSellerShopId = '',
  onSelectActiveSellerShopId,
  onToggleAddToStore,
  hidePurchaseActions = false,
}) => {
  const [selectedVariation, setSelectedVariation] = useState<string | undefined>(
    product?.variations?.[0]
  );
  const [qty, setQty] = useState(1);
  const [addedFeedback, setAddedFeedback] = useState(false);

  useEffect(() => {
    setSelectedVariation(product?.variations?.[0]);
    setQty(1);
    setAddedFeedback(false);
    if (pageMode && typeof window !== 'undefined') {
      window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
    }
  }, [product?.id, pageMode]);

  if (!product) return null;

  const activeVariation = selectedVariation || product.variations?.[0];
  const price = product.discountPricePkr ?? product.pricePkr;
  const discountPct =
    product.discountPricePkr && product.pricePkr > product.discountPricePkr
      ? Math.round(((product.pricePkr - product.discountPricePkr) / product.pricePkr) * 100)
      : 0;
  const isService = product.listingType === 'service';
  const ratingVal = product.rating ?? shop?.rating ?? 4.8;
  const boughtCount = product.orderCount ?? 150;
  const inMyStore = myStoreProductIds.includes(product.id);
  const activeSellerShop =
    sellerShops.find((s) => s.id === activeSellerShopId) || sellerShops[0];

  const handleAdd = () => {
    onAddToCart(product, qty, activeVariation);
    if (pageMode) {
      setAddedFeedback(true);
      window.setTimeout(() => setAddedFeedback(false), 1800);
    } else {
      onClose();
    }
  };

  const handleBuy = () => {
    onBuyNow(product, qty, activeVariation);
    if (!pageMode) {
      onClose();
    }
  };

  if (pageMode) {
    return (
      <div
        className="w-full space-y-4 pb-8"
        aria-label={product.name}
      >
        {/* Full-Page Top Navigation Bar */}
        <div className="bg-white dark:bg-[#191f20] border border-black/[0.05] dark:border-white/10 rounded-3xl px-3.5 py-2.5 shadow-[0_2px_12px_rgba(15,23,42,0.04)] flex items-center justify-between gap-2.5">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={onClose}
              aria-label="Back"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-stone-100 dark:bg-[#232a2b] hover:bg-stone-200 dark:hover:bg-[#2b3435] text-xs font-semibold text-stone-900 dark:text-stone-100 shrink-0"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back</span>
            </button>
            <div className="min-w-0">
              <p className="text-[11px] font-medium text-[#0f766e] dark:text-[#5eead4] truncate">
                {isService ? 'Service Detail' : 'Product Detail'} ·{' '}
                {product.category.replace('_', ' ')}
              </p>
              <h2 className="text-xs sm:text-sm font-bold text-stone-950 dark:text-white truncate">
                {product.name}
              </h2>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {onToggleAddToStore && (
              <button
                type="button"
                onClick={() => onToggleAddToStore(product)}
                aria-label={inMyStore ? `Remove ${product.name} from my store` : `Add ${product.name} to my store`}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold border transition-colors shrink-0 ${
                  inMyStore
                    ? 'bg-[#0f766e] text-white border-[#0f766e]'
                    : 'bg-stone-50 dark:bg-[#232a2b] text-stone-800 dark:text-stone-100 border-stone-200 dark:border-white/10 hover:border-[#0f766e]'
                }`}
              >
                {inMyStore ? <Check className="w-3.5 h-3.5" /> : <ListPlus className="w-3.5 h-3.5" />}
                <span>{inMyStore ? 'In My Store' : 'Add to Store'}</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => onToggleWishlist(product.id)}
              aria-label="Toggle wishlist"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-stone-200 dark:border-white/10 bg-stone-50 dark:bg-[#232a2b] text-xs font-semibold text-stone-700 dark:text-stone-200 shrink-0"
            >
              <Heart
                className={`w-3.5 h-3.5 ${
                  isWishlisted ? 'fill-rose-500 text-rose-500' : ''
                }`}
              />
              <span className="hidden sm:inline">{isWishlisted ? 'Saved' : 'Save'}</span>
            </button>
          </div>
        </div>

        {/* Full-Width Product & Service Showcase */}
        <section className="bg-white dark:bg-[#191f20] border border-black/[0.05] dark:border-white/10 rounded-3xl overflow-hidden shadow-[0_2px_14px_rgba(15,23,42,0.04)] grid grid-cols-1 lg:grid-cols-12 items-stretch">
          <div className="lg:col-span-5 bg-[#f2f3f5] dark:bg-[#1f2829] h-52 sm:h-64 lg:h-auto lg:min-h-[380px] relative">
            <ImageWithFallback
              src={product.image}
              alt={product.name}
              category={product.category}
              label={product.name}
              className="w-full h-full object-cover"
            />
            {discountPct > 0 ? (
              <span className="absolute top-3 left-3 px-2.5 py-1 text-xs font-bold bg-rose-600 text-white rounded-full tabular-nums shadow-xs">
                -{discountPct}% Off
              </span>
            ) : isService ? (
              <span className="absolute top-3 left-3 inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold bg-[#0f766e] text-white rounded-full shadow-xs">
                <Wrench className="w-3.5 h-3.5" />
                Verified Service
              </span>
            ) : null}
          </div>

          <div className="lg:col-span-7 p-4 sm:p-6 flex flex-col justify-between gap-4">
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                {shop && onOpenShop ? (
                  <button
                    type="button"
                    onClick={() => onOpenShop(shop)}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0f766e] dark:text-[#5eead4] hover:underline"
                  >
                    <Store className="w-3.5 h-3.5" />
                    <span>{shop.name}</span>
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                ) : (
                  <p className="text-xs font-semibold text-[#0f766e] dark:text-[#5eead4]">
                    {product.brand || shop?.name}
                  </p>
                )}
                <span className="text-xs text-stone-500 dark:text-stone-400">
                  {isService
                    ? product.serviceDuration || 'On-site visit'
                    : `${shop?.etaMinutes || 25} min delivery`}
                </span>
              </div>

              <h1 className="text-xl sm:text-2xl font-bold text-stone-950 dark:text-white leading-snug">
                {product.name}
              </h1>

              <div className="flex flex-wrap items-center gap-2 text-xs">
                <div className="flex items-center text-amber-500">
                  {Array.from({ length: 5 }).map((_, i) => (
                    <Star
                      key={i}
                      className={`w-3.5 h-3.5 ${
                        i < Math.round(ratingVal)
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
                {cartQuantity > 0 && (
                  <span className="text-[#0f766e] dark:text-[#5eead4] font-semibold tabular-nums">
                    · {cartQuantity} in bag
                  </span>
                )}
              </div>

              {/* Price + Quantity Row */}
              <div className="flex flex-wrap items-center justify-between gap-2.5 pt-2 border-t border-stone-100 dark:border-white/10">
                <div className="flex flex-wrap items-baseline gap-2">
                  <span className="text-xl sm:text-2xl font-bold font-mono tabular-nums text-stone-950 dark:text-white">
                    PKR {price.toLocaleString()}
                  </span>
                  {product.discountPricePkr && (
                    <span className="text-xs font-mono tabular-nums text-stone-400 line-through">
                      PKR {product.pricePkr.toLocaleString()}
                    </span>
                  )}
                  <span className="text-xs text-stone-500 dark:text-stone-400">
                    · {product.unit}
                  </span>
                </div>

                <div className="inline-flex items-center gap-2 bg-stone-100 dark:bg-[#232a2b] rounded-xl p-1">
                  <button
                    type="button"
                    onClick={() => setQty((q) => Math.max(1, q - 1))}
                    aria-label="Decrease quantity"
                    className="w-7 h-7 flex items-center justify-center bg-white dark:bg-[#191f20] rounded-lg border border-stone-200 dark:border-white/10"
                  >
                    <Minus className="w-3.5 h-3.5" />
                  </button>
                  <span className="w-6 text-center text-xs font-mono tabular-nums font-bold">
                    {qty}
                  </span>
                  <button
                    type="button"
                    onClick={() => setQty((q) => q + 1)}
                    aria-label="Increase quantity"
                    className="w-7 h-7 flex items-center justify-center bg-white dark:bg-[#191f20] rounded-lg border border-stone-200 dark:border-white/10"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {product.variations && product.variations.length > 0 && (
                <div className="space-y-1.5">
                  <span className="text-xs font-semibold text-stone-700 dark:text-stone-300 block">
                    Select Option
                  </span>
                  <div className="flex flex-wrap gap-2">
                    {product.variations.map((v) => (
                      <button
                        key={v}
                        type="button"
                        onClick={() => setSelectedVariation(v)}
                        className={`px-3.5 py-1.5 text-xs font-medium rounded-xl border transition-colors ${
                          activeVariation === v
                            ? 'border-[#0f766e] bg-[#e6f7f4] dark:bg-[#1f2829] text-[#115e59] dark:text-[#5eead4] font-semibold'
                            : 'border-stone-200 dark:border-[#2a3738] bg-white dark:bg-[#191f20] text-stone-700 dark:text-stone-300'
                        }`}
                      >
                        {v}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Primary Purchase Buttons — Always Visible Immediately Above Fold */}
              <div className="grid grid-cols-2 gap-2.5 pt-1">
                <button
                  type="button"
                  disabled={!product.inStock}
                  onClick={handleAdd}
                  className="inline-flex items-center justify-center gap-1.5 h-11 px-4 text-xs sm:text-sm font-semibold text-white bg-[#0f766e] hover:bg-[#115e59] disabled:opacity-50 rounded-xl transition-colors whitespace-nowrap"
                >
                  <ShoppingBag className="w-4 h-4 shrink-0" />
                  <span>
                    {addedFeedback
                      ? 'Added to Cart!'
                      : isService
                      ? 'Add Service'
                      : 'Add to Cart'}
                  </span>
                </button>
                <button
                  type="button"
                  disabled={!product.inStock}
                  onClick={handleBuy}
                  className="inline-flex items-center justify-center h-11 px-4 text-xs sm:text-sm font-bold text-stone-950 bg-amber-400 hover:bg-amber-500 disabled:opacity-50 rounded-xl transition-colors whitespace-nowrap"
                >
                  {isService ? 'Book Now' : 'Buy Now'}
                </button>
              </div>

              {onToggleAddToStore && (
                <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-xl bg-stone-50 dark:bg-[#111718] border border-stone-200/80 dark:border-white/10 text-xs">
                  <div className="flex items-center gap-2 min-w-0">
                    <Store className="w-3.5 h-3.5 text-[#0f766e] dark:text-[#5eead4] shrink-0" />
                    <span className="text-stone-600 dark:text-stone-300 truncate">
                      {inMyStore
                        ? `Listed in ${activeSellerShop?.name || 'your store'}`
                        : 'Seller 1-click repost to store:'}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    {sellerShops.length > 1 && onSelectActiveSellerShopId && (
                      <select
                        value={activeSellerShop?.id || ''}
                        onChange={(e) => onSelectActiveSellerShopId(e.target.value)}
                        aria-label="Target seller store"
                        className="max-w-[140px] px-2 py-1 text-[11px] font-medium bg-white dark:bg-[#191f20] border border-stone-200 dark:border-white/10 rounded-lg text-stone-800 dark:text-stone-100"
                      >
                        {sellerShops.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.name}
                          </option>
                        ))}
                      </select>
                    )}
                    <button
                      type="button"
                      onClick={() => onToggleAddToStore(product)}
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg font-semibold whitespace-nowrap transition-colors ${
                        inMyStore
                          ? 'bg-[#0f766e] text-white'
                          : 'bg-[#e6f7f4] dark:bg-[#182c2a] text-[#0f766e] dark:text-[#5eead4] hover:bg-[#ccfbf1]'
                      }`}
                    >
                      {inMyStore ? <Check className="w-3 h-3" /> : <ListPlus className="w-3 h-3" />}
                      <span>{inMyStore ? 'In My Store' : 'Add to Store'}</span>
                    </button>
                  </div>
                </div>
              )}

              <p className="text-sm text-stone-600 dark:text-stone-300 leading-relaxed pt-1">
                {product.description ||
                  `Verified inventory from ${shop?.name || 'partner store'} in ${
                    shop?.zone || 'Karachi'
                  }.`}
              </p>

              {product.highlights && product.highlights.length > 0 && (
                <ul className="space-y-1.5 text-xs text-stone-700 dark:text-stone-300 bg-stone-50 dark:bg-[#111718] rounded-2xl p-3.5 border border-stone-200/80 dark:border-white/10">
                  {product.highlights.map((hl) => (
                    <li key={hl} className="flex items-start gap-2">
                      <CheckCircle2 className="w-3.5 h-3.5 text-[#0f766e] dark:text-[#5eead4] shrink-0 mt-0.5" />
                      <span>{hl}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="pt-2.5 border-t border-stone-200 dark:border-white/10 flex flex-wrap items-center justify-between gap-2 text-xs">
              <p className="font-medium text-stone-700 dark:text-stone-200 flex items-center gap-1.5">
                <Zap className="w-3.5 h-3.5 text-amber-500" />
                <span>
                  {product.inStock
                    ? isService
                      ? `Available today · ${shop?.zone || 'Karachi'}`
                      : `Fast delivery in ${shop?.etaMinutes || 25} min · In Stock`
                    : 'Currently Out of Stock'}
                </span>
              </p>
              <p className="text-[11px] text-stone-500 dark:text-stone-400 flex items-center gap-1">
                <ShieldCheck className="w-3.5 h-3.5 text-[#0f766e] dark:text-[#5eead4]" />
                Sold by {shop?.ownerName || shop?.name || 'Verified Partner'} · Buyer Protection
              </p>
            </div>
          </div>
        </section>

        {/* Related Products / Services */}
        {relatedProducts.length > 0 && onSelectRelated && (
          <section className="space-y-2.5">
            <h2 className="text-base font-bold text-stone-950 dark:text-white px-0.5">
              More in {product.category.replace('_', ' ')}
            </h2>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2.5 sm:gap-3">
              {relatedProducts.slice(0, 4).map((rel) => {
                const relPrice = rel.discountPricePkr ?? rel.pricePkr;
                return (
                  <button
                    key={rel.id}
                    type="button"
                    onClick={() => onSelectRelated(rel)}
                    className="text-left bg-white dark:bg-[#191f20] border border-black/[0.05] dark:border-white/10 hover:border-[#0d9488] rounded-2xl p-2.5 space-y-2 shadow-[0_2px_10px_rgba(15,23,42,0.04)]"
                  >
                    <div className="aspect-[4/3] rounded-xl overflow-hidden bg-stone-100 dark:bg-[#232a2b]">
                      <ImageWithFallback
                        src={rel.image}
                        alt={rel.name}
                        category={rel.category}
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div>
                      <p className="text-xs font-semibold text-stone-900 dark:text-stone-100 line-clamp-2">
                        {rel.name}
                      </p>
                      <p className="text-xs font-bold font-mono tabular-nums text-[#0f766e] dark:text-[#5eead4] mt-1">
                        PKR {relPrice.toLocaleString()}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>
        )}
      </div>
    );
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-2.5 sm:p-4 bg-stone-950/55 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label={product.name}
    >
      <div className="w-full max-w-3xl bg-white dark:bg-[#191f20] border border-stone-200 dark:border-[#2a3738] rounded-2xl shadow-2xl overflow-hidden flex flex-col md:grid md:grid-cols-12 max-h-[92vh]">
        <div className="md:col-span-5 bg-stone-100 dark:bg-[#1f2829] h-48 sm:h-56 md:h-auto shrink-0 relative">
          <ImageWithFallback
            src={product.image}
            alt={product.name}
            category={product.category}
            label={product.name}
            className="w-full h-full object-cover"
          />
          {discountPct > 0 ? (
            <span className="absolute top-3 left-3 px-2.5 py-1 text-xs font-bold bg-rose-600 text-white rounded-lg tabular-nums shadow-xs">
              -{discountPct}% Off
            </span>
          ) : isService ? (
            <span className="absolute top-3 left-3 inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold bg-[#0f766e] text-white rounded-lg shadow-xs">
              <Wrench className="w-3.5 h-3.5" />
              Verified Service
            </span>
          ) : null}
        </div>

        <div className="md:col-span-7 p-4 sm:p-5 flex flex-col justify-between space-y-3 overflow-y-auto min-h-0 flex-1">
          <div className="space-y-2.5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-medium text-[#0f766e] dark:text-[#5eead4]">
                  {product.brand || shop?.name} ·{' '}
                  {isService ? product.serviceDuration || 'On-site visit' : `${shop?.etaMinutes || 25} min delivery`}
                </p>
                <h2 className="text-lg sm:text-xl font-bold text-stone-900 dark:text-stone-100 mt-0.5 leading-snug">
                  {product.name}
                </h2>
                <div className="flex items-center gap-2 text-xs mt-1">
                  <div className="flex items-center text-amber-500">
                    {Array.from({ length: 5 }).map((_, i) => (
                      <Star
                        key={i}
                        className={`w-3.5 h-3.5 ${
                          i < Math.round(ratingVal)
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
              </div>

              <div className="flex items-center gap-1 shrink-0">
                {onToggleAddToStore && (
                  <button
                    type="button"
                    onClick={() => onToggleAddToStore(product)}
                    title={inMyStore ? 'In My Store (tap to remove)' : '1-Click Add to My Store'}
                    aria-label={inMyStore ? `In my store: ${product.name}` : `Add ${product.name} to my store`}
                    className={`p-2 rounded-xl transition-colors ${
                      inMyStore
                        ? 'bg-[#0f766e] text-white'
                        : 'hover:bg-stone-100 dark:hover:bg-[#1f2829] text-[#0f766e] dark:text-[#5eead4]'
                    }`}
                  >
                    {inMyStore ? <Check className="w-4 h-4" /> : <ListPlus className="w-4 h-4" />}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => onToggleWishlist(product.id)}
                  aria-label="Toggle wishlist"
                  className="p-2 rounded-xl hover:bg-stone-100 dark:hover:bg-[#1f2829] text-stone-600 dark:text-stone-300"
                >
                  <Heart
                    className={`w-4 h-4 ${
                      isWishlisted ? 'fill-rose-500 text-rose-500' : ''
                    }`}
                  />
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close product detail"
                  className="p-2 rounded-xl hover:bg-stone-100 dark:hover:bg-[#1f2829] text-stone-500 dark:text-stone-400"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="flex items-baseline gap-2.5 pt-1 border-t border-stone-100 dark:border-[#1f2829]">
              <span className="text-xl sm:text-2xl font-bold font-mono tabular-nums text-stone-900 dark:text-stone-100">
                PKR {price.toLocaleString()}
              </span>
              {product.discountPricePkr && (
                <span className="text-xs font-mono tabular-nums text-stone-400 line-through">
                  PKR {product.pricePkr.toLocaleString()}
                </span>
              )}
              <span className="text-xs text-stone-500 dark:text-stone-400">
                · {product.unit}
              </span>
            </div>

            <p className="text-xs text-stone-600 dark:text-stone-300 leading-relaxed">
              {product.description ||
                `Verified inventory from ${shop?.name || 'partner store'} in ${
                  shop?.zone || 'Karachi'
                }.`}
            </p>

            {product.highlights && product.highlights.length > 0 && (
              <ul className="space-y-1 text-xs text-stone-700 dark:text-stone-300 bg-stone-50 dark:bg-[#111718] rounded-xl p-3 border border-stone-200 dark:border-[#2a3738]">
                {product.highlights.map((hl) => (
                  <li key={hl} className="flex items-start gap-2">
                    <CheckCircle2 className="w-3.5 h-3.5 text-[#0f766e] dark:text-[#5eead4] shrink-0 mt-0.5" />
                    <span>{hl}</span>
                  </li>
                ))}
              </ul>
            )}

            {product.variations && product.variations.length > 0 && (
              <div className="space-y-1.5 pt-1">
                <span className="text-xs font-semibold text-stone-700 dark:text-stone-300 block">
                  Select Option
                </span>
                <div className="flex flex-wrap gap-2">
                  {product.variations.map((v) => (
                    <button
                      key={v}
                      type="button"
                      onClick={() => setSelectedVariation(v)}
                      className={`px-3 py-1.5 text-xs font-medium rounded-xl border transition-colors ${
                        activeVariation === v
                          ? 'border-[#0f766e] bg-[#e6f7f4] dark:bg-[#1f2829] text-[#115e59] dark:text-[#5eead4] font-semibold'
                          : 'border-stone-200 dark:border-[#2a3738] bg-white dark:bg-[#191f20] text-stone-700 dark:text-stone-300'
                      }`}
                    >
                      {v}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          <div className="pt-3 border-t border-stone-200 dark:border-[#2a3738] space-y-2.5 shrink-0">
            {hidePurchaseActions && onToggleAddToStore ? (
              <div className="space-y-2">
                {sellerShops.length > 1 && onSelectActiveSellerShopId && (
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="text-stone-600 dark:text-stone-300 font-medium">
                      Target Storefront
                    </span>
                    <select
                      value={activeSellerShop?.id || ''}
                      onChange={(e) => onSelectActiveSellerShopId(e.target.value)}
                      aria-label="Target seller store"
                      className="px-2.5 py-1.5 text-xs font-medium bg-stone-50 dark:bg-[#1f2829] border border-stone-200 dark:border-[#2a3738] rounded-xl text-stone-900 dark:text-stone-100"
                    >
                      {sellerShops.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
                <button
                  type="button"
                  onClick={() => onToggleAddToStore(product, activeSellerShop?.id)}
                  className={`w-full inline-flex items-center justify-center gap-2 py-3 px-4 text-xs sm:text-sm font-semibold rounded-xl transition-colors whitespace-nowrap ${
                    inMyStore
                      ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                      : 'bg-[#0f766e] hover:bg-[#115e59] text-white'
                  }`}
                >
                  {inMyStore ? <Check className="w-4 h-4" /> : <ListPlus className="w-4 h-4" />}
                  <span>
                    {inMyStore
                      ? `Added in ${activeSellerShop?.name || 'My Store'} (Tap to Remove)`
                      : `Add to ${activeSellerShop?.name || 'My Store'}`}
                  </span>
                </button>
              </div>
            ) : (
              <>
                <div className="flex items-center justify-between text-xs">
                  <div className="space-y-0.5">
                    <p className="font-medium text-stone-700 dark:text-stone-200 flex items-center gap-1.5">
                      <Zap className="w-3.5 h-3.5 text-amber-500" />
                      <span>
                        {product.inStock
                          ? isService
                            ? `Available today · ${shop?.zone}`
                            : `Fast delivery in ${shop?.etaMinutes || 25} min · In Stock`
                          : 'Currently Out of Stock'}
                      </span>
                    </p>
                    <p className="text-[11px] text-stone-500 dark:text-stone-400 flex items-center gap-1">
                      <ShieldCheck className="w-3.5 h-3.5 text-[#0f766e] dark:text-[#5eead4]" />
                      Sold by {shop?.ownerName || shop?.name} · Buyer Protection Guaranteed
                    </p>
                  </div>
                  <div className="inline-flex items-center gap-2 bg-stone-100 dark:bg-[#1f2829] rounded-xl p-1">
                    <button
                      type="button"
                      onClick={() => setQty((q) => Math.max(1, q - 1))}
                      className="w-7 h-7 flex items-center justify-center bg-white dark:bg-[#191f20] rounded-lg border border-stone-200 dark:border-[#2a3738]"
                    >
                      <Minus className="w-3.5 h-3.5" />
                    </button>
                    <span className="w-6 text-center text-xs font-mono tabular-nums font-semibold">
                      {qty}
                    </span>
                    <button
                      type="button"
                      onClick={() => setQty((q) => q + 1)}
                      className="w-7 h-7 flex items-center justify-center bg-white dark:bg-[#191f20] rounded-lg border border-stone-200 dark:border-[#2a3738]"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    disabled={!product.inStock}
                    onClick={handleAdd}
                    className="inline-flex items-center justify-center gap-1.5 py-2.5 px-4 text-xs font-semibold text-white bg-[#0f766e] hover:bg-[#115e59] disabled:opacity-50 rounded-xl transition-colors whitespace-nowrap"
                  >
                    <ShoppingBag className="w-3.5 h-3.5" />
                    <span>{isService ? 'Add Service' : 'Add to Cart'}</span>
                  </button>
                  <button
                    type="button"
                    disabled={!product.inStock}
                    onClick={handleBuy}
                    className="py-2.5 px-4 text-xs font-bold text-stone-950 bg-amber-400 hover:bg-amber-500 disabled:opacity-50 rounded-xl transition-colors whitespace-nowrap"
                  >
                    {isService ? 'Book Now' : 'Buy Now'}
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
