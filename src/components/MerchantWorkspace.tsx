import React, { useEffect, useMemo, useState } from 'react';
import type { User as FirebaseUser } from 'firebase/auth';
import {
  ArrowLeft,
  ArrowUpRight,
  BarChart3,
  Check,
  CheckCircle2,
  ChevronDown,
  ClipboardList,
  DollarSign,
  Eye,
  Heart,
  Landmark,
  LayoutDashboard,
  Loader2,
  Lock,
  MessageSquareQuote,
  Package,
  PackageCheck,
  Plus,
  Search,
  Settings,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Star,
  Store,
  Trash2,
  Truck,
  Upload,
  UserCheck,
  Wrench,
  X,
  Bookmark,
} from 'lucide-react';
import {
  CategoryMeta,
  DeliveryFleetMode,
  KarachiZone,
  MerchantPlan,
  MerchantTab,
  Order,
  Product,
  SellerPayoutRecord,
  Shop,
} from '../types/dropr';
import { KARACHI_ZONES } from '../data/seedData';
import { subscribeOrderQuotes } from '../firebase';
import { CustomQuote } from '../types/dropr';
import { WorkspaceSkeleton } from './Skeletons';
import { ImageWithFallback } from './ImageWithFallback';
import { ProductDetailModal } from './ProductDetailModal';

interface MerchantWorkspaceProps {
  shops: Shop[];
  activeShopId?: string;
  onSelectShopId?: (shopId: string) => void;
  categories: CategoryMeta[];
  products: Product[];
  orders: Order[];
  sellerPayouts?: SellerPayoutRecord[];
  onRegisterShop: (shop: Omit<Shop, 'id' | 'rating' | 'reviewCount'>) => string | void;
  onUpdateShopSettings: (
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
  ) => void;
  onToggleShopOpen: (shopId: string) => void;
  onAddProduct: (product: Omit<Product, 'id'>) => void;
  onUpdateProduct?: (productId: string, patch: Partial<Product>) => void;
  onRemoveProduct?: (productId: string) => void;
  onToggleAddToStore?: (product: Product, targetShopId?: string) => void;
  myStoreProductIds?: string[];
  onToggleStock: (productId: string) => void;
  onAdvanceMerchantOrder: (
    orderId: string,
    nextStatus: Order['status'],
    fleetMode?: DeliveryFleetMode
  ) => void;
  onSendCustomQuote: (
    orderId: string,
    shopId: string,
    shopName: string,
    quotedPricePkr: number,
    note: string
  ) => void;
  onWithdrawSellerEarnings?: (
    shop: Shop,
    amountPkr: number,
    method: 'jazzcash' | 'easypaisa' | 'bank_transfer',
    destination: string
  ) => void;
  onSwitchToBuyer?: () => void;
  onBackToAccount?: () => void;
  authUser?: FirebaseUser | null;
  isOffline?: boolean;
  onSignInGoogle?: () => void;
  settingsSignal?: number;
  navSignal?: { tab?: MerchantTab; focusAddFromMarket?: boolean; seq: number } | null;
  onActiveTabChange?: (tab: MerchantTab) => void;
  isLoading?: boolean;
}

const PLAN_DETAILS: Record<MerchantPlan, { label: string; fee: string; commission: number }> = {
  starter: { label: 'Starter Plan', fee: 'PKR 0 / mo', commission: 0.14 },
  growth: { label: 'Growth Plan', fee: 'PKR 4,500 / mo', commission: 0.1 },
  featured: { label: 'Featured Shop', fee: 'PKR 9,500 / mo', commission: 0.08 },
};

const OFFERING_LABELS: Record<'products' | 'services' | 'both', string> = {
  products: 'Products Only',
  services: 'Services Only',
  both: 'Products & Services',
};

const PAYOUT_LABELS: Record<'jazzcash' | 'easypaisa' | 'bank_transfer', string> = {
  jazzcash: 'JazzCash Business',
  easypaisa: 'Easypaisa Merchant',
  bank_transfer: 'Bank Raast IBAN',
};

export const MerchantWorkspace: React.FC<MerchantWorkspaceProps> = ({
  shops,
  activeShopId,
  onSelectShopId,
  categories,
  products,
  orders,
  sellerPayouts = [],
  onRegisterShop,
  onUpdateShopSettings,
  onToggleShopOpen,
  onAddProduct,
  onRemoveProduct,
  onToggleAddToStore,
  myStoreProductIds = [],
  onToggleStock,
  onAdvanceMerchantOrder,
  onSendCustomQuote,
  onWithdrawSellerEarnings,
  onSwitchToBuyer,
  onBackToAccount,
  authUser = null,
  isOffline = false,
  onSignInGoogle,
  settingsSignal = 0,
  navSignal = null,
  onActiveTabChange,
  isLoading = false,
}) => {
  const [activeTab, setActiveTab] = useState<MerchantTab>('dashboard');
  const [mobileShopsOpen, setMobileShopsOpen] = useState(false);
  const [sellerSettingsOpen, setSellerSettingsOpen] = useState(false);
  const [sellerShowcaseTab, setSellerShowcaseTab] = useState<
    'shop_products' | 'services' | 'private' | 'saved_quotes' | 'likes_reviews'
  >('shop_products');
  const [selectedShopId, setSelectedShopId] = useState<string>(activeShopId || shops[0]?.id || '');
  const [showRegisterForm, setShowRegisterForm] = useState(false);
  const [isRegisteringShop, setIsRegisteringShop] = useState(false);
  const [quotingOrderId, setQuotingOrderId] = useState<string | null>(null);
  const [isAddingProduct, setIsAddingProduct] = useState(false);
  const [isSavingSettings, setIsSavingSettings] = useState(false);
  const [isWithdrawingPayout, setIsWithdrawingPayout] = useState(false);
  const [sellerToast, setSellerToast] = useState<string | null>(null);
  const [openedSellerProduct, setOpenedSellerProduct] = useState<Product | null>(null);

  useEffect(() => {
    if (!navSignal?.seq) return;
    if (navSignal.tab) {
      setActiveTab(navSignal.tab);
      setMobileShopsOpen(false);
    }
    if (navSignal.focusAddFromMarket) {
      window.setTimeout(() => {
        const el = document.getElementById('add-to-my-store-section');
        el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 120);
    }
  }, [navSignal?.seq]);

  useEffect(() => {
    if (activeShopId && activeShopId !== selectedShopId) {
      setSelectedShopId(activeShopId);
    }
  }, [activeShopId]);

  const selectStore = (shopId: string) => {
    setSelectedShopId(shopId);
    onSelectShopId?.(shopId);
  };

  const selectMerchantTab = (tab: MerchantTab) => {
    setActiveTab(tab);
    setMobileShopsOpen(false);
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
    }
  };

  useEffect(() => {
    onActiveTabChange?.(activeTab);
  }, [activeTab, onActiveTabChange]);

  useEffect(() => {
    if (!settingsSignal) return;
    setSellerSettingsOpen((prev) => !prev);
  }, [settingsSignal]);

  // Enhanced Shop Registration state
  const [newShopName, setNewShopName] = useState('');
  const [newShopOwner, setNewShopOwner] = useState('');
  const [newShopTagline, setNewShopTagline] = useState('');
  const [newShopOffering, setNewShopOffering] = useState<'products' | 'services' | 'both'>('both');
  const [newShopCat, setNewShopCat] = useState<string>(categories[0]?.id || 'groceries');
  const [newShopZone, setNewShopZone] = useState<KarachiZone>('Clifton Block 4');
  const [newShopAddress, setNewShopAddress] = useState('');
  const [newShopPhone, setNewShopPhone] = useState('+92 300 5550199');
  const [newShopNtn, setNewShopNtn] = useState('');
  const [newShopHours, setNewShopHours] = useState('9:00 AM – 11:00 PM');
  const [newShopDeliveryFee, setNewShopDeliveryFee] = useState('99');
  const [newShopMinOrder, setNewShopMinOrder] = useState('350');
  const [newShopPlan, setNewShopPlan] = useState<MerchantPlan>('growth');
  const [newShopOwnDelivery, setNewShopOwnDelivery] = useState(true);
  const [newShopPayoutMethod, setNewShopPayoutMethod] = useState<
    'jazzcash' | 'easypaisa' | 'bank_transfer'
  >('jazzcash');
  const [newShopPayoutAccount, setNewShopPayoutAccount] = useState('');

  // Add Product / Service state
  const [catalogFilter, setCatalogFilter] = useState<'all' | 'product' | 'service'>('all');
  const [prodListingType, setProdListingType] = useState<'product' | 'service'>('product');
  const [prodCategory, setProdCategory] = useState<string>(
    shops[0]?.category || categories[0]?.id || 'groceries'
  );
  const [prodName, setProdName] = useState('');
  const [prodBrand, setProdBrand] = useState('');
  const [prodPrice, setProdPrice] = useState('');
  const [prodDiscount, setProdDiscount] = useState('');
  const [prodUnit, setProdUnit] = useState('');
  const [prodDuration, setProdDuration] = useState('45–60 min visit');
  const [prodHighlights, setProdHighlights] = useState('');
  const [prodDescription, setProdDescription] = useState('');
  const [prodImage, setProdImage] = useState('');
  const [discoverQuery, setDiscoverQuery] = useState('');
  const [discoverCat, setDiscoverCat] = useState<string>('all');

  // Custom quote inputs
  const [quotePrices, setQuotePrices] = useState<Record<string, string>>({});
  const [quoteNotes, setQuoteNotes] = useState<Record<string, string>>({});

  const activeShop = shops.find((s) => s.id === selectedShopId) || shops[0];

  // Editable seller profile & storefront rules
  const [editOwnerName, setEditOwnerName] = useState(activeShop?.ownerName || 'Verified Seller');
  const [editTagline, setEditTagline] = useState(activeShop?.tagline || '');
  const [editAddress, setEditAddress] = useState(activeShop?.address || '');
  const [editPhone, setEditPhone] = useState(activeShop?.phone || '+92 300 1234567');
  const [editOffering, setEditOffering] = useState<'products' | 'services' | 'both'>(
    activeShop?.offeringType || 'both'
  );
  const [editNtn, setEditNtn] = useState(activeShop?.businessNtn || '');
  const [editPayoutMethod, setEditPayoutMethod] = useState<
    'jazzcash' | 'easypaisa' | 'bank_transfer'
  >(activeShop?.payoutMethod || 'jazzcash');
  const [editPayoutAccount, setEditPayoutAccount] = useState(
    activeShop?.payoutAccount || 'JazzCash · +92 300 4411220'
  );
  const [editHours, setEditHours] = useState(activeShop?.openingHours || '9:00 AM – 11:00 PM');
  const [editDeliveryFee, setEditDeliveryFee] = useState(String(activeShop?.deliveryFeePkr ?? 99));
  const [editMinOrder, setEditMinOrder] = useState(String(activeShop?.minOrderPkr ?? 350));
  const [editOwnFleet, setEditOwnFleet] = useState(Boolean(activeShop?.supportsOwnDelivery));
  const [settingsSaved, setSettingsSaved] = useState(false);

  // Payout withdrawal form state
  const [payoutWithdrawAmount, setPayoutWithdrawAmount] = useState('2000');
  const [payoutWithdrawMethod, setPayoutWithdrawMethod] = useState<
    'jazzcash' | 'easypaisa' | 'bank_transfer'
  >(activeShop?.payoutMethod || 'jazzcash');
  const [payoutWithdrawDest, setPayoutWithdrawDest] = useState(
    activeShop?.payoutAccount || 'JazzCash · +92 300 4411220'
  );

  const showToast = (msg: string) => {
    setSellerToast(msg);
    setTimeout(() => {
      setSellerToast((curr) => (curr === msg ? null : curr));
    }, 3200);
  };

  useEffect(() => {
    if (!activeShop) return;
    setEditOwnerName(activeShop.ownerName || 'Verified Seller');
    setEditTagline(activeShop.tagline || '');
    setEditAddress(activeShop.address || '');
    setEditPhone(activeShop.phone || '+92 300 1234567');
    setEditOffering(activeShop.offeringType || 'both');
    setEditNtn(activeShop.businessNtn || '');
    setEditPayoutMethod(activeShop.payoutMethod || 'jazzcash');
    setEditPayoutAccount(activeShop.payoutAccount || 'JazzCash · +92 300 4411220');
    setEditHours(activeShop.openingHours);
    setEditDeliveryFee(String(activeShop.deliveryFeePkr));
    setEditMinOrder(String(activeShop.minOrderPkr));
    setEditOwnFleet(activeShop.supportsOwnDelivery);
    setPayoutWithdrawMethod(activeShop.payoutMethod || 'jazzcash');
    setPayoutWithdrawDest(activeShop.payoutAccount || 'JazzCash · +92 300 4411220');
    setProdCategory(activeShop.category || categories[0]?.id || 'groceries');
    setSettingsSaved(false);
  }, [activeShop?.id]);

  const shopProducts = useMemo(
    () => products.filter((p) => p.shopId === activeShop?.id),
    [products, activeShop?.id]
  );

  const productCount = useMemo(
    () => shopProducts.filter((p) => (p.listingType || 'product') === 'product').length,
    [shopProducts]
  );

  const serviceCount = useMemo(
    () => shopProducts.filter((p) => p.listingType === 'service').length,
    [shopProducts]
  );

  const filteredCatalog = useMemo(() => {
    if (catalogFilter === 'all') return shopProducts;
    if (catalogFilter === 'service') {
      return shopProducts.filter((p) => p.listingType === 'service');
    }
    return shopProducts.filter((p) => (p.listingType || 'product') === 'product');
  }, [shopProducts, catalogFilter]);

  const shopOrders = orders.filter(
    (o) =>
      o.status !== 'cancelled' &&
      ((o.type === 'marketplace' && o.items.some((item) => item.shopId === activeShop?.id)) ||
        (o.type === 'anything_request' && o.quote?.shopId === activeShop?.id))
  );

  const [productViewBoosts] = useState<Record<string, number>>(() => {
    try {
      const raw = localStorage.getItem('nearfix_product_view_boosts');
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') return parsed;
      }
    } catch {
      // ignore storage errors
    }
    return {};
  });

  const sellerOrderQtyByProductId = useMemo(() => {
    const map: Record<string, number> = {};
    for (const o of shopOrders) {
      for (const item of o.items) {
        map[item.productId] = (map[item.productId] || 0) + item.quantity;
      }
    }
    return map;
  }, [shopOrders]);

  const getSellerProductAnalytics = (p: Product) => {
    let seed = 0;
    for (let i = 0; i < p.id.length; i += 1) {
      seed += p.id.charCodeAt(i) * (i + 3);
    }
    const ordersCount = (p.orderCount || 0) + (sellerOrderQtyByProductId[p.id] || 0);
    const boost = productViewBoosts[p.id] || 0;
    const views = Math.max(ordersCount * 4, 110 + (seed % 130) * 5 + ordersCount * 7) + boost;
    const impressions = views * 4 + 260 + (seed % 85) * 14;
    return { impressions, views, ordersCount };
  };

  const inStockShopProducts = useMemo(
    () => shopProducts.filter((p) => p.inStock),
    [shopProducts]
  );

  const sellerAnalyticsSummary = useMemo(() => {
    return inStockShopProducts.reduce(
      (acc, p) => {
        const a = getSellerProductAnalytics(p);
        return {
          totalImpressions: acc.totalImpressions + a.impressions,
          totalViews: acc.totalViews + a.views,
          totalOrders: acc.totalOrders + a.ordersCount,
        };
      },
      { totalImpressions: 0, totalViews: 0, totalOrders: 0 }
    );
  }, [inStockShopProducts, sellerOrderQtyByProductId, productViewBoosts]);

  const [sentQuotesByOrder, setSentQuotesByOrder] = useState<Record<string, CustomQuote[]>>({});

  const syncedAnythingKey = orders
    .filter((o) => o.isSynced && o.type === 'anything_request' && o.status !== 'delivered' && o.status !== 'cancelled')
    .map((o) => o.id)
    .join(',');

  useEffect(() => {
    if (!authUser || !syncedAnythingKey) {
      setSentQuotesByOrder({});
      return;
    }
    const ids = syncedAnythingKey.split(',').filter(Boolean);
    const unsubs = ids.map((orderId) =>
      subscribeOrderQuotes(orderId, authUser.uid, 'merchant', (quotes) => {
        setSentQuotesByOrder((prev) => ({ ...prev, [orderId]: quotes }));
      })
    );
    return () => unsubs.forEach((u) => u());
  }, [authUser, syncedAnythingKey]);

  const openCustomRequests = orders.filter(
    (o) =>
      o.type === 'anything_request' &&
      (o.status === 'placed' ||
        o.status === 'awaiting_quote' ||
        (o.status === 'quote_received' &&
          !(o.quotes || []).some((q) => q.shopId === activeShop?.id)))
  );

  const shopPayoutHistory = useMemo(
    () => sellerPayouts.filter((p) => p.shopId === activeShop?.id),
    [sellerPayouts, activeShop?.id]
  );

  const handleRegisterSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newShopName.trim() || !newShopOwner.trim() || isRegisteringShop) return;
    setIsRegisteringShop(true);
    const nameSnapshot = newShopName.trim();
    const ownerSnapshot = newShopOwner.trim();
    const taglineSnapshot = newShopTagline.trim() || `Verified ${newShopOffering} seller in ${newShopZone}`;
    const addressSnapshot = newShopAddress.trim() || `${newShopZone} Main Commercial Market`;
    const phoneSnapshot = newShopPhone.trim() || '+92 300 5550199';
    const ntnSnapshot = newShopNtn.trim() || 'CNIC-42101-Verified';
    const payoutAccountSnapshot =
      newShopPayoutAccount.trim() || `${PAYOUT_LABELS[newShopPayoutMethod]} · ${phoneSnapshot}`;

    setTimeout(() => {
      const createdId = onRegisterShop({
        name: nameSnapshot,
        ownerName: ownerSnapshot,
        tagline: taglineSnapshot,
        offeringType: newShopOffering,
        category: newShopCat,
        zone: newShopZone,
        address: addressSnapshot,
        phone: phoneSnapshot,
        businessNtn: ntnSnapshot,
        payoutMethod: newShopPayoutMethod,
        payoutAccount: payoutAccountSnapshot,
        etaMinutes: newShopOffering === 'services' ? 35 : 25,
        minOrderPkr: Math.max(0, Number(newShopMinOrder) || 350),
        deliveryFeePkr: Math.max(0, Number(newShopDeliveryFee) || 99),
        openingHours: newShopHours.trim() || '9:00 AM – 11:00 PM',
        isOpen: true,
        approved: true,
        plan: newShopPlan,
        commissionRate: PLAN_DETAILS[newShopPlan].commission,
        supportsOwnDelivery: newShopOwnDelivery,
        featured: newShopPlan === 'featured',
        cnicVerified: true,
        fulfilledCount: 0,
        responseRatePct: 100,
        withdrawnPkr: 0,
      });
      if (typeof createdId === 'string' && createdId) {
        selectStore(createdId);
      }
      setNewShopName('');
      setNewShopOwner('');
      setNewShopTagline('');
      setNewShopAddress('');
      setNewShopNtn('');
      setNewShopPayoutAccount('');
      setShowRegisterForm(false);
      setIsRegisteringShop(false);
      showToast(`Storefront "${nameSnapshot}" registered and live for buyers.`);
    }, 260);
  };

  const handleProductPhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setProdImage(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleAddProductSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeShop || !prodName.trim() || !prodPrice || isAddingProduct) return;
    setIsAddingProduct(true);
    const shopSnapshot = activeShop;
    const nameSnapshot = prodName.trim();
    const brandSnapshot = prodBrand.trim() || shopSnapshot.name;
    const categorySnapshot = prodCategory || shopSnapshot.category;
    const priceSnapshot = Math.max(50, Number(prodPrice) || 100);
    const discountSnapshot = prodDiscount ? Number(prodDiscount) : undefined;
    const unitSnapshot =
      prodUnit.trim() || (prodListingType === 'service' ? '1 booking' : '1 unit');
    const descriptionSnapshot = prodDescription.trim() || undefined;
    const imageSnapshot = prodImage.trim() || undefined;
    const highlightsList = prodHighlights
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    setTimeout(() => {
      onAddProduct({
        shopId: shopSnapshot.id,
        name: nameSnapshot,
        brand: brandSnapshot,
        category: categorySnapshot,
        listingType: prodListingType,
        serviceDuration: prodListingType === 'service' ? prodDuration.trim() || '45–60 min visit' : undefined,
        highlights: highlightsList.length > 0 ? highlightsList : undefined,
        description: descriptionSnapshot,
        image: imageSnapshot,
        pricePkr: priceSnapshot,
        discountPricePkr: discountSnapshot,
        unit: unitSnapshot,
        inStock: true,
        rating: 4.8,
        orderCount: 1,
        isDeal: Boolean(discountSnapshot && discountSnapshot < priceSnapshot),
        isNewArrival: true,
      });
      setProdName('');
      setProdBrand('');
      setProdPrice('');
      setProdDiscount('');
      setProdUnit('');
      setProdHighlights('');
      setProdDescription('');
      setProdImage('');
      setIsAddingProduct(false);
      showToast(
        `${prodListingType === 'service' ? 'Service' : 'Item'} "${nameSnapshot}" posted to ${shopSnapshot.name}.`
      );
    }, 260);
  };

  const handleSaveShopSettings = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeShop || isSavingSettings) return;
    setIsSavingSettings(true);
    const shopSnapshot = activeShop;
    setTimeout(() => {
      onUpdateShopSettings(shopSnapshot.id, {
        ownerName: editOwnerName.trim() || shopSnapshot.ownerName,
        tagline: editTagline.trim() || shopSnapshot.tagline,
        address: editAddress.trim() || shopSnapshot.address,
        phone: editPhone.trim() || shopSnapshot.phone,
        offeringType: editOffering,
        businessNtn: editNtn.trim() || shopSnapshot.businessNtn,
        payoutMethod: editPayoutMethod,
        payoutAccount: editPayoutAccount.trim() || shopSnapshot.payoutAccount,
        openingHours: editHours.trim() || shopSnapshot.openingHours,
        deliveryFeePkr: Math.max(0, Number(editDeliveryFee) || 0),
        minOrderPkr: Math.max(0, Number(editMinOrder) || 0),
        supportsOwnDelivery: editOwnFleet,
      });
      setIsSavingSettings(false);
      setSettingsSaved(true);
      showToast('Seller profile and storefront settings saved live.');
      setTimeout(() => setSettingsSaved(false), 2500);
    }, 260);
  };

  const grossSalesPkr = shopOrders.reduce((sum, o) => {
    if (o.type === 'anything_request') {
      return sum + (o.quote?.quotedPricePkr || 0);
    }
    return (
      sum +
      o.items
        .filter((i) => i.shopId === activeShop?.id)
        .reduce((s, i) => s + i.unitPricePkr * i.quantity, 0)
    );
  }, 0);
  const commissionOwedPkr = Math.round(grossSalesPkr * (activeShop?.commissionRate || 0.1));
  const netEarnedPkr = Math.max(0, grossSalesPkr - commissionOwedPkr);
  const alreadyWithdrawnPkr = activeShop?.withdrawnPkr || 0;
  const availablePayoutPkr = Math.max(0, netEarnedPkr - alreadyWithdrawnPkr);

  if (isLoading) {
    return <WorkspaceSkeleton />;
  }

  return (
    <div className="flex flex-col gap-3 pb-20">
      {/* Top Role Banner: Clearly Seller / Service Provider Identity + Back Arrow to Account */}
      <div className="bg-gradient-to-r from-[#074742] via-[#0b615a] to-[#0E766E] text-white border border-teal-400/25 rounded-2xl p-3 sm:p-4 flex flex-wrap items-center justify-between gap-3 shadow-sm">
        <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
          {(onBackToAccount || onSwitchToBuyer) && (
            <button
              type="button"
              onClick={onBackToAccount || onSwitchToBuyer}
              aria-label="Back to Buyer Account"
              title="Back to Account"
              className="w-9 h-9 rounded-xl bg-white/15 hover:bg-white/25 border border-white/20 flex items-center justify-center text-white shrink-0 transition-colors"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
          )}
          <div className="w-10 h-10 rounded-xl bg-white/15 border border-white/20 flex items-center justify-center shrink-0">
            <Store className="w-5 h-5 text-white" />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold text-teal-100">
              <span>Seller Portal</span>
              <span aria-hidden="true">·</span>
              <span>{activeShop ? OFFERING_LABELS[activeShop.offeringType || 'both'] : 'Store Portal'}</span>
            </div>
            <p className="text-sm sm:text-base font-semibold truncate">
              {activeShop?.ownerName || 'Verified Merchant'} — {activeShop?.name || 'Partner Store'}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {!authUser && onSignInGoogle && !isOffline && (
            <button
              type="button"
              onClick={onSignInGoogle}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-[#0f766e] hover:bg-[#115e59] text-white rounded-xl whitespace-nowrap shrink-0 transition-colors"
            >
              <span>Connect Cloud Sync</span>
            </button>
          )}
          {onSwitchToBuyer && (
            <button
              type="button"
              onClick={onSwitchToBuyer}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-amber-400 hover:bg-amber-300 text-stone-950 rounded-xl whitespace-nowrap shrink-0 transition-colors"
            >
              <span>Buyer App</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {sellerToast && (
        <div className="flex items-center gap-2 p-3 bg-[#e6f7f4] dark:bg-[#1f2829] border border-[#b5e9df] dark:border-[#2a3738] rounded-xl text-xs text-stone-900 dark:text-stone-100">
          <CheckCircle2 className="w-4 h-4 text-[#0f766e] dark:text-[#5eead4] shrink-0" />
          <span>{sellerToast}</span>
        </div>
      )}

      {/* Merchant 5-Tab Navigation */}
      <nav
        aria-label="Merchant navigation"
        className="flex items-center gap-1.5 bg-white dark:bg-[#191f20] border border-stone-200 dark:border-[#2a3738] rounded-2xl p-1 overflow-x-auto"
      >
        {(
          [
            { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
            { id: 'orders', label: `Orders (${shopOrders.length})`, icon: ClipboardList },
            { id: 'products', label: `Catalog (${shopProducts.length})`, icon: Package },
            { id: 'earnings', label: 'Payouts & Earnings', icon: DollarSign },
            { id: 'account', label: 'Seller Profile', icon: UserCheck },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => selectMerchantTab(tab.id)}
              className={`flex-1 inline-flex items-center justify-center gap-1.5 py-2 px-3 text-xs font-semibold rounded-xl whitespace-nowrap transition-colors ${
                active
                  ? 'bg-[#0f766e] text-white'
                  : 'text-stone-600 dark:text-stone-300 hover:text-stone-900 dark:hover:text-stone-100 hover:bg-stone-100 dark:hover:bg-stone-800'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Mobile Compact Active Store Switcher (keeps selected tab content above the fold) */}
      <div className="lg:hidden bg-white dark:bg-[#191f20] border border-stone-200 dark:border-[#2a3738] rounded-2xl p-2.5 flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => setMobileShopsOpen((v) => !v)}
          className="flex items-center gap-2 min-w-0 text-left flex-1"
        >
          <span className="text-[11px] font-semibold text-[#0f766e] dark:text-[#5eead4] shrink-0">
            Active Store:
          </span>
          <span className="text-xs font-semibold text-stone-900 dark:text-stone-100 truncate">
            {activeShop?.name || 'Select Store'}
          </span>
          <ChevronDown
            className={`w-3.5 h-3.5 text-stone-500 shrink-0 transition-transform ${
              mobileShopsOpen ? 'rotate-180' : ''
            }`}
          />
        </button>
        <button
          type="button"
          onClick={() => {
            setMobileShopsOpen(true);
            setShowRegisterForm((v) => !v);
          }}
          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-semibold text-white bg-[#0f766e] rounded-lg whitespace-nowrap shrink-0"
        >
          <Plus className="w-3 h-3" />
          <span>New Store</span>
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5">
        {/* Sidebar: Partner Shop Selector + Enhanced Shop Registration (Collapsible on mobile so tabs show first) */}
        <aside className={`${mobileShopsOpen ? 'block' : 'hidden'} lg:block lg:col-span-4 space-y-3`}>
          <div className="bg-white dark:bg-[#191f20] border border-stone-200 dark:border-[#2a3738] rounded-2xl p-3 sm:p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-semibold text-stone-900 dark:text-stone-100">
                  Registered Shops &amp; Services
                </h2>
                <p className="text-xs text-stone-500 dark:text-stone-400">
                  Switch active storefront or register new
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowRegisterForm((v) => !v)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[#0f766e] hover:bg-[#115e59] rounded-xl whitespace-nowrap shrink-0 transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{showRegisterForm ? 'Close' : 'Register Shop'}</span>
              </button>
            </div>

            {showRegisterForm && (
              <form
                onSubmit={handleRegisterSubmit}
                className="pt-3 border-t border-stone-200 dark:border-[#2a3738] space-y-2.5 text-xs"
              >
                <p className="font-semibold text-stone-900 dark:text-stone-100">
                  New Storefront / Service Registration
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-2">
                  <input
                    type="text"
                    required
                    value={newShopName}
                    onChange={(e) => setNewShopName(e.target.value)}
                    placeholder="Store or Service Name (e.g., Clifton Home Fix)"
                    className="w-full px-3 py-2 border border-stone-200 dark:border-[#2a3738] rounded-lg bg-stone-50 dark:bg-[#1f2829] text-stone-900 dark:text-stone-100"
                  />
                  <input
                    type="text"
                    required
                    value={newShopOwner}
                    onChange={(e) => setNewShopOwner(e.target.value)}
                    placeholder="Seller / Owner Full Name"
                    className="w-full px-3 py-2 border border-stone-200 dark:border-[#2a3738] rounded-lg bg-stone-50 dark:bg-[#1f2829] text-stone-900 dark:text-stone-100"
                  />
                </div>
                <input
                  type="text"
                  value={newShopTagline}
                  onChange={(e) => setNewShopTagline(e.target.value)}
                  placeholder="Short tagline (e.g., Same-day AC repair & original spares)"
                  className="w-full px-3 py-2 border border-stone-200 dark:border-[#2a3738] rounded-lg bg-stone-50 dark:bg-[#1f2829] text-stone-900 dark:text-stone-100"
                />

                <div className="grid grid-cols-2 gap-2">
                  <select
                    value={newShopOffering}
                    onChange={(e) =>
                      setNewShopOffering(e.target.value as 'products' | 'services' | 'both')
                    }
                    aria-label="Offering type"
                    className="px-2.5 py-2 border border-stone-200 dark:border-[#2a3738] rounded-lg bg-stone-50 dark:bg-[#1f2829] text-stone-900 dark:text-stone-100"
                  >
                    <option value="products">Products Only</option>
                    <option value="services">Services Only</option>
                    <option value="both">Products &amp; Services</option>
                  </select>
                  <select
                    value={newShopCat}
                    onChange={(e) => setNewShopCat(e.target.value)}
                    aria-label="Shop category"
                    className="px-2.5 py-2 border border-stone-200 dark:border-[#2a3738] rounded-lg bg-stone-50 dark:bg-[#1f2829] text-stone-900 dark:text-stone-100"
                  >
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <select
                    value={newShopZone}
                    onChange={(e) => setNewShopZone(e.target.value as KarachiZone)}
                    aria-label="Karachi zone"
                    className="px-2.5 py-2 border border-stone-200 dark:border-[#2a3738] rounded-lg bg-stone-50 dark:bg-[#1f2829] text-stone-900 dark:text-stone-100"
                  >
                    {KARACHI_ZONES.map((z) => (
                      <option key={z.zone} value={z.zone}>
                        {z.zone}
                      </option>
                    ))}
                  </select>
                  <input
                    type="text"
                    value={newShopPhone}
                    onChange={(e) => setNewShopPhone(e.target.value)}
                    placeholder="Business Phone"
                    className="px-2.5 py-2 border border-stone-200 dark:border-[#2a3738] rounded-lg bg-stone-50 dark:bg-[#1f2829] text-stone-900 dark:text-stone-100"
                  />
                </div>

                <input
                  type="text"
                  value={newShopAddress}
                  onChange={(e) => setNewShopAddress(e.target.value)}
                  placeholder="Shop / Workshop Street & Market Address"
                  className="w-full px-3 py-2 border border-stone-200 dark:border-[#2a3738] rounded-lg bg-stone-50 dark:bg-[#1f2829] text-stone-900 dark:text-stone-100"
                />

                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    value={newShopNtn}
                    onChange={(e) => setNewShopNtn(e.target.value)}
                    placeholder="CNIC / NTN #"
                    className="px-2.5 py-2 border border-stone-200 dark:border-[#2a3738] rounded-lg bg-stone-50 dark:bg-[#1f2829] text-stone-900 dark:text-stone-100"
                  />
                  <input
                    type="text"
                    value={newShopHours}
                    onChange={(e) => setNewShopHours(e.target.value)}
                    placeholder="Opening Hours"
                    className="px-2.5 py-2 border border-stone-200 dark:border-[#2a3738] rounded-lg bg-stone-50 dark:bg-[#1f2829] text-stone-900 dark:text-stone-100"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="number"
                    min={0}
                    value={newShopDeliveryFee}
                    onChange={(e) => setNewShopDeliveryFee(e.target.value)}
                    placeholder="Delivery Fee PKR"
                    className="px-2.5 py-2 border border-stone-200 dark:border-[#2a3738] rounded-lg bg-stone-50 dark:bg-[#1f2829] font-mono text-stone-900 dark:text-stone-100"
                  />
                  <input
                    type="number"
                    min={0}
                    value={newShopMinOrder}
                    onChange={(e) => setNewShopMinOrder(e.target.value)}
                    placeholder="Min Order PKR"
                    className="px-2.5 py-2 border border-stone-200 dark:border-[#2a3738] rounded-lg bg-stone-50 dark:bg-[#1f2829] font-mono text-stone-900 dark:text-stone-100"
                  />
                </div>

                <select
                  value={newShopPlan}
                  onChange={(e) => setNewShopPlan(e.target.value as MerchantPlan)}
                  className="w-full px-2.5 py-2 border border-stone-200 dark:border-[#2a3738] rounded-lg bg-stone-50 dark:bg-[#1f2829] text-stone-900 dark:text-stone-100"
                >
                  <option value="starter">Starter · PKR 0/mo (14% commission)</option>
                  <option value="growth">Growth · PKR 4,500/mo (10% commission)</option>
                  <option value="featured">Featured · PKR 9,500/mo (8% commission)</option>
                </select>

                <div className="grid grid-cols-2 gap-2">
                  <select
                    value={newShopPayoutMethod}
                    onChange={(e) =>
                      setNewShopPayoutMethod(
                        e.target.value as 'jazzcash' | 'easypaisa' | 'bank_transfer'
                      )
                    }
                    aria-label="Payout method"
                    className="px-2.5 py-2 border border-stone-200 dark:border-[#2a3738] rounded-lg bg-stone-50 dark:bg-[#1f2829] text-stone-900 dark:text-stone-100"
                  >
                    <option value="jazzcash">JazzCash Payout</option>
                    <option value="easypaisa">Easypaisa Payout</option>
                    <option value="bank_transfer">Bank Raast IBAN</option>
                  </select>
                  <input
                    type="text"
                    value={newShopPayoutAccount}
                    onChange={(e) => setNewShopPayoutAccount(e.target.value)}
                    placeholder="Payout Account / IBAN"
                    className="px-2.5 py-2 border border-stone-200 dark:border-[#2a3738] rounded-lg bg-stone-50 dark:bg-[#1f2829] text-stone-900 dark:text-stone-100"
                  />
                </div>

                <label className="flex items-center gap-2 text-stone-700 dark:text-stone-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={newShopOwnDelivery}
                    onChange={(e) => setNewShopOwnDelivery(e.target.checked)}
                    className="rounded border-stone-300 accent-[#0f766e]"
                  />
                  <span>Support shop&apos;s own riders / field technicians</span>
                </label>

                <button
                  type="submit"
                  disabled={isRegisteringShop}
                  className="w-full py-2.5 inline-flex items-center justify-center gap-1.5 font-semibold text-white bg-[#0f766e] hover:bg-[#115e59] disabled:opacity-60 rounded-xl transition-colors"
                >
                  {isRegisteringShop && (
                    <Loader2 className="w-3.5 h-3.5 animate-spin motion-reduce:animate-none" />
                  )}
                  <span>{isRegisteringShop ? 'Activating Store...' : 'Activate Seller Storefront'}</span>
                </button>
              </form>
            )}

            <div className="divide-y divide-stone-100 dark:divide-[#2a3738]">
              {shops.map((shop) => {
                const active = shop.id === activeShop?.id;
                return (
                  <button
                    key={shop.id}
                    type="button"
                    onClick={() => {
                      selectStore(shop.id);
                      setMobileShopsOpen(false);
                    }}
                    className={`w-full text-left py-2.5 px-3 rounded-xl transition-colors flex items-center justify-between gap-3 ${
                      active
                        ? 'bg-[#e6f7f4] dark:bg-[#1f2829] text-stone-900 dark:text-stone-100'
                        : 'hover:bg-stone-50 dark:hover:bg-stone-800/70 text-stone-700 dark:text-stone-300'
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-semibold truncate">{shop.name}</p>
                      <p className="text-xs text-stone-500 dark:text-stone-400 mt-0.5 truncate">
                        {shop.zone} · {shop.isOpen ? 'Open' : 'Paused'} ·{' '}
                        {OFFERING_LABELS[shop.offeringType || 'both']}
                      </p>
                    </div>
                    <span className="text-xs font-mono tabular-nums text-[#0f766e] dark:text-[#5eead4] shrink-0">
                      {Math.round(shop.commissionRate * 100)}%
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </aside>

        {/* Main Merchant View */}
        <div className="lg:col-span-8 space-y-3">
          {activeShop && (
            <>
              <div className="bg-white dark:bg-[#191f20] border border-stone-200 dark:border-[#2a3738] rounded-2xl p-3 sm:p-4 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-11 h-11 rounded-xl bg-[#e6f7f4] dark:bg-[#1f2829] border border-[#b5e9df] dark:border-[#2a3738] flex items-center justify-center shrink-0">
                    <Store className="w-5 h-5 text-[#0f766e] dark:text-[#5eead4]" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h1 className="text-lg sm:text-xl font-semibold text-stone-900 dark:text-stone-100 truncate">
                        {activeShop.name}
                      </h1>
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-amber-500">
                        <Star className="w-3.5 h-3.5 fill-current" />
                        {activeShop.rating} ({activeShop.reviewCount})
                      </span>
                    </div>
                    <p className="text-xs text-stone-500 dark:text-stone-400 truncate">
                      Owner: {activeShop.ownerName || 'Verified Seller'} · {activeShop.zone} ·{' '}
                      {activeShop.openingHours}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onToggleShopOpen(activeShop.id)}
                  className={`px-3.5 py-2 text-xs font-semibold rounded-xl border transition-colors whitespace-nowrap shrink-0 ${
                    activeShop.isOpen
                      ? 'bg-[#0f766e] text-white border-[#0f766e]'
                      : 'bg-stone-100 dark:bg-[#1f2829] text-stone-700 dark:text-stone-300 border-stone-200 dark:border-[#2a3738]'
                  }`}
                >
                  {activeShop.isOpen ? 'Store Online' : 'Store Closed'}
                </button>
              </div>

              {/* DASHBOARD TAB */}
              {activeTab === 'dashboard' && (
                <div key="merchant-tab-dashboard" className="space-y-3">
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 sm:gap-3">
                    <div className="bg-white dark:bg-[#191f20] border border-stone-200 dark:border-[#2a3738] rounded-2xl p-3.5">
                      <p className="text-xs text-stone-500 dark:text-stone-400">Gross Sales</p>
                      <p className="text-lg sm:text-xl font-semibold font-mono tabular-nums text-stone-900 dark:text-stone-100 mt-1">
                        PKR {grossSalesPkr.toLocaleString()}
                      </p>
                    </div>
                    <div className="bg-white dark:bg-[#191f20] border border-stone-200 dark:border-[#2a3738] rounded-2xl p-3.5">
                      <p className="text-xs text-stone-500 dark:text-stone-400">Active Orders</p>
                      <p className="text-lg sm:text-xl font-semibold font-mono tabular-nums text-stone-900 dark:text-stone-100 mt-1">
                        {shopOrders.length}
                      </p>
                    </div>
                    <div className="bg-white dark:bg-[#191f20] border border-stone-200 dark:border-[#2a3738] rounded-2xl p-3.5">
                      <p className="text-xs text-stone-500 dark:text-stone-400">Products / Services</p>
                      <p className="text-lg sm:text-xl font-semibold font-mono tabular-nums text-stone-900 dark:text-stone-100 mt-1">
                        {productCount} / {serviceCount}
                      </p>
                    </div>
                    <div className="bg-white dark:bg-[#191f20] border border-stone-200 dark:border-[#2a3738] rounded-2xl p-3.5">
                      <p className="text-xs text-stone-500 dark:text-stone-400">Ready to Withdraw</p>
                      <p className="text-lg sm:text-xl font-semibold font-mono tabular-nums text-[#0f766e] dark:text-[#5eead4] mt-1">
                        PKR {availablePayoutPkr.toLocaleString()}
                      </p>
                    </div>
                  </div>

                  {/* Quick Seller Shortcuts */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                    <button
                      type="button"
                      onClick={() => selectMerchantTab('orders')}
                      className="p-3 bg-white dark:bg-[#191f20] border border-stone-200 dark:border-[#2a3738] hover:border-[#0f766e] rounded-2xl text-left transition-colors"
                    >
                      <p className="text-xs font-semibold text-stone-900 dark:text-stone-100">
                        Manage Orders
                      </p>
                      <p className="text-[11px] text-stone-500 dark:text-stone-400 mt-0.5">
                        {shopOrders.length} active · {openCustomRequests.length} quotes
                      </p>
                    </button>
                    <button
                      type="button"
                      onClick={() => selectMerchantTab('products')}
                      className="p-3 bg-white dark:bg-[#191f20] border border-stone-200 dark:border-[#2a3738] hover:border-[#0f766e] rounded-2xl text-left transition-colors"
                    >
                      <p className="text-xs font-semibold text-stone-900 dark:text-stone-100">
                        Edit Catalog
                      </p>
                      <p className="text-[11px] text-stone-500 dark:text-stone-400 mt-0.5">
                        {shopProducts.length} live listings
                      </p>
                    </button>
                    <button
                      type="button"
                      onClick={() => selectMerchantTab('earnings')}
                      className="p-3 bg-white dark:bg-[#191f20] border border-stone-200 dark:border-[#2a3738] hover:border-[#0f766e] rounded-2xl text-left transition-colors"
                    >
                      <p className="text-xs font-semibold text-stone-900 dark:text-stone-100">
                        Withdraw Payout
                      </p>
                      <p className="text-[11px] text-[#0f766e] dark:text-[#5eead4] mt-0.5 font-mono">
                        PKR {availablePayoutPkr.toLocaleString()}
                      </p>
                    </button>
                    <button
                      type="button"
                      onClick={() => setSellerSettingsOpen(true)}
                      className="p-3 bg-white dark:bg-[#191f20] border border-stone-200 dark:border-[#2a3738] hover:border-[#0f766e] rounded-2xl text-left transition-colors"
                    >
                      <p className="text-xs font-semibold text-stone-900 dark:text-stone-100">
                        Store Rules &amp; Hours
                      </p>
                      <p className="text-[11px] text-stone-500 dark:text-stone-400 mt-0.5 truncate">
                        Fee PKR {activeShop.deliveryFeePkr} · {Math.round(activeShop.commissionRate * 100)}% fee
                      </p>
                    </button>
                  </div>

                  {/* Dashboard Recent Orders Preview */}
                  <section className="bg-white dark:bg-[#191f20] border border-stone-200 dark:border-[#2a3738] rounded-2xl p-3 sm:p-4 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <h2 className="text-base sm:text-lg font-semibold text-stone-900 dark:text-stone-100">
                        Recent Storefront Activity
                      </h2>
                      <button
                        type="button"
                        onClick={() => selectMerchantTab('orders')}
                        className="text-xs font-semibold text-[#0f766e] dark:text-[#5eead4] hover:underline whitespace-nowrap"
                      >
                        Open Full Orders Desk →
                      </button>
                    </div>
                    {shopOrders.length === 0 ? (
                      <p className="text-xs text-stone-500 dark:text-stone-400 py-3">
                        No recent storefront orders yet for {activeShop.name}.
                      </p>
                    ) : (
                      <div className="divide-y divide-stone-100 dark:divide-[#2a3738]">
                        {shopOrders.slice(0, 3).map((order) => {
                          const shopGross =
                            order.type === 'anything_request'
                              ? order.quote?.quotedPricePkr || order.subtotalPkr
                              : order.items
                                  .filter((i) => i.shopId === activeShop.id)
                                  .reduce((s, i) => s + i.unitPricePkr * i.quantity, 0);
                          const commissionAmt = Math.round(shopGross * activeShop.commissionRate);
                          const netSellerAmt = Math.max(0, shopGross - commissionAmt);
                          return (
                            <div
                              key={order.id}
                              className="py-2.5 flex items-center justify-between gap-3 text-xs"
                            >
                              <div className="min-w-0">
                                <p className="font-semibold text-stone-900 dark:text-stone-100 truncate">
                                  #{order.id} · {order.customerName || 'Verified Buyer'} ({order.customerAddress})
                                </p>
                                <p className="text-stone-500 dark:text-stone-400 truncate mt-0.5">
                                  {order.type === 'anything_request'
                                    ? order.anythingPrompt
                                    : order.items
                                        .filter((i) => i.shopId === activeShop.id)
                                        .map((i) => `${i.quantity}x ${i.name}`)
                                        .join(', ')}
                                </p>
                              </div>
                              <div className="text-right shrink-0">
                                <p className="font-mono font-bold text-[#0f766e] dark:text-[#5eead4] tabular-nums">
                                  Net PKR {netSellerAmt.toLocaleString()}
                                </p>
                                <p className="capitalize text-[11px] text-stone-500 dark:text-stone-400">
                                  {order.status.replace(/_/g, ' ')}
                                </p>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </section>
                </div>
              )}

              {/* DEDICATED SELLER ORDERS & FULFILLMENT TAB */}
              {activeTab === 'orders' && (
                <div key="merchant-tab-orders" className="space-y-3">
                  {/* Seller-Only Order & Settlement Desk */}
                  <section className="bg-white dark:bg-[#191f20] border border-stone-200 dark:border-[#2a3738] rounded-2xl p-3 sm:p-4 space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h2 className="text-base sm:text-lg font-semibold text-stone-900 dark:text-stone-100">
                          Seller Orders &amp; Fulfillment Desk ({shopOrders.length})
                        </h2>
                        <p className="text-xs text-stone-500 dark:text-stone-400">
                          Full buyer drop-off, payment channel, commission split &amp; rider handoff details
                        </p>
                      </div>
                      <span className="text-xs font-mono font-semibold text-[#0f766e] dark:text-[#5eead4]">
                        Commission: {Math.round(activeShop.commissionRate * 100)}%
                      </span>
                    </div>

                    {shopOrders.length === 0 ? (
                      <p className="text-sm text-stone-500 dark:text-stone-400 py-4 text-center">
                        No orders yet for {activeShop.name}.
                      </p>
                    ) : (
                      <div className="divide-y divide-stone-200 dark:divide-[#2a3738]">
                        {shopOrders.map((order) => {
                          const shopGross =
                            order.type === 'anything_request'
                              ? order.quote?.quotedPricePkr || order.subtotalPkr
                              : order.items
                                  .filter((i) => i.shopId === activeShop.id)
                                  .reduce((s, i) => s + i.unitPricePkr * i.quantity, 0);
                          const commissionAmt = Math.round(shopGross * activeShop.commissionRate);
                          const netSellerAmt = Math.max(0, shopGross - commissionAmt);
                          return (
                            <div
                              key={order.id}
                              className="py-3.5 space-y-2.5"
                            >
                              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                                <div className="space-y-1 min-w-0">
                                  <div className="flex flex-wrap items-center gap-2 text-xs text-stone-500 dark:text-stone-400">
                                    <span className="font-mono tabular-nums font-semibold text-stone-900 dark:text-stone-100">
                                      #{order.id}
                                    </span>
                                    <span aria-hidden="true">·</span>
                                    <span className="font-medium text-stone-700 dark:text-stone-200">
                                      {order.customerName || 'Verified Buyer'}
                                    </span>
                                    <span aria-hidden="true">·</span>
                                    <span className="font-semibold text-[#0f766e] dark:text-[#5eead4] capitalize">
                                      {order.status.replace(/_/g, ' ')}
                                    </span>
                                    <span aria-hidden="true">·</span>
                                    <span className="uppercase">{order.paymentMethod}</span>
                                  </div>
                                  <p className="text-sm font-medium text-stone-900 dark:text-stone-100">
                                    {order.type === 'anything_request'
                                      ? order.anythingPrompt
                                      : order.items
                                          .filter((i) => i.shopId === activeShop.id)
                                          .map((i) => `${i.quantity}x ${i.name}`)
                                          .join(', ')}
                                  </p>
                                  <p className="text-xs text-stone-500 dark:text-stone-400">
                                    Drop-off: {order.customerStreet}, {order.customerAddress}
                                    {order.deliveryInstructions ? ` · Note: ${order.deliveryInstructions}` : ''}
                                  </p>
                                  <div className="flex flex-wrap items-center gap-3 pt-1 text-[11px] font-mono tabular-nums text-stone-600 dark:text-stone-300">
                                    <span>Gross: PKR {shopGross.toLocaleString()}</span>
                                    <span aria-hidden="true">·</span>
                                    <span>Fee: -PKR {commissionAmt.toLocaleString()}</span>
                                    <span aria-hidden="true">·</span>
                                    <span className="font-bold text-[#0f766e] dark:text-[#5eead4]">
                                      Net Payout: PKR {netSellerAmt.toLocaleString()}
                                    </span>
                                    <span aria-hidden="true">·</span>
                                    <span>
                                      Fleet: {order.fleetMode === 'shop_own' ? 'Shop Own Rider' : 'NearFix Fleet'}
                                    </span>
                                    <span aria-hidden="true">·</span>
                                    <span>Handoff OTP: {order.deliveryOtp}</span>
                                  </div>
                                </div>

                                <div className="flex flex-wrap items-center gap-2 shrink-0">
                                  {order.status === 'placed' && (
                                    <button
                                      type="button"
                                      onClick={() => onAdvanceMerchantOrder(order.id, 'accepted')}
                                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#0f766e] hover:bg-[#115e59] rounded-xl whitespace-nowrap"
                                    >
                                      <Check className="w-3.5 h-3.5" />
                                      <span>Accept</span>
                                    </button>
                                  )}

                                  {order.status === 'accepted' && (
                                    <>
                                      <button
                                        type="button"
                                        onClick={() =>
                                          onAdvanceMerchantOrder(
                                            order.id,
                                            'ready_for_pickup',
                                            'nearfix_fleet'
                                          )
                                        }
                                        className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#0E766E] hover:bg-[#095c55] rounded-xl whitespace-nowrap transition-colors"
                                      >
                                        <PackageCheck className="w-3.5 h-3.5" />
                                        <span>Ready for NearFix Rider</span>
                                      </button>
                                      {activeShop.supportsOwnDelivery && (
                                        <button
                                          type="button"
                                          onClick={() =>
                                            onAdvanceMerchantOrder(order.id, 'picked_up', 'shop_own')
                                          }
                                          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-stone-800 dark:text-stone-200 bg-[#e6f7f4] dark:bg-[#1f2829] hover:bg-[#ccf0ea] dark:hover:bg-[#2a3738] rounded-xl whitespace-nowrap"
                                        >
                                          <Truck className="w-3.5 h-3.5" />
                                          <span>Own Rider</span>
                                        </button>
                                      )}
                                    </>
                                  )}

                                  {order.status === 'picked_up' && order.fleetMode === 'shop_own' && (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        onAdvanceMerchantOrder(order.id, 'delivered', 'shop_own')
                                      }
                                      className="px-3.5 py-2 text-xs font-semibold text-white bg-[#0f766e] hover:bg-[#115e59] rounded-xl whitespace-nowrap"
                                    >
                                      Mark Delivered
                                    </button>
                                  )}
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </section>

                  {/* Open Custom Requests Needing Shop Quotation */}
                  <section className="bg-white dark:bg-[#191f20] border border-stone-200 dark:border-[#2a3738] rounded-2xl p-3 sm:p-4 space-y-2.5">
                    <div className="flex items-center gap-2">
                      <MessageSquareQuote className="w-4 h-4 text-[#0f766e] dark:text-[#5eead4]" />
                      <h2 className="text-base sm:text-lg font-semibold text-stone-900 dark:text-stone-100">
                        Open Custom Requests (Send Quotation)
                      </h2>
                    </div>
                    {openCustomRequests.length === 0 ? (
                      <p className="text-xs text-stone-500 dark:text-stone-400">
                        No open customer requests waiting for quotes from {activeShop.name} right now.
                      </p>
                    ) : (
                      <div className="divide-y divide-stone-200 dark:divide-[#2a3738]">
                        {openCustomRequests.map((req) => {
                          const mySentQuote = (sentQuotesByOrder[req.id] || []).find(
                            (q) => q.shopId === activeShop.id
                          );
                          return (
                            <div key={req.id} className="py-3.5 space-y-2.5">
                              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-stone-500 dark:text-stone-400">
                                <span className="font-mono font-semibold text-stone-900 dark:text-stone-100">
                                  #{req.id} · {req.customerAddress}
                                </span>
                                <div className="flex items-center gap-2">
                                  {mySentQuote && (
                                    <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-[#e6f7f4] dark:bg-[#1f2829] text-[#0f766e] dark:text-[#5eead4]">
                                      Quoted PKR {mySentQuote.quotedPricePkr.toLocaleString()}
                                    </span>
                                  )}
                                  <span className="font-mono tabular-nums">
                                    Customer Cap: PKR {req.budgetCapPkr?.toLocaleString()}
                                  </span>
                                </div>
                              </div>
                              <p className="text-sm font-medium text-stone-900 dark:text-stone-100">
                                {req.anythingPrompt}
                              </p>
                              <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                                <input
                                  type="number"
                                  min={100}
                                  value={quotePrices[req.id] || ''}
                                  onChange={(e) =>
                                    setQuotePrices((prev) => ({
                                      ...prev,
                                      [req.id]: e.target.value,
                                    }))
                                  }
                                  placeholder="Your Price (PKR)"
                                  className="sm:col-span-3 px-3 py-2 text-xs font-mono bg-stone-50 dark:bg-[#1f2829] border border-stone-200 dark:border-[#2a3738] rounded-xl text-stone-900 dark:text-stone-100"
                                />
                                <input
                                  type="text"
                                  value={quoteNotes[req.id] || ''}
                                  onChange={(e) =>
                                    setQuoteNotes((prev) => ({
                                      ...prev,
                                      [req.id]: e.target.value,
                                    }))
                                  }
                                  placeholder="Availability note (e.g., Ready today)"
                                  className="sm:col-span-6 px-3 py-2 text-xs bg-stone-50 dark:bg-[#1f2829] border border-stone-200 dark:border-[#2a3738] rounded-xl text-stone-900 dark:text-stone-100"
                                />
                                <button
                                  type="button"
                                  disabled={quotingOrderId === req.id}
                                  onClick={() => {
                                    if (quotingOrderId === req.id) return;
                                    setQuotingOrderId(req.id);
                                    const reqId = req.id;
                                    const shopId = activeShop.id;
                                    const shopName = activeShop.name;
                                    const price =
                                      Number(quotePrices[req.id]) ||
                                      Math.round((req.budgetCapPkr || 2000) * 0.9);
                                    const note = quoteNotes[req.id] || 'Available in stock right now.';
                                    setTimeout(() => {
                                      onSendCustomQuote(reqId, shopId, shopName, price, note);
                                      setQuotingOrderId(null);
                                    }, 260);
                                  }}
                                  className="sm:col-span-3 py-2 px-3 inline-flex items-center justify-center gap-1.5 text-xs font-semibold text-white bg-[#0f766e] hover:bg-[#115e59] disabled:opacity-60 rounded-xl whitespace-nowrap"
                                >
                                  {quotingOrderId === req.id && (
                                    <Loader2 className="w-3.5 h-3.5 animate-spin motion-reduce:animate-none" />
                                  )}
                                  <span>
                                    {quotingOrderId === req.id
                                      ? 'Sending...'
                                      : mySentQuote
                                      ? 'Update Quote'
                                      : 'Send Quote'}
                                  </span>
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </section>
                </div>
              )}

              {/* CATALOG TAB (POST ITEMS + SPOTIFY-STYLE 1-CLICK ADD TO STORE + STORE INVENTORY) */}
              {activeTab === 'products' && (
                <div key="merchant-tab-products" className="space-y-3">
                  <section className="bg-white dark:bg-[#191f20] border border-stone-200 dark:border-[#2a3738] rounded-2xl p-3 sm:p-4 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h2 className="text-base sm:text-lg font-semibold text-stone-900 dark:text-stone-100">
                          Manage Products, Dishes &amp; Services ({shopProducts.length})
                        </h2>
                        <p className="text-xs text-stone-500 dark:text-stone-400">
                          {productCount} retail items &amp; dishes · {serviceCount} service packages live in {activeShop.name}
                        </p>
                      </div>
                      <div className="flex items-center gap-1 p-1 bg-stone-100 dark:bg-[#1f2829] rounded-xl text-xs">
                        {(
                          [
                            { id: 'all', label: `All (${shopProducts.length})` },
                            { id: 'product', label: `Items (${productCount})` },
                            { id: 'service', label: `Services (${serviceCount})` },
                          ] as const
                        ).map((f) => (
                          <button
                            key={f.id}
                            type="button"
                            onClick={() => setCatalogFilter(f.id)}
                            className={`px-2.5 py-1 rounded-lg font-medium whitespace-nowrap ${
                              catalogFilter === f.id
                                ? 'bg-white dark:bg-[#191f20] text-stone-900 dark:text-stone-100 shadow-xs'
                                : 'text-stone-600 dark:text-stone-400'
                            }`}
                          >
                            {f.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <form
                      onSubmit={handleAddProductSubmit}
                      className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 p-3.5 bg-stone-50 dark:bg-[#1f2829]/70 border border-stone-200 dark:border-[#2a3738] rounded-xl text-xs"
                    >
                      <div className="sm:col-span-12 flex flex-wrap items-center justify-between gap-2">
                        <span className="font-semibold text-stone-900 dark:text-stone-100">
                          Post New Medicine, Dish, Product or Service
                        </span>
                        <div className="inline-flex p-1 bg-white dark:bg-[#191f20] border border-stone-200 dark:border-[#2a3738] rounded-xl">
                          <button
                            type="button"
                            onClick={() => setProdListingType('product')}
                            className={`inline-flex items-center gap-1 px-3 py-1 rounded-lg font-semibold ${
                              prodListingType === 'product'
                                ? 'bg-[#0f766e] text-white'
                                : 'text-stone-600 dark:text-stone-300'
                            }`}
                          >
                            <Package className="w-3.5 h-3.5" />
                            <span>Item / Dish</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setProdListingType('service')}
                            className={`inline-flex items-center gap-1 px-3 py-1 rounded-lg font-semibold ${
                              prodListingType === 'service'
                                ? 'bg-[#0f766e] text-white'
                                : 'text-stone-600 dark:text-stone-300'
                            }`}
                          >
                            <Wrench className="w-3.5 h-3.5" />
                            <span>Service</span>
                          </button>
                        </div>
                      </div>

                      <input
                        type="text"
                        required
                        value={prodName}
                        onChange={(e) => setProdName(e.target.value)}
                        placeholder={
                          prodListingType === 'service'
                            ? 'Service title (e.g., Split AC Jet Wash)'
                            : 'Item, medicine or dish name (e.g., Panadol Extra, Chicken Karahi)'
                        }
                        className="sm:col-span-5 px-3 py-2 bg-white dark:bg-[#191f20] border border-stone-200 dark:border-[#2a3738] rounded-lg text-stone-900 dark:text-stone-100"
                      />
                      <select
                        value={prodCategory}
                        onChange={(e) => setProdCategory(e.target.value)}
                        aria-label="Item category"
                        className="sm:col-span-3 px-2.5 py-2 bg-white dark:bg-[#191f20] border border-stone-200 dark:border-[#2a3738] rounded-lg text-stone-900 dark:text-stone-100"
                      >
                        {categories.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.label}
                          </option>
                        ))}
                      </select>
                      <input
                        type="text"
                        value={prodBrand}
                        onChange={(e) => setProdBrand(e.target.value)}
                        placeholder={prodListingType === 'service' ? 'Team / Specialist' : 'Brand / Kitchen'}
                        className="sm:col-span-2 px-3 py-2 bg-white dark:bg-[#191f20] border border-stone-200 dark:border-[#2a3738] rounded-lg text-stone-900 dark:text-stone-100"
                      />
                      <input
                        type="text"
                        value={prodUnit}
                        onChange={(e) => setProdUnit(e.target.value)}
                        placeholder={
                          prodListingType === 'service' ? 'Unit (1 visit)' : 'Unit (1 plate / pack)'
                        }
                        className="sm:col-span-2 px-3 py-2 bg-white dark:bg-[#191f20] border border-stone-200 dark:border-[#2a3738] rounded-lg text-stone-900 dark:text-stone-100"
                      />
                      <input
                        type="number"
                        required
                        min={50}
                        value={prodPrice}
                        onChange={(e) => setProdPrice(e.target.value)}
                        placeholder="MRP PKR"
                        className="sm:col-span-2 px-3 py-2 font-mono bg-white dark:bg-[#191f20] border border-stone-200 dark:border-[#2a3738] rounded-lg text-stone-900 dark:text-stone-100"
                      />
                      <input
                        type="number"
                        min={50}
                        value={prodDiscount}
                        onChange={(e) => setProdDiscount(e.target.value)}
                        placeholder="Deal PKR"
                        className="sm:col-span-2 px-3 py-2 font-mono bg-white dark:bg-[#191f20] border border-stone-200 dark:border-[#2a3738] rounded-lg text-stone-900 dark:text-stone-100"
                      />
                      <input
                        type="text"
                        value={prodDescription}
                        onChange={(e) => setProdDescription(e.target.value)}
                        placeholder="Short description (ingredients, dosage, specs...)"
                        className="sm:col-span-8 px-3 py-2 bg-white dark:bg-[#191f20] border border-stone-200 dark:border-[#2a3738] rounded-lg text-stone-900 dark:text-stone-100"
                      />

                      {prodListingType === 'service' && (
                        <input
                          type="text"
                          value={prodDuration}
                          onChange={(e) => setProdDuration(e.target.value)}
                          placeholder="Service duration (e.g., 45–60 min visit)"
                          className="sm:col-span-4 px-3 py-2 bg-white dark:bg-[#191f20] border border-stone-200 dark:border-[#2a3738] rounded-lg text-stone-900 dark:text-stone-100"
                        />
                      )}
                      <input
                        type="text"
                        value={prodHighlights}
                        onChange={(e) => setProdHighlights(e.target.value)}
                        placeholder="Highlights separated by commas (e.g., Freshly Cooked, 1-Year Warranty, Original)"
                        className={`${
                          prodListingType === 'service' ? 'sm:col-span-8' : 'sm:col-span-6'
                        } px-3 py-2 bg-white dark:bg-[#191f20] border border-stone-200 dark:border-[#2a3738] rounded-lg text-stone-900 dark:text-stone-100`}
                      />
                      <div
                        className={`${
                          prodListingType === 'service' ? 'sm:col-span-12' : 'sm:col-span-6'
                        } flex items-center gap-2`}
                      >
                        <input
                          type="url"
                          value={prodImage.startsWith('data:') ? '' : prodImage}
                          onChange={(e) => setProdImage(e.target.value)}
                          placeholder="Photo URL (optional)"
                          className="flex-1 min-w-0 px-3 py-2 bg-white dark:bg-[#191f20] border border-stone-200 dark:border-[#2a3738] rounded-lg text-stone-900 dark:text-stone-100"
                        />
                        <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white dark:bg-[#191f20] border border-stone-200 dark:border-[#2a3738] hover:border-[#0f766e] text-stone-700 dark:text-stone-200 font-semibold cursor-pointer whitespace-nowrap shrink-0">
                          <Upload className="w-3.5 h-3.5 text-[#0f766e] dark:text-[#5eead4]" />
                          <span>Photo</span>
                          <input
                            type="file"
                            accept="image/*"
                            onChange={handleProductPhotoUpload}
                            className="sr-only"
                          />
                        </label>
                        {prodImage && (
                          <button
                            type="button"
                            onClick={() => setProdImage('')}
                            aria-label="Clear selected photo"
                            className="p-2 rounded-lg bg-white dark:bg-[#191f20] border border-stone-200 dark:border-[#2a3738] text-stone-500 hover:text-rose-600"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>

                      <button
                        type="submit"
                        disabled={isAddingProduct}
                        className="sm:col-span-12 py-2.5 px-4 inline-flex items-center justify-center gap-1.5 font-semibold text-white bg-[#0f766e] hover:bg-[#115e59] disabled:opacity-60 rounded-lg transition-colors"
                      >
                        {isAddingProduct && (
                          <Loader2 className="w-3.5 h-3.5 animate-spin motion-reduce:animate-none" />
                        )}
                        <span>
                          {isAddingProduct
                            ? 'Publishing...'
                            : `Post ${prodListingType === 'service' ? 'Service' : 'Item'} to ${activeShop.name}`}
                        </span>
                      </button>
                    </form>

                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-sm">
                        <thead>
                          <tr className="border-b border-stone-200 dark:border-[#2a3738] text-xs text-stone-500 dark:text-stone-400">
                            <th className="py-2 font-medium">Listing</th>
                            <th className="py-2 font-medium">Category</th>
                            <th className="py-2 font-medium text-right">Price</th>
                            <th className="py-2 font-medium text-right">Actions</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-stone-100 dark:divide-[#2a3738]">
                          {filteredCatalog.map((p) => {
                            const isService = p.listingType === 'service';
                            const catLabel =
                              categories.find((c) => c.id === p.category)?.label || p.category;
                            return (
                              <tr key={p.id}>
                                <td className="py-2.5 pr-2">
                                  <button
                                    type="button"
                                    onClick={() => setOpenedSellerProduct(p)}
                                    className="flex items-center gap-2.5 min-w-0 text-left group"
                                  >
                                    <div className="w-10 h-10 rounded-lg overflow-hidden bg-stone-100 dark:bg-[#1f2829] shrink-0">
                                      <ImageWithFallback
                                        src={p.image}
                                        alt={p.name}
                                        category={p.category}
                                        className="w-full h-full object-cover"
                                      />
                                    </div>
                                    <div className="min-w-0">
                                      <p className="font-medium text-stone-900 dark:text-stone-100 group-hover:text-[#0f766e] dark:group-hover:text-[#5eead4] truncate">
                                        {p.name}{' '}
                                        <span className="text-xs text-stone-400 dark:text-stone-500 font-normal">
                                          · {p.unit}
                                          {p.serviceDuration ? ` · ${p.serviceDuration}` : ''}
                                        </span>
                                      </p>
                                      {p.sourceShopName && (
                                        <p className="text-[11px] font-medium text-[#0f766e] dark:text-[#5eead4] truncate">
                                          Added from {p.sourceShopName}
                                        </p>
                                      )}
                                    </div>
                                  </button>
                                </td>
                                <td className="py-2.5 text-xs text-stone-600 dark:text-stone-400 whitespace-nowrap">
                                  {catLabel} · {isService ? 'Service' : 'Item'}
                                </td>
                                <td className="py-2.5 text-right font-mono tabular-nums text-stone-900 dark:text-stone-100 whitespace-nowrap">
                                  PKR {(p.discountPricePkr ?? p.pricePkr).toLocaleString()}
                                </td>
                                <td className="py-2.5 text-right whitespace-nowrap">
                                  <div className="inline-flex items-center justify-end gap-1.5">
                                    <button
                                      type="button"
                                      onClick={() => onToggleStock(p.id)}
                                      className={`px-2.5 py-1 text-xs font-medium rounded-lg whitespace-nowrap ${
                                        p.inStock
                                          ? 'bg-[#e6f7f4] dark:bg-[#1f2829] text-[#0f766e] dark:text-[#5eead4]'
                                          : 'bg-stone-100 dark:bg-[#1f2829] text-stone-500 dark:text-stone-400'
                                      }`}
                                    >
                                      {p.inStock ? (isService ? 'Bookable' : 'In Stock') : 'Paused'}
                                    </button>
                                    {onRemoveProduct && (
                                      <button
                                        type="button"
                                        onClick={() => {
                                          onRemoveProduct(p.id);
                                          showToast(`Removed "${p.name}" from ${activeShop.name}.`);
                                        }}
                                        aria-label={`Remove ${p.name} from store`}
                                        title="Remove from store"
                                        className="p-1.5 rounded-lg text-stone-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition-colors"
                                      >
                                        <Trash2 className="w-3.5 h-3.5" />
                                      </button>
                                    )}
                                  </div>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </section>

                  {/* SPOTIFY-STYLE DISCOVER PRODUCTS — OPEN ANY PRODUCT TO ADD TO MY STORE */}
                  {onToggleAddToStore && (
                    <section
                      id="add-to-my-store-section"
                      className="bg-white dark:bg-[#191f20] border border-stone-200 dark:border-[#2a3738] rounded-2xl p-3 sm:p-4 space-y-3"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#0f766e] dark:text-[#5eead4]">
                            <Sparkles className="w-3.5 h-3.5" />
                            <span>Curate From Marketplace</span>
                          </div>
                          <h3 className="text-base font-semibold text-stone-900 dark:text-stone-100 mt-0.5">
                            Products Add to {activeShop.name}
                          </h3>
                          <p className="text-xs text-stone-500 dark:text-stone-400">
                            Open any medicine, dish, product or service below to view full details and add it to your store.
                          </p>
                        </div>
                      </div>

                      <div className="flex flex-col sm:flex-row gap-2">
                        <div className="relative flex-1">
                          <Search className="w-3.5 h-3.5 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                          <input
                            type="search"
                            value={discoverQuery}
                            onChange={(e) => setDiscoverQuery(e.target.value)}
                            placeholder="Search medicine, dish, electronics, or store..."
                            className="w-full pl-8 pr-3 py-2 text-xs bg-stone-50 dark:bg-[#1f2829] border border-stone-200 dark:border-[#2a3738] rounded-xl text-stone-900 dark:text-stone-100"
                          />
                        </div>
                        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
                          <button
                            type="button"
                            onClick={() => setDiscoverCat('all')}
                            className={`px-2.5 py-1.5 text-[11px] font-semibold rounded-lg whitespace-nowrap shrink-0 transition-colors ${
                              discoverCat === 'all'
                                ? 'bg-[#0f766e] text-white'
                                : 'bg-stone-100 dark:bg-[#1f2829] text-stone-600 dark:text-stone-300'
                            }`}
                          >
                            All
                          </button>
                          {categories.map((cat) => (
                            <button
                              key={cat.id}
                              type="button"
                              onClick={() => setDiscoverCat(cat.id)}
                              className={`px-2.5 py-1.5 text-[11px] font-semibold rounded-lg whitespace-nowrap shrink-0 transition-colors ${
                                discoverCat === cat.id
                                  ? 'bg-[#0f766e] text-white'
                                  : 'bg-stone-100 dark:bg-[#1f2829] text-stone-600 dark:text-stone-300'
                              }`}
                            >
                              {cat.label}
                            </button>
                          ))}
                        </div>
                      </div>

                      {(() => {
                        const q = discoverQuery.trim().toLowerCase();
                        const otherStoreItems = products
                          .filter((item) => item.shopId !== activeShop.id && item.inStock)
                          .filter((item) => discoverCat === 'all' || item.category === discoverCat)
                          .filter((item) => {
                            if (!q) return true;
                            const originShop = shops.find((s) => s.id === item.shopId);
                            return (
                              item.name.toLowerCase().includes(q) ||
                              (item.brand || '').toLowerCase().includes(q) ||
                              item.category.toLowerCase().includes(q) ||
                              (originShop?.name.toLowerCase().includes(q) ?? false)
                            );
                          })
                          .slice(0, 12);

                        if (otherStoreItems.length === 0) {
                          return (
                            <p className="text-xs text-stone-500 dark:text-stone-400 py-3">
                              No matching posted items from other stores right now.
                            </p>
                          );
                        }

                        return (
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                            {otherStoreItems.map((item) => {
                              const originShop = shops.find((s) => s.id === item.shopId);
                              const effectivePrice = item.discountPricePkr ?? item.pricePkr;
                              const isInStore = myStoreProductIds.includes(item.id);
                              return (
                                <button
                                  key={item.id}
                                  type="button"
                                  onClick={() => setOpenedSellerProduct(item)}
                                  className="flex items-center justify-between gap-2.5 p-2.5 rounded-xl border border-stone-200 dark:border-[#2a3738] hover:border-[#0f766e] bg-stone-50/70 dark:bg-[#1f2829]/60 text-left transition-colors"
                                >
                                  <div className="flex items-center gap-2.5 min-w-0">
                                    <div className="w-12 h-12 rounded-lg overflow-hidden bg-white dark:bg-[#191f20] shrink-0">
                                      <ImageWithFallback
                                        src={item.image}
                                        alt={item.name}
                                        category={item.category}
                                        className="w-full h-full object-cover"
                                      />
                                    </div>
                                    <div className="min-w-0">
                                      <p className="text-xs font-semibold text-stone-900 dark:text-stone-100 truncate">
                                        {item.name}
                                      </p>
                                      <p className="text-[11px] text-stone-500 dark:text-stone-400 truncate">
                                        {originShop?.name || item.brand} · {item.unit}
                                      </p>
                                      <p className="text-xs font-mono font-bold text-[#0f766e] dark:text-[#5eead4] mt-0.5 tabular-nums">
                                        PKR {effectivePrice.toLocaleString()}
                                      </p>
                                    </div>
                                  </div>
                                  <span
                                    className={`inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold rounded-xl whitespace-nowrap shrink-0 ${
                                      isInStore
                                        ? 'bg-[#e6f7f4] dark:bg-[#182c2a] text-[#0f766e] dark:text-[#5eead4]'
                                        : 'bg-white dark:bg-[#191f20] border border-stone-200 dark:border-[#2a3738] text-stone-700 dark:text-stone-200'
                                    }`}
                                  >
                                    {isInStore ? (
                                      <>
                                        <Check className="w-3.5 h-3.5" />
                                        <span>In Store</span>
                                      </>
                                    ) : (
                                      <>
                                        <Eye className="w-3.5 h-3.5" />
                                        <span>Open</span>
                                      </>
                                    )}
                                  </span>
                                </button>
                              );
                            })}
                          </div>
                        );
                      })()}
                    </section>
                  )}
                </div>
              )}

              {/* EARNINGS & PAYOUT WITHDRAWAL */}
              {activeTab === 'earnings' && (
                <section
                  key="merchant-tab-earnings"
                  className="bg-white dark:bg-[#191f20] border border-stone-200 dark:border-[#2a3738] rounded-2xl p-3 sm:p-4 space-y-4 text-sm"
                >
                  <div>
                    <h2 className="text-base sm:text-lg font-semibold text-stone-900 dark:text-stone-100">
                      Seller Earnings &amp; Bank / Wallet Withdrawals
                    </h2>
                    <p className="text-xs text-stone-500 dark:text-stone-400">
                      Track store settlements, commission deductions, and instant payouts to {PAYOUT_LABELS[activeShop.payoutMethod || 'jazzcash']}
                    </p>
                  </div>

                  <div className="divide-y divide-stone-100 dark:divide-[#2a3738] text-xs">
                    <div className="py-2.5 flex justify-between">
                      <span className="text-stone-600 dark:text-stone-400">Gross Store Volume</span>
                      <span className="font-mono tabular-nums font-semibold text-stone-900 dark:text-stone-100">
                        PKR {grossSalesPkr.toLocaleString()}
                      </span>
                    </div>
                    <div className="py-2.5 flex justify-between">
                      <span className="text-stone-600 dark:text-stone-400">
                        Platform Commission ({Math.round(activeShop.commissionRate * 100)}%)
                      </span>
                      <span className="font-mono tabular-nums text-stone-900 dark:text-stone-100">
                        -PKR {commissionOwedPkr.toLocaleString()}
                      </span>
                    </div>
                    <div className="py-2.5 flex justify-between">
                      <span className="text-stone-600 dark:text-stone-400">Already Withdrawn</span>
                      <span className="font-mono tabular-nums text-stone-700 dark:text-stone-300">
                        PKR {alreadyWithdrawnPkr.toLocaleString()}
                      </span>
                    </div>
                    <div className="py-2.5 flex justify-between font-semibold text-sm">
                      <span className="text-stone-900 dark:text-stone-100">Available for Payout</span>
                      <span className="font-mono tabular-nums text-[#0f766e] dark:text-[#5eead4]">
                        PKR {availablePayoutPkr.toLocaleString()}
                      </span>
                    </div>
                  </div>

                  {/* Withdraw Seller Earnings Form */}
                  <div className="p-3.5 rounded-xl bg-stone-50 dark:bg-[#1f2829]/70 border border-stone-200 dark:border-[#2a3738] space-y-2.5 text-xs">
                    <div className="flex items-center justify-between">
                      <p className="font-semibold text-stone-900 dark:text-stone-100 flex items-center gap-1.5">
                        <Landmark className="w-4 h-4 text-[#0f766e] dark:text-[#5eead4]" />
                        <span>Withdraw Store Earnings</span>
                      </p>
                      <span className="text-stone-500 dark:text-stone-400">Instant Raast / Mobile Settlement</span>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                      <input
                        type="number"
                        min={100}
                        max={Math.max(100, availablePayoutPkr)}
                        value={payoutWithdrawAmount}
                        onChange={(e) => setPayoutWithdrawAmount(e.target.value)}
                        placeholder="Amount PKR"
                        aria-label="Seller payout amount in PKR"
                        className="sm:col-span-3 px-3 py-2 bg-white dark:bg-[#191f20] border border-stone-200 dark:border-[#2a3738] rounded-xl font-mono text-stone-900 dark:text-stone-100"
                      />
                      <select
                        value={payoutWithdrawMethod}
                        onChange={(e) =>
                          setPayoutWithdrawMethod(
                            e.target.value as 'jazzcash' | 'easypaisa' | 'bank_transfer'
                          )
                        }
                        aria-label="Seller payout method"
                        className="sm:col-span-3 px-3 py-2 bg-white dark:bg-[#191f20] border border-stone-200 dark:border-[#2a3738] rounded-xl text-stone-900 dark:text-stone-100"
                      >
                        <option value="jazzcash">JazzCash</option>
                        <option value="easypaisa">Easypaisa</option>
                        <option value="bank_transfer">Bank Raast IBAN</option>
                      </select>
                      <input
                        type="text"
                        value={payoutWithdrawDest}
                        onChange={(e) => setPayoutWithdrawDest(e.target.value)}
                        placeholder="Account # or IBAN"
                        aria-label="Seller payout destination account"
                        className="sm:col-span-4 px-3 py-2 bg-white dark:bg-[#191f20] border border-stone-200 dark:border-[#2a3738] rounded-xl text-stone-900 dark:text-stone-100"
                      />
                      <button
                        type="button"
                        disabled={isWithdrawingPayout || availablePayoutPkr < 100}
                        onClick={() => {
                          const amt = Number(payoutWithdrawAmount);
                          const dest = payoutWithdrawDest.trim();
                          if (!amt || amt < 100 || amt > availablePayoutPkr) {
                            showToast(
                              `Enter a payout amount between PKR 100 and PKR ${availablePayoutPkr.toLocaleString()}.`
                            );
                            return;
                          }
                          if (!dest) {
                            showToast('Please enter a valid payout destination account.');
                            return;
                          }
                          setIsWithdrawingPayout(true);
                          setTimeout(() => {
                            onWithdrawSellerEarnings?.(activeShop, amt, payoutWithdrawMethod, dest);
                            setIsWithdrawingPayout(false);
                            showToast(
                              `PKR ${amt.toLocaleString()} settled via ${PAYOUT_LABELS[payoutWithdrawMethod]} to ${dest}.`
                            );
                          }, 260);
                        }}
                        className="sm:col-span-2 py-2 px-3 inline-flex items-center justify-center gap-1.5 font-semibold text-white bg-[#0f766e] hover:bg-[#115e59] disabled:opacity-60 rounded-xl whitespace-nowrap"
                      >
                        {isWithdrawingPayout && (
                          <Loader2 className="w-3.5 h-3.5 animate-spin motion-reduce:animate-none" />
                        )}
                        <span>{isWithdrawingPayout ? 'Sending...' : 'Withdraw'}</span>
                      </button>
                    </div>
                  </div>

                  {/* Payout Ledger History */}
                  <div className="space-y-2 pt-2 border-t border-stone-200 dark:border-[#2a3738]">
                    <p className="text-xs font-semibold text-stone-900 dark:text-stone-100">
                      Seller Payout History ({shopPayoutHistory.length})
                    </p>
                    {shopPayoutHistory.length === 0 ? (
                      <p className="text-xs text-stone-500 dark:text-stone-400">
                        No completed payouts yet for {activeShop.name}.
                      </p>
                    ) : (
                      <div className="divide-y divide-stone-100 dark:divide-[#2a3738] text-xs">
                        {shopPayoutHistory.map((p) => (
                          <div key={p.id} className="py-2.5 flex items-center justify-between gap-3">
                            <div>
                              <p className="font-semibold text-stone-900 dark:text-stone-100">
                                {PAYOUT_LABELS[p.method]} · {p.destination}
                              </p>
                              <p className="text-stone-500 dark:text-stone-400">
                                {p.id} · Ref {p.referenceId} · {p.createdAt}
                              </p>
                            </div>
                            <div className="text-right">
                              <p className="font-mono font-bold text-[#0f766e] dark:text-[#5eead4] tabular-nums">
                                PKR {p.amountPkr.toLocaleString()}
                              </p>
                              <p className="capitalize text-stone-500">{p.status}</p>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </section>
              )}

              {/* DISTINCT TIKTOK-STYLE SELLER SHOWCASE ACCOUNT TAB */}
              {activeTab === 'account' && (
                <div key="merchant-tab-account" className="space-y-3">
                  {/* Seller Showcase Header */}
                  <section className="bg-white dark:bg-[#191f20] border border-stone-200 dark:border-[#2a3738] rounded-2xl p-4 sm:p-5 space-y-4 text-sm">
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                      <div className="flex items-start gap-3.5 min-w-0">
                        <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl bg-[#e6f7f4] dark:bg-[#1f2829] border-2 border-[#b5e9df] dark:border-[#2a3738] flex items-center justify-center text-xl font-bold text-[#0f766e] dark:text-[#5eead4] shrink-0">
                          {activeShop.name
                            .split(' ')
                            .map((w) => w[0])
                            .join('')
                            .slice(0, 2)
                            .toUpperCase()}
                        </div>
                        <div className="min-w-0 space-y-1">
                          <div className="flex flex-wrap items-center gap-1.5 text-xs font-semibold text-[#0f766e] dark:text-[#5eead4]">
                            <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                            <span>
                              {activeShop.cnicVerified ? 'CNIC & Store Verified' : 'Verification Pending'}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span>{PLAN_DETAILS[activeShop.plan].label}</span>
                            <span aria-hidden="true">·</span>
                            <span>{activeShop.isOpen ? 'Store Live' : 'Store Paused'}</span>
                          </div>
                          <h2 className="text-lg sm:text-xl font-bold text-stone-900 dark:text-stone-100 truncate">
                            {activeShop.ownerName || 'Verified Merchant'} · {activeShop.name}
                          </h2>
                          <p className="text-xs font-mono text-stone-500 dark:text-stone-400 truncate">
                            {activeShop.zone} · {activeShop.phone || '+92 300 1234567'} ·{' '}
                            {OFFERING_LABELS[activeShop.offeringType || 'both']}
                          </p>
                          <p className="text-xs text-stone-700 dark:text-stone-300 line-clamp-2">
                            {activeShop.tagline ||
                              'Trusted Karachi store & service team fulfilling instant local orders'}
                          </p>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => onToggleShopOpen(activeShop.id)}
                          className={`px-3 py-2 min-h-[38px] text-xs font-semibold rounded-xl border whitespace-nowrap ${
                            activeShop.isOpen
                              ? 'bg-[#e6f7f4] dark:bg-[#1f2829] border-[#b5e9df] dark:border-[#2a3738] text-[#115e59] dark:text-[#5eead4]'
                              : 'bg-amber-50 dark:bg-amber-950/30 border-amber-300 dark:border-amber-800 text-amber-800 dark:text-amber-300'
                          }`}
                        >
                          {activeShop.isOpen ? 'Store Online' : 'Store Paused'}
                        </button>
                        <button
                          type="button"
                          onClick={() => selectMerchantTab('earnings')}
                          className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[38px] text-xs font-semibold bg-stone-50 dark:bg-[#1f2829] border border-stone-200 dark:border-[#2a3738] hover:border-[#0f766e] text-stone-800 dark:text-stone-200 rounded-xl whitespace-nowrap"
                        >
                          <Landmark className="w-3.5 h-3.5 text-[#0f766e] dark:text-[#5eead4]" />
                          <span>Payout PKR {availablePayoutPkr.toLocaleString()}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setSellerSettingsOpen(true)}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[38px] text-xs font-semibold bg-[#0f766e] hover:bg-[#115e59] text-white rounded-xl whitespace-nowrap"
                        >
                          <Settings className="w-3.5 h-3.5" />
                          <span>Store Settings</span>
                        </button>
                      </div>
                    </div>

                    {/* TikTok-Style Seller Stats */}
                    <div className="grid grid-cols-3 gap-2.5 pt-3 border-t border-stone-100 dark:border-[#2a3738] text-center">
                      <button
                        type="button"
                        onClick={() => setSellerShowcaseTab('shop_products')}
                        className="py-2.5 px-3 rounded-xl bg-stone-50 dark:bg-[#1f2829]/80 hover:border-[#0f766e] border border-stone-200 dark:border-[#2a3738]"
                      >
                        <p className="font-mono font-bold text-base sm:text-lg text-stone-900 dark:text-stone-100 tabular-nums">
                          {shopProducts.length}
                        </p>
                        <p className="text-[11px] text-stone-500 dark:text-stone-400">
                          Catalog Listings
                        </p>
                      </button>
                      <button
                        type="button"
                        onClick={() => setSellerShowcaseTab('saved_quotes')}
                        className="py-2.5 px-3 rounded-xl bg-stone-50 dark:bg-[#1f2829]/80 hover:border-[#0f766e] border border-stone-200 dark:border-[#2a3738]"
                      >
                        <p className="font-mono font-bold text-base sm:text-lg text-[#0f766e] dark:text-[#5eead4] tabular-nums">
                          {activeShop.fulfilledCount ?? shopOrders.length}
                        </p>
                        <p className="text-[11px] text-stone-500 dark:text-stone-400">
                          Fulfilled Orders
                        </p>
                      </button>
                      <button
                        type="button"
                        onClick={() => setSellerShowcaseTab('likes_reviews')}
                        className="py-2.5 px-3 rounded-xl bg-stone-50 dark:bg-[#1f2829]/80 hover:border-[#0f766e] border border-stone-200 dark:border-[#2a3738]"
                      >
                        <p className="font-mono font-bold text-base sm:text-lg text-stone-900 dark:text-stone-100 tabular-nums">
                          {activeShop.rating}★ ({activeShop.reviewCount})
                        </p>
                        <p className="text-[11px] text-stone-500 dark:text-stone-400">
                          Store Likes &amp; Reviews
                        </p>
                      </button>
                    </div>
                  </section>

                  {/* 5 TikTok-Style Seller Showcase Tabs */}
                  <section className="bg-white dark:bg-[#191f20] border border-stone-200 dark:border-[#2a3738] rounded-2xl p-3 sm:p-4 space-y-3.5">
                    <div className="flex items-center gap-1.5 overflow-x-auto pb-1 border-b border-stone-200 dark:border-[#2a3738]">
                      {(
                        [
                          {
                            id: 'shop_products',
                            label: 'Shop Products',
                            count: shopProducts.filter((p) => p.inStock).length,
                            icon: Package,
                          },
                          {
                            id: 'services',
                            label: 'Services & Highlights',
                            count: serviceCount || shopProducts.filter((p) => p.isDeal).length,
                            icon: Wrench,
                          },
                          {
                            id: 'private',
                            label: 'Private',
                            count: shopProducts.filter((p) => !p.inStock).length,
                            icon: Lock,
                          },
                          {
                            id: 'saved_quotes',
                            label: 'Saved & Quotes',
                            count: openCustomRequests.length,
                            icon: Bookmark,
                          },
                          {
                            id: 'likes_reviews',
                            label: 'Likes & Reviews',
                            count: activeShop.reviewCount,
                            icon: Heart,
                          },
                        ] as const
                      ).map((t) => {
                        const Icon = t.icon;
                        const active = sellerShowcaseTab === t.id;
                        return (
                          <button
                            key={t.id}
                            type="button"
                            onClick={() => setSellerShowcaseTab(t.id)}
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

                    {sellerShowcaseTab === 'shop_products' && (
                      <div className="space-y-3.5 text-xs">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <p className="font-semibold text-sm text-stone-900 dark:text-stone-100">
                              Live Storefront Catalog ({inStockShopProducts.length})
                            </p>
                            <p className="text-[11px] text-stone-500 dark:text-stone-400">
                              Per-listing performance across Impressions, Views, and Orders
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => selectMerchantTab('products')}
                            className="inline-flex items-center gap-1 px-3 py-1.5 bg-[#0f766e] hover:bg-[#115e59] text-white font-semibold rounded-lg whitespace-nowrap"
                          >
                            <Plus className="w-3.5 h-3.5" />
                            <span>Add Product / Service</span>
                          </button>
                        </div>

                        {/* Catalog Analytics Summary */}
                        <div className="grid grid-cols-3 gap-2.5 items-stretch">
                          <div className="p-2.5 sm:p-3 rounded-xl bg-stone-50 dark:bg-[#1f2829]/70 border border-stone-200 dark:border-[#2a3738] flex flex-col sm:flex-row items-center justify-center sm:justify-start text-center sm:text-left gap-1.5 sm:gap-2.5">
                            <div className="w-8 h-8 rounded-lg bg-[#e6f7f4] dark:bg-[#2a3738] text-[#0f766e] dark:text-[#5eead4] flex items-center justify-center shrink-0">
                              <BarChart3 className="w-4 h-4" />
                            </div>
                            <div className="min-w-0">
                              <p className="text-[11px] font-medium text-stone-500 dark:text-stone-400 whitespace-nowrap">
                                Impressions
                              </p>
                              <p className="font-mono font-bold text-sm text-stone-900 dark:text-stone-100 tabular-nums">
                                {sellerAnalyticsSummary.totalImpressions.toLocaleString()}
                              </p>
                            </div>
                          </div>
                          <div className="p-2.5 sm:p-3 rounded-xl bg-stone-50 dark:bg-[#1f2829]/70 border border-stone-200 dark:border-[#2a3738] flex flex-col sm:flex-row items-center justify-center sm:justify-start text-center sm:text-left gap-1.5 sm:gap-2.5">
                            <div className="w-8 h-8 rounded-lg bg-[#e6f7f4] dark:bg-[#2a3738] text-[#0f766e] dark:text-[#5eead4] flex items-center justify-center shrink-0">
                              <Eye className="w-4 h-4" />
                            </div>
                            <div className="min-w-0">
                              <p className="text-[11px] font-medium text-stone-500 dark:text-stone-400 whitespace-nowrap">
                                Views
                              </p>
                              <p className="font-mono font-bold text-sm text-stone-900 dark:text-stone-100 tabular-nums">
                                {sellerAnalyticsSummary.totalViews.toLocaleString()}
                              </p>
                            </div>
                          </div>
                          <div className="p-2.5 sm:p-3 rounded-xl bg-stone-50 dark:bg-[#1f2829]/70 border border-stone-200 dark:border-[#2a3738] flex flex-col sm:flex-row items-center justify-center sm:justify-start text-center sm:text-left gap-1.5 sm:gap-2.5">
                            <div className="w-8 h-8 rounded-lg bg-[#e6f7f4] dark:bg-[#2a3738] text-[#0f766e] dark:text-[#5eead4] flex items-center justify-center shrink-0">
                              <ShoppingBag className="w-4 h-4" />
                            </div>
                            <div className="min-w-0">
                              <p className="text-[11px] font-medium text-stone-500 dark:text-stone-400 whitespace-nowrap">
                                Orders
                              </p>
                              <p className="font-mono font-bold text-sm text-[#0f766e] dark:text-[#5eead4] tabular-nums">
                                {sellerAnalyticsSummary.totalOrders.toLocaleString()}
                              </p>
                            </div>
                          </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                          {inStockShopProducts.map((p) => {
                            const analytics = getSellerProductAnalytics(p);
                            const activePrice = p.discountPricePkr ?? p.pricePkr;
                            return (
                              <article
                                key={p.id}
                                className="rounded-xl border border-stone-200 dark:border-[#2a3738] bg-stone-50/80 dark:bg-[#1f2829]/50 overflow-hidden flex flex-col justify-between hover:border-[#0f766e]/60 transition-colors"
                              >
                                <div>
                                  <div className="relative aspect-[4/3] bg-stone-200 dark:bg-[#111718]">
                                    <ImageWithFallback
                                      src={p.image}
                                      alt={p.name}
                                      category={p.category}
                                      className="w-full h-full object-cover"
                                    />
                                    <span className="absolute bottom-2 left-2 px-2 py-0.5 rounded-md text-[10px] font-semibold bg-black/65 text-white backdrop-blur-xs">
                                      {p.listingType === 'service' ? 'Service' : 'Product'}
                                    </span>
                                    {p.isDeal && (
                                      <span className="absolute top-2 right-2 px-2 py-0.5 rounded-md text-[10px] font-semibold bg-[#0f766e] text-white">
                                        Deal
                                      </span>
                                    )}
                                  </div>
                                  <div className="p-3 space-y-2">
                                    <div className="space-y-1">
                                      <p className="font-semibold text-stone-900 dark:text-stone-100 line-clamp-2">
                                        {p.name}
                                      </p>
                                      <div className="flex items-center justify-between gap-2 text-[11px] text-stone-500 dark:text-stone-400">
                                        <span className="truncate">
                                          {p.listingType === 'service'
                                            ? p.serviceDuration || 'Home Service Visit'
                                            : p.unit}
                                        </span>
                                        <span className="inline-flex items-center gap-0.5 font-mono font-semibold text-amber-600 dark:text-amber-400 shrink-0 tabular-nums">
                                          <Star className="w-3 h-3 fill-current" />
                                          {(p.rating ?? 4.8).toFixed(1)}
                                        </span>
                                      </div>
                                    </div>

                                    {/* Per-Listing Analytics Strip */}
                                    <div className="grid grid-cols-3 divide-x divide-stone-200/80 dark:divide-[#2a3738] rounded-lg bg-white dark:bg-[#191f20] border border-stone-200/80 dark:border-[#2a3738] text-center">
                                      <div className="py-1.5 px-1 flex flex-col items-center justify-center">
                                        <p className="text-[10px] text-stone-500 dark:text-stone-400 whitespace-nowrap">
                                          Impressions
                                        </p>
                                        <p className="font-mono text-xs font-semibold text-stone-900 dark:text-stone-100 tabular-nums">
                                          {analytics.impressions.toLocaleString()}
                                        </p>
                                      </div>
                                      <div className="py-1.5 px-1 flex flex-col items-center justify-center">
                                        <p className="text-[10px] text-stone-500 dark:text-stone-400 whitespace-nowrap">
                                          Views
                                        </p>
                                        <p className="font-mono text-xs font-semibold text-stone-900 dark:text-stone-100 tabular-nums">
                                          {analytics.views.toLocaleString()}
                                        </p>
                                      </div>
                                      <div className="py-1.5 px-1 flex flex-col items-center justify-center">
                                        <p className="text-[10px] text-stone-500 dark:text-stone-400 whitespace-nowrap">
                                          Orders
                                        </p>
                                        <p className="font-mono text-xs font-semibold text-[#0f766e] dark:text-[#5eead4] tabular-nums">
                                          {analytics.ordersCount.toLocaleString()}
                                        </p>
                                      </div>
                                    </div>
                                  </div>
                                </div>

                                <div className="px-3 pb-3 pt-2 border-t border-stone-200/80 dark:border-[#2a3738] flex items-center justify-between gap-2">
                                  <div className="min-w-0">
                                    <span className="font-mono font-bold text-xs text-[#0f766e] dark:text-[#5eead4] tabular-nums block">
                                      PKR {activePrice.toLocaleString()}
                                    </span>
                                    {p.discountPricePkr && p.discountPricePkr < p.pricePkr && (
                                      <span className="font-mono text-[10px] text-stone-400 line-through tabular-nums block">
                                        PKR {p.pricePkr.toLocaleString()}
                                      </span>
                                    )}
                                  </div>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      onToggleStock(p.id);
                                      showToast(`${p.name} moved to Private paused items.`);
                                    }}
                                    className="px-2.5 py-1.5 text-[11px] font-medium bg-white dark:bg-[#191f20] border border-stone-200 dark:border-[#2a3738] rounded-lg hover:border-[#0f766e] whitespace-nowrap shrink-0"
                                  >
                                    Pause Listing
                                  </button>
                                </div>
                              </article>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {sellerShowcaseTab === 'services' && (
                      <div className="space-y-3 text-xs">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <p className="font-semibold text-stone-900 dark:text-stone-100">
                            Services &amp; Featured Deals
                          </p>
                          <button
                            type="button"
                            onClick={() => {
                              setProdListingType('service');
                              selectMerchantTab('products');
                            }}
                            className="inline-flex items-center gap-1 px-3 py-1.5 bg-[#0f766e] text-white font-semibold rounded-lg"
                          >
                            <Plus className="w-3.5 h-3.5" />
                            <span>Publish Service</span>
                          </button>
                        </div>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                          {shopProducts
                            .filter((p) => p.listingType === 'service' || p.isDeal)
                            .map((p) => (
                              <div
                                key={p.id}
                                className="p-3 rounded-xl border border-stone-200 dark:border-[#2a3738] bg-stone-50 dark:bg-[#1f2829]/60 flex items-center justify-between gap-3"
                              >
                                <div className="min-w-0">
                                  <p className="font-semibold text-stone-900 dark:text-stone-100 truncate">
                                    {p.name}
                                  </p>
                                  <p className="text-[11px] text-stone-500 dark:text-stone-400">
                                    {p.serviceDuration || p.unit} · {p.rating}★
                                  </p>
                                </div>
                                <span className="font-mono font-bold text-[#0f766e] dark:text-[#5eead4] tabular-nums shrink-0">
                                  PKR {p.pricePkr.toLocaleString()}
                                </span>
                              </div>
                            ))}
                          {shopProducts.filter((p) => p.listingType === 'service' || p.isDeal)
                            .length === 0 && (
                            <p className="text-stone-500 dark:text-stone-400">
                              No active service packages or featured deals listed yet.
                            </p>
                          )}
                        </div>
                      </div>
                    )}

                    {sellerShowcaseTab === 'private' && (
                      <div className="space-y-4 text-xs">
                        <div className="space-y-2">
                          <p className="font-semibold text-stone-900 dark:text-stone-100 flex items-center gap-1.5">
                            <Lock className="w-3.5 h-3.5 text-[#0f766e] dark:text-[#5eead4]" />
                            <span>
                              Private Paused / Out-of-Stock Listings (
                              {shopProducts.filter((p) => !p.inStock).length})
                            </span>
                          </p>
                          {shopProducts.filter((p) => !p.inStock).length === 0 ? (
                            <p className="text-stone-500 dark:text-stone-400">
                              All catalog items are currently live and visible to buyers.
                            </p>
                          ) : (
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                              {shopProducts
                                .filter((p) => !p.inStock)
                                .map((p) => (
                                  <div
                                    key={p.id}
                                    className="p-3 rounded-xl border border-stone-200 dark:border-[#2a3738] bg-stone-50 dark:bg-[#1f2829]/60 flex items-center justify-between gap-2"
                                  >
                                    <div>
                                      <p className="font-semibold text-stone-900 dark:text-stone-100">
                                        {p.name}
                                      </p>
                                      <p className="font-mono text-[11px] text-stone-500">
                                        PKR {p.pricePkr.toLocaleString()}
                                      </p>
                                    </div>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        onToggleStock(p.id);
                                        showToast(`${p.name} restored to public storefront.`);
                                      }}
                                      className="px-3 py-1.5 font-semibold bg-[#0f766e] text-white rounded-lg"
                                    >
                                      Publish Live
                                    </button>
                                  </div>
                                ))}
                            </div>
                          )}
                        </div>

                        <div className="p-3 rounded-xl bg-stone-50 dark:bg-[#1f2829]/70 border border-stone-200 dark:border-[#2a3738] space-y-2">
                          <p className="font-semibold text-stone-900 dark:text-stone-100">
                            Private Seller KYC, Commission &amp; Settlement Details
                          </p>
                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                            <div>
                              <span className="text-stone-500 dark:text-stone-400 block">
                                NTN / CNIC Reference
                              </span>
                              <span className="font-mono font-semibold text-stone-900 dark:text-stone-100">
                                {activeShop.businessNtn || 'CNIC-42101-Verified'}
                              </span>
                            </div>
                            <div>
                              <span className="text-stone-500 dark:text-stone-400 block">
                                Commission Tier
                              </span>
                              <span className="font-mono font-semibold text-stone-900 dark:text-stone-100">
                                {Math.round(activeShop.commissionRate * 100)}% ·{' '}
                                {PLAN_DETAILS[activeShop.plan].label}
                              </span>
                            </div>
                            <div>
                              <span className="text-stone-500 dark:text-stone-400 block">
                                Linked Payout Channel
                              </span>
                              <span className="font-semibold text-[#0f766e] dark:text-[#5eead4]">
                                {PAYOUT_LABELS[activeShop.payoutMethod || 'jazzcash']} (
                                {activeShop.payoutAccount || 'Verified'})
                              </span>
                            </div>
                          </div>
                        </div>
                      </div>
                    )}

                    {sellerShowcaseTab === 'saved_quotes' && (
                      <div className="space-y-3 text-xs">
                        <div className="flex items-center justify-between">
                          <p className="font-semibold text-stone-900 dark:text-stone-100">
                            Saved Open Custom Quote Requests ({openCustomRequests.length})
                          </p>
                          <button
                            type="button"
                            onClick={() => selectMerchantTab('orders')}
                            className="text-[#0f766e] dark:text-[#5eead4] font-semibold hover:underline"
                          >
                            Manage Orders &amp; Quotes →
                          </button>
                        </div>
                        {openCustomRequests.length === 0 ? (
                          <p className="text-stone-500 dark:text-stone-400">
                            No open custom requests waiting for a quote right now.
                          </p>
                        ) : (
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                            {openCustomRequests.map((req) => (
                              <div
                                key={req.id}
                                className="p-3 rounded-xl border border-stone-200 dark:border-[#2a3738] bg-stone-50 dark:bg-[#1f2829]/60 space-y-1.5"
                              >
                                <div className="flex items-center justify-between gap-2">
                                  <span className="font-semibold text-stone-900 dark:text-stone-100">
                                    #{req.id} · Custom Request
                                  </span>
                                  <span className="font-mono text-[#0f766e] dark:text-[#5eead4]">
                                    Budget PKR {req.budgetCapPkr?.toLocaleString() || 'Open'}
                                  </span>
                                </div>
                                <p className="text-stone-600 dark:text-stone-300 line-clamp-2">
                                  {req.anythingPrompt}
                                </p>
                                <button
                                  type="button"
                                  onClick={() => selectMerchantTab('orders')}
                                  className="px-3 py-1.5 bg-[#0f766e] text-white font-semibold rounded-lg"
                                >
                                  Send Quote
                                </button>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    )}

                    {sellerShowcaseTab === 'likes_reviews' && (
                      <div className="space-y-3 text-xs">
                        <div className="p-3.5 rounded-xl bg-[#e6f7f4]/70 dark:bg-[#1f2829]/60 border border-[#b5e9df] dark:border-[#2a3738] flex flex-wrap items-center justify-between gap-3">
                          <div>
                            <p className="font-semibold text-stone-900 dark:text-stone-100">
                              Storefront Reputation &amp; Buyer Likes
                            </p>
                            <p className="text-[11px] text-stone-600 dark:text-stone-300">
                              Response Rate {activeShop.responseRatePct ?? 98}% · Verified Karachi
                              Seller
                            </p>
                          </div>
                          <div className="flex items-center gap-1.5 text-lg font-mono font-bold text-[#0f766e] dark:text-[#5eead4]">
                            <Star className="w-5 h-5 fill-amber-400 text-amber-400" />
                            <span>{activeShop.rating}</span>
                            <span className="text-xs font-normal text-stone-600 dark:text-stone-300">
                              ({activeShop.reviewCount} reviews)
                            </span>
                          </div>
                        </div>

                        <div className="divide-y divide-stone-100 dark:divide-[#2a3738]">
                          {shopOrders
                            .filter((o) => Boolean(o.rating || o.reviewComment))
                            .slice(0, 6)
                            .map((o) => (
                              <div key={o.id} className="py-2.5 flex items-center justify-between gap-3">
                                <div className="min-w-0">
                                  <p className="font-semibold text-stone-900 dark:text-stone-100">
                                    Order #{o.id} · {o.customerAddress}
                                  </p>
                                  <p className="text-[11px] text-stone-500 dark:text-stone-400 truncate">
                                    {o.reviewComment || 'Fast packaging and accurate local delivery'}
                                  </p>
                                </div>
                                <span className="inline-flex items-center gap-1 font-mono font-bold text-amber-500 shrink-0">
                                  <Star className="w-3.5 h-3.5 fill-current" />
                                  {o.rating || 5}
                                </span>
                              </div>
                            ))}
                          {shopOrders.filter((o) => Boolean(o.rating || o.reviewComment)).length === 0 && (
                            <p className="py-2 text-stone-500 dark:text-stone-400">
                              Recent buyer reviews for {activeShop.name} will display here as orders
                              are rated.
                            </p>
                          )}
                        </div>
                      </div>
                    )}
                  </section>
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {/* Seller Store Settings Modal (triggered by Header Settings or Store Settings button) */}
      {sellerSettingsOpen && activeShop && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Seller storefront settings"
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5"
        >
          <div className="w-full max-w-2xl max-h-[90vh] overflow-y-auto bg-white dark:bg-[#191f20] border border-stone-200 dark:border-[#2a3738] rounded-2xl p-4 sm:p-5 space-y-4">
            <div className="flex items-center justify-between gap-3 pb-3 border-b border-stone-200 dark:border-[#2a3738]">
              <div>
                <p className="text-[11px] font-semibold text-[#0f766e] dark:text-[#5eead4]">
                  Seller Settings &amp; Store Rules
                </p>
                <h2 className="text-base sm:text-lg font-semibold text-stone-900 dark:text-stone-100">
                  {activeShop.name} · {activeShop.ownerName || 'Merchant'}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setSellerSettingsOpen(false)}
                aria-label="Close seller settings"
                className="p-2 rounded-xl bg-stone-50 dark:bg-[#1f2829] border border-stone-200 dark:border-[#2a3738] text-stone-600 dark:text-stone-300"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl bg-stone-50 dark:bg-[#1f2829]/70 border border-stone-200 dark:border-[#2a3738] text-xs">
              <div>
                <p className="font-semibold text-stone-900 dark:text-stone-100">
                  Store Availability &amp; Payouts
                </p>
                <p className="text-[11px] text-stone-500 dark:text-stone-400">
                  Available Payout: PKR {availablePayoutPkr.toLocaleString()}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => onToggleShopOpen(activeShop.id)}
                  className={`px-3 py-1.5 font-semibold rounded-lg border ${
                    activeShop.isOpen
                      ? 'bg-[#e6f7f4] dark:bg-[#1f2829] border-[#b5e9df] text-[#115e59] dark:text-[#5eead4]'
                      : 'bg-amber-50 border-amber-300 text-amber-800'
                  }`}
                >
                  {activeShop.isOpen ? 'Store Online' : 'Store Paused'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSellerSettingsOpen(false);
                    selectMerchantTab('earnings');
                  }}
                  className="px-3 py-1.5 font-semibold bg-[#0f766e] text-white rounded-lg"
                >
                  Withdraw Earnings
                </button>
              </div>
            </div>

            <form onSubmit={handleSaveShopSettings} className="space-y-3 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <label className="space-y-1">
                  <span className="text-stone-500 dark:text-stone-400 block">
                    Owner / Seller Name
                  </span>
                  <input
                    type="text"
                    value={editOwnerName}
                    onChange={(e) => setEditOwnerName(e.target.value)}
                    className="w-full px-3 py-2 bg-stone-50 dark:bg-[#1f2829] border border-stone-200 dark:border-[#2a3738] rounded-xl text-stone-900 dark:text-stone-100"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-stone-500 dark:text-stone-400 block">Offering Type</span>
                  <select
                    value={editOffering}
                    onChange={(e) =>
                      setEditOffering(e.target.value as 'products' | 'services' | 'both')
                    }
                    className="w-full px-3 py-2 bg-stone-50 dark:bg-[#1f2829] border border-stone-200 dark:border-[#2a3738] rounded-xl text-stone-900 dark:text-stone-100"
                  >
                    <option value="products">Products Only</option>
                    <option value="services">Services Only</option>
                    <option value="both">Products &amp; Services</option>
                  </select>
                </label>
              </div>

              <label className="space-y-1 block">
                <span className="text-stone-500 dark:text-stone-400 block">
                  Storefront Bio / Tagline
                </span>
                <input
                  type="text"
                  value={editTagline}
                  onChange={(e) => setEditTagline(e.target.value)}
                  placeholder="What does your shop or service team specialize in?"
                  className="w-full px-3 py-2 bg-stone-50 dark:bg-[#1f2829] border border-stone-200 dark:border-[#2a3738] rounded-xl text-stone-900 dark:text-stone-100"
                />
              </label>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <label className="space-y-1">
                  <span className="text-stone-500 dark:text-stone-400 block">
                    Street / Market Address
                  </span>
                  <input
                    type="text"
                    value={editAddress}
                    onChange={(e) => setEditAddress(e.target.value)}
                    className="w-full px-3 py-2 bg-stone-50 dark:bg-[#1f2829] border border-stone-200 dark:border-[#2a3738] rounded-xl text-stone-900 dark:text-stone-100"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-stone-500 dark:text-stone-400 block">
                    Seller Contact Phone
                  </span>
                  <input
                    type="text"
                    value={editPhone}
                    onChange={(e) => setEditPhone(e.target.value)}
                    className="w-full px-3 py-2 bg-stone-50 dark:bg-[#1f2829] border border-stone-200 dark:border-[#2a3738] rounded-xl text-stone-900 dark:text-stone-100"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-stone-500 dark:text-stone-400 block">
                    NTN / CNIC Reference
                  </span>
                  <input
                    type="text"
                    value={editNtn}
                    onChange={(e) => setEditNtn(e.target.value)}
                    className="w-full px-3 py-2 bg-stone-50 dark:bg-[#1f2829] border border-stone-200 dark:border-[#2a3738] rounded-xl text-stone-900 dark:text-stone-100"
                  />
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <label className="space-y-1">
                  <span className="text-stone-500 dark:text-stone-400 block">Opening Hours</span>
                  <input
                    type="text"
                    value={editHours}
                    onChange={(e) => setEditHours(e.target.value)}
                    className="w-full px-3 py-2 bg-stone-50 dark:bg-[#1f2829] border border-stone-200 dark:border-[#2a3738] rounded-xl text-stone-900 dark:text-stone-100"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-stone-500 dark:text-stone-400 block">
                    Delivery Fee (PKR)
                  </span>
                  <input
                    type="number"
                    min={0}
                    value={editDeliveryFee}
                    onChange={(e) => setEditDeliveryFee(e.target.value)}
                    className="w-full px-3 py-2 font-mono bg-stone-50 dark:bg-[#1f2829] border border-stone-200 dark:border-[#2a3738] rounded-xl text-stone-900 dark:text-stone-100"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-stone-500 dark:text-stone-400 block">Min Order (PKR)</span>
                  <input
                    type="number"
                    min={0}
                    value={editMinOrder}
                    onChange={(e) => setEditMinOrder(e.target.value)}
                    className="w-full px-3 py-2 font-mono bg-stone-50 dark:bg-[#1f2829] border border-stone-200 dark:border-[#2a3738] rounded-xl text-stone-900 dark:text-stone-100"
                  />
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <label className="space-y-1">
                  <span className="text-stone-500 dark:text-stone-400 block">
                    Primary Payout Channel
                  </span>
                  <select
                    value={editPayoutMethod}
                    onChange={(e) =>
                      setEditPayoutMethod(
                        e.target.value as 'jazzcash' | 'easypaisa' | 'bank_transfer'
                      )
                    }
                    className="w-full px-3 py-2 bg-stone-50 dark:bg-[#1f2829] border border-stone-200 dark:border-[#2a3738] rounded-xl text-stone-900 dark:text-stone-100"
                  >
                    <option value="jazzcash">JazzCash Business</option>
                    <option value="easypaisa">Easypaisa Merchant</option>
                    <option value="bank_transfer">Bank Raast IBAN</option>
                  </select>
                </label>
                <label className="space-y-1">
                  <span className="text-stone-500 dark:text-stone-400 block">
                    Payout Account / IBAN
                  </span>
                  <input
                    type="text"
                    value={editPayoutAccount}
                    onChange={(e) => setEditPayoutAccount(e.target.value)}
                    className="w-full px-3 py-2 bg-stone-50 dark:bg-[#1f2829] border border-stone-200 dark:border-[#2a3738] rounded-xl text-stone-900 dark:text-stone-100"
                  />
                </label>
              </div>

              <label className="flex items-center gap-2 text-stone-700 dark:text-stone-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={editOwnFleet}
                  onChange={(e) => setEditOwnFleet(e.target.checked)}
                  className="rounded border-stone-300 accent-[#0f766e]"
                />
                <span>Allow shop&apos;s own riders or technicians to fulfill orders</span>
              </label>

              <div className="flex items-center justify-between gap-3 pt-2 border-t border-stone-200 dark:border-[#2a3738]">
                <button
                  type="submit"
                  disabled={isSavingSettings}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#0f766e] hover:bg-[#115e59] disabled:opacity-60 rounded-xl transition-colors"
                >
                  {isSavingSettings && (
                    <Loader2 className="w-3.5 h-3.5 animate-spin motion-reduce:animate-none" />
                  )}
                  <span>{isSavingSettings ? 'Saving...' : 'Save Seller Profile & Rules'}</span>
                </button>
                {settingsSaved && (
                  <span className="text-xs font-medium text-[#0f766e] dark:text-[#5eead4]">
                    Seller profile updated live.
                  </span>
                )}
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Floating Capsule Bottom Navigation */}
      <div className="fixed bottom-3 left-0 right-0 z-40 px-3 pointer-events-none">
        <nav
          aria-label="Merchant bottom navigation"
          className="max-w-lg mx-auto pointer-events-auto bg-white/95 dark:bg-[#191f20]/95 backdrop-blur-md rounded-full shadow-[0_10px_30px_rgba(15,23,42,0.12)] border border-black/[0.06] dark:border-white/10 grid grid-cols-5 h-14 px-2"
        >
          {(
            [
              { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
              { id: 'orders', label: 'Orders', icon: ClipboardList, count: shopOrders.length },
              { id: 'products', label: 'Catalog', icon: Package },
              { id: 'earnings', label: 'Earnings', icon: DollarSign },
              { id: 'account', label: 'Seller', icon: UserCheck },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => selectMerchantTab(item.id)}
                className={`relative flex flex-col items-center justify-center gap-0.5 text-[10px] rounded-full transition-colors ${
                  active
                    ? 'text-[#0E766E] dark:text-[#5eead4] font-bold'
                    : 'text-stone-500 dark:text-stone-400 hover:text-stone-900 dark:hover:text-stone-200 font-medium'
                }`}
              >
                <div className="relative">
                  <Icon className={`w-4 h-4 ${active ? 'stroke-[2.2]' : 'stroke-[1.75]'}`} />
                  {'count' in item && item.count > 0 && (
                    <span className="absolute -top-1.5 -right-2.5 min-w-[16px] h-4 px-1 rounded-full bg-[#0E766E] text-white text-[9px] font-bold flex items-center justify-center tabular-nums">
                      {item.count}
                    </span>
                  )}
                </div>
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>
      </div>

      {/* Seller Opened Product View — Add to My Store is shown exclusively when a Seller opens a product */}
      <ProductDetailModal
        product={openedSellerProduct}
        shop={shops.find((s) => s.id === openedSellerProduct?.shopId)}
        isWishlisted={false}
        onClose={() => setOpenedSellerProduct(null)}
        onToggleWishlist={() => {}}
        onAddToCart={() => {}}
        onBuyNow={() => {}}
        hidePurchaseActions={true}
        myStoreProductIds={myStoreProductIds}
        sellerShops={shops}
        activeSellerShopId={activeShop?.id || ''}
        onSelectActiveSellerShopId={selectStore}
        onToggleAddToStore={onToggleAddToStore}
      />
    </div>
  );
};
