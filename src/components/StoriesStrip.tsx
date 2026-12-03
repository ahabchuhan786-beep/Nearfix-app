import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Pause,
  Play,
  Plus,
  Send,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  X,
} from 'lucide-react';
import { CustomerProfile, Product, Shop } from '../types/dropr';
import { ImageWithFallback } from './ImageWithFallback';

interface StorySlide {
  id: string;
  title: string;
  subtitle: string;
  image: string;
  timeAgo: string;
  product?: Product;
}

interface StoryGroup {
  id: string;
  name: string;
  avatar: string;
  category?: string;
  isOwn?: boolean;
  shop?: Shop;
  slides: StorySlide[];
}

interface StoriesStripProps {
  brandName: string;
  profile: CustomerProfile;
  shops: Shop[];
  products: Product[];
  onOpenShopDetail: (shop: Shop) => void;
  onOpenProductDetail: (product: Product) => void;
  onUpdateCart: (product: Product, delta: number, variation?: string) => void;
}

const STORY_TIME_LABELS = ['8m', '19m', '35m', '1h', '2h', '3h', '5h'];

export const StoriesStrip: React.FC<StoriesStripProps> = ({
  brandName,
  profile,
  shops,
  products,
  onOpenShopDetail,
  onOpenProductDetail,
  onUpdateCart,
}) => {
  const [viewedGroupIds, setViewedGroupIds] = useState<string[]>([]);
  const [activeGroupId, setActiveGroupId] = useState<string | null>(null);
  const [slideIdx, setSlideIdx] = useState(0);
  const [progressPct, setProgressPct] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [replyText, setReplyText] = useState('');
  const [viewerToast, setViewerToast] = useState<string | null>(null);
  const [ownStories, setOwnStories] = useState<StorySlide[]>([]);
  const [createStoryOpen, setCreateStoryOpen] = useState(false);
  const [draftCaption, setDraftCaption] = useState('');
  const [draftProductId, setDraftProductId] = useState('');
  const [draftImage, setDraftImage] = useState('');
  const [storyDragY, setStoryDragY] = useState(0);
  const [isDraggingStory, setIsDraggingStory] = useState(false);
  const isDraggingRef = useRef(false);
  const dragStartRef = useRef<{ x: number; y: number; time: number; pointerId: number } | null>(null);
  const suppressTapRef = useRef(false);

  useEffect(() => {
    if (!draftProductId && products[0]?.id) {
      setDraftProductId(products[0].id);
    }
  }, [draftProductId, products]);

  const storeGroups = useMemo<StoryGroup[]>(() => {
    return shops
      .map((shop, idx) => {
        const shopProds = products.filter((p) => p.shopId === shop.id && p.inStock).slice(0, 3);
        const slides: StorySlide[] =
          shopProds.length > 0
            ? shopProds.map((p, sIdx) => ({
                id: `${shop.id}-slide-${p.id}`,
                title: p.name,
                subtitle:
                  p.description ||
                  `Available now from ${shop.name} · Delivered in ${shop.etaMinutes} min`,
                image: p.image || shop.image || '',
                timeAgo: STORY_TIME_LABELS[(idx + sIdx) % STORY_TIME_LABELS.length],
                product: p,
              }))
            : [
                {
                  id: `${shop.id}-slide-main`,
                  title: shop.name,
                  subtitle: `${shop.tagline} · ${shop.zone}`,
                  image: shop.image || '',
                  timeAgo: STORY_TIME_LABELS[idx % STORY_TIME_LABELS.length],
                },
              ];

        return {
          id: `story-${shop.id}`,
          name: shop.name,
          avatar: shop.image || '',
          category: shop.category,
          shop,
          slides,
        };
      })
      .filter((g) => g.slides.length > 0);
  }, [shops, products]);

  const allGroups = useMemo<StoryGroup[]>(() => {
    if (ownStories.length === 0) return storeGroups;
    const ownGroup: StoryGroup = {
      id: 'story-own',
      name: 'Your Story',
      avatar: profile.avatarUrl || storeGroups[0]?.avatar || '',
      isOwn: true,
      slides: ownStories,
    };
    return [ownGroup, ...storeGroups];
  }, [ownStories, profile.avatarUrl, storeGroups]);

  const activeGroupIndex = allGroups.findIndex((g) => g.id === activeGroupId);
  const activeGroup = activeGroupIndex >= 0 ? allGroups[activeGroupIndex] : null;
  const activeSlide = activeGroup?.slides[slideIdx] || activeGroup?.slides[0] || null;

  const markViewed = (groupId: string) => {
    setViewedGroupIds((prev) => (prev.includes(groupId) ? prev : [...prev, groupId]));
  };

  const openGroupStory = (groupId: string) => {
    markViewed(groupId);
    setActiveGroupId(groupId);
    setSlideIdx(0);
    setProgressPct(0);
    setIsPaused(false);
    setReplyText('');
    setStoryDragY(0);
    setIsDraggingStory(false);
    isDraggingRef.current = false;
    dragStartRef.current = null;
  };

  const closeStoryViewer = () => {
    setActiveGroupId(null);
    setStoryDragY(0);
    setIsDraggingStory(false);
    isDraggingRef.current = false;
    dragStartRef.current = null;
  };

  const handleStoryPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement | null;
    if (target?.closest('input, textarea, select')) return;
    if (e.button !== undefined && e.button !== 0) return;
    dragStartRef.current = {
      x: e.clientX,
      y: e.clientY,
      time: Date.now(),
      pointerId: e.pointerId,
    };
    isDraggingRef.current = false;
    suppressTapRef.current = false;
  };

  const handleStoryPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const start = dragStartRef.current;
    if (!start || start.pointerId !== e.pointerId) return;
    const dy = e.clientY - start.y;
    const dx = Math.abs(e.clientX - start.x);
    if (!isDraggingRef.current && dy > 10 && dy > dx) {
      isDraggingRef.current = true;
      suppressTapRef.current = true;
      setIsDraggingStory(true);
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        // Ignore if pointer capture is unsupported
      }
      setStoryDragY(Math.min(dy, 360));
    } else if (isDraggingRef.current) {
      setStoryDragY(Math.max(0, Math.min(dy, 360)));
    }
  };

  const handleStoryPointerEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    const start = dragStartRef.current;
    if (!start || start.pointerId !== e.pointerId) return;
    const dy = e.clientY - start.y;
    const elapsed = Math.max(1, Date.now() - start.time);
    const velocity = dy / elapsed;
    const wasDragging = isDraggingRef.current;
    const shouldClose = wasDragging && (dy > 85 || (dy > 40 && velocity > 0.4));
    dragStartRef.current = null;
    isDraggingRef.current = false;
    setIsDraggingStory(false);
    try {
      if (e.currentTarget.hasPointerCapture?.(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // Ignore
    }
    if (shouldClose) {
      closeStoryViewer();
    } else {
      setStoryDragY(0);
    }
  };

  const showViewerFeedback = (msg: string) => {
    setViewerToast(msg);
    window.setTimeout(() => {
      setViewerToast((prev) => (prev === msg ? null : prev));
    }, 2200);
  };

  const goNextSlide = () => {
    if (!activeGroup) return;
    if (slideIdx < activeGroup.slides.length - 1) {
      setSlideIdx((i) => i + 1);
      setProgressPct(0);
      return;
    }
    const nextGroup = allGroups[activeGroupIndex + 1];
    if (nextGroup) {
      openGroupStory(nextGroup.id);
    } else {
      setActiveGroupId(null);
    }
  };

  const goPrevSlide = () => {
    if (!activeGroup) return;
    if (slideIdx > 0) {
      setSlideIdx((i) => i - 1);
      setProgressPct(0);
      return;
    }
    const prevGroup = allGroups[activeGroupIndex - 1];
    if (prevGroup) {
      markViewed(prevGroup.id);
      setActiveGroupId(prevGroup.id);
      setSlideIdx(Math.max(0, prevGroup.slides.length - 1));
      setProgressPct(0);
    }
  };

  // Auto-advance timer inside Story Viewer
  useEffect(() => {
    if (!activeGroup || isPaused || isDraggingStory || createStoryOpen) return;
    const timer = window.setInterval(() => {
      setProgressPct((prev) => {
        if (prev >= 100) {
          goNextSlide();
          return 0;
        }
        return prev + 2;
      });
    }, 100);
    return () => window.clearInterval(timer);
  });

  useEffect(() => {
    if (!activeGroupId) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setActiveGroupId(null);
      if (e.key === 'ArrowRight') goNextSlide();
      if (e.key === 'ArrowLeft') goPrevSlide();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const handlePublishStory = (e: React.FormEvent) => {
    e.preventDefault();
    const linked = products.find((p) => p.id === draftProductId) || products[0];
    const newSlide: StorySlide = {
      id: `own-slide-${Date.now()}`,
      title: linked ? linked.name : `${brandName} Story`,
      subtitle:
        draftCaption.trim() ||
        (linked ? `Sharing ${linked.name} on ${brandName}` : `Fresh update from ${profile.name}`),
      image: draftImage || linked?.image || '',
      timeAgo: 'Just now',
      product: linked,
    };
    setOwnStories((prev) => [newSlide, ...prev]);
    setCreateStoryOpen(false);
    setDraftCaption('');
    setDraftImage('');
    setActiveGroupId('story-own');
    setSlideIdx(0);
    setProgressPct(0);
  };

  const initials =
    profile.name
      .split(' ')
      .map((p) => p[0])
      .slice(0, 2)
      .join('')
      .toUpperCase() || 'NF';

  return (
    <>
      {/* Horizontal Instagram-Style Stories Strip */}
      <section aria-label="Stories" className="pt-0.5 pb-1">
        <div className="flex items-start gap-3 overflow-x-auto py-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {/* Your Story Slot */}
          <div className="flex flex-col items-center gap-1 shrink-0 w-[68px]">
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  if (ownStories.length > 0) {
                    openGroupStory('story-own');
                  } else {
                    setCreateStoryOpen(true);
                  }
                }}
                aria-label={ownStories.length > 0 ? 'View your story' : 'Add your story'}
                className={`w-[64px] h-[64px] rounded-full p-[2.5px] transition-transform active:scale-95 ${
                  ownStories.length > 0
                    ? 'bg-gradient-to-tr from-[#0d9488] via-emerald-400 to-amber-400'
                    : 'bg-stone-200 dark:bg-[#2a3738]'
                }`}
              >
                <div className="w-full h-full rounded-full overflow-hidden bg-white dark:bg-[#191f20] p-[2px] flex items-center justify-center">
                  {profile.avatarUrl ? (
                    <img
                      src={profile.avatarUrl}
                      alt={profile.name}
                      className="w-full h-full rounded-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full rounded-full bg-[#e6f7f4] dark:bg-[#1f2829] text-[#0f766e] dark:text-[#5eead4] font-bold text-sm flex items-center justify-center">
                      {initials}
                    </div>
                  )}
                </div>
              </button>
              <button
                type="button"
                onClick={() => setCreateStoryOpen(true)}
                aria-label="Create new story"
                className="absolute -bottom-0.5 -right-0.5 w-6 h-6 rounded-full bg-[#0d9488] text-white border-2 border-white dark:border-[#122020] flex items-center justify-center shadow-xs hover:bg-[#0f766e]"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>
            <span className="text-[11px] font-medium text-stone-700 dark:text-stone-300 truncate max-w-full">
              Your story
            </span>
          </div>

          {/* Partner Store Stories */}
          {storeGroups.map((group) => {
            const viewed = viewedGroupIds.includes(group.id);
            return (
              <button
                key={group.id}
                type="button"
                onClick={() => openGroupStory(group.id)}
                className="flex flex-col items-center gap-1 shrink-0 w-[68px] group"
              >
                <div
                  className={`w-[64px] h-[64px] rounded-full p-[2.5px] transition-transform group-active:scale-95 ${
                    viewed
                      ? 'bg-stone-300 dark:bg-stone-700'
                      : 'bg-gradient-to-tr from-[#0d9488] via-emerald-400 to-amber-400'
                  }`}
                >
                  <div className="w-full h-full rounded-full overflow-hidden bg-white dark:bg-[#191f20] p-[2px]">
                    <ImageWithFallback
                      src={group.avatar}
                      alt={group.name}
                      category={group.category}
                      className="w-full h-full rounded-full object-cover"
                    />
                  </div>
                </div>
                <span className="text-[11px] font-medium text-stone-800 dark:text-stone-200 truncate max-w-full">
                  {group.name}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Full-Screen Interactive Story Viewer */}
      {activeGroup && activeSlide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center transition-colors duration-150"
          style={{
            backgroundColor: `rgba(0, 0, 0, ${Math.max(0.35, 1 - storyDragY / 380)})`,
          }}
          role="dialog"
          aria-modal="true"
          aria-label={`${activeGroup.name} story`}
        >
          <div
            onPointerDown={handleStoryPointerDown}
            onPointerMove={handleStoryPointerMove}
            onPointerUp={handleStoryPointerEnd}
            onPointerCancel={handleStoryPointerEnd}
            style={{
              touchAction: 'pan-x',
              transform: `translateY(${storyDragY}px) scale(${1 - Math.min(storyDragY, 260) * 0.0005})`,
              transition: isDraggingStory ? 'none' : 'transform 200ms cubic-bezier(0.16, 1, 0.3, 1)',
            }}
            className="relative w-full h-[100dvh] md:h-[min(93dvh,840px)] md:max-w-[430px] md:rounded-3xl overflow-hidden bg-stone-950 select-none shadow-2xl"
          >
            {/* Full-Bleed Story Media */}
            <ImageWithFallback
              src={activeSlide.image}
              alt={activeSlide.title}
              category={activeGroup.category}
              className="w-full h-full object-cover"
            />
            <div
              aria-hidden="true"
              className="absolute inset-0 bg-gradient-to-b from-black/70 via-black/15 to-black/85"
            />

            {/* Segmented Progress Bars + Header */}
            <div className="absolute top-0 inset-x-0 z-20 p-3 space-y-2">
              <div className="w-10 h-1 rounded-full bg-white/45 mx-auto" aria-hidden="true" />
              <div className="flex items-center gap-1">
                {activeGroup.slides.map((s, idx) => (
                  <div
                    key={s.id}
                    className="flex-1 h-[2.5px] rounded-full bg-white/30 overflow-hidden"
                  >
                    <div
                      className="h-full bg-white transition-[width] duration-75"
                      style={{
                        width:
                          idx < slideIdx
                            ? '100%'
                            : idx === slideIdx
                            ? `${progressPct}%`
                            : '0%',
                      }}
                    />
                  </div>
                ))}
              </div>

              <div className="flex items-center justify-between gap-2 text-white">
                <button
                  type="button"
                  onClick={() => {
                    if (activeGroup.shop) {
                      setActiveGroupId(null);
                      onOpenShopDetail(activeGroup.shop);
                    }
                  }}
                  className="flex items-center gap-2 min-w-0 text-left"
                >
                  <div className="w-8 h-8 rounded-full overflow-hidden ring-1 ring-white/80 shrink-0 bg-stone-800 flex items-center justify-center">
                    {activeGroup.avatar ? (
                      <ImageWithFallback
                        src={activeGroup.avatar}
                        alt={activeGroup.name}
                        category={activeGroup.category}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <span className="text-xs font-bold">{initials}</span>
                    )}
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1">
                      <span className="text-xs font-bold truncate">{activeGroup.name}</span>
                      {!activeGroup.isOwn && (
                        <ShieldCheck className="w-3.5 h-3.5 text-[#5eead4] shrink-0" />
                      )}
                      <span className="text-[11px] text-white/70 shrink-0">
                        · {activeSlide.timeAgo}
                      </span>
                    </div>
                  </div>
                </button>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => setIsPaused((p) => !p)}
                    aria-label={isPaused ? 'Play story' : 'Pause story'}
                    className="w-8 h-8 rounded-full bg-black/35 hover:bg-black/60 flex items-center justify-center"
                  >
                    {isPaused ? (
                      <Play className="w-4 h-4 fill-current" />
                    ) : (
                      <Pause className="w-4 h-4" />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={closeStoryViewer}
                    aria-label="Close story viewer"
                    className="w-8 h-8 rounded-full bg-black/35 hover:bg-black/60 flex items-center justify-center"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>

            {/* Tap Navigation Zones (Left = Prev, Right = Next) */}
            <div className="absolute inset-x-0 top-20 bottom-36 z-10 flex">
              <button
                type="button"
                onClick={() => {
                  if (suppressTapRef.current) return;
                  goPrevSlide();
                }}
                aria-label="Previous story"
                className="w-1/3 h-full focus:outline-none"
              />
              <button
                type="button"
                onClick={() => {
                  if (suppressTapRef.current) return;
                  goNextSlide();
                }}
                aria-label="Next story"
                className="w-2/3 h-full focus:outline-none"
              />
            </div>

            {viewerToast && (
              <div className="absolute top-20 left-1/2 -translate-x-1/2 z-30 px-3.5 py-1.5 rounded-full bg-black/80 text-white text-xs font-medium backdrop-blur-md whitespace-nowrap">
                {viewerToast}
              </div>
            )}

            {/* Bottom Caption, Shoppable Product Card & Reply Bar */}
            <div className="absolute bottom-0 inset-x-0 z-20 p-4 space-y-3 text-white">
              <div className="space-y-1">
                <h3 className="text-base font-bold leading-snug">{activeSlide.title}</h3>
                <p className="text-xs text-white/85 line-clamp-2">{activeSlide.subtitle}</p>
              </div>

              {activeSlide.product && (
                <div className="flex items-center justify-between gap-2 p-2.5 rounded-2xl bg-black/55 backdrop-blur-md border border-white/15">
                  <button
                    type="button"
                    onClick={() => {
                      const prod = activeSlide.product;
                      if (!prod) return;
                      setActiveGroupId(null);
                      onOpenProductDetail(prod);
                    }}
                    className="flex items-center gap-2 min-w-0 text-left flex-1"
                  >
                    <ImageWithFallback
                      src={activeSlide.product.image}
                      alt={activeSlide.product.name}
                      category={activeSlide.product.category}
                      className="w-10 h-10 rounded-xl object-cover shrink-0"
                    />
                    <div className="min-w-0">
                      <p className="text-xs font-semibold truncate">{activeSlide.product.name}</p>
                      <p className="text-[11px] font-mono font-bold text-[#5eead4] tabular-nums">
                        PKR{' '}
                        {(
                          activeSlide.product.discountPricePkr ?? activeSlide.product.pricePkr
                        ).toLocaleString()}
                      </p>
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const prod = activeSlide.product;
                      if (!prod) return;
                      onUpdateCart(prod, 1, prod.variations?.[0]);
                      showViewerFeedback(`${prod.name} added to Bag`);
                    }}
                    className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-[#0d9488] hover:bg-[#0f766e] text-white text-xs font-semibold whitespace-nowrap shrink-0"
                  >
                    <ShoppingBag className="w-3.5 h-3.5" />
                    <span>Order</span>
                  </button>
                </div>
              )}

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!replyText.trim()) return;
                  showViewerFeedback(`Sent message to ${activeGroup.name}`);
                  setReplyText('');
                }}
                className="flex items-center gap-2"
              >
                <input
                  type="text"
                  value={replyText}
                  onFocus={() => setIsPaused(true)}
                  onBlur={() => setIsPaused(false)}
                  onChange={(e) => setReplyText(e.target.value)}
                  placeholder={`Send message to ${activeGroup.name}...`}
                  className="flex-1 px-3.5 py-2.5 rounded-full bg-white/15 border border-white/25 text-xs text-white placeholder:text-white/70 focus:outline-none backdrop-blur-xs"
                />
                <button
                  type="submit"
                  aria-label="Send story reply"
                  className="w-10 h-10 rounded-full bg-white/15 hover:bg-white/25 border border-white/25 flex items-center justify-center shrink-0"
                >
                  <Send className="w-4 h-4" />
                </button>
              </form>
            </div>
          </div>

          {/* Desktop Prev / Next Story Group Arrows */}
          <button
            type="button"
            onClick={goPrevSlide}
            aria-label="Previous story group"
            className="hidden md:flex absolute left-6 w-11 h-11 rounded-full bg-white/15 hover:bg-white/25 text-white items-center justify-center"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
          <button
            type="button"
            onClick={goNextSlide}
            aria-label="Next story group"
            className="hidden md:flex absolute right-6 w-11 h-11 rounded-full bg-white/15 hover:bg-white/25 text-white items-center justify-center"
          >
            <ChevronRight className="w-5 h-5" />
          </button>
        </div>
      )}

      {/* Quick Add Your Story Modal */}
      {createStoryOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-[2px] flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Add to your story"
        >
          <form
            onSubmit={handlePublishStory}
            className="w-full max-w-sm bg-white dark:bg-[#191f20] border border-stone-200 dark:border-white/10 rounded-3xl p-4 space-y-3 text-xs shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5 text-sm font-bold text-stone-950 dark:text-white">
                <Sparkles className="w-4 h-4 text-[#0d9488]" />
                <span>Add to Your Story</span>
              </div>
              <button
                type="button"
                onClick={() => setCreateStoryOpen(false)}
                aria-label="Close add story"
                className="p-1.5 rounded-full text-stone-400 hover:text-stone-700 dark:hover:text-stone-200"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div>
              <label className="block font-semibold text-stone-700 dark:text-stone-300 mb-1">
                Tag Item or Store Deal
              </label>
              <select
                value={draftProductId}
                onChange={(e) => setDraftProductId(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-stone-200 dark:border-[#2a3738] bg-stone-50 dark:bg-[#1f2829] text-stone-900 dark:text-white"
              >
                {products.slice(0, 15).map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} · PKR {(p.discountPricePkr ?? p.pricePkr).toLocaleString()}
                  </option>
                ))}
              </select>
            </div>

            <input
              type="text"
              value={draftCaption}
              onChange={(e) => setDraftCaption(e.target.value)}
              placeholder="Write a quick story highlight..."
              className="w-full px-3 py-2 rounded-xl border border-stone-200 dark:border-[#2a3738] bg-stone-50 dark:bg-[#1f2829] text-stone-900 dark:text-white"
            />

            <label className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl border border-dashed border-[#0d9488] text-[#0f766e] dark:text-[#5eead4] font-semibold cursor-pointer">
              <Plus className="w-3.5 h-3.5" />
              <span>{draftImage ? 'Story Photo Ready' : 'Upload Story Photo'}</span>
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  const reader = new FileReader();
                  reader.onload = () => {
                    if (typeof reader.result === 'string') {
                      setDraftImage(reader.result);
                    }
                  };
                  reader.readAsDataURL(file);
                }}
              />
            </label>

            <button
              type="submit"
              className="w-full py-2.5 rounded-xl bg-[#0d9488] hover:bg-[#0f766e] text-white font-semibold"
            >
              Share to Story
            </button>
          </form>
        </div>
      )}
    </>
  );
};
