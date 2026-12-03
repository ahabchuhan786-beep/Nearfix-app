import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Bookmark,
  Check,
  ChevronDown,
  ChevronUp,
  Heart,
  MessageCircle,
  MoreHorizontal,
  Music2,
  Pause,
  Play,
  Send,
  ShieldCheck,
  ShoppingBag,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { CartItem, Product, Shop } from '../types/dropr';
import { ImageWithFallback } from './ImageWithFallback';

interface ReelComment {
  id: string;
  author: string;
  handle: string;
  text: string;
  time: string;
  likes: number;
}

interface ReelEntry {
  id: string;
  product: Product;
  shop: Shop;
  caption: string;
  hashtags: string[];
  audioTitle: string;
  baseLikes: number;
  baseShares: number;
  mediaImage?: string;
  mediaVideoUrl?: string;
  isDeal?: boolean;
  comments: ReelComment[];
}

interface ReelsScreenProps {
  brandName: string;
  shops: Shop[];
  products: Product[];
  cart: CartItem[];
  wishlistIds: string[];
  favouriteShopIds: string[];
  onToggleWishlist: (productId: string) => void;
  onToggleFavouriteShop: (shopId: string) => void;
  onUpdateCart: (product: Product, delta: number, variation?: string) => void;
  onOpenProductDetail: (product: Product) => void;
  onOpenShopDetail: (shop: Shop) => void;
  onOpenOrders?: () => void;
  onBack?: () => void;
}

const formatCompactCount = (value: number): string => {
  if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(1)}M`;
  if (value >= 1_000) return `${(value / 1_000).toFixed(1)}K`;
  return String(value);
};

const REEL_TEMPLATES: Array<{
  caption: string;
  hashtags: string[];
  audioTitle: string;
  baseLikes: number;
  baseShares: number;
  comments: ReelComment[];
}> = [
  {
    caption:
      'Fresh batch just dropped — sealed packaging, hot out of the kitchen and straight to your doorstep in under 25 minutes.',
    hashtags: ['#KarachiEats', '#FreshDrop', '#FastDelivery'],
    audioTitle: 'Original Audio · Evening Rush Kitchen Beats',
    baseLikes: 2840,
    baseShares: 312,
    comments: [
      {
        id: 'rc-1',
        author: 'Zainab Tariq',
        handle: '@zainab.khi',
        text: 'Ordered this yesterday in Clifton — arrived piping hot!',
        time: '14m',
        likes: 19,
      },
      {
        id: 'rc-2',
        author: 'Saad Siddiqui',
        handle: '@saadsid',
        text: 'Portion size is legit worth every rupee.',
        time: '42m',
        likes: 8,
      },
    ],
  },
  {
    caption:
      'Same-day restock from verified local shelves. Tap Add below to bundle into your bag with Express Rider pickup.',
    hashtags: ['#KarachiDaily', '#VerifiedStore', '#NearFixReels'],
    audioTitle: 'Store Spotlight · Smooth Lo-Fi Grooves',
    baseLikes: 1620,
    baseShares: 184,
    comments: [
      {
        id: 'rc-3',
        author: 'Maham Ali',
        handle: '@maham.dha',
        text: 'Quality check is always on point from this store.',
        time: '1h',
        likes: 12,
      },
    ],
  },
  {
    caption:
      'Flash discount active right now! Grab this neighborhood favorite before today’s limited stock sells out.',
    hashtags: ['#FlashDeal', '#KarachiShopping', '#SaveMore'],
    audioTitle: 'Trending Beat · City Lights Acoustic',
    baseLikes: 4390,
    baseShares: 640,
    comments: [
      {
        id: 'rc-4',
        author: 'Hamza Raza',
        handle: '@hamza.pechs',
        text: 'Just caught the flash price, rider already picked it up!',
        time: '23m',
        likes: 27,
      },
      {
        id: 'rc-5',
        author: 'Ayesha Noor',
        handle: '@ayesha.n',
        text: 'Saving this to my list for tonight.',
        time: '2h',
        likes: 6,
      },
    ],
  },
  {
    caption:
      'Behind the counter showcase: authentic ingredients, verified seal, and instant rider dispatch across Karachi.',
    hashtags: ['#LocalMart', '#TrustedQuality', '#QuickRun'],
    audioTitle: 'Original Sound · Ambient Market Pulse',
    baseLikes: 1190,
    baseShares: 95,
    comments: [
      {
        id: 'rc-6',
        author: 'Bilal Ahmed',
        handle: '@bilal.khi',
        text: 'Love how quick checkout is straight from Reels.',
        time: '3h',
        likes: 11,
      },
    ],
  },
];

export const ReelsScreen: React.FC<ReelsScreenProps> = ({
  brandName,
  shops,
  products,
  cart,
  wishlistIds,
  favouriteShopIds,
  onToggleWishlist,
  onToggleFavouriteShop,
  onUpdateCart,
  onOpenProductDetail,
  onOpenShopDetail,
  onBack,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [feedFilter, setFeedFilter] = useState<'for_you' | 'following' | 'deals'>('for_you');
  const [activeIndex, setActiveIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(true);
  const [isMuted, setIsMuted] = useState(true);
  const [progressPct, setProgressPct] = useState(0);
  const [likedReelIds, setLikedReelIds] = useState<string[]>([]);
  const [expandedCaptionIds, setExpandedCaptionIds] = useState<string[]>([]);
  const [heartBurstReelId, setHeartBurstReelId] = useState<string | null>(null);
  const [centerControlsVisible, setCenterControlsVisible] = useState(false);
  const [commentsReelId, setCommentsReelId] = useState<string | null>(null);
  const [commentDraft, setCommentDraft] = useState('');
  const [customCommentsByReel, setCustomCommentsByReel] = useState<Record<string, ReelComment[]>>(
    {}
  );
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const lastTapRef = useRef<{ reelId: string; ts: number } | null>(null);
  const singleTapTimerRef = useRef<number | null>(null);
  const centerHideTimerRef = useRef<number | null>(null);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    window.setTimeout(() => {
      setToastMsg((prev) => (prev === msg ? null : prev));
    }, 2600);
  };

  const shopById = useMemo(
    () => new Map(shops.map((s) => [s.id, s])),
    [shops]
  );

  const baseReels = useMemo<ReelEntry[]>(() => {
    const inStock = products.filter((p) => p.inStock && shopById.has(p.shopId));
    // Interleave products across different shops/categories so every swipe feels fresh & diverse
    const buckets = new Map<string, Product[]>();
    for (const p of inStock) {
      const list = buckets.get(p.shopId) || [];
      list.push(p);
      buckets.set(p.shopId, list);
    }
    const interleaved: Product[] = [];
    let round = 0;
    while (interleaved.length < 12) {
      let addedInRound = false;
      for (const [, list] of buckets) {
        if (list[round]) {
          interleaved.push(list[round]);
          addedInRound = true;
          if (interleaved.length >= 12) break;
        }
      }
      if (!addedInRound) break;
      round += 1;
    }

    const generated = interleaved.map((product, idx) => {
      const shop = shopById.get(product.shopId) || shops[0];
      const tpl = REEL_TEMPLATES[idx % REEL_TEMPLATES.length];
      return {
        id: `reel-${product.id}`,
        product,
        shop,
        caption: `${product.name} · ${product.description || tpl.caption}`,
        hashtags: tpl.hashtags,
        audioTitle: tpl.audioTitle,
        baseLikes: tpl.baseLikes + idx * 145,
        baseShares: tpl.baseShares + idx * 17,
        isDeal: Boolean(product.discountPricePkr) || idx % 3 === 2,
        comments: tpl.comments,
      };
    });

    return generated;
  }, [products, shopById, shops]);

  const visibleReels = useMemo(() => {
    if (feedFilter === 'following') {
      const followed = baseReels.filter((r) => favouriteShopIds.includes(r.shop.id));
      return followed.length > 0 ? followed : baseReels;
    }
    if (feedFilter === 'deals') {
      const deals = baseReels.filter((r) => r.isDeal);
      return deals.length > 0 ? deals : baseReels;
    }
    return baseReels;
  }, [baseReels, feedFilter, favouriteShopIds]);

  const activeReel = visibleReels[activeIndex] || visibleReels[0];
  const commentsOpenReel = visibleReels.find((r) => r.id === commentsReelId) || null;

  useEffect(() => {
    if (activeIndex >= visibleReels.length) {
      setActiveIndex(0);
    }
  }, [activeIndex, visibleReels.length]);

  // Smooth reel playback progress loop
  useEffect(() => {
    setProgressPct(0);
    setCenterControlsVisible(false);
    if (centerHideTimerRef.current) {
      window.clearTimeout(centerHideTimerRef.current);
      centerHideTimerRef.current = null;
    }
  }, [activeIndex, feedFilter]);

  useEffect(() => {
    return () => {
      if (centerHideTimerRef.current) {
        window.clearTimeout(centerHideTimerRef.current);
      }
      if (singleTapTimerRef.current) {
        window.clearTimeout(singleTapTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!isPlaying || commentsReelId || visibleReels.length === 0) return;
    const timer = window.setInterval(() => {
      setProgressPct((prev) => (prev >= 100 ? 0 : prev + 1.25));
    }, 90);
    return () => window.clearInterval(timer);
  }, [isPlaying, commentsReelId, visibleReels.length]);

  const scrollToReelIndex = (idx: number) => {
    const clamped = Math.max(0, Math.min(visibleReels.length - 1, idx));
    setActiveIndex(clamped);
    const el = containerRef.current;
    if (!el) return;
    const child = el.children[clamped] as HTMLElement | undefined;
    if (child) {
      child.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const handleStageScroll = () => {
    const el = containerRef.current;
    if (!el || el.clientHeight === 0) return;
    const nextIdx = Math.round(el.scrollTop / el.clientHeight);
    if (nextIdx !== activeIndex && nextIdx >= 0 && nextIdx < visibleReels.length) {
      setActiveIndex(nextIdx);
    }
  };

  const toggleLikeReel = (reelId: string) => {
    setLikedReelIds((prev) =>
      prev.includes(reelId) ? prev.filter((id) => id !== reelId) : [...prev, reelId]
    );
  };

  const scheduleCenterControlsHide = (delayMs = 2200) => {
    if (centerHideTimerRef.current) {
      window.clearTimeout(centerHideTimerRef.current);
    }
    centerHideTimerRef.current = window.setTimeout(() => {
      setCenterControlsVisible(false);
      centerHideTimerRef.current = null;
    }, delayMs);
  };

  const revealCenterControls = (delayMs = 2200) => {
    setCenterControlsVisible(true);
    scheduleCenterControlsHide(delayMs);
  };

  const handleStageTap = (reelId: string) => {
    const now = Date.now();
    if (lastTapRef.current && lastTapRef.current.reelId === reelId && now - lastTapRef.current.ts < 280) {
      if (singleTapTimerRef.current) {
        window.clearTimeout(singleTapTimerRef.current);
        singleTapTimerRef.current = null;
      }
      lastTapRef.current = null;
      if (!likedReelIds.includes(reelId)) {
        setLikedReelIds((prev) => [...prev, reelId]);
      }
      setHeartBurstReelId(reelId);
      window.setTimeout(() => {
        setHeartBurstReelId((prev) => (prev === reelId ? null : prev));
      }, 650);
      return;
    }

    lastTapRef.current = { reelId, ts: now };
    singleTapTimerRef.current = window.setTimeout(() => {
      if (centerControlsVisible) {
        if (centerHideTimerRef.current) {
          window.clearTimeout(centerHideTimerRef.current);
          centerHideTimerRef.current = null;
        }
        setCenterControlsVisible(false);
      } else {
        revealCenterControls(2200);
      }
      singleTapTimerRef.current = null;
    }, 240);
  };

  const handleSubmitComment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!commentsOpenReel || !commentDraft.trim()) return;
    const nextComment: ReelComment = {
      id: `rc-${Date.now()}`,
      author: 'Ahab Chuhan',
      handle: '@ahab.chuhan',
      text: commentDraft.trim(),
      time: 'Just now',
      likes: 0,
    };
    setCustomCommentsByReel((prev) => ({
      ...prev,
      [commentsOpenReel.id]: [nextComment, ...(prev[commentsOpenReel.id] || [])],
    }));
    setCommentDraft('');
  };

  return (
    <section
      aria-label={`${brandName} Reels`}
      className="fixed inset-0 z-40 bg-black flex items-center justify-center md:gap-5"
    >
      {/* Full-Screen Mobile / Centered 9:16 Desktop Reels Theater */}
      <div className="relative w-full h-[100dvh] md:h-[min(94dvh,860px)] md:max-w-[440px] rounded-none md:rounded-3xl overflow-hidden bg-black md:shadow-[0_24px_70px_rgba(0,0,0,0.65)] md:border md:border-white/15 select-none">
        {/* Top Floating Reels HUD */}
        <div className="absolute top-0 inset-x-0 z-20 px-3.5 pt-3.5 pb-6 bg-gradient-to-b from-black/75 via-black/30 to-transparent pointer-events-none flex items-center justify-between gap-2">
          <div className="w-9 shrink-0 pointer-events-auto">
            {onBack && (
              <button
                type="button"
                onClick={onBack}
                aria-label="Exit reels"
                className="w-9 h-9 rounded-full bg-black/40 hover:bg-black/65 text-white flex items-center justify-center backdrop-blur-xs transition-colors shrink-0"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
            )}
          </div>
          <div className="flex-1 flex items-center justify-center gap-5 sm:gap-7 text-[15px] sm:text-base pointer-events-auto">
            {(
              [
                { id: 'for_you', label: 'For You' },
                { id: 'following', label: 'Following' },
                { id: 'deals', label: 'Deals' },
              ] as const
            ).map((tab) => {
              const active = feedFilter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    setFeedFilter(tab.id);
                    scrollToReelIndex(0);
                  }}
                  className={`pb-1 border-b-2 transition-colors whitespace-nowrap drop-shadow-[0_1px_4px_rgba(0,0,0,0.85)] ${
                    active
                      ? 'border-white text-white font-bold'
                      : 'border-transparent text-white/75 hover:text-white font-semibold'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
          <div className="w-9 shrink-0" aria-hidden="true" />
        </div>

        {/* Snap-Scroll Feed Container */}
        <div
          ref={containerRef}
          onScroll={handleStageScroll}
          className="w-full h-full overflow-y-scroll snap-y snap-mandatory overscroll-y-contain scroll-smooth [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {visibleReels.map((reel, idx) => {
            const isCurrent = idx === activeIndex;
            const liked = likedReelIds.includes(reel.id);
            const saved = wishlistIds.includes(reel.product.id);
            const following = favouriteShopIds.includes(reel.shop.id);
            const expanded = expandedCaptionIds.includes(reel.id);
            const allComments = [...(customCommentsByReel[reel.id] || []), ...reel.comments];
            const cartQty =
              cart.find((item) => item.product.id === reel.product.id)?.quantity || 0;
            const effectivePrice = reel.product.discountPricePkr ?? reel.product.pricePkr;

            return (
              <article
                key={reel.id}
                className="relative w-full h-full snap-start snap-always overflow-hidden bg-stone-950"
              >
                {/* Full-Bleed Animated Visual Stage (Tap to Pause / Double-Tap to Like) */}
                <button
                  type="button"
                  onClick={() => handleStageTap(reel.id)}
                  aria-label={`Toggle playback or double-tap to like ${reel.product.name}`}
                  className="absolute inset-0 w-full h-full text-left focus:outline-none"
                >
                  <ImageWithFallback
                    src={reel.mediaImage || reel.product.image}
                    alt={reel.product.name}
                    category={reel.product.category}
                    className={`w-full h-full object-cover transition-transform duration-[7000ms] ease-out ${
                      isCurrent && isPlaying ? 'scale-110' : 'scale-100'
                    }`}
                  />
                  {/* Bottom + Top Cinematic Gradient Scrim */}
                  <div
                    aria-hidden="true"
                    className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/25 to-black/25"
                  />
                </button>

                {/* Double-Tap Heart Burst */}
                {heartBurstReelId === reel.id && (
                  <div className="pointer-events-none absolute inset-0 flex items-center justify-center z-30">
                    <Heart className="w-24 h-24 text-rose-500 fill-rose-500 drop-shadow-[0_6px_24px_rgba(244,63,94,0.65)] animate-ping" />
                  </div>
                )}

                {/* Center Tap Overlay: Pause/Play & Speaker On/Off (Auto-Hides Shortly After Click) */}
                {isCurrent && centerControlsVisible && (
                  <div className="pointer-events-none absolute inset-0 flex items-center justify-center z-30">
                    <div className="pointer-events-auto flex items-center gap-3 px-4 py-2.5 rounded-full bg-black/60 backdrop-blur-md border border-white/15 shadow-xl">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setIsPlaying((prev) => !prev);
                          revealCenterControls(900);
                        }}
                        aria-label={isPlaying ? 'Pause reel' : 'Play reel'}
                        className="w-12 h-12 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center transition-colors"
                      >
                        {isPlaying ? (
                          <Pause className="w-6 h-6" />
                        ) : (
                          <Play className="w-6 h-6 fill-current ml-0.5" />
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setIsMuted((prev) => !prev);
                          revealCenterControls(900);
                        }}
                        aria-label={isMuted ? 'Turn speaker on' : 'Turn speaker off'}
                        className="w-12 h-12 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center transition-colors"
                      >
                        {isMuted ? (
                          <VolumeX className="w-6 h-6" />
                        ) : (
                          <Volume2 className="w-6 h-6" />
                        )}
                      </button>
                    </div>
                  </div>
                )}

                {/* Instagram-Style Right Vertical Action Column */}
                <div className="absolute right-2.5 bottom-24 z-20 flex flex-col items-center gap-3.5 text-white">
                  <button
                    type="button"
                    onClick={() => toggleLikeReel(reel.id)}
                    aria-label={liked ? 'Unlike reel' : 'Like reel'}
                    className="flex flex-col items-center gap-1 min-w-[44px] active:scale-90 transition-transform"
                  >
                    <Heart
                      className={`w-7 h-7 drop-shadow ${
                        liked ? 'text-rose-500 fill-rose-500' : 'text-white'
                      }`}
                    />
                    <span className="text-[11px] font-semibold font-mono tabular-nums drop-shadow">
                      {formatCompactCount(reel.baseLikes + (liked ? 1 : 0))}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setCommentsReelId(reel.id)}
                    aria-label="Open comments"
                    className="flex flex-col items-center gap-1 min-w-[44px] active:scale-90 transition-transform"
                  >
                    <MessageCircle className="w-7 h-7 drop-shadow" />
                    <span className="text-[11px] font-semibold font-mono tabular-nums drop-shadow">
                      {allComments.length}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
                        navigator.clipboard
                          .writeText(
                            `${reel.product.name} (${reel.shop.name}) · PKR ${effectivePrice.toLocaleString()} on ${brandName}`
                          )
                          .catch(() => {});
                      }
                      showToast(`Shared ${reel.product.name} reel`);
                    }}
                    aria-label="Share reel"
                    className="flex flex-col items-center gap-1 min-w-[44px] active:scale-90 transition-transform"
                  >
                    <Send className="w-6 h-6 drop-shadow" />
                    <span className="text-[11px] font-semibold font-mono tabular-nums drop-shadow">
                      {formatCompactCount(reel.baseShares)}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      onToggleWishlist(reel.product.id);
                      showToast(saved ? 'Removed from Saved' : 'Saved item to Account');
                    }}
                    aria-label={saved ? 'Remove bookmark' : 'Save item'}
                    className="flex flex-col items-center gap-1 min-w-[44px] active:scale-90 transition-transform"
                  >
                    <Bookmark
                      className={`w-6 h-6 drop-shadow ${
                        saved ? 'text-[#5eead4] fill-[#5eead4]' : 'text-white'
                      }`}
                    />
                  </button>

                  <button
                    type="button"
                    onClick={() => onOpenProductDetail(reel.product)}
                    aria-label="Open product details"
                    className="w-9 h-9 rounded-full flex items-center justify-center hover:bg-white/15 transition-colors"
                  >
                    <MoreHorizontal className="w-5 h-5 drop-shadow" />
                  </button>

                  {/* Spinning Audio Cover Square */}
                  <button
                    type="button"
                    onClick={() => onOpenShopDetail(reel.shop)}
                    aria-label={`Open ${reel.shop.name} audio & store`}
                    className="w-8 h-8 rounded-lg border-2 border-white/85 overflow-hidden shadow-md"
                  >
                    <ImageWithFallback
                      src={reel.shop.image}
                      alt={reel.shop.name}
                      category={reel.shop.category}
                      className={`w-full h-full object-cover ${
                        isCurrent && isPlaying ? 'animate-spin [animation-duration:7s]' : ''
                      }`}
                    />
                  </button>
                </div>

                {/* Bottom-Left Store Creator Row + Caption + Audio + Shoppable Product Card */}
                <div className="absolute left-3.5 right-16 bottom-4 z-20 text-white space-y-2.5">
                  {/* Creator / Store Handle Row */}
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onOpenShopDetail(reel.shop)}
                      className="flex items-center gap-2 min-w-0"
                    >
                      <div className="w-9 h-9 rounded-full overflow-hidden ring-2 ring-white/85 shrink-0 bg-stone-800">
                        <ImageWithFallback
                          src={reel.shop.image}
                          alt={reel.shop.name}
                          category={reel.shop.category}
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <div className="min-w-0 text-left">
                        <div className="flex items-center gap-1">
                          <span className="text-xs sm:text-[13px] font-bold truncate drop-shadow">
                            {reel.shop.name}
                          </span>
                          <ShieldCheck className="w-3.5 h-3.5 text-[#5eead4] shrink-0" />
                        </div>
                        <p className="text-[10px] text-white/80 truncate">
                          {reel.shop.zone} · {reel.shop.etaMinutes} min
                        </p>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => onToggleFavouriteShop(reel.shop.id)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition-colors whitespace-nowrap shrink-0 ${
                        following
                          ? 'bg-white/20 border-white/40 text-white'
                          : 'bg-transparent border-white/75 text-white hover:bg-white/15'
                      }`}
                    >
                      {following ? 'Following' : 'Follow'}
                    </button>
                  </div>

                  {/* Caption + Hashtags */}
                  <button
                    type="button"
                    onClick={() =>
                      setExpandedCaptionIds((prev) =>
                        prev.includes(reel.id)
                          ? prev.filter((id) => id !== reel.id)
                          : [...prev, reel.id]
                      )
                    }
                    className="block text-left w-full"
                  >
                    <p
                      className={`text-xs text-white/95 leading-snug drop-shadow ${
                        expanded ? '' : 'line-clamp-2'
                      }`}
                    >
                      {reel.caption}{' '}
                      <span className="text-[#5eead4] font-medium">
                        {reel.hashtags.join(' ')}
                      </span>
                    </p>
                  </button>

                  {/* Audio Attribution Bar */}
                  <div className="flex items-center gap-1.5 text-[11px] text-white/85">
                    <Music2 className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">{reel.audioTitle}</span>
                  </div>

                  {/* Shoppable Tagged Product Bar */}
                  <div className="flex items-center justify-between gap-2 p-2 rounded-2xl bg-black/55 backdrop-blur-md border border-white/15">
                    <button
                      type="button"
                      onClick={() => onOpenProductDetail(reel.product)}
                      className="flex items-center gap-2 min-w-0 text-left flex-1"
                    >
                      <ImageWithFallback
                        src={reel.product.image}
                        alt={reel.product.name}
                        category={reel.product.category}
                        className="w-10 h-10 rounded-xl object-cover shrink-0"
                      />
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-white truncate">
                          {reel.product.name}
                        </p>
                        <div className="flex items-center gap-1.5 text-[11px] font-mono tabular-nums">
                          <span className="font-bold text-[#5eead4]">
                            PKR {effectivePrice.toLocaleString()}
                          </span>
                          {reel.product.discountPricePkr && (
                            <span className="text-white/50 line-through text-[10px]">
                              PKR {reel.product.pricePkr.toLocaleString()}
                            </span>
                          )}
                        </div>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        onUpdateCart(reel.product, 1, reel.product.variations?.[0]);
                        showToast(`${reel.product.name} added to Bag.`);
                      }}
                      className="inline-flex items-center gap-1 px-3 py-2 min-h-[36px] rounded-xl bg-[#0d9488] hover:bg-[#0f766e] text-white text-xs font-semibold whitespace-nowrap shrink-0 transition-colors"
                    >
                      {cartQty > 0 ? (
                        <>
                          <Check className="w-3.5 h-3.5" />
                          <span>In Bag ({cartQty})</span>
                        </>
                      ) : (
                        <>
                          <ShoppingBag className="w-3.5 h-3.5" />
                          <span>Add</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>

        {/* Bottom 2.5px Playback Progress Scrub Line */}
        <div className="absolute bottom-0 inset-x-0 h-[3px] bg-white/20 z-30 pointer-events-none">
          <div
            className="h-full bg-white transition-[width] duration-75"
            style={{ width: `${progressPct}%` }}
          />
        </div>

        {/* Toast Notification inside Reels */}
        {toastMsg && (
          <div className="absolute top-16 left-1/2 -translate-x-1/2 z-40 px-3.5 py-1.5 rounded-full bg-black/80 text-white text-xs font-medium backdrop-blur-md shadow-lg whitespace-nowrap">
            {toastMsg}
          </div>
        )}

        {/* Slide-Up Instagram-Style Comments Drawer */}
        {commentsOpenReel && (
          <div className="absolute inset-0 z-40 bg-black/50 flex flex-col justify-end">
            <div className="bg-white dark:bg-[#191f20] rounded-t-3xl max-h-[72%] flex flex-col overflow-hidden border-t border-stone-200 dark:border-white/10">
              <div className="px-4 py-3 border-b border-stone-200 dark:border-white/10 flex items-center justify-between">
                <span className="text-xs font-bold text-stone-900 dark:text-white">
                  Comments ({(customCommentsByReel[commentsOpenReel.id]?.length || 0) + commentsOpenReel.comments.length})
                </span>
                <button
                  type="button"
                  onClick={() => setCommentsReelId(null)}
                  aria-label="Close comments"
                  className="p-1.5 rounded-full text-stone-500 hover:bg-stone-100 dark:hover:bg-[#232a2b]"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto p-4 space-y-3 text-xs">
                {[...(customCommentsByReel[commentsOpenReel.id] || []), ...commentsOpenReel.comments].map(
                  (c) => (
                    <div key={c.id} className="flex items-start justify-between gap-2.5">
                      <div className="min-w-0 space-y-0.5">
                        <p className="font-semibold text-stone-900 dark:text-white">
                          {c.author}{' '}
                          <span className="font-normal text-stone-400">{c.time}</span>
                        </p>
                        <p className="text-stone-700 dark:text-stone-300 leading-snug">
                          {c.text}
                        </p>
                      </div>
                      <span className="text-[11px] text-stone-400 font-mono tabular-nums shrink-0">
                        ♥ {c.likes}
                      </span>
                    </div>
                  )
                )}
              </div>

              <form
                onSubmit={handleSubmitComment}
                className="p-3 border-t border-stone-200 dark:border-white/10 flex items-center gap-2"
              >
                <input
                  type="text"
                  value={commentDraft}
                  onChange={(e) => setCommentDraft(e.target.value)}
                  placeholder={`Comment on ${commentsOpenReel.shop.name}...`}
                  className="flex-1 px-3.5 py-2 rounded-full bg-stone-100 dark:bg-[#232a2b] text-xs text-stone-900 dark:text-white focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={!commentDraft.trim()}
                  className="px-4 py-2 rounded-full bg-[#0d9488] hover:bg-[#0f766e] disabled:opacity-45 text-white text-xs font-semibold whitespace-nowrap"
                >
                  Post
                </button>
              </form>
            </div>
          </div>
        )}
      </div>

      {/* Desktop Side Reel Stepper Controls */}
      <div className="hidden md:flex flex-col items-center gap-3">
        <button
          type="button"
          onClick={() => scrollToReelIndex(activeIndex - 1)}
          disabled={activeIndex === 0}
          aria-label="Previous reel"
          className="w-11 h-11 rounded-full bg-white dark:bg-[#191f20] border border-stone-200 dark:border-[#2a3738] text-stone-800 dark:text-stone-100 flex items-center justify-center shadow-sm hover:bg-stone-100 dark:hover:bg-[#232a2b] disabled:opacity-35 transition-colors"
        >
          <ChevronUp className="w-5 h-5" />
        </button>
        <span className="text-xs font-mono font-semibold text-stone-500 dark:text-stone-400 tabular-nums">
          {activeIndex + 1}/{visibleReels.length}
        </span>
        <button
          type="button"
          onClick={() => scrollToReelIndex(activeIndex + 1)}
          disabled={activeIndex >= visibleReels.length - 1}
          aria-label="Next reel"
          className="w-11 h-11 rounded-full bg-white dark:bg-[#191f20] border border-stone-200 dark:border-[#2a3738] text-stone-800 dark:text-stone-100 flex items-center justify-center shadow-sm hover:bg-stone-100 dark:hover:bg-[#232a2b] disabled:opacity-35 transition-colors"
        >
          <ChevronDown className="w-5 h-5" />
        </button>
      </div>
    </section>
  );
};
