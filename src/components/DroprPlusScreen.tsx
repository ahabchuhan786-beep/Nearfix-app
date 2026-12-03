import React, { useEffect, useMemo, useRef, useState } from 'react';
import type { User as FirebaseUser } from 'firebase/auth';
import {
  ArrowLeft,
  Bike,
  Bookmark,
  Camera,
  Check,
  CheckCircle2,
  Clock,
  CreditCard,
  Heart,
  MapPin,
  MessageCircle,
  Mic,
  Plus,
  RotateCcw,
  Search,
  Send,
  ShieldCheck,
  Sparkles,
  Store,
  Upload,
  Wallet,
  X,
  Zap,
  Calendar,
  Loader2,
} from 'lucide-react';
import {
  CustomFulfillmentMode,
  CustomQuote,
  CustomRequestStage,
  DeliverySpeed,
  KarachiZone,
  Order,
  PaymentMethod,
  Product,
  RequestMethod,
  RiderFlexOffer,
  SavedAddress,
  Shop,
} from '../types/dropr';
import { KARACHI_ZONES, SCHEDULED_SLOTS } from '../data/seedData';
import { subscribeOrderQuotes } from '../firebase';
import { FlexDeliveryPayload, FlexDeliveryScreen } from './FlexDeliveryScreen';

export interface AnythingRequestPayload {
  requestMethod: RequestMethod;
  customFulfillmentMode: CustomFulfillmentMode;
  productName: string;
  brandPreference: string;
  colourSize: string;
  prompt: string;
  pickupHint: string;
  quantity: number;
  allowAlternative: boolean;
  hasPhoto: boolean;
  photoPreviewUrl?: string;
  voiceNoteDuration?: string;
  budgetCapPkr: number;
  zone: KarachiZone;
  street: string;
  deliveryInstructions: string;
  speed: DeliverySpeed;
  scheduledSlot?: string;
}

interface DroprPlusScreenProps {
  brandName: string;
  selectedZone: KarachiZone;
  savedAddresses: SavedAddress[];
  activeAddressId: string;
  shops: Shop[];
  products: Product[];
  orders: Order[];
  walletBalancePkr: number;
  cartCount: number;
  initialPrompt?: string;
  initialMode?: 'anything' | 'flex';
  onChangeMode?: (mode: 'anything' | 'flex') => void;
  authUser?: FirebaseUser | null;
  isLoading?: boolean;
  onOpenCart: () => void;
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
  onCancelOrder: (orderId: string) => void;
  onToggleFavouriteRequest: (orderId: string) => void;
  onSendRequestChat: (orderId: string, target: 'merchant' | 'rider' | 'support', message: string) => void;
  onOpenOrderInOrdersTab: (orderId: string) => void;
  onSubmitFlexDelivery: (payload: FlexDeliveryPayload) => Promise<void> | void;
  onSelectFlexOffer: (order: Order, offer: RiderFlexOffer) => Promise<void> | void;
  onDeclineFlexOffer: (order: Order, offer: RiderFlexOffer) => Promise<void> | void;
  onRaiseFlexOffer: (orderId: string, newFeePkr: number) => Promise<void> | void;
  onBack?: () => void;
}

const PROCESS_PIPELINE = [
  'Request Submitted',
  'Nearby Shops Search',
  'Shopkeeper Quotation',
  'Customer Approval',
  'Payment',
  'Delivery',
] as const;

const TRACKING_12_STAGES: CustomRequestStage[] = [
  'Submitted',
  'Searching for Product',
  'Shops Responded',
  'Quotation Received',
  'Waiting for Approval',
  'Payment Pending',
  'Order Confirmed',
  'Preparing',
  'Rider Assigned',
  'Out for Delivery',
  'Delivered',
  'Cancelled',
];

function deriveCustomStage(order: Order): CustomRequestStage {
  if (order.status === 'cancelled') return 'Cancelled';
  if (order.status === 'delivered') return 'Delivered';
  if (
    order.status === 'picked_up' ||
    order.status === 'on_the_way' ||
    order.status === 'arriving_soon'
  ) {
    return 'Out for Delivery';
  }
  if (order.status === 'sourcing' || order.status === 'rider_assigned' || order.riderName) {
    return 'Rider Assigned';
  }
  if (order.status === 'ready_for_pickup' || order.status === 'accepted') return 'Preparing';
  if (order.status === 'quote_received') return order.customStage || 'Waiting for Approval';
  if (order.customStage) return order.customStage;
  return order.customFulfillmentMode === 'buy_for_me' ? 'Searching for Product' : 'Submitted';
}

function getPipelineStepIndex(stage: CustomRequestStage): number {
  if (stage === 'Submitted') return 0;
  if (stage === 'Searching for Product') return 1;
  if (stage === 'Shops Responded' || stage === 'Quotation Received') return 2;
  if (stage === 'Waiting for Approval') return 3;
  if (stage === 'Payment Pending' || stage === 'Order Confirmed') return 4;
  return 5;
}

export const DroprPlusScreen: React.FC<DroprPlusScreenProps> = ({
  brandName,
  selectedZone,
  savedAddresses,
  activeAddressId,
  shops,
  products,
  orders,
  walletBalancePkr,
  cartCount,
  initialPrompt = '',
  initialMode = 'anything',
  authUser = null,
  isLoading = false,
  onOpenCart,
  onSubmitAnythingRequest,
  onApproveQuote,
  onNegotiateQuote,
  onCancelOrder,
  onToggleFavouriteRequest,
  onSendRequestChat,
  onOpenOrderInOrdersTab,
  onSubmitFlexDelivery,
  onSelectFlexOffer,
  onDeclineFlexOffer,
  onRaiseFlexOffer,
  onBack,
}) => {
  const activeAddr = savedAddresses.find((a) => a.id === activeAddressId);
  const [plusMode, setPlusMode] = useState<'anything' | 'flex'>(initialMode);

  // Request Method & Dual Fulfillment Mode
  const [requestMethod, setRequestMethod] = useState<RequestMethod>('description');
  const [fulfillmentMode, setFulfillmentMode] = useState<CustomFulfillmentMode>('both');

  // Form fields
  const [productName, setProductName] = useState(initialPrompt);
  const [anythingPrompt, setAnythingPrompt] = useState(initialPrompt);
  const [brandPreference, setBrandPreference] = useState('');
  const [colourSize, setColourSize] = useState('');
  const [anythingQty, setAnythingQty] = useState('1');
  const [budgetCap, setBudgetCap] = useState('2500');
  const [allowAlt, setAllowAlt] = useState(true);
  const [preferredShopSelect, setPreferredShopSelect] = useState('any');
  const [pickupHint, setPickupHint] = useState('');
  const [deliveryZone, setDeliveryZone] = useState<KarachiZone>(selectedZone);
  const [requestStreet, setRequestStreet] = useState(
    activeAddr?.street || 'House 24, Street 6, Marine Promenade'
  );
  const [deliveryInstructions, setDeliveryInstructions] = useState('');
  const [requestSpeed, setRequestSpeed] = useState<DeliverySpeed>('standard');
  const [requestSlot, setRequestSlot] = useState(SCHEDULED_SLOTS[0]);

  // Picture & Voice state
  const [photoPreviewUrl, setPhotoPreviewUrl] = useState<string | undefined>(undefined);
  const [attachSamplePhoto, setAttachSamplePhoto] = useState(false);
  const [isRecordingVoice, setIsRecordingVoice] = useState(false);
  const [voiceRecordedDuration, setVoiceRecordedDuration] = useState<string | undefined>(undefined);
  const [voiceNotice, setVoiceNotice] = useState<string | null>(null);
  const recognitionRef = useRef<{ stop: () => void } | null>(null);
  const voiceStartMsRef = useRef<number>(0);

  const [submittedConfirmation, setSubmittedConfirmation] = useState<string | null>(null);

  // Quotation comparison, negotiation, payment & chat per order
  const [selectedQuoteByOrder, setSelectedQuoteByOrder] = useState<Record<string, string>>({});
  const [paymentByOrder, setPaymentByOrder] = useState<Record<string, PaymentMethod>>({});
  const [negotiateInputs, setNegotiateInputs] = useState<Record<string, string>>({});
  const [openChatOrderId, setOpenChatOrderId] = useState<string | null>(null);
  const [chatTarget, setChatTarget] = useState<'merchant' | 'support'>('merchant');
  const [chatDraft, setChatDraft] = useState('');
  const [isSubmittingRequest, setIsSubmittingRequest] = useState(false);
  const [approvingOrderId, setApprovingOrderId] = useState<string | null>(null);
  const [negotiatingKey, setNegotiatingKey] = useState<string | null>(null);
  const [syncedQuotesByOrder, setSyncedQuotesByOrder] = useState<Record<string, CustomQuote[]>>({});

  useEffect(() => {
    setPlusMode(initialMode);
  }, [initialMode]);

  useEffect(() => {
    return () => {
      try {
        recognitionRef.current?.stop();
      } catch {
        // Ignore cleanup errors
      }
    };
  }, []);

  useEffect(() => {
    setDeliveryZone(selectedZone);
  }, [selectedZone]);

  useEffect(() => {
    const addr = savedAddresses.find((a) => a.id === activeAddressId);
    if (addr?.street) {
      setRequestStreet(addr.street);
    }
  }, [activeAddressId, savedAddresses]);

  useEffect(() => {
    if (initialPrompt.trim()) {
      setProductName(initialPrompt);
      setAnythingPrompt(initialPrompt);
    }
  }, [initialPrompt]);

  const customOrders = useMemo(
    () => orders.filter((o) => o.type === 'anything_request'),
    [orders]
  );

  const syncedQuoteTargetsKey = customOrders
    .filter((o) => o.isSynced && o.customerUid && o.customerUid === authUser?.uid)
    .map((o) => o.id)
    .join(',');

  useEffect(() => {
    if (!authUser || !syncedQuoteTargetsKey) {
      setSyncedQuotesByOrder({});
      return;
    }
    const targetIds = syncedQuoteTargetsKey.split(',').filter(Boolean);
    const unsubs = targetIds.map((orderId) =>
      subscribeOrderQuotes(orderId, authUser.uid, 'customer', (quotes) => {
        setSyncedQuotesByOrder((prev) => ({ ...prev, [orderId]: quotes }));
      })
    );
    return () => unsubs.forEach((u) => u());
  }, [authUser, syncedQuoteTargetsKey]);

  const favouriteOrPastRequests = useMemo(
    () => customOrders.filter((o) => o.isFavouriteRequest || o.status === 'delivered'),
    [customOrders]
  );

  const searchSuggestions = useMemo(() => {
    const q = productName.trim().toLowerCase();
    if (!q || requestMethod !== 'search') return [];
    return products
      .filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          (p.brand || '').toLowerCase().includes(q) ||
          p.category.toLowerCase().includes(q)
      )
      .slice(0, 4);
  }, [productName, requestMethod, products]);

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setPhotoPreviewUrl(reader.result);
        setAttachSamplePhoto(false);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleVoiceToggle = () => {
    setVoiceNotice(null);
    if (isRecordingVoice) {
      try {
        recognitionRef.current?.stop();
      } catch {
        // Ignore stop errors
      }
      setIsRecordingVoice(false);
      if (voiceStartMsRef.current > 0) {
        const elapsed = Math.max(1, Math.round((Date.now() - voiceStartMsRef.current) / 1000));
        setVoiceRecordedDuration(`0:${String(elapsed).padStart(2, '0')}`);
      }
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
      setVoiceNotice(
        'Live voice transcription is not supported in this browser. Please type your item details below.'
      );
      return;
    }

    const recognition = new SpeechCtor();
    recognition.lang = 'en-PK';
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;
    voiceStartMsRef.current = Date.now();
    recognitionRef.current = recognition;

    recognition.onresult = (event) => {
      const transcript = event.results?.[0]?.[0]?.transcript?.trim();
      if (transcript) {
        setAnythingPrompt((prev) => (prev.trim() ? `${prev.trim()} ${transcript}` : transcript));
        setProductName((prev) => (prev.trim() ? prev : transcript.slice(0, 80)));
      }
    };
    recognition.onerror = (event) => {
      setIsRecordingVoice(false);
      setVoiceNotice(
        event?.error === 'not-allowed'
          ? 'Microphone permission denied. Allow microphone access or type your request below.'
          : 'Could not capture clear speech. Please try again or type your request below.'
      );
    };
    recognition.onend = () => {
      setIsRecordingVoice(false);
      if (voiceStartMsRef.current > 0) {
        const elapsed = Math.max(1, Math.round((Date.now() - voiceStartMsRef.current) / 1000));
        setVoiceRecordedDuration(`0:${String(elapsed).padStart(2, '0')}`);
      }
    };

    try {
      setIsRecordingVoice(true);
      recognition.start();
    } catch {
      setIsRecordingVoice(false);
      setVoiceNotice('Unable to start microphone. Please type your request details below.');
    }
  };

  const handleRepeatRequest = (order: Order) => {
    setProductName(order.productName || order.anythingPrompt || '');
    setAnythingPrompt(order.anythingPrompt || '');
    setBrandPreference(order.brandPreference || '');
    setColourSize(order.colourSize || '');
    setAnythingQty(String(order.anythingQuantity || 1));
    setBudgetCap(String(order.budgetCapPkr || 2500));
    setAllowAlt(Boolean(order.allowAlternative));
    setPickupHint(order.anythingPickupHint || '');
    setDeliveryInstructions(order.deliveryInstructions || '');
    setFulfillmentMode(order.customFulfillmentMode || 'both');
    setRequestMethod(order.requestMethod || 'description');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmittingRequest) return;
    const finalName = productName.trim() || anythingPrompt.trim();
    const finalDesc = anythingPrompt.trim() || productName.trim();
    if (!finalName && !finalDesc) return;

    const chosenShopName =
      preferredShopSelect !== 'any'
        ? shops.find((s) => s.id === preferredShopSelect)?.name
        : undefined;
    const finalPickupHint =
      [chosenShopName, pickupHint.trim()].filter(Boolean).join(' · ') ||
      `Any verified shop near ${deliveryZone}`;

    setIsSubmittingRequest(true);
    try {
      await onSubmitAnythingRequest({
        requestMethod,
        customFulfillmentMode: fulfillmentMode,
        productName: finalName,
        brandPreference: brandPreference.trim(),
        colourSize: colourSize.trim(),
        prompt: finalDesc,
        pickupHint: finalPickupHint,
        quantity: Math.max(1, Number(anythingQty) || 1),
        allowAlternative: allowAlt,
        hasPhoto: Boolean(photoPreviewUrl || attachSamplePhoto),
        photoPreviewUrl,
        voiceNoteDuration: voiceRecordedDuration,
        budgetCapPkr: Math.max(200, Number(budgetCap) || 2000),
        zone: deliveryZone,
        street: requestStreet.trim() || 'Main Boulevard',
        deliveryInstructions: deliveryInstructions.trim(),
        speed: requestSpeed,
        scheduledSlot: requestSpeed === 'scheduled' ? requestSlot : undefined,
      });

      setSubmittedConfirmation(finalName);
      setProductName('');
      setAnythingPrompt('');
      setBrandPreference('');
      setColourSize('');
      setPickupHint('');
      setDeliveryInstructions('');
      setPhotoPreviewUrl(undefined);
      setAttachSamplePhoto(false);
      setVoiceRecordedDuration(undefined);
      setTimeout(() => setSubmittedConfirmation(null), 5000);
    } finally {
      setIsSubmittingRequest(false);
    }
  };

  return (
    <div className="space-y-3 pb-4">
      {onBack && (
        <div className="sticky top-0 z-30 -mx-3 sm:-mx-5 lg:-mx-6 px-3 sm:px-5 lg:px-6 py-2.5 bg-[#f4f8ee]/95 dark:bg-[#0e1616]/95 backdrop-blur-md border-b border-stone-200/80 dark:border-white/10 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-2 min-h-[40px] px-3 py-1.5 rounded-full bg-white dark:bg-[#191f20] border border-stone-200 dark:border-[#2a3738] text-xs font-semibold text-stone-900 dark:text-stone-100 hover:bg-stone-50 dark:hover:bg-[#1f2829] transition-colors shrink-0"
          >
            <ArrowLeft className="w-4 h-4 shrink-0" />
            <span>Back</span>
          </button>
          <div className="w-16 shrink-0" aria-hidden="true" />
        </div>
      )}

      {plusMode === 'flex' ? (
        <FlexDeliveryScreen
          key="plus-mode-flex"
          embedded
          brandName={brandName}
          selectedZone={selectedZone}
          savedAddresses={savedAddresses}
          activeAddressId={activeAddressId}
          orders={orders}
          walletBalancePkr={walletBalancePkr}
          cartCount={cartCount}
          isLoading={isLoading}
          onSubmitFlexDelivery={onSubmitFlexDelivery}
          onSelectOffer={onSelectFlexOffer}
          onDeclineOffer={onDeclineFlexOffer}
          onRaiseOffer={onRaiseFlexOffer}
          onOpenCart={onOpenCart}
          onTrackOrder={onOpenOrderInOrdersTab}
        />
      ) : (
        <div key="plus-mode-anything" className="space-y-3 animate-slide-up">
      {/* =====================================================================
          1 & 2. 4 REQUEST METHODS + DUAL MODEL SELECTOR
      ===================================================================== */}
      <section className="bg-white dark:bg-[#191f20] border border-stone-200 dark:border-[#2a3738] rounded-2xl p-3 sm:p-4 space-y-3">
        <div className="flex items-center justify-center lg:justify-end border-b border-stone-200 dark:border-[#2a3738] pb-3">
          {/* Dual Model Switcher (Section 8: Quotations + Buy For Me) */}
          <div className="bg-stone-50 dark:bg-[#111718] border border-stone-200 dark:border-[#2a3738] rounded-2xl p-1 grid grid-cols-1 sm:grid-cols-3 lg:inline-flex gap-1 w-full lg:w-auto shrink-0">
            {(
              [
                { id: 'both', label: 'Quotes + Buy For Me', icon: Sparkles },
                { id: 'quotations', label: 'Shop Quotations', icon: Store },
                { id: 'buy_for_me', label: 'Buy For Me (Rider)', icon: Bike },
              ] as const
            ).map((mode) => {
              const Icon = mode.icon;
              const active = fulfillmentMode === mode.id;
              return (
                <button
                  key={mode.id}
                  type="button"
                  onClick={() => setFulfillmentMode(mode.id)}
                  className={`inline-flex items-center justify-center gap-1.5 px-3 py-1.5 min-h-[34px] text-xs font-semibold rounded-xl transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-[#0f766e] text-white'
                      : 'text-stone-700 dark:text-stone-300 hover:bg-white dark:hover:bg-[#1f2829]'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                  <span>{mode.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* 4 Request Methods Tabs */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
          {(
            [
              {
                id: 'search',
                title: 'Search Product',
                sub: 'Type product name to match or request',
                icon: Search,
              },
              {
                id: 'photo',
                title: 'Upload Picture',
                sub: 'Attach photo of item or prescription',
                icon: Camera,
              },
              {
                id: 'voice',
                title: 'Voice Request',
                sub: 'Speak Urdu or English item details',
                icon: Mic,
              },
              {
                id: 'description',
                title: 'Custom Description',
                sub: 'Write exact specs, brand & size',
                icon: Plus,
              },
            ] as const
          ).map((m) => {
            const Icon = m.icon;
            const active = requestMethod === m.id;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => setRequestMethod(m.id)}
                className={`text-left p-3 rounded-2xl border transition-colors flex items-start gap-2.5 ${
                  active
                    ? 'bg-[#e6f7f4] dark:bg-[#1f2829]/40 border-[#0f766e] dark:border-[#14b8a6]'
                    : 'bg-stone-50 dark:bg-[#111718] border-stone-200 dark:border-[#2a3738] hover:border-[#0f766e]'
                }`}
              >
                <div
                  className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
                    active
                      ? 'bg-[#0f766e] text-white'
                      : 'bg-white dark:bg-[#191f20] text-[#0f766e] dark:text-[#5eead4] border border-stone-200 dark:border-[#2a3738]'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-stone-900 dark:text-stone-100">
                    {m.title}
                  </p>
                  <p className="text-[11px] text-stone-500 dark:text-stone-400 mt-0.5 line-clamp-2">
                    {m.sub}
                  </p>
                </div>
              </button>
            );
          })}
        </div>

        {/* Repeat Saved / Previous Requests Quick Strip */}
        {favouriteOrPastRequests.length > 0 && (
          <div className="flex items-center gap-2 overflow-x-auto pb-1 text-xs">
            <span className="text-stone-500 dark:text-stone-400 font-medium shrink-0 inline-flex items-center gap-1">
              <Bookmark className="w-3.5 h-3.5 text-[#0f766e] dark:text-[#5eead4]" />
              <span>Saved &amp; Repeat:</span>
            </span>
            {favouriteOrPastRequests.map((past) => (
              <button
                key={past.id}
                type="button"
                onClick={() => handleRepeatRequest(past)}
                className="inline-flex items-center gap-1.5 px-3 py-1 bg-stone-50 dark:bg-[#1f2829] hover:bg-[#e6f7f4] dark:hover:bg-[#1f2829]/40 border border-stone-200 dark:border-[#2a3738] hover:border-[#0f766e] rounded-xl text-stone-800 dark:text-stone-200 whitespace-nowrap shrink-0"
              >
                <RotateCcw className="w-3 h-3 text-[#0f766e] dark:text-[#5eead4]" />
                <span>{past.productName || past.anythingPrompt}</span>
              </button>
            ))}
          </div>
        )}

        {/* =====================================================================
            3. COMPLETE REQUEST FORM
        ===================================================================== */}
        <form onSubmit={handleSubmit} className="space-y-3 pt-0.5">
          {submittedConfirmation && (
            <div className="flex items-center gap-2.5 p-3.5 bg-[#e6f7f4] dark:bg-[#1f2829]/40 border border-[#b5e9df] dark:border-[#2a3738] rounded-xl text-xs text-stone-900 dark:text-stone-100">
              <CheckCircle2 className="w-4 h-4 text-[#0f766e] dark:text-[#5eead4] shrink-0" />
              <span>
                Request submitted for <strong>&ldquo;{submittedConfirmation}&rdquo;</strong> — nearby
                Karachi shops and riders are reviewing it now.
              </span>
            </div>
          )}

          {/* Method-Specific Capture Area */}
          {requestMethod === 'photo' && (
            <div className="p-3.5 bg-stone-50 dark:bg-[#111718] border border-dashed border-[#0f766e]/50 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                {photoPreviewUrl ? (
                  <img
                    src={photoPreviewUrl}
                    alt="Uploaded item preview"
                    className="w-14 h-14 rounded-xl object-cover border border-stone-200 dark:border-[#2a3738]"
                  />
                ) : (
                  <div className="w-12 h-12 rounded-xl bg-white dark:bg-[#191f20] border border-stone-200 dark:border-[#2a3738] flex items-center justify-center">
                    <Upload className="w-5 h-5 text-[#0f766e] dark:text-[#5eead4]" />
                  </div>
                )}
                <div>
                  <p className="text-xs font-semibold text-stone-900 dark:text-stone-100">
                    {photoPreviewUrl
                      ? 'Product picture ready'
                      : attachSamplePhoto
                      ? 'Sample product reference attached'
                      : 'Upload product photo or handwritten list'}
                  </p>
                  <p className="text-[11px] text-stone-500 dark:text-stone-400">
                    Shops and riders use your photo to match exact brand &amp; packaging.
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <label className="px-3.5 py-2 text-xs font-semibold text-white bg-[#0f766e] hover:bg-[#115e59] rounded-xl cursor-pointer">
                  Choose Image
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handlePhotoUpload}
                    className="hidden"
                  />
                </label>
                <button
                  type="button"
                  onClick={() => setAttachSamplePhoto((v) => !v)}
                  className="px-3 py-2 text-xs font-medium text-stone-700 dark:text-stone-200 bg-white dark:bg-[#191f20] border border-stone-200 dark:border-[#2a3738] rounded-xl"
                >
                  {attachSamplePhoto ? 'Remove Sample' : 'Use Sample Photo'}
                </button>
              </div>
            </div>
          )}

          {requestMethod === 'voice' && (
            <div className="p-3.5 bg-stone-50 dark:bg-[#111718] border border-stone-200 dark:border-[#2a3738] rounded-2xl space-y-2">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div
                    className={`w-11 h-11 rounded-full flex items-center justify-center shrink-0 ${
                      isRecordingVoice
                        ? 'bg-rose-600 text-white'
                        : voiceRecordedDuration
                        ? 'bg-[#0f766e] text-white'
                        : 'bg-white dark:bg-[#191f20] border border-stone-200 dark:border-[#2a3738] text-[#0f766e] dark:text-[#5eead4]'
                    }`}
                  >
                    <Mic className="w-5 h-5" />
                  </div>
                  <div>
                    <p className="text-xs font-semibold text-stone-900 dark:text-stone-100">
                      {isRecordingVoice
                        ? 'Listening to your voice... tap Stop when done'
                        : voiceRecordedDuration
                        ? `Voice captured (${voiceRecordedDuration}) · Review text below`
                        : 'Tap Record & speak your item in English or Urdu'}
                    </p>
                    <p className="text-[11px] text-stone-500 dark:text-stone-400">
                      Uses your browser microphone for live speech-to-text transcription.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleVoiceToggle}
                  className={`px-4 py-2 text-xs font-semibold rounded-xl whitespace-nowrap ${
                    isRecordingVoice
                      ? 'bg-rose-600 text-white'
                      : 'bg-[#0f766e] hover:bg-[#115e59] text-white'
                  }`}
                >
                  {isRecordingVoice
                    ? 'Stop Listening'
                    : voiceRecordedDuration
                    ? 'Re-record Voice'
                    : 'Start Voice Input'}
                </button>
              </div>
              {voiceNotice && (
                <p className="text-[11px] text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/50 rounded-lg px-2.5 py-1.5">
                  {voiceNotice}
                </p>
              )}
            </div>
          )}

          {/* Core Product Details */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5">
            <div className="lg:col-span-6 relative">
              <label className="block text-xs font-medium text-stone-700 dark:text-stone-300 mb-1">
                Product Name *
              </label>
              <input
                type="text"
                required
                value={productName}
                onChange={(e) => setProductName(e.target.value)}
                placeholder="e.g., Waterproof 15-inch Laptop School Bag, Tapal Green Tea, Bosch Wiper"
                className="w-full px-3.5 py-2 text-sm bg-stone-50 dark:bg-[#1f2829] border border-stone-200 dark:border-[#2a3738] rounded-xl text-stone-900 dark:text-stone-100 placeholder:text-stone-400 dark:placeholder:text-stone-500 focus:bg-white dark:focus:bg-[#191f20] focus:outline-none focus:border-[#0f766e]"
              />
              {searchSuggestions.length > 0 && (
                <div className="mt-2 p-2.5 bg-white dark:bg-[#191f20] border border-stone-200 dark:border-[#2a3738] rounded-xl space-y-1 text-xs">
                  <p className="text-[11px] font-medium text-stone-500 dark:text-stone-400">
                    Found similar in catalog (click to auto-fill specs):
                  </p>
                  {searchSuggestions.map((s) => (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => {
                        setProductName(s.name);
                        setBrandPreference(s.brand || '');
                        setBudgetCap(String(s.discountPricePkr ?? s.pricePkr));
                      }}
                      className="w-full text-left flex items-center justify-between py-1 px-2 rounded-lg hover:bg-[#e6f7f4]/70 dark:hover:bg-[#1f2829]/40"
                    >
                      <span className="font-medium text-stone-900 dark:text-stone-100">
                        {s.name}
                      </span>
                      <span className="font-mono text-[#0f766e] dark:text-[#5eead4] tabular-nums">
                        PKR {(s.discountPricePkr ?? s.pricePkr).toLocaleString()}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="lg:col-span-3">
              <label className="block text-xs font-medium text-stone-700 dark:text-stone-300 mb-1">
                Brand Preference (Optional)
              </label>
              <input
                type="text"
                value={brandPreference}
                onChange={(e) => setBrandPreference(e.target.value)}
                placeholder="e.g., Anker, GSK, Camel"
                className="w-full px-3.5 py-2 text-sm bg-stone-50 dark:bg-[#1f2829] border border-stone-200 dark:border-[#2a3738] rounded-xl text-stone-900 dark:text-stone-100 placeholder:text-stone-400 dark:placeholder:text-stone-500 focus:bg-white dark:focus:bg-[#191f20] focus:outline-none focus:border-[#0f766e]"
              />
            </div>

            <div className="lg:col-span-3">
              <label className="block text-xs font-medium text-stone-700 dark:text-stone-300 mb-1">
                Colour / Size / Variant
              </label>
              <input
                type="text"
                value={colourSize}
                onChange={(e) => setColourSize(e.target.value)}
                placeholder="e.g., Navy Blue · Medium"
                className="w-full px-3.5 py-2 text-sm bg-stone-50 dark:bg-[#1f2829] border border-stone-200 dark:border-[#2a3738] rounded-xl text-stone-900 dark:text-stone-100 placeholder:text-stone-400 dark:placeholder:text-stone-500 focus:bg-white dark:focus:bg-[#191f20] focus:outline-none focus:border-[#0f766e]"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-stone-700 dark:text-stone-300 mb-1">
              Product Description &amp; Requirements *
            </label>
            <textarea
              required
              rows={2}
              value={anythingPrompt}
              onChange={(e) => setAnythingPrompt(e.target.value)}
              placeholder="Write exact details, packaging, expiry requirement, or store instructions..."
              className="w-full px-3.5 py-2 text-sm bg-stone-50 dark:bg-[#1f2829] border border-stone-200 dark:border-[#2a3738] rounded-xl text-stone-900 dark:text-stone-100 placeholder:text-stone-400 dark:placeholder:text-stone-500 focus:bg-white dark:focus:bg-[#191f20] focus:outline-none focus:border-[#0f766e]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            <div>
              <label className="block text-xs font-medium text-stone-700 dark:text-stone-300 mb-1">
                Quantity
              </label>
              <input
                type="number"
                min={1}
                value={anythingQty}
                onChange={(e) => setAnythingQty(e.target.value)}
                className="w-full px-3.5 py-2 text-sm font-mono tabular-nums bg-stone-50 dark:bg-[#1f2829] border border-stone-200 dark:border-[#2a3738] rounded-xl text-stone-900 dark:text-stone-100"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-stone-700 dark:text-stone-300 mb-1">
                Maximum Budget (PKR) *
              </label>
              <input
                type="number"
                min={200}
                step={50}
                required
                value={budgetCap}
                onChange={(e) => setBudgetCap(e.target.value)}
                className="w-full px-3.5 py-2 text-sm font-mono tabular-nums bg-stone-50 dark:bg-[#1f2829] border border-stone-200 dark:border-[#2a3738] rounded-xl text-stone-900 dark:text-stone-100"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-stone-700 dark:text-stone-300 mb-1">
                Preferred Shop (Optional)
              </label>
              <select
                value={preferredShopSelect}
                onChange={(e) => setPreferredShopSelect(e.target.value)}
                className="w-full px-3.5 py-2 text-sm bg-stone-50 dark:bg-[#1f2829] border border-stone-200 dark:border-[#2a3738] rounded-xl text-stone-900 dark:text-stone-100"
              >
                <option value="any">Any Nearby Verified Shop</option>
                {shops
                  .filter((s) => s.approved)
                  .map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name} ({s.zone})
                    </option>
                  ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-stone-700 dark:text-stone-300 mb-1">
                Specific Market / Bazaar Hint
              </label>
              <input
                type="text"
                value={pickupHint}
                onChange={(e) => setPickupHint(e.target.value)}
                placeholder="e.g., Saddar Urdu Bazaar / Tariq Rd"
                className="w-full px-3.5 py-2 text-sm bg-stone-50 dark:bg-[#1f2829] border border-stone-200 dark:border-[#2a3738] rounded-xl text-stone-900 dark:text-stone-100 placeholder:text-stone-400 dark:placeholder:text-stone-500"
              />
            </div>
          </div>

          {/* Delivery Address, Instructions & Speed */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5 pt-2 border-t border-stone-100 dark:border-[#2a3738]">
            <div className="lg:col-span-3">
              <label className="block text-xs font-medium text-stone-700 dark:text-stone-300 mb-1">
                Delivery Area
              </label>
              <select
                value={deliveryZone}
                onChange={(e) => setDeliveryZone(e.target.value as KarachiZone)}
                className="w-full px-3.5 py-2 text-sm bg-stone-50 dark:bg-[#1f2829] border border-stone-200 dark:border-[#2a3738] rounded-xl text-stone-900 dark:text-stone-100"
              >
                {KARACHI_ZONES.map((z) => (
                  <option key={z.zone} value={z.zone}>
                    {z.zone}
                  </option>
                ))}
              </select>
            </div>

            <div className="lg:col-span-5">
              <label className="block text-xs font-medium text-stone-700 dark:text-stone-300 mb-1">
                Delivery Street / Flat Address *
              </label>
              <input
                type="text"
                required
                value={requestStreet}
                onChange={(e) => setRequestStreet(e.target.value)}
                className="w-full px-3.5 py-2 text-sm bg-stone-50 dark:bg-[#1f2829] border border-stone-200 dark:border-[#2a3738] rounded-xl text-stone-900 dark:text-stone-100"
              />
            </div>

            <div className="lg:col-span-4">
              <label className="block text-xs font-medium text-stone-700 dark:text-stone-300 mb-1">
                Delivery Instructions
              </label>
              <input
                type="text"
                value={deliveryInstructions}
                onChange={(e) => setDeliveryInstructions(e.target.value)}
                placeholder="e.g., Call at gate, check seal before pickup"
                className="w-full px-3.5 py-2 text-sm bg-stone-50 dark:bg-[#1f2829] border border-stone-200 dark:border-[#2a3738] rounded-xl text-stone-900 dark:text-stone-100 placeholder:text-stone-400 dark:placeholder:text-stone-500"
              />
            </div>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 pt-1">
            <div className="space-y-2">
              <label className="flex items-center gap-2 text-xs text-stone-700 dark:text-stone-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={allowAlt}
                  onChange={(e) => setAllowAlt(e.target.checked)}
                  className="rounded border-stone-300 accent-[#0f766e]"
                />
                <span>Alternative product allowed if exact match is unavailable</span>
              </label>

              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs text-stone-500 dark:text-stone-400">Speed:</span>
                {(
                  [
                    { id: 'express', label: 'Express', icon: Zap },
                    { id: 'standard', label: 'Standard', icon: Clock },
                    { id: 'scheduled', label: 'Scheduled', icon: Calendar },
                  ] as const
                ).map((sp) => {
                  const Icon = sp.icon;
                  return (
                    <button
                      key={sp.id}
                      type="button"
                      onClick={() => setRequestSpeed(sp.id)}
                      className={`inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium rounded-lg border whitespace-nowrap ${
                        requestSpeed === sp.id
                          ? 'border-[#0f766e] bg-[#e6f7f4] dark:bg-[#1f2829]/50 text-[#0f766e] dark:text-[#5eead4]'
                          : 'border-stone-200 dark:border-[#2a3738] bg-white dark:bg-[#1f2829] text-stone-600 dark:text-stone-300'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5 shrink-0" />
                      <span>{sp.label}</span>
                    </button>
                  );
                })}
                {requestSpeed === 'scheduled' && (
                  <select
                    value={requestSlot}
                    onChange={(e) => setRequestSlot(e.target.value)}
                    className="px-3 py-1.5 text-xs border border-stone-200 dark:border-[#2a3738] rounded-lg bg-stone-50 dark:bg-[#1f2829] text-stone-900 dark:text-stone-100"
                  >
                    {SCHEDULED_SLOTS.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                )}
              </div>
            </div>

            <button
              type="submit"
              disabled={isSubmittingRequest}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-[#0f766e] hover:bg-[#115e59] disabled:opacity-60 rounded-xl transition-colors whitespace-nowrap shrink-0 min-h-[40px]"
            >
              {isSubmittingRequest ? (
                <Loader2 className="w-4 h-4 animate-spin motion-reduce:animate-none" />
              ) : (
                <Send className="w-4 h-4" />
              )}
              <span>
                {isSubmittingRequest
                  ? 'Submitting Request...'
                  : fulfillmentMode === 'buy_for_me'
                  ? 'Submit Buy-For-Me Request'
                  : 'Submit Anything Request'}
              </span>
            </button>
          </div>
        </form>
      </section>

      {/* =====================================================================
          4, 5 & 6. ACTIVE CUSTOM REQUESTS (Shown when requests exist)
      ===================================================================== */}
      {customOrders.length > 0 && (
        <section className="space-y-3">
          <div className="space-y-3">
            {customOrders.map((req) => {
              const stage = deriveCustomStage(req);
              const pipeIdx = getPipelineStepIndex(stage);
              const liveQuotes = syncedQuotesByOrder[req.id] || [];
              const allQuotes: CustomQuote[] =
                liveQuotes.length > 0
                  ? liveQuotes
                  : req.quotes && req.quotes.length > 0
                  ? req.quotes
                  : req.quote
                  ? [req.quote]
                  : [];
              const activeQuoteId = selectedQuoteByOrder[req.id] || allQuotes[0]?.shopId;
              const selectedQuote =
                allQuotes.find((q) => q.shopId === activeQuoteId) || allQuotes[0];
              const payMethod = paymentByOrder[req.id] || 'wallet';
              const isChatOpen = openChatOrderId === req.id;

              return (
                <article
                  key={req.id}
                  className="bg-white dark:bg-[#191f20] border border-stone-200 dark:border-[#2a3738] rounded-2xl p-3 sm:p-4 space-y-3"
                >
                  {/* Request Header */}
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2 text-xs text-stone-500 dark:text-stone-400">
                        <span className="font-mono font-semibold text-stone-900 dark:text-stone-100">
                          #{req.id}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="font-semibold text-[#0f766e] dark:text-[#5eead4]">
                          {stage}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>
                          {req.customFulfillmentMode === 'buy_for_me'
                            ? 'Buy For Me (Rider)'
                            : req.customFulfillmentMode === 'quotations'
                            ? 'Shop Quotations'
                            : 'Quotes + Buy For Me'}
                        </span>
                        {req.expiresInMinutes &&
                          req.status !== 'delivered' &&
                          req.status !== 'cancelled' && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="text-amber-700 dark:text-amber-400 font-medium">
                                Expires in {req.expiresInMinutes}m
                              </span>
                            </>
                          )}
                      </div>

                      <h3 className="text-base sm:text-lg font-semibold text-stone-900 dark:text-stone-100">
                        {req.productName || req.anythingPrompt}
                      </h3>
                      <p className="text-xs text-stone-600 dark:text-stone-300">
                        {req.anythingPrompt}
                      </p>

                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-stone-500 dark:text-stone-400 pt-1">
                        <span>Qty: {req.anythingQuantity || 1}</span>
                        {req.brandPreference && <span>· Brand: {req.brandPreference}</span>}
                        {req.colourSize && <span>· Spec: {req.colourSize}</span>}
                        <span>· Cap: PKR {req.budgetCapPkr?.toLocaleString()}</span>
                        <span>
                          · {req.customerAddress} ({req.customerStreet})
                        </span>
                        {req.hasPhotoAttachment && <span>· Photo attached</span>}
                        {req.voiceNoteDuration && <span>· Voice ({req.voiceNoteDuration})</span>}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => onToggleFavouriteRequest(req.id)}
                        aria-label="Save favourite request"
                        className={`p-2 rounded-xl border ${
                          req.isFavouriteRequest
                            ? 'border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/30 text-rose-600 dark:text-rose-400'
                            : 'border-stone-200 dark:border-[#2a3738] text-stone-500 dark:text-stone-400 hover:text-rose-500'
                        }`}
                      >
                        <Heart
                          className={`w-4 h-4 ${req.isFavouriteRequest ? 'fill-current' : ''}`}
                        />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleRepeatRequest(req)}
                        className="inline-flex items-center gap-1 px-3 py-2 text-xs font-medium text-stone-700 dark:text-stone-200 bg-stone-50 dark:bg-[#1f2829] hover:bg-stone-100 dark:hover:bg-[#2a3738] border border-stone-200 dark:border-[#2a3738] rounded-xl"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>Repeat</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setOpenChatOrderId(isChatOpen ? null : req.id)}
                        className="inline-flex items-center gap-1 px-3 py-2 text-xs font-medium text-[#0f766e] dark:text-[#5eead4] bg-[#e6f7f4] dark:bg-[#1f2829]/50 border border-[#b5e9df] dark:border-[#2a3738] rounded-xl"
                      >
                        <MessageCircle className="w-3.5 h-3.5" />
                        <span>Chat ({req.chatMessages?.length || 0})</span>
                      </button>
                    </div>
                  </div>

                  {/* 6-Phase Request Processing System */}
                  {req.status !== 'cancelled' && (
                    <div className="bg-stone-50 dark:bg-[#111718] border border-stone-200 dark:border-[#2a3738] rounded-xl p-3 space-y-2">
                      <div className="grid grid-cols-2 sm:grid-cols-6 gap-2 text-[11px]">
                        {PROCESS_PIPELINE.map((step, idx) => {
                          const done = idx <= pipeIdx;
                          return (
                            <div
                              key={step}
                              className={`flex items-center gap-1.5 ${
                                done
                                  ? 'text-[#0f766e] dark:text-[#5eead4] font-semibold'
                                  : 'text-stone-400 dark:text-stone-500'
                              }`}
                            >
                              <span
                                className={`w-4 h-4 rounded-full text-[10px] font-mono flex items-center justify-center shrink-0 ${
                                  done
                                    ? 'bg-[#0f766e] text-white'
                                    : 'bg-stone-200 dark:bg-[#1f2829] text-stone-500 dark:text-stone-400'
                                }`}
                              >
                                {done ? '✓' : idx + 1}
                              </span>
                              <span className="truncate">{step}</span>
                            </div>
                          );
                        })}
                      </div>

                      {/* Granular 12-Stage Status Indicator */}
                      <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-stone-200/70 dark:border-[#2a3738] text-[10px]">
                        <span className="text-stone-500 dark:text-stone-400 font-medium mr-1">
                          Tracking Stage:
                        </span>
                        {TRACKING_12_STAGES.slice(0, 11).map((st) => (
                          <span
                            key={st}
                            className={`px-1.5 py-0.5 rounded ${
                              st === stage
                                ? 'bg-[#0f766e] text-white font-semibold'
                                : 'text-stone-400 dark:text-stone-500'
                            }`}
                          >
                            {st}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Multiple Shop Quotations Comparison & Price Negotiation */}
                  {(req.status === 'quote_received' ||
                    req.status === 'placed' ||
                    req.status === 'awaiting_quote') &&
                    allQuotes.length > 0 && (
                    <div className="space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="text-xs font-semibold text-stone-900 dark:text-stone-100">
                          Compare {allQuotes.length} Shop Quotation
                          {allQuotes.length > 1 ? 's' : ''}
                        </p>
                        <span className="text-[11px] text-stone-500 dark:text-stone-400">
                          Select a quote, optionally negotiate, then approve &amp; pay
                        </span>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        {allQuotes.map((q) => {
                          const isSelected = selectedQuote?.shopId === q.shopId;
                          const negKey = `${req.id}-${q.shopId}`;
                          return (
                            <div
                              key={q.shopId}
                              onClick={() =>
                                setSelectedQuoteByOrder((prev) => ({
                                  ...prev,
                                  [req.id]: q.shopId,
                                }))
                              }
                              className={`cursor-pointer p-3.5 rounded-xl border transition-colors space-y-2 ${
                                isSelected
                                  ? 'border-[#0f766e] dark:border-[#14b8a6] bg-[#e6f7f4]/70 dark:bg-[#1f2829]/40'
                                  : 'border-stone-200 dark:border-[#2a3738] bg-stone-50 dark:bg-[#111718] hover:border-stone-300'
                              }`}
                            >
                              <div className="flex items-start justify-between gap-2">
                                <div>
                                  <div className="flex items-center gap-1.5">
                                    <Store className="w-3.5 h-3.5 text-[#0f766e] dark:text-[#5eead4]" />
                                    <span className="text-xs font-semibold text-stone-900 dark:text-stone-100">
                                      {q.shopName}
                                    </span>
                                    <ShieldCheck className="w-3.5 h-3.5 text-[#0f766e] dark:text-[#5eead4]" />
                                  </div>
                                  <p className="text-[11px] text-stone-500 dark:text-stone-400 mt-0.5">
                                    Est. delivery {q.etaMinutes || 35} min
                                  </p>
                                </div>
                                <div className="text-right">
                                  <span className="text-sm font-mono font-bold text-stone-900 dark:text-stone-100 tabular-nums">
                                    PKR {q.quotedPricePkr.toLocaleString()}
                                  </span>
                                  {isSelected && (
                                    <span className="block text-[10px] font-semibold text-[#0f766e] dark:text-[#5eead4]">
                                      Selected
                                    </span>
                                  )}
                                </div>
                              </div>

                              <p className="text-xs text-stone-700 dark:text-stone-300">
                                {q.note}
                              </p>

                              {q.alternativeSuggestion && (
                                <p className="text-[11px] text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/50 rounded-lg px-2.5 py-1.5">
                                  {q.alternativeSuggestion}
                                </p>
                              )}

                              {q.counterOfferPkr && (
                                <p className="text-[11px] font-medium text-[#0f766e] dark:text-[#5eead4]">
                                  Counter-offer PKR {q.counterOfferPkr.toLocaleString()} —{' '}
                                  {q.counterStatus === 'accepted'
                                    ? 'Accepted by shop!'
                                    : 'Sent to shopkeeper'}
                                </p>
                              )}

                              {/* Negotiate Price */}
                              <div
                                className="flex flex-wrap sm:flex-nowrap items-center gap-2 pt-1"
                                onClick={(e) => e.stopPropagation()}
                              >
                                <input
                                  type="number"
                                  min={100}
                                  value={negotiateInputs[negKey] || ''}
                                  onChange={(e) =>
                                    setNegotiateInputs((prev) => ({
                                      ...prev,
                                      [negKey]: e.target.value,
                                    }))
                                  }
                                  placeholder="Counter PKR"
                                  className="flex-1 sm:flex-none sm:w-28 min-h-[34px] px-2.5 py-1.5 text-xs font-mono bg-white dark:bg-[#191f20] border border-stone-200 dark:border-[#2a3738] rounded-lg text-stone-900 dark:text-stone-100"
                                />
                                <button
                                  type="button"
                                  disabled={negotiatingKey === negKey}
                                  onClick={async () => {
                                    const val = Number(negotiateInputs[negKey]);
                                    if (!val || val < 100 || negotiatingKey === negKey) return;
                                    setNegotiatingKey(negKey);
                                    try {
                                      await new Promise<void>((r) => window.setTimeout(r, 280));
                                      onNegotiateQuote(req.id, q.shopId, val, q);
                                      setNegotiateInputs((prev) => ({ ...prev, [negKey]: '' }));
                                    } finally {
                                      setNegotiatingKey(null);
                                    }
                                  }}
                                  className="inline-flex items-center justify-center gap-1 px-3 py-1.5 min-h-[34px] text-[11px] font-semibold text-stone-800 dark:text-stone-200 bg-white dark:bg-[#191f20] border border-stone-200 dark:border-[#2a3738] hover:border-[#0f766e] disabled:opacity-60 rounded-lg whitespace-nowrap shrink-0"
                                >
                                  {negotiatingKey === negKey && (
                                    <Loader2 className="w-3 h-3 animate-spin motion-reduce:animate-none" />
                                  )}
                                  <span>
                                    {negotiatingKey === negKey ? 'Sending...' : 'Negotiate Price'}
                                  </span>
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>

                      {/* Customer Approval + Payment Method */}
                      {selectedQuote && (
                        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-stone-200 dark:border-[#2a3738]">
                          <div className="flex flex-wrap items-center gap-2 text-xs">
                            <span className="text-stone-600 dark:text-stone-400 font-medium">
                              Payment:
                            </span>
                            {(
                              [
                                {
                                  id: 'wallet',
                                  label: `Wallet (PKR ${walletBalancePkr.toLocaleString()})`,
                                  icon: Wallet,
                                },
                                { id: 'cod', label: 'Cash on Delivery', icon: MapPin },
                                { id: 'jazzcash', label: 'JazzCash', icon: CreditCard },
                                { id: 'easypaisa', label: 'Easypaisa', icon: CreditCard },
                                { id: 'bank_transfer', label: 'Bank / Raast', icon: CreditCard },
                              ] as const
                            ).map((pm) => {
                              const Icon = pm.icon;
                              return (
                                <button
                                  key={pm.id}
                                  type="button"
                                  onClick={() =>
                                    setPaymentByOrder((prev) => ({ ...prev, [req.id]: pm.id }))
                                  }
                                  className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border font-medium ${
                                    payMethod === pm.id
                                      ? 'border-[#0f766e] bg-[#e6f7f4] dark:bg-[#1f2829]/50 text-[#0f766e] dark:text-[#5eead4]'
                                      : 'border-stone-200 dark:border-[#2a3738] bg-white dark:bg-[#1f2829] text-stone-600 dark:text-stone-300'
                                  }`}
                                >
                                  <Icon className="w-3 h-3" />
                                  <span>{pm.label}</span>
                                </button>
                              );
                            })}
                          </div>

                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => onCancelOrder(req.id)}
                              className="px-3.5 py-2 text-xs font-medium text-stone-600 dark:text-stone-300 bg-stone-100 dark:bg-[#1f2829] hover:bg-stone-200 dark:hover:bg-[#2a3738] rounded-xl"
                            >
                              Decline / Cancel
                            </button>
                            <button
                              type="button"
                              disabled={approvingOrderId === req.id}
                              onClick={async () => {
                                if (approvingOrderId === req.id) return;
                                setApprovingOrderId(req.id);
                                try {
                                  await onApproveQuote(req.id, selectedQuote, payMethod);
                                } finally {
                                  setApprovingOrderId(null);
                                }
                              }}
                              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#0f766e] hover:bg-[#115e59] disabled:opacity-60 rounded-xl min-h-[38px]"
                            >
                              {approvingOrderId === req.id ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin motion-reduce:animate-none" />
                              ) : (
                                <Check className="w-3.5 h-3.5" />
                              )}
                              <span>
                                {approvingOrderId === req.id
                                  ? 'Processing...'
                                  : `Approve & Pay PKR ${(
                                      selectedQuote.quotedPricePkr +
                                      req.deliveryFeePkr +
                                      req.serviceFeePkr
                                    ).toLocaleString()}`}
                              </span>
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Chat Drawer with Merchant or NearFix Support */}
                  {isChatOpen && (
                    <div className="p-3.5 bg-stone-50 dark:bg-[#111718] border border-stone-200 dark:border-[#2a3738] rounded-xl space-y-2.5">
                      <div className="flex items-center justify-between">
                        <div className="inline-flex gap-1 bg-white dark:bg-[#191f20] p-1 rounded-lg border border-stone-200 dark:border-[#2a3738] text-xs">
                          <button
                            type="button"
                            onClick={() => setChatTarget('merchant')}
                            className={`px-2.5 py-1 rounded-md font-medium ${
                              chatTarget === 'merchant'
                                ? 'bg-[#0f766e] text-white'
                                : 'text-stone-600 dark:text-stone-300'
                            }`}
                          >
                            Chat with Merchant
                          </button>
                          <button
                            type="button"
                            onClick={() => setChatTarget('support')}
                            className={`px-2.5 py-1 rounded-md font-medium ${
                              chatTarget === 'support'
                                ? 'bg-[#0f766e] text-white'
                                : 'text-stone-600 dark:text-stone-300'
                            }`}
                          >
                            {brandName} Support
                          </button>
                        </div>
                        <button
                          type="button"
                          onClick={() => setOpenChatOrderId(null)}
                          className="text-stone-400 hover:text-stone-700 dark:hover:text-stone-200"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>

                      <div className="space-y-2 max-h-40 overflow-y-auto text-xs">
                        {(req.chatMessages || []).map((msg) => (
                          <div
                            key={msg.id}
                            className={`p-2.5 rounded-lg ${
                              msg.sender === 'customer'
                                ? 'bg-[#0f766e] text-white ml-8'
                                : 'bg-white dark:bg-[#191f20] border border-stone-200 dark:border-[#2a3738] text-stone-800 dark:text-stone-200 mr-8'
                            }`}
                          >
                            <p>{msg.text}</p>
                            <span className="text-[10px] opacity-75 block mt-0.5">{msg.time}</span>
                          </div>
                        ))}
                      </div>

                      <div className="flex gap-2">
                        <input
                          type="text"
                          value={chatDraft}
                          onChange={(e) => setChatDraft(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' && chatDraft.trim()) {
                              e.preventDefault();
                              onSendRequestChat(req.id, chatTarget, chatDraft.trim());
                              setChatDraft('');
                            }
                          }}
                          placeholder={
                            chatTarget === 'merchant'
                              ? 'Ask shop about colour, warranty, or discount...'
                              : `Message ${brandName} support...`
                          }
                          className="flex-1 px-3 py-2 text-xs bg-white dark:bg-[#191f20] border border-stone-200 dark:border-[#2a3738] rounded-xl text-stone-900 dark:text-stone-100 placeholder:text-stone-400 dark:placeholder:text-stone-500 focus:outline-none focus:border-[#0f766e]"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            if (!chatDraft.trim()) return;
                            onSendRequestChat(req.id, chatTarget, chatDraft.trim());
                            setChatDraft('');
                          }}
                          className="px-4 py-2 text-xs font-semibold text-white bg-[#0f766e] hover:bg-[#115e59] rounded-xl"
                        >
                          Send
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Footer Actions for Non-Quote / Active / Cancelled States */}
                  <div className="flex flex-wrap items-center justify-between gap-2.5 pt-2 border-t border-stone-100 dark:border-[#2a3738] text-xs">
                    <span className="text-stone-500 dark:text-stone-400">
                      {req.status === 'cancelled'
                        ? req.paymentMethod === 'wallet'
                          ? `Cancelled · Refund credited to ${brandName} Wallet`
                          : 'Cancelled by customer'
                        : req.riderName
                        ? `Rider Assigned: ${req.riderName}`
                        : `Waiting for shop / rider updates · OTP ${req.deliveryOtp}`}
                    </span>

                    <div className="flex items-center gap-2">
                      {req.status === 'placed' && (
                        <button
                          type="button"
                          onClick={() => onCancelOrder(req.id)}
                          className="px-3 py-1.5 font-medium text-red-700 dark:text-red-400 bg-red-50 dark:bg-red-950/30 hover:bg-red-100 rounded-lg"
                        >
                          Cancel Request
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => onOpenOrderInOrdersTab(req.id)}
                        className="px-3.5 py-1.5 font-semibold text-stone-800 dark:text-stone-200 bg-stone-100 dark:bg-[#1f2829] hover:bg-stone-200 dark:hover:bg-[#2a3738] rounded-lg"
                      >
                        Track in Orders
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      )}
        </div>
      )}
    </div>
  );
};
