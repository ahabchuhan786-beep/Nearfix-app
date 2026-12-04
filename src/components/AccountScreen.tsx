import React, { useEffect, useMemo, useState } from 'react';
import type { User as FirebaseUser } from 'firebase/auth';
import {
  ArrowLeft,
  Bell,
  Briefcase,
  Building2,
  Camera,
  CheckCircle2,
  ChevronRight,
  ClipboardList,
  Cloud,
  Copy,
  CreditCard,
  Download,
  Edit3,
  Eye,
  FileText,
  Gift,
  Heart,
  HelpCircle,
  Loader2,
  Lock,
  LogIn,
  LogOut,
  MapPin,
  MessageCircle,
  Moon,
  MoreHorizontal,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  Share2,
  Shield,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Star,
  Store,
  Sun,
  Trash2,
  Truck,
  Users,
  Wallet,
  WifiOff,
} from 'lucide-react';
import { PWAInstallButton } from './PWAInstallButton';
import {
  AccountPanelId,
  AccountSession,
  AddressLabel,
  CustomerProfile,
  CustomerTab,
  FamilyMember,
  KarachiZone,
  NotificationPreferences,
  Order,
  PaymentMethod,
  Product,
  PromoCode,
  ReferralRecord,
  RefundRecord,
  SavedAddress,
  SavedPaymentMethod,
  Shop,
  SupportTicket,
  WalletActionResult,
  WalletBuckets,
  WalletTransaction,
} from '../types/dropr';
import { KARACHI_ZONES } from '../data/seedData';
import { ImageWithFallback } from './ImageWithFallback';

interface AccountScreenProps {
  brandName: string;
  profile: CustomerProfile;
  onUpdateProfile: (patch: Partial<CustomerProfile>) => void;
  walletBuckets: WalletBuckets;
  walletBalancePkr: number;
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
  savedAddresses: SavedAddress[];
  activeAddressId: string;
  onSelectAddress: (addr: SavedAddress) => void;
  onAddAddress: (addr: Omit<SavedAddress, 'id'>) => void;
  onUpdateAddress: (addr: SavedAddress) => void;
  onDeleteAddress: (addrId: string) => void;
  paymentMethods: SavedPaymentMethod[];
  onSetDefaultPayment: (id: string) => void;
  onAddPaymentMethod: (pm: Omit<SavedPaymentMethod, 'id'>) => void;
  onDeletePaymentMethod: (id: string) => void;
  hasDroprPlus: boolean;
  onToggleDroprPlus: () => void;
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
  orders: Order[];
  refunds: RefundRecord[];
  shops: Shop[];
  products: Product[];
  wishlistIds: string[];
  favouriteShopIds: string[];
  priceDropWatchIds?: string[];
  recentlyViewedIds: string[];
  onToggleWishlist?: (productId: string) => void;
  onToggleFavouriteShop?: (shopId: string) => void;
  onTogglePriceDropWatch?: (productId: string) => void;
  onToggleFavouriteRequest?: (orderId: string) => void;
  supportTickets: SupportTicket[];
  onSubmitTicket: (ticket: Omit<SupportTicket, 'id' | 'status' | 'createdAt'>) => void;
  onUpdateCart: (product: Product, delta: number, variation?: string) => void;
  onReorder: (order: Order) => void;
  onOpenShopDetail: (shop: Shop) => void;
  onOpenProductDetail: (product: Product) => void;
  onNavigateTab: (tab: CustomerTab) => void;
  onClearCache: () => void;
  onSwitchToMerchant?: () => void;
  authUser?: FirebaseUser | null;
  isAuthBusy?: boolean;
  isOffline?: boolean;
  onSignInGoogle?: () => void;
  onSignOutGoogle?: () => void;
  onOpenAuthModal?: (tab?: 'signin' | 'signup', role?: 'buyer' | 'seller') => void;
  initialPanelSignal?: { panel: AccountPanelId; seq: number } | null;
  settingsSignal?: number;
  openSettingsSignal?: number;
  isLoading?: boolean;
}

const ACCOUNT_TABS_META: { id: AccountPanelId; label: string }[] = [
  { id: 'wallet', label: 'Wallet' },
  { id: 'payments', label: 'Payment Methods' },
  { id: 'addresses', label: 'Addresses' },
  { id: 'shopping', label: 'Shopping Hub' },
  { id: 'rewards', label: 'Rewards & Plus' },
  { id: 'referrals', label: 'Refer & Earn' },
  { id: 'family_business', label: 'Family & Biz' },
  { id: 'live_sync', label: 'Live Sync' },
  { id: 'support', label: 'Help & Support' },
  { id: 'notifications', label: 'Notifications' },
  { id: 'security', label: 'Security' },
  { id: 'settings', label: 'App Settings' },
];

const FAQS = [
  {
    q: 'How are NearFix Wallet refund credits separated from promotional credits?',
    a: 'Withdrawable balance comes from bank or JazzCash top-ups and can be withdrawn anytime. Refund credits and promotional credits stay separated and apply automatically at checkout.',
  },
  {
    q: 'When are Refer & Earn credits unlocked?',
    a: 'Your PKR 250 credit unlocks as soon as your invited friend verifies their phone number and completes their first delivered order above PKR 800.',
  },
  {
    q: 'How do Business & Family profiles work?',
    a: 'Switch to Business Account for downloadable tax invoices with NTN details, or set monthly allowances for Family members using shared gift addresses.',
  },
];

const TOPIC_TOGGLES: { key: keyof NotificationPreferences; label: string }[] = [
  { key: 'orderUpdates', label: 'Order updates' },
  { key: 'deliveryUpdates', label: 'Delivery updates & rider arrival' },
  { key: 'paymentNotifications', label: 'Payment & refund notifications' },
  { key: 'promotionalOffers', label: 'Promotional offers' },
  { key: 'discountAlerts', label: 'Discount alerts' },
  { key: 'priceDropAlerts', label: 'Price drop alerts' },
  { key: 'customRequestUpdates', label: 'Custom request updates' },
  { key: 'newShopNotifications', label: 'New shop notifications' },
];

const WALLET_DEPOSIT_CHANNELS = [
  { id: 'jazzcash', label: 'JazzCash Mobile' },
  { id: 'easypaisa', label: 'Easypaisa Mobile' },
  { id: 'raast', label: 'Bank / Raast IBAN' },
  { id: 'card', label: 'Visa / MasterCard' },
] as const;

type ShowcaseTabId = 'feed' | 'briefs' | 'saved' | 'reviews' | 'notes';

interface PrivateNote {
  id: string;
  text: string;
  createdAt: string;
}

export const AccountScreen: React.FC<AccountScreenProps> = ({
  brandName,
  profile,
  onUpdateProfile,
  walletBuckets,
  walletBalancePkr,
  walletTxns,
  onTopUpWallet,
  onWithdrawWallet,
  onRedeemPoints,
  savedAddresses,
  activeAddressId,
  onSelectAddress,
  onAddAddress,
  onUpdateAddress,
  onDeleteAddress,
  paymentMethods,
  onSetDefaultPayment,
  onAddPaymentMethod,
  onDeletePaymentMethod,
  hasDroprPlus,
  onToggleDroprPlus,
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
  orders,
  refunds,
  shops,
  products,
  wishlistIds,
  favouriteShopIds,
  priceDropWatchIds = [],
  recentlyViewedIds,
  onToggleWishlist,
  onToggleFavouriteShop,
  onTogglePriceDropWatch,
  onToggleFavouriteRequest,
  supportTickets,
  onSubmitTicket,
  onUpdateCart,
  onReorder,
  onOpenShopDetail,
  onOpenProductDetail,
  onNavigateTab,
  onClearCache,
  onSwitchToMerchant,
  authUser = null,
  isAuthBusy = false,
  isOffline = false,
  onSignInGoogle,
  onSignOutGoogle,
  onOpenAuthModal,
  initialPanelSignal = null,
  openSettingsSignal = 0,
  isLoading = false,
}) => {
  const [settingsOpen, setSettingsOpen] = useState<boolean>(() =>
    Boolean(initialPanelSignal || (openSettingsSignal && openSettingsSignal > 0))
  );
  const [openedPanel, setOpenedPanel] = useState<AccountPanelId | null>(
    () => initialPanelSignal?.panel ?? null
  );
  const [showcaseTab, setShowcaseTab] = useState<ShowcaseTabId>('feed');
  const [shoppingSubTab, setShoppingSubTab] = useState<
    'wishlist' | 'shops' | 'recent' | 'buy_again' | 'reviews' | 'refunds' | 'custom'
  >('wishlist');
  const [notice, setNotice] = useState<string | null>(null);
  const [noticeTone, setNoticeTone] = useState<'success' | 'error'>('success');
  const [submittingAction, setSubmittingAction] = useState<string | null>(null);

  useEffect(() => {
    if (openSettingsSignal && openSettingsSignal > 0) {
      setSettingsOpen(true);
    }
  }, [openSettingsSignal]);

  useEffect(() => {
    if (!initialPanelSignal) return;
    setSettingsOpen(true);
    setOpenedPanel(initialPanelSignal.panel);
  }, [initialPanelSignal?.seq]);

  const openAccountTab = (panel: AccountPanelId) => {
    setSettingsOpen(true);
    setOpenedPanel(panel);
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const activePanel = openedPanel;

  // 1. Edit Profile
  const [editingProfile, setEditingProfile] = useState(false);
  const [draftName, setDraftName] = useState(profile.name);
  const [draftPhone, setDraftPhone] = useState(profile.phone);
  const [draftEmail, setDraftEmail] = useState(profile.email);
  const [draftBuyerBio, setDraftBuyerBio] = useState(
    profile.buyerBio || 'Regular grocery, pharmacy & express home service buyer across Clifton & DHA.'
  );
  const [draftBusinessName, setDraftBusinessName] = useState(profile.businessName);
  const [draftBusinessNtn, setDraftBusinessNtn] = useState(profile.businessNtn);

  useEffect(() => {
    setDraftName(profile.name);
    setDraftPhone(profile.phone);
    setDraftEmail(profile.email);
    setDraftBuyerBio(
      profile.buyerBio || 'Regular grocery, pharmacy & express home service buyer across Clifton & DHA.'
    );
    setDraftBusinessName(profile.businessName);
    setDraftBusinessNtn(profile.businessNtn);
  }, [
    profile.name,
    profile.phone,
    profile.email,
    profile.buyerBio,
    profile.businessName,
    profile.businessNtn,
  ]);

  // 2. Private Notes (localStorage backed)
  const [privateNoteInput, setPrivateNoteInput] = useState('');
  const [privateNotes, setPrivateNotes] = useState<PrivateNote[]>(() => {
    if (typeof window === 'undefined') return [];
    try {
      const raw = window.localStorage.getItem('nearfix_private_notes');
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // Ignore storage errors
    }
    return [
      {
        id: 'note_1',
        text: 'Restock whole milk & sourdough from Naheed before Friday evening.',
        createdAt: 'Saved',
      },
    ];
  });

  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      window.localStorage.setItem('nearfix_private_notes', JSON.stringify(privateNotes));
    } catch {
      // Ignore storage errors
    }
  }, [privateNotes]);

  // 3. Wallet Deposit & Withdraw
  const [depositChannel, setDepositChannel] =
    useState<(typeof WALLET_DEPOSIT_CHANNELS)[number]['id']>('jazzcash');
  const [customDepositAmt, setCustomDepositAmt] = useState('1500');
  const [depositRefNote, setDepositRefNote] = useState('');
  const [withdrawAmount, setWithdrawAmount] = useState('500');
  const [withdrawDest, setWithdrawDest] = useState('JazzCash · +92 300 1234567');
  const [walletFilter, setWalletFilter] = useState<'all' | 'payments'>('all');

  // 4. Address Add / Edit
  const [addrLabel, setAddrLabel] = useState<AddressLabel>('Home');
  const [addrZone, setAddrZone] = useState<KarachiZone>('Clifton Block 4');
  const [addrStreet, setAddrStreet] = useState('');
  const [addrBuilding, setAddrBuilding] = useState('');
  const [addrInstructions, setAddrInstructions] = useState('');
  const [addrContact, setAddrContact] = useState(profile.phone);
  const [addrRecipient, setAddrRecipient] = useState('');
  const [editingAddrId, setEditingAddrId] = useState<string | null>(null);

  // 5. Add Payment Method
  const [newPmType, setNewPmType] = useState<PaymentMethod>('card');
  const [newPmLabel, setNewPmLabel] = useState('');
  const [newPmDetail, setNewPmDetail] = useState('');

  // 7. Referral invite
  const [friendNameInput, setFriendNameInput] = useState('');

  // 9. Support & Live Chat
  const [supportIssueOrder, setSupportIssueOrder] = useState(orders[0]?.id || 'NFX-4082');
  const [supportIssueType, setSupportIssueType] =
    useState<SupportTicket['issueType']>('Missing Item');
  const [supportMessage, setSupportMessage] = useState('');
  const [chatInput, setChatInput] = useState('');
  const [chatLog, setChatLog] = useState<{ sender: 'user' | 'agent'; text: string }[]>([
    {
      sender: 'agent',
      text: `Hi ${profile.name.split(' ')[0]}, welcome to ${brandName} Priority Support. How can we help?`,
    },
  ]);

  // 10. Security forms
  const [newPassword, setNewPassword] = useState('');
  const [otpInput, setOtpInput] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [logoutConfirmOpen, setLogoutConfirmOpen] = useState(false);
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);

  // 12. Family & Spending
  const [newFamilyName, setNewFamilyName] = useState('');
  const [newFamilyRelation, setNewFamilyRelation] = useState('Spouse');
  const [newFamilyPhone, setNewFamilyPhone] = useState('');
  const [newFamilyAllowance] = useState('10000');

  const showToast = (msg: string, tone: 'success' | 'error' = 'success') => {
    setNoticeTone(tone);
    setNotice(msg);
    setTimeout(() => setNotice(null), 4000);
  };

  const runAccountSubmit = (actionKey: string, fn: () => void | Promise<void>) => {
    if (submittingAction) return;
    setSubmittingAction(actionKey);
    setTimeout(async () => {
      try {
        await fn();
      } finally {
        setSubmittingAction(null);
      }
    }, 200);
  };

  const defaultAddress =
    savedAddresses.find((a) => a.id === activeAddressId) ||
    savedAddresses.find((a) => a.isDefault) ||
    savedAddresses[0];

  const activeOrdersCount = orders.filter(
    (o) => o.status !== 'delivered' && o.status !== 'cancelled'
  ).length;
  const wishlistProducts = products.filter((p) => wishlistIds.includes(p.id));
  const priceDropProducts = products.filter((p) => priceDropWatchIds.includes(p.id));
  const favShops = shops.filter((s) => favouriteShopIds.includes(s.id));
  const recentProducts = products.filter((p) => recentlyViewedIds.includes(p.id));
  const reviewedOrders = orders.filter((o) => Boolean(o.rating));
  const customOrders = orders.filter((o) => o.type === 'anything_request');
  const scheduledRecurringOrders = orders.filter((o) => Boolean(o.scheduledSlot || o.isRecurring));

  const buyAgainProducts = useMemo(() => {
    const ids = new Set(
      orders.filter((o) => o.status === 'delivered').flatMap((o) => o.items.map((i) => i.productId))
    );
    return products.filter((p) => ids.has(p.id));
  }, [orders, products]);

  const monthlySpendPkr = useMemo(
    () =>
      orders
        .filter((o) => o.status !== 'cancelled')
        .reduce((sum, o) => sum + o.totalPkr, 0),
    [orders]
  );

  const initials = profile.name
    .split(' ')
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  const buyerBioText =
    profile.buyerBio ||
    'Regular grocery, pharmacy & express home service buyer across Clifton & DHA.';

  const handleUploadImage = (
    e: React.ChangeEvent<HTMLInputElement>,
    field: 'avatarUrl' | 'coverUrl',
    toastMsg: string
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onUpdateProfile({ [field]: reader.result });
        showToast(toastMsg);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleWalletDeposit = async (amountPkr: number) => {
    const clean = Math.round(amountPkr);
    if (!Number.isFinite(clean) || clean < 100 || clean > 250000) {
      showToast('Enter a deposit amount between PKR 100 and PKR 250,000.', 'error');
      return;
    }
    const channelMeta =
      WALLET_DEPOSIT_CHANNELS.find((c) => c.id === depositChannel) || WALLET_DEPOSIT_CHANNELS[0];
    setSubmittingAction('deposit');
    try {
      const res = await onTopUpWallet(
        clean,
        channelMeta.label,
        depositRefNote.trim() || undefined
      );
      if (res && !res.ok) {
        showToast(res.error || 'Could not process deposit.', 'error');
        return;
      }
      setDepositRefNote('');
      showToast(
        `PKR ${clean.toLocaleString()} added via ${channelMeta.label}${
          res?.referenceId ? ` (Ref: ${res.referenceId})` : ''
        }.`
      );
    } finally {
      setSubmittingAction(null);
    }
  };

  const handleWalletWithdraw = async () => {
    const val = Math.round(Number(withdrawAmount));
    if (!val || val < 100 || val > walletBuckets.withdrawablePkr) {
      showToast('Enter an amount (min PKR 100) within your withdrawable balance.', 'error');
      return;
    }
    setSubmittingAction('withdraw');
    try {
      const res = await onWithdrawWallet(val, withdrawDest);
      if (res && !res.ok) {
        showToast(res.error || 'Could not process withdrawal.', 'error');
        return;
      }
      showToast(
        `PKR ${val.toLocaleString()} withdrawal initiated to ${withdrawDest}${
          res?.referenceId ? ` (Ref: ${res.referenceId})` : ''
        }.`
      );
    } finally {
      setSubmittingAction(null);
    }
  };

  const handleDownloadStatement = () => {
    const lines = [
      `${brandName} WALLET STATEMENT`,
      `Account Holder: ${profile.name} (${profile.phone})`,
      `Total Available Balance: PKR ${walletBalancePkr.toLocaleString()}`,
      `  - Withdrawable Balance: PKR ${walletBuckets.withdrawablePkr.toLocaleString()}`,
      `  - Refund Credits: PKR ${walletBuckets.refundCreditPkr.toLocaleString()}`,
      `  - Cashback Balance: PKR ${walletBuckets.cashbackPkr.toLocaleString()}`,
      `  - Promotional Credits: PKR ${walletBuckets.promoCreditPkr.toLocaleString()}`,
      `---------------------------------------------`,
      ...walletTxns.map(
        (t) => `${t.date} | ${t.id} | ${t.label} | ${t.type === 'credit' ? '+' : '-'}PKR ${t.amountPkr}`
      ),
    ];
    const blob = new Blob([lines.join('\n')], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${brandName}-Wallet-Statement.txt`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Wallet statement downloaded.');
  };

  const handleDownloadBusinessInvoice = () => {
    const lines = [
      `${brandName} BUSINESS TAX SUMMARY INVOICE`,
      `Company: ${profile.businessName}`,
      `Tax / NTN: ${profile.businessNtn}`,
      `Account Holder: ${profile.name} (${profile.email})`,
      `---------------------------------------------`,
      ...orders
        .filter((o) => o.status !== 'cancelled')
        .map(
          (o) =>
            `#${o.id} | ${o.shopName || 'Custom Sourcing'} | ${o.orderTimestamp || o.createdAt} | PKR ${o.totalPkr.toLocaleString()}`
        ),
      `---------------------------------------------`,
      `Total Monthly Expenditure: PKR ${monthlySpendPkr.toLocaleString()}`,
    ];
    const blob = new Blob([lines.join('\n')], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${brandName}-Business-Invoice.txt`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Business purchase invoice downloaded.');
  };

  const handleExportAccountData = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      profile,
      walletBalancePkr,
      walletBuckets,
      savedAddresses,
      ordersCount: orders.length,
      supportTicketsCount: supportTickets.length,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${brandName}-Account-Export.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Account data archive exported.');
  };

  const handleSaveAddressForm = (e: React.FormEvent) => {
    e.preventDefault();
    if (!addrStreet.trim() || submittingAction) return;
    const addressKind =
      addrLabel === 'Gift' ? 'gift' : addrLabel === 'Family' ? 'family' : 'personal';
    runAccountSubmit('address', () => {
      if (editingAddrId) {
        const existing = savedAddresses.find((a) => a.id === editingAddrId);
        if (existing) {
          onUpdateAddress({
            ...existing,
            label: addrLabel,
            zone: addrZone,
            street: addrStreet.trim(),
            buildingFloor: addrBuilding.trim() || undefined,
            instructions: addrInstructions.trim() || undefined,
            contactPhone: addrContact.trim() || profile.phone,
            recipientName: addrRecipient.trim() || undefined,
            addressKind,
          });
        }
        setEditingAddrId(null);
        showToast('Delivery address updated.');
      } else {
        onAddAddress({
          label: addrLabel,
          zone: addrZone,
          street: addrStreet.trim(),
          buildingFloor: addrBuilding.trim() || undefined,
          instructions: addrInstructions.trim() || undefined,
          contactPhone: addrContact.trim() || profile.phone,
          mapPinLabel: '24.8152° N, 67.0314° E',
          isDefault: savedAddresses.length === 0,
          addressKind,
          recipientName: addrRecipient.trim() || undefined,
        });
        showToast('New delivery address saved.');
      }
      setAddrStreet('');
      setAddrBuilding('');
      setAddrInstructions('');
      setAddrRecipient('');
    });
  };

  const menuGroups: {
    heading: string;
    items: {
      id: string;
      label: string;
      meta?: string;
      icon: React.ComponentType<{ className?: string }>;
      onClick: () => void;
      active?: boolean;
    }[];
  }[] = [
    {
      heading: 'My Shopping',
      items: [
        {
          id: 'my_orders',
          label: 'My Orders',
          meta: `${orders.length}`,
          icon: ClipboardList,
          onClick: () => onNavigateTab('orders'),
        },
        {
          id: 'track_orders',
          label: 'Track Orders',
          meta: `${activeOrdersCount} live`,
          icon: Truck,
          onClick: () => onNavigateTab('orders'),
        },
        {
          id: 'wishlist_etc',
          label: 'Wishlist, Shops & Reviews',
          meta: `${wishlistProducts.length + favShops.length}`,
          icon: Heart,
          active: activePanel === 'shopping',
          onClick: () => openAccountTab('shopping'),
        },
      ],
    },
    {
      heading: 'Payments & Rewards',
      items: [
        {
          id: 'wallet',
          label: 'My Wallet',
          meta: `PKR ${walletBalancePkr.toLocaleString()}`,
          icon: Wallet,
          active: activePanel === 'wallet',
          onClick: () => openAccountTab('wallet'),
        },
        {
          id: 'payments',
          label: 'Payment Methods',
          meta: `${paymentMethods.length}`,
          icon: CreditCard,
          active: activePanel === 'payments',
          onClick: () => openAccountTab('payments'),
        },
        {
          id: 'rewards',
          label: `Coupons & ${brandName} Plus`,
          meta: `${profile.rewardPoints} pts`,
          icon: Sparkles,
          active: activePanel === 'rewards',
          onClick: () => openAccountTab('rewards'),
        },
        {
          id: 'referrals',
          label: 'Refer & Earn',
          meta: 'NEARFIX-KHI25',
          icon: Gift,
          active: activePanel === 'referrals',
          onClick: () => openAccountTab('referrals'),
        },
      ],
    },
    {
      heading: 'Delivery & Profiles',
      items: [
        {
          id: 'addresses',
          label: 'My Addresses & Gift Pins',
          meta: `${savedAddresses.length}`,
          icon: MapPin,
          active: activePanel === 'addresses',
          onClick: () => openAccountTab('addresses'),
        },
        {
          id: 'family_business',
          label: 'Family & Business Accounts',
          meta: profile.accountMode === 'business' ? 'Business' : `${familyMembers.length} members`,
          icon: Users,
          active: activePanel === 'family_business',
          onClick: () => openAccountTab('family_business'),
        },
      ],
    },
    {
      heading: 'Cloud Sync, Support & Settings',
      items: [
        {
          id: 'live_sync',
          label: 'Cloud Live Sync (Google)',
          meta: authUser ? 'Connected' : 'Off',
          icon: Cloud,
          active: activePanel === 'live_sync',
          onClick: () => openAccountTab('live_sync'),
        },
        {
          id: 'support',
          label: 'Help & Support',
          meta: `${supportTickets.length} tickets`,
          icon: HelpCircle,
          active: activePanel === 'support',
          onClick: () => openAccountTab('support'),
        },
        {
          id: 'notifications',
          label: 'Notifications',
          icon: Bell,
          active: activePanel === 'notifications',
          onClick: () => openAccountTab('notifications'),
        },
        {
          id: 'security',
          label: 'Privacy & Security',
          icon: Shield,
          active: activePanel === 'security',
          onClick: () => openAccountTab('security'),
        },
        {
          id: 'settings',
          label: 'Language, Appearance & Legal',
          meta: profile.appearance === 'dark' ? 'Dark' : 'Light',
          icon: profile.appearance === 'dark' ? Moon : Sun,
          active: activePanel === 'settings',
          onClick: () => openAccountTab('settings'),
        },
      ],
    },
  ];

  if (isLoading) {
    return (
      <div className="space-y-3 pb-1" aria-busy="true" aria-label="Loading account">
        <div className="bg-white dark:bg-[#191f20] border border-neutral-200 dark:border-stone-800 rounded-3xl overflow-hidden p-5 space-y-4">
          <div className="h-36 rounded-2xl bg-stone-200/70 dark:bg-stone-800 animate-pulse motion-reduce:animate-none" />
          <div className="flex flex-col items-center gap-2 -mt-14">
            <div className="w-24 h-24 rounded-full bg-stone-300 dark:bg-stone-700 animate-pulse motion-reduce:animate-none" />
            <div className="h-5 w-40 rounded bg-stone-200 dark:bg-stone-800 animate-pulse motion-reduce:animate-none" />
            <div className="h-3 w-52 rounded bg-stone-200 dark:bg-stone-800 animate-pulse motion-reduce:animate-none" />
          </div>
          <div className="grid grid-cols-2 gap-3 max-w-md mx-auto">
            <div className="h-10 rounded-xl bg-stone-200 dark:bg-stone-800 animate-pulse motion-reduce:animate-none" />
            <div className="h-10 rounded-xl bg-stone-200 dark:bg-stone-800 animate-pulse motion-reduce:animate-none" />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4 pb-2">
      {/* =====================================================================
          MODE A: WHITE PROFILE HERO SHOWCASE (Default Account View)
      ===================================================================== */}
      {!settingsOpen ? (
        <div key="account-showcase" className="space-y-4 animate-fade-in">
          <section className="bg-white dark:bg-[#191f20] border border-black/[0.06] dark:border-white/10 rounded-3xl overflow-hidden shadow-[0_6px_28px_rgba(15,23,42,0.06)]">
            {/* Cover Banner with White Fade */}
            <div className="relative h-40 sm:h-48 w-full overflow-hidden bg-gradient-to-br from-[#c9efe8] via-[#a7e0d6] to-[#d9f3ef] dark:from-[#0f3834] dark:via-[#144742] dark:to-[#191f20]">
              {profile.coverUrl ? (
                <img
                  src={profile.coverUrl}
                  alt="Profile cover"
                  className="w-full h-full object-cover"
                />
              ) : (
                <svg
                  viewBox="0 0 800 260"
                  preserveAspectRatio="none"
                  className="w-full h-full opacity-80"
                  aria-hidden="true"
                >
                  <defs>
                    <linearGradient id="nfMeadowGrad" x1="0" y1="0" x2="1" y2="1">
                      <stop offset="0%" stopColor="#0E766E" stopOpacity="0.22" />
                      <stop offset="50%" stopColor="#5eead4" stopOpacity="0.25" />
                      <stop offset="100%" stopColor="#0E766E" stopOpacity="0.12" />
                    </linearGradient>
                  </defs>
                  <rect width="800" height="260" fill="url(#nfMeadowGrad)" />
                  <path
                    d="M0 175 Q180 115 380 165 T800 140 L800 260 L0 260 Z"
                    fill="#0E766E"
                    fillOpacity="0.14"
                  />
                  <path
                    d="M0 205 Q240 155 470 195 T800 175 L800 260 L0 260 Z"
                    fill="#0E766E"
                    fillOpacity="0.1"
                  />
                </svg>
              )}

              {/* Smooth Bottom Scrim Fading to White (Dark Slate in dark mode) */}
              <div className="absolute inset-0 bg-gradient-to-b from-black/15 via-white/35 to-white dark:from-black/30 dark:via-[#191f20]/50 dark:to-[#191f20]" />

              {/* Top Overlay Controls */}
              <div className="absolute top-3 left-3 right-3 flex items-center justify-between">
                <label
                  className="w-10 h-10 rounded-full bg-white/85 dark:bg-stone-900/80 backdrop-blur-md border border-black/10 dark:border-white/15 flex items-center justify-center text-stone-800 dark:text-stone-100 hover:bg-white cursor-pointer shadow-sm transition-colors"
                  title="Change cover photo"
                  aria-label="Change cover photo"
                >
                  <Camera className="w-4 h-4" />
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => handleUploadImage(e, 'coverUrl', 'Cover photo updated.')}
                  />
                </label>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onNavigateTab('explore')}
                    aria-label="Search marketplace"
                    title="Search marketplace"
                    className="w-10 h-10 rounded-full bg-white/85 dark:bg-stone-900/80 backdrop-blur-md border border-black/10 dark:border-white/15 flex items-center justify-center text-stone-800 dark:text-stone-100 hover:bg-white shadow-sm transition-colors"
                  >
                    <Search className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setOpenedPanel(null);
                      setSettingsOpen(true);
                    }}
                    aria-label="Open Account and Payment Settings"
                    title="Account & Payment Settings"
                    className="w-10 h-10 rounded-full bg-white/85 dark:bg-stone-900/80 backdrop-blur-md border border-black/10 dark:border-white/15 flex items-center justify-center text-stone-800 dark:text-stone-100 hover:bg-white shadow-sm transition-colors"
                  >
                    <MoreHorizontal className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>

            {/* Centered Avatar + Profile Header */}
            <div className="px-4 sm:px-6 pb-5 -mt-14 relative flex flex-col items-center text-center">
              <div className="relative inline-block">
                {profile.avatarUrl ? (
                  <img
                    src={profile.avatarUrl}
                    alt={profile.name}
                    className="w-28 h-28 rounded-full object-cover ring-4 ring-[#0E766E] dark:ring-[#5eead4] border-4 border-white dark:border-[#191f20] shadow-md bg-white"
                  />
                ) : (
                  <div className="w-28 h-28 rounded-full bg-[#e6f7f4] dark:bg-[#133834] ring-4 ring-[#0E766E] dark:ring-[#5eead4] border-4 border-white dark:border-[#191f20] shadow-md flex items-center justify-center text-3xl font-bold text-[#0E766E] dark:text-[#5eead4]">
                    {initials}
                  </div>
                )}

                <label
                  title="Update profile photo"
                  aria-label="Update profile photo"
                  className="absolute -bottom-1 left-1/2 -translate-x-1/2 w-8 h-8 rounded-full bg-[#0E766E] hover:bg-[#095c55] text-white border-2 border-white dark:border-[#191f20] flex items-center justify-center shadow-md cursor-pointer transition-colors"
                >
                  <Plus className="w-4 h-4" />
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => handleUploadImage(e, 'avatarUrl', 'Profile photo updated.')}
                  />
                </label>
              </div>

              <h1 className="mt-4 text-2xl font-bold tracking-tight text-neutral-900 dark:text-stone-100">
                {profile.accountMode === 'business' ? profile.businessName : profile.name}
              </h1>

              {/* Single-Line Stats Strip */}
              <div className="mt-1.5 flex items-center justify-center gap-3 text-xs text-neutral-600 dark:text-stone-300 tabular-nums">
                <span>
                  <strong className="font-semibold text-neutral-900 dark:text-stone-100">
                    {orders.length}
                  </strong>{' '}
                  Orders
                </span>
                <span aria-hidden="true" className="text-neutral-300 dark:text-stone-600">
                  ·
                </span>
                <span>
                  <strong className="font-semibold text-neutral-900 dark:text-stone-100">
                    {customOrders.length}
                  </strong>{' '}
                  Briefs
                </span>
                <span aria-hidden="true" className="text-neutral-300 dark:text-stone-600">
                  ·
                </span>
                <span>
                  <strong className="font-semibold text-neutral-900 dark:text-stone-100">
                    {wishlistProducts.length + favShops.length}
                  </strong>{' '}
                  Saved
                </span>
              </div>

              {/* Zone Location Button */}
              <button
                type="button"
                onClick={() => openAccountTab('addresses')}
                className="mt-2.5 inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-neutral-100 dark:bg-stone-800/80 hover:bg-[#e6f7f4] dark:hover:bg-[#133834] text-xs font-medium text-neutral-700 dark:text-stone-200 transition-colors"
              >
                <MapPin className="w-3.5 h-3.5 text-[#0E766E] dark:text-[#5eead4]" />
                <span>{defaultAddress?.zone || 'Clifton Block 4'}</span>
              </button>

              {/* Primary CTAs: + Post Brief & Edit Profile */}
              <div className="mt-4 w-full max-w-md grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => onNavigateTab('dropr_custom')}
                  className="min-h-[42px] inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#0E766E] hover:bg-[#095c55] text-white text-xs sm:text-sm font-semibold shadow-sm transition-colors whitespace-nowrap"
                >
                  <Plus className="w-4 h-4 shrink-0" />
                  <span>Post Brief</span>
                </button>
                <button
                  type="button"
                  onClick={() => setEditingProfile((v) => !v)}
                  className="min-h-[42px] inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-neutral-100 dark:bg-stone-800 hover:bg-neutral-200 dark:hover:bg-stone-700 text-neutral-900 dark:text-stone-100 text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap"
                >
                  <Edit3 className="w-4 h-4 shrink-0 text-[#0E766E] dark:text-[#5eead4]" />
                  <span>{editingProfile ? 'Close Editor' : 'Edit Profile'}</span>
                </button>
              </div>

              {/* Bio */}
              <p className="mt-3.5 max-w-md text-xs sm:text-sm text-neutral-600 dark:text-stone-300 leading-relaxed">
                {buyerBioText}
              </p>

              {/* Wallet + Account & Payment Settings Utility Strip */}
              <div className="mt-3 flex flex-wrap items-center justify-center gap-x-2 gap-y-1 text-xs">
                <button
                  type="button"
                  onClick={() => openAccountTab('wallet')}
                  className="inline-flex items-center gap-1 font-semibold text-[#0E766E] dark:text-[#5eead4] hover:underline font-mono tabular-nums"
                >
                  <Wallet className="w-3.5 h-3.5" />
                  <span>Wallet PKR {walletBalancePkr.toLocaleString()}</span>
                </button>
                <span aria-hidden="true" className="text-neutral-300 dark:text-stone-600">
                  ·
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setOpenedPanel(null);
                    setSettingsOpen(true);
                  }}
                  className="inline-flex items-center gap-0.5 font-semibold text-neutral-800 dark:text-stone-200 hover:text-[#0E766E] dark:hover:text-[#5eead4] transition-colors"
                >
                  <span>Account &amp; Payment Settings</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
                <span aria-hidden="true" className="text-neutral-300 dark:text-stone-600">
                  ·
                </span>
                {authUser ? (
                  <button
                    type="button"
                    onClick={onSignOutGoogle}
                    disabled={isAuthBusy}
                    className="font-semibold text-stone-500 dark:text-stone-400 hover:text-red-600 transition-colors"
                  >
                    {isAuthBusy ? 'Signing out...' : 'Sign Out'}
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() =>
                      onOpenAuthModal ? onOpenAuthModal('signin', 'buyer') : onSignInGoogle?.()
                    }
                    className="font-semibold text-[#0E766E] dark:text-[#5eead4] hover:underline"
                  >
                    Sign In / Sign Up
                  </button>
                )}
              </div>

              {/* Inline Edit Profile Drawer */}
              {editingProfile && (
                <div className="mt-5 w-full max-w-xl text-left p-4 rounded-2xl bg-[#f4f7f7] dark:bg-stone-800/80 border border-neutral-200 dark:border-stone-700 space-y-3 text-xs">
                  <div className="flex items-center justify-between">
                    <p className="font-semibold text-neutral-900 dark:text-stone-100">
                      Edit Buyer &amp; Business Profile
                    </p>
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateProfile({
                          accountMode:
                            profile.accountMode === 'personal' ? 'business' : 'personal',
                        })
                      }
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white dark:bg-stone-900 border border-neutral-200 dark:border-stone-700 text-[11px] font-semibold text-[#0E766E] dark:text-[#5eead4]"
                    >
                      <Briefcase className="w-3 h-3" />
                      <span>
                        {profile.accountMode === 'business' ? 'Switch Personal' : 'Business Mode'}
                      </span>
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    <input
                      type="text"
                      value={draftName}
                      onChange={(e) => setDraftName(e.target.value)}
                      placeholder="Full Name"
                      className="px-3 py-2 min-h-[38px] rounded-xl border border-neutral-200 dark:border-stone-700 bg-white dark:bg-stone-900 text-neutral-900 dark:text-stone-100"
                    />
                    <input
                      type="text"
                      value={draftPhone}
                      onChange={(e) => setDraftPhone(e.target.value)}
                      placeholder="Phone Number"
                      className="px-3 py-2 min-h-[38px] rounded-xl border border-neutral-200 dark:border-stone-700 bg-white dark:bg-stone-900 text-neutral-900 dark:text-stone-100"
                    />
                    <input
                      type="email"
                      value={draftEmail}
                      onChange={(e) => setDraftEmail(e.target.value)}
                      placeholder="Email Address"
                      className="px-3 py-2 min-h-[38px] rounded-xl border border-neutral-200 dark:border-stone-700 bg-white dark:bg-stone-900 text-neutral-900 dark:text-stone-100"
                    />
                  </div>

                  <textarea
                    rows={2}
                    value={draftBuyerBio}
                    onChange={(e) => setDraftBuyerBio(e.target.value)}
                    placeholder="Short buyer bio..."
                    className="w-full px-3 py-2 rounded-xl border border-neutral-200 dark:border-stone-700 bg-white dark:bg-stone-900 text-neutral-900 dark:text-stone-100 resize-none"
                  />

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <input
                      type="text"
                      value={draftBusinessName}
                      onChange={(e) => setDraftBusinessName(e.target.value)}
                      placeholder="Business Company Name"
                      className="px-3 py-2 min-h-[38px] rounded-xl border border-neutral-200 dark:border-stone-700 bg-white dark:bg-stone-900 text-neutral-900 dark:text-stone-100"
                    />
                    <input
                      type="text"
                      value={draftBusinessNtn}
                      onChange={(e) => setDraftBusinessNtn(e.target.value)}
                      placeholder="Business NTN"
                      className="px-3 py-2 min-h-[38px] rounded-xl border border-neutral-200 dark:border-stone-700 bg-white dark:bg-stone-900 text-neutral-900 dark:text-stone-100"
                    />
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    <div className="flex items-center gap-3">
                      <label className="inline-flex items-center gap-1.5 text-xs font-medium text-[#0E766E] dark:text-[#5eead4] cursor-pointer hover:underline">
                        <Camera className="w-3.5 h-3.5" />
                        <span>Avatar</span>
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={(e) =>
                            handleUploadImage(e, 'avatarUrl', 'Profile photo updated.')
                          }
                        />
                      </label>
                      <label className="inline-flex items-center gap-1.5 text-xs font-medium text-neutral-600 dark:text-stone-300 cursor-pointer hover:underline">
                        <Camera className="w-3.5 h-3.5" />
                        <span>Cover Banner</span>
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={(e) =>
                            handleUploadImage(e, 'coverUrl', 'Cover photo updated.')
                          }
                        />
                      </label>
                    </div>

                    <button
                      type="button"
                      disabled={submittingAction === 'profile'}
                      onClick={() =>
                        runAccountSubmit('profile', () => {
                          onUpdateProfile({
                            name: draftName.trim() || profile.name,
                            phone: draftPhone.trim() || profile.phone,
                            email: draftEmail.trim() || profile.email,
                            buyerBio: draftBuyerBio.trim() || buyerBioText,
                            businessName: draftBusinessName.trim() || profile.businessName,
                            businessNtn: draftBusinessNtn.trim() || profile.businessNtn,
                          });
                          setEditingProfile(false);
                          showToast('Profile details saved.');
                        })
                      }
                      className="inline-flex items-center gap-1.5 px-4 py-2 font-semibold text-white bg-[#0E766E] hover:bg-[#095c55] disabled:opacity-60 rounded-xl"
                    >
                      {submittingAction === 'profile' && (
                        <Loader2 className="w-3.5 h-3.5 animate-spin motion-reduce:animate-none" />
                      )}
                      <span>{submittingAction === 'profile' ? 'Saving...' : 'Save Profile'}</span>
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Showcase Navigation Tabs (Feed · Briefs · Saved · Reviews · Private Notes) */}
            <div className="border-t border-neutral-100 dark:border-white/10 px-4 sm:px-6 flex items-center gap-4 sm:gap-6 overflow-x-auto">
              {(
                [
                  { id: 'feed', label: 'Feed' },
                  { id: 'briefs', label: `Briefs (${customOrders.length})` },
                  { id: 'saved', label: `Saved (${wishlistProducts.length + favShops.length})` },
                  { id: 'reviews', label: `Reviews (${reviewedOrders.length})` },
                  { id: 'notes', label: 'Private Notes' },
                ] as const
              ).map((tab) => {
                const active = showcaseTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setShowcaseTab(tab.id)}
                    className={`py-3 text-xs sm:text-sm font-semibold border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                      active
                        ? 'border-[#0E766E] text-[#0E766E] dark:text-[#5eead4] dark:border-[#5eead4]'
                        : 'border-transparent text-neutral-500 dark:text-stone-400 hover:text-neutral-900 dark:hover:text-stone-200'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>
          </section>

          {notice && (
            <div
              className={`flex items-center gap-2 p-3.5 rounded-2xl border text-xs ${
                noticeTone === 'error'
                  ? 'bg-red-50 dark:bg-red-950/30 border-red-200 dark:border-red-900/50 text-red-900 dark:text-red-200'
                  : 'bg-[#e6f7f4] dark:bg-[#133834] border-[#99dfd6] dark:border-[#1e5750] text-neutral-900 dark:text-stone-100'
              }`}
            >
              <CheckCircle2 className="w-4 h-4 text-[#0E766E] dark:text-[#5eead4] shrink-0" />
              <span>{notice}</span>
            </div>
          )}

          {/* =================================================================
              SHOWCASE TAB CONTENTS
          ================================================================= */}
          {showcaseTab === 'feed' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
              {/* Personal Details Card */}
              <div className="lg:col-span-5 bg-white dark:bg-[#191f20] border border-black/[0.06] dark:border-white/10 rounded-3xl p-4 sm:p-5 space-y-3.5">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-bold text-neutral-900 dark:text-stone-100">
                    Personal details
                  </h2>
                  <button
                    type="button"
                    onClick={() => setEditingProfile(true)}
                    aria-label="Edit personal details"
                    className="p-1.5 rounded-lg text-neutral-500 hover:text-[#0E766E] hover:bg-[#e6f7f4] dark:hover:bg-stone-800 transition-colors"
                  >
                    <Edit3 className="w-4 h-4" />
                  </button>
                </div>

                <div className="space-y-3 text-xs">
                  <div className="flex items-start gap-2.5">
                    <MapPin className="w-4 h-4 text-[#0E766E] dark:text-[#5eead4] shrink-0 mt-0.5" />
                    <div className="min-w-0">
                      <p className="font-semibold text-neutral-900 dark:text-stone-100">
                        {defaultAddress?.zone || 'Clifton Block 4'}, Karachi
                      </p>
                      <p className="text-neutral-500 dark:text-stone-400 truncate">
                        {defaultAddress?.street || 'Street 7, Clifton Block 4'}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-start gap-2.5">
                    <ShieldCheck className="w-4 h-4 text-[#0E766E] dark:text-[#5eead4] shrink-0 mt-0.5" />
                    <div>
                      <p className="font-semibold text-neutral-900 dark:text-stone-100">
                        {hasDroprPlus ? `${brandName} Plus Member` : profile.buyerTier || 'Priority Buyer'}
                      </p>
                      <p className="text-neutral-500 dark:text-stone-400">
                        {profile.verified ? 'Verified phone & email' : 'Standard verification'} ·{' '}
                        {profile.rewardPoints} reward pts
                      </p>
                    </div>
                  </div>

                  <div className="flex items-start gap-2.5">
                    <CreditCard className="w-4 h-4 text-[#0E766E] dark:text-[#5eead4] shrink-0 mt-0.5" />
                    <div>
                      <p className="font-semibold text-neutral-900 dark:text-stone-100">
                        {paymentMethods.length} Payment Methods Linked
                      </p>
                      <p className="text-neutral-500 dark:text-stone-400">
                        {profile.phone} · {profile.email}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-start gap-2.5">
                    <Briefcase className="w-4 h-4 text-[#0E766E] dark:text-[#5eead4] shrink-0 mt-0.5" />
                    <div className="flex-1 flex items-center justify-between gap-2">
                      <div>
                        <p className="font-semibold text-neutral-900 dark:text-stone-100 capitalize">
                          {profile.accountMode} Mode
                        </p>
                        <p className="text-neutral-500 dark:text-stone-400">
                          {profile.accountMode === 'business'
                            ? `${profile.businessName} (${profile.businessNtn})`
                            : 'Personal & family shopping'}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => openAccountTab('settings')}
                        className="text-[11px] font-semibold text-[#0E766E] dark:text-[#5eead4] hover:underline"
                      >
                        Settings
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              {/* Recent Orders & Activity Feed */}
              <div className="lg:col-span-7 bg-white dark:bg-[#191f20] border border-black/[0.06] dark:border-white/10 rounded-3xl p-4 sm:p-5 space-y-3.5">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h2 className="text-sm font-bold text-neutral-900 dark:text-stone-100">
                      Recent Activity &amp; Orders ({orders.length})
                    </h2>
                    <p className="text-[11px] text-neutral-500 dark:text-stone-400">
                      {activeOrdersCount} active deliveries · Reorder past items in one tap
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onNavigateTab('orders')}
                    className="px-3 py-1.5 rounded-xl bg-[#e6f7f4] dark:bg-[#133834] text-[#0E766E] dark:text-[#5eead4] text-xs font-semibold hover:bg-[#d2f0eb] transition-colors whitespace-nowrap"
                  >
                    Track All
                  </button>
                </div>

                <div className="divide-y divide-neutral-100 dark:divide-white/10">
                  {orders.slice(0, 4).map((o) => (
                    <div
                      key={o.id}
                      className="py-3 first:pt-0 last:pb-0 flex items-center justify-between gap-3 text-xs"
                    >
                      <div className="min-w-0">
                        <p className="font-semibold text-neutral-900 dark:text-stone-100 truncate">
                          {o.shopName || o.productName || 'Custom Sourcing'} · #{o.id}
                        </p>
                        <p className="text-neutral-500 dark:text-stone-400 mt-0.5">
                          <span className="capitalize">{o.status.replace(/_/g, ' ')}</span> · PKR{' '}
                          <span className="font-mono tabular-nums">
                            {o.totalPkr.toLocaleString()}
                          </span>
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          onReorder(o);
                          showToast(`Order #${o.id} items added for reorder.`);
                        }}
                        className="px-3 py-1.5 rounded-xl border border-neutral-200 dark:border-stone-700 font-semibold text-neutral-800 dark:text-stone-200 hover:border-[#0E766E] hover:text-[#0E766E] transition-colors whitespace-nowrap shrink-0"
                      >
                        Reorder
                      </button>
                    </div>
                  ))}
                  {orders.length === 0 && (
                    <p className="py-6 text-center text-xs text-neutral-500 dark:text-stone-400">
                      No orders yet. Explore local Clifton &amp; DHA shops to place your first order.
                    </p>
                  )}
                </div>
              </div>
            </div>
          )}

          {showcaseTab === 'briefs' && (
            <section className="bg-white dark:bg-[#191f20] border border-black/[0.06] dark:border-white/10 rounded-3xl p-4 sm:p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-bold text-neutral-900 dark:text-stone-100">
                    My Custom Sourcing Briefs ({customOrders.length})
                  </h2>
                  <p className="text-[11px] text-neutral-500 dark:text-stone-400">
                    Requests posted to nearby Karachi merchants &amp; Flex riders
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigateTab('dropr_custom')}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#0E766E] hover:bg-[#095c55] text-white text-xs font-semibold whitespace-nowrap"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Post Brief</span>
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                {customOrders.map((o) => (
                  <div
                    key={o.id}
                    className="p-3.5 rounded-2xl border border-neutral-200 dark:border-stone-700 flex items-start justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="font-semibold text-neutral-900 dark:text-stone-100 truncate">
                        {o.productName || o.anythingPrompt || `Brief #${o.id}`}
                      </p>
                      <p className="text-neutral-500 dark:text-stone-400 mt-0.5">
                        {o.customStage || o.status} · Budget PKR{' '}
                        <span className="font-mono tabular-nums">
                          {(o.budgetCapPkr || o.totalPkr).toLocaleString()}
                        </span>
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {onToggleFavouriteRequest && (
                        <button
                          type="button"
                          onClick={() => onToggleFavouriteRequest(o.id)}
                          aria-label="Toggle favourite brief"
                          className={`p-1.5 rounded-lg border transition-colors ${
                            o.isFavouriteRequest
                              ? 'bg-[#e6f7f4] border-[#0E766E] text-[#0E766E]'
                              : 'border-neutral-200 dark:border-stone-700 text-neutral-400 hover:text-[#0E766E]'
                          }`}
                        >
                          <Heart
                            className={`w-3.5 h-3.5 ${o.isFavouriteRequest ? 'fill-current' : ''}`}
                          />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => onNavigateTab('orders')}
                        className="px-2.5 py-1.5 rounded-lg bg-[#e6f7f4] dark:bg-[#133834] text-[#0E766E] dark:text-[#5eead4] font-semibold"
                      >
                        View
                      </button>
                    </div>
                  </div>
                ))}
                {customOrders.length === 0 && (
                  <p className="col-span-full py-6 text-center text-xs text-neutral-500">
                    No sourcing briefs posted yet. Tap + Post Brief to find any item nearby.
                  </p>
                )}
              </div>
            </section>
          )}

          {showcaseTab === 'saved' && (
            <section className="bg-white dark:bg-[#191f20] border border-black/[0.06] dark:border-white/10 rounded-3xl p-4 sm:p-5 space-y-5">
              <div>
                <h2 className="text-sm font-bold text-neutral-900 dark:text-stone-100 mb-2.5">
                  Saved Products ({wishlistProducts.length})
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {wishlistProducts.map((p) => {
                    const watching = priceDropWatchIds.includes(p.id);
                    return (
                      <div
                        key={p.id}
                        className="p-3 rounded-2xl border border-neutral-200 dark:border-stone-700 flex items-center justify-between gap-2.5"
                      >
                        <div
                          role="button"
                          tabIndex={0}
                          onClick={() => onOpenProductDetail(p)}
                          onKeyDown={(e) => e.key === 'Enter' && onOpenProductDetail(p)}
                          className="flex items-center gap-3 min-w-0 cursor-pointer"
                        >
                          <div className="w-12 h-12 rounded-xl overflow-hidden bg-neutral-100 shrink-0">
                            <ImageWithFallback
                              src={p.image}
                              alt={p.name}
                              category={p.category}
                              className="w-full h-full object-cover"
                            />
                          </div>
                          <div className="min-w-0 text-xs">
                            <p className="font-semibold text-neutral-900 dark:text-stone-100 truncate">
                              {p.name}
                            </p>
                            <p className="font-mono font-semibold text-[#0E766E] dark:text-[#5eead4] tabular-nums">
                              PKR {(p.discountPricePkr ?? p.pricePkr).toLocaleString()}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          {onTogglePriceDropWatch && (
                            <button
                              type="button"
                              onClick={() => onTogglePriceDropWatch(p.id)}
                              title="Toggle price drop alert"
                              aria-label="Toggle price drop alert"
                              className={`p-1.5 rounded-lg border text-xs ${
                                watching
                                  ? 'bg-[#e6f7f4] border-[#0E766E] text-[#0E766E]'
                                  : 'border-neutral-200 dark:border-stone-700 text-neutral-400'
                              }`}
                            >
                              <Bell className="w-3.5 h-3.5" />
                            </button>
                          )}
                          {onToggleWishlist && (
                            <button
                              type="button"
                              onClick={() => onToggleWishlist(p.id)}
                              title="Remove from saved"
                              aria-label="Remove from saved"
                              className="p-1.5 rounded-lg border border-neutral-200 dark:border-stone-700 text-rose-500 hover:bg-rose-50"
                            >
                              <Heart className="w-3.5 h-3.5 fill-current" />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => {
                              onUpdateCart(p, 1, p.variations?.[0]);
                              showToast(`Added ${p.name} to bag.`);
                            }}
                            className="px-3 py-1.5 text-xs font-semibold text-white bg-[#0E766E] hover:bg-[#095c55] rounded-xl"
                          >
                            Add
                          </button>
                        </div>
                      </div>
                    );
                  })}
                  {wishlistProducts.length === 0 && (
                    <p className="col-span-full py-4 text-xs text-neutral-500">
                      No saved products yet. Tap the heart icon on any item in Explore.
                    </p>
                  )}
                </div>
              </div>

              {priceDropProducts.length > 0 && (
                <div className="pt-4 border-t border-neutral-100 dark:border-white/10">
                  <h3 className="text-xs font-bold text-neutral-900 dark:text-stone-100 mb-2">
                    Price Drop Watchlist ({priceDropProducts.length})
                  </h3>
                  <div className="flex flex-wrap gap-2">
                    {priceDropProducts.map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => onOpenProductDetail(p)}
                        className="px-3 py-1.5 rounded-xl bg-[#e6f7f4] dark:bg-[#133834] text-xs font-semibold text-[#0E766E] dark:text-[#5eead4]"
                      >
                        {p.name} · PKR {(p.discountPricePkr ?? p.pricePkr).toLocaleString()}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="pt-4 border-t border-neutral-100 dark:border-white/10">
                <h3 className="text-sm font-bold text-neutral-900 dark:text-stone-100 mb-2.5">
                  Favourite Shops ({favShops.length})
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {favShops.map((s) => (
                    <div
                      key={s.id}
                      className="p-3 rounded-2xl border border-neutral-200 dark:border-stone-700 flex items-center justify-between gap-2.5"
                    >
                      <button
                        type="button"
                        onClick={() => onOpenShopDetail(s)}
                        className="flex items-center gap-3 min-w-0 text-left"
                      >
                        <Store className="w-5 h-5 text-[#0E766E] dark:text-[#5eead4] shrink-0" />
                        <div className="min-w-0 text-xs">
                          <p className="font-semibold text-neutral-900 dark:text-stone-100 truncate">
                            {s.name}
                          </p>
                          <p className="text-neutral-500">
                            {s.rating}★ · {s.etaMinutes} min · {s.zone}
                          </p>
                        </div>
                      </button>
                      {onToggleFavouriteShop && (
                        <button
                          type="button"
                          onClick={() => onToggleFavouriteShop(s.id)}
                          aria-label={`Remove ${s.name} from favourites`}
                          className="p-1.5 rounded-lg border border-neutral-200 dark:border-stone-700 text-rose-500"
                        >
                          <Heart className="w-3.5 h-3.5 fill-current" />
                        </button>
                      )}
                    </div>
                  ))}
                  {favShops.length === 0 && (
                    <p className="col-span-full py-4 text-xs text-neutral-500">
                      No favourite shops saved yet.
                    </p>
                  )}
                </div>
              </div>
            </section>
          )}

          {showcaseTab === 'reviews' && (
            <section className="bg-white dark:bg-[#191f20] border border-black/[0.06] dark:border-white/10 rounded-3xl p-4 sm:p-5 space-y-3">
              <h2 className="text-sm font-bold text-neutral-900 dark:text-stone-100">
                My Store &amp; Rider Reviews ({reviewedOrders.length})
              </h2>
              <div className="divide-y divide-neutral-100 dark:divide-white/10 text-xs">
                {reviewedOrders.map((o) => (
                  <div key={o.id} className="py-3 space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-neutral-900 dark:text-stone-100">
                        {o.shopName} · Order #{o.id}
                      </span>
                      <span className="inline-flex items-center gap-1 text-amber-500 font-semibold">
                        <Star className="w-3.5 h-3.5 fill-current" />
                        {o.rating}/5 Shop · {o.riderRating || o.rating}/5 Rider
                      </span>
                    </div>
                    <p className="text-neutral-600 dark:text-stone-300">{o.reviewComment}</p>
                  </div>
                ))}
                {reviewedOrders.length === 0 && (
                  <p className="py-6 text-center text-neutral-500">
                    No reviews submitted yet. Rate delivered orders to help neighbours shop smarter.
                  </p>
                )}
              </div>
            </section>
          )}

          {showcaseTab === 'notes' && (
            <section className="bg-white dark:bg-[#191f20] border border-black/[0.06] dark:border-white/10 rounded-3xl p-4 sm:p-5 space-y-4 text-xs">
              <div>
                <h2 className="text-sm font-bold text-neutral-900 dark:text-stone-100">
                  Private Shopping Notes
                </h2>
                <p className="text-neutral-500 dark:text-stone-400 mt-0.5">
                  Saved privately on this device for your weekly grocery lists &amp; pharmacy reminders.
                </p>
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const clean = privateNoteInput.trim();
                  if (!clean) return;
                  setPrivateNotes((prev) => [
                    {
                      id: `note_${Date.now()}`,
                      text: clean,
                      createdAt: new Date().toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit',
                      }),
                    },
                    ...prev,
                  ]);
                  setPrivateNoteInput('');
                }}
                className="flex gap-2"
              >
                <input
                  type="text"
                  value={privateNoteInput}
                  onChange={(e) => setPrivateNoteInput(e.target.value)}
                  placeholder="Write a private shopping reminder..."
                  className="flex-1 min-h-[38px] px-3 py-2 rounded-xl border border-neutral-200 dark:border-stone-700 bg-[#f4f7f7] dark:bg-stone-800 text-neutral-900 dark:text-stone-100"
                />
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-[#0E766E] hover:bg-[#095c55] text-white font-semibold whitespace-nowrap"
                >
                  Save Note
                </button>
              </form>

              <div className="divide-y divide-neutral-100 dark:divide-white/10">
                {privateNotes.map((n) => (
                  <div key={n.id} className="py-2.5 flex items-center justify-between gap-3">
                    <div>
                      <p className="text-neutral-900 dark:text-stone-100">{n.text}</p>
                      <p className="text-[11px] text-neutral-400">{n.createdAt}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setPrivateNotes((prev) => prev.filter((item) => item.id !== n.id))
                      }
                      aria-label="Delete note"
                      className="p-1.5 text-neutral-400 hover:text-red-600 rounded-lg"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>
      ) : (
        /* ===================================================================
           MODE B: FULL ACCOUNT & PAYMENT SETTINGS HUB + 12 SUB-PANELS
        =================================================================== */
        <div key="account-settings-mode" className="space-y-3 animate-fade-in">
          {/* Top Return to Profile Showcase Bar */}
          <div className="bg-white dark:bg-[#191f20] border border-neutral-200 dark:border-stone-800 rounded-2xl p-2.5 sm:p-3 flex flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => {
                setOpenedPanel(null);
                setSettingsOpen(false);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-neutral-800 dark:text-stone-100 bg-[#f4f7f7] dark:bg-stone-800 hover:bg-[#e6f7f4] dark:hover:bg-stone-700 border border-neutral-200 dark:border-stone-700 rounded-xl whitespace-nowrap"
            >
              <ArrowLeft className="w-3.5 h-3.5 text-[#0E766E] dark:text-[#5eead4]" />
              <span>Back to Profile Showcase</span>
            </button>

            <div className="flex items-center gap-2">
              {onSwitchToMerchant && (
                <button
                  type="button"
                  onClick={onSwitchToMerchant}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#0E766E] dark:text-[#5eead4] bg-[#e6f7f4] dark:bg-[#133834] rounded-xl hover:opacity-90 whitespace-nowrap"
                >
                  <Store className="w-3.5 h-3.5" />
                  <span>Merchant Studio</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => openAccountTab('wallet')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-mono font-semibold text-white bg-[#0E766E] hover:bg-[#095c55] rounded-xl tabular-nums whitespace-nowrap"
              >
                <Wallet className="w-3.5 h-3.5" />
                <span>PKR {walletBalancePkr.toLocaleString()}</span>
              </button>
            </div>
          </div>

          {openedPanel === null ? (
            <div key="account-hub" className="space-y-3 animate-slide-in-left">
              {/* Top Profile & Wallet Cards */}
              <section className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-stretch">
                {/* Profile Header Card */}
                <div className="lg:col-span-7 bg-white dark:bg-[#191f20] border border-neutral-200 dark:border-stone-800 rounded-2xl p-3 sm:p-4 flex flex-col justify-between gap-3">
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div className="flex items-center gap-4 min-w-0">
                      {profile.avatarUrl ? (
                        <img
                          src={profile.avatarUrl}
                          alt={profile.name}
                          className="w-16 h-16 rounded-2xl object-cover border border-neutral-200 dark:border-stone-700 shrink-0"
                        />
                      ) : (
                        <div className="w-16 h-16 rounded-2xl bg-[#e6f7f4] dark:bg-[#133834] border border-[#99dfd6] dark:border-[#1e5750] flex items-center justify-center text-xl font-bold text-[#0E766E] dark:text-[#5eead4] shrink-0">
                          {initials}
                        </div>
                      )}

                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2 text-xs text-[#0E766E] dark:text-[#5eead4] font-semibold">
                          <ShieldCheck className="w-3.5 h-3.5" />
                          <span>{profile.verified ? 'Verified Account' : 'Unverified'}</span>
                          <span aria-hidden="true">·</span>
                          <span>{hasDroprPlus ? `${brandName} Plus` : 'Standard Member'}</span>
                          <span aria-hidden="true">·</span>
                          <span className="capitalize">{profile.accountMode} Mode</span>
                        </div>
                        <h1 className="text-xl sm:text-2xl font-semibold text-neutral-900 dark:text-stone-100 truncate mt-0.5">
                          {profile.accountMode === 'business' ? profile.businessName : profile.name}
                        </h1>
                        <p className="text-xs text-neutral-500 dark:text-stone-400 mt-0.5 truncate">
                          {profile.phone} · {profile.email}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateProfile({
                            accountMode:
                              profile.accountMode === 'personal' ? 'business' : 'personal',
                          })
                        }
                        className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium bg-[#f4f7f7] dark:bg-stone-800 border border-neutral-200 dark:border-stone-700 rounded-xl text-neutral-800 dark:text-stone-200 whitespace-nowrap"
                      >
                        <Briefcase className="w-3.5 h-3.5 text-[#0E766E] dark:text-[#5eead4]" />
                        <span>
                          {profile.accountMode === 'business' ? 'Switch Personal' : 'Business Mode'}
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingProfile((v) => !v)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-[#0E766E] hover:bg-[#095c55] text-white rounded-xl whitespace-nowrap"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        <span>{editingProfile ? 'Close' : 'Edit Profile'}</span>
                      </button>
                    </div>
                  </div>

                  {editingProfile ? (
                    <div className="pt-4 border-t border-neutral-200 dark:border-stone-800 space-y-3 text-xs">
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                        <input
                          type="text"
                          value={draftName}
                          onChange={(e) => setDraftName(e.target.value)}
                          placeholder="Full Name"
                          className="px-3 py-2 min-h-[38px] rounded-xl border border-neutral-200 dark:border-stone-700 bg-[#f4f7f7] dark:bg-stone-800 text-neutral-900 dark:text-stone-100"
                        />
                        <input
                          type="text"
                          value={draftPhone}
                          onChange={(e) => setDraftPhone(e.target.value)}
                          placeholder="Phone Number"
                          className="px-3 py-2 min-h-[38px] rounded-xl border border-neutral-200 dark:border-stone-700 bg-[#f4f7f7] dark:bg-stone-800 text-neutral-900 dark:text-stone-100"
                        />
                        <input
                          type="email"
                          value={draftEmail}
                          onChange={(e) => setDraftEmail(e.target.value)}
                          placeholder="Email Address"
                          className="px-3 py-2 min-h-[38px] rounded-xl border border-neutral-200 dark:border-stone-700 bg-[#f4f7f7] dark:bg-stone-800 text-neutral-900 dark:text-stone-100"
                        />
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <input
                          type="text"
                          value={draftBusinessName}
                          onChange={(e) => setDraftBusinessName(e.target.value)}
                          placeholder="Business Company Name"
                          className="px-3 py-2 min-h-[38px] rounded-xl border border-neutral-200 dark:border-stone-700 bg-[#f4f7f7] dark:bg-stone-800 text-neutral-900 dark:text-stone-100"
                        />
                        <input
                          type="text"
                          value={draftBusinessNtn}
                          onChange={(e) => setDraftBusinessNtn(e.target.value)}
                          placeholder="Business NTN"
                          className="px-3 py-2 min-h-[38px] rounded-xl border border-neutral-200 dark:border-stone-700 bg-[#f4f7f7] dark:bg-stone-800 text-neutral-900 dark:text-stone-100"
                        />
                      </div>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <label className="inline-flex items-center gap-2 text-xs text-neutral-600 dark:text-stone-400 cursor-pointer">
                          <span>Upload Profile Photo</span>
                          <input
                            type="file"
                            accept="image/*"
                            className="hidden"
                            onChange={(e) =>
                              handleUploadImage(e, 'avatarUrl', 'Profile photo updated.')
                            }
                          />
                        </label>
                        <button
                          type="button"
                          disabled={submittingAction === 'profile'}
                          onClick={() =>
                            runAccountSubmit('profile', () => {
                              onUpdateProfile({
                                name: draftName.trim() || profile.name,
                                phone: draftPhone.trim() || profile.phone,
                                email: draftEmail.trim() || profile.email,
                                buyerBio: draftBuyerBio.trim() || buyerBioText,
                                businessName: draftBusinessName.trim() || profile.businessName,
                                businessNtn: draftBusinessNtn.trim() || profile.businessNtn,
                              });
                              setEditingProfile(false);
                              showToast('Profile details saved.');
                            })
                          }
                          className="inline-flex items-center gap-1.5 px-4 py-2 font-semibold text-white bg-[#0E766E] hover:bg-[#095c55] disabled:opacity-60 rounded-xl"
                        >
                          {submittingAction === 'profile' && (
                            <Loader2 className="w-3.5 h-3.5 animate-spin motion-reduce:animate-none" />
                          )}
                          <span>{submittingAction === 'profile' ? 'Saving...' : 'Save Profile'}</span>
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-3 border-t border-neutral-100 dark:border-stone-800 text-xs">
                      <button
                        type="button"
                        onClick={() => onNavigateTab('orders')}
                        className="p-3 rounded-xl bg-[#f4f7f7] dark:bg-stone-800 hover:border-[#0E766E] border border-neutral-200 dark:border-stone-700 text-left"
                      >
                        <p className="text-neutral-500 dark:text-stone-400">My Orders</p>
                        <p className="font-mono font-bold text-base text-neutral-900 dark:text-stone-100 mt-0.5 tabular-nums">
                          {orders.length}
                        </p>
                      </button>
                      <button
                        type="button"
                        onClick={() => onNavigateTab('orders')}
                        className="p-3 rounded-xl bg-[#f4f7f7] dark:bg-stone-800 hover:border-[#0E766E] border border-neutral-200 dark:border-stone-700 text-left"
                      >
                        <p className="text-neutral-500 dark:text-stone-400">Active Deliveries</p>
                        <p className="font-mono font-bold text-base text-[#0E766E] dark:text-[#5eead4] mt-0.5 tabular-nums">
                          {activeOrdersCount} Live
                        </p>
                      </button>
                      <button
                        type="button"
                        onClick={() => openAccountTab('addresses')}
                        className="p-3 rounded-xl bg-[#f4f7f7] dark:bg-stone-800 hover:border-[#0E766E] border border-neutral-200 dark:border-stone-700 text-left"
                      >
                        <p className="text-neutral-500 dark:text-stone-400">Saved Addresses</p>
                        <p className="font-mono font-bold text-base text-neutral-900 dark:text-stone-100 mt-0.5 tabular-nums">
                          {savedAddresses.length}
                        </p>
                      </button>
                      <button
                        type="button"
                        onClick={() => openAccountTab('rewards')}
                        className="p-3 rounded-xl bg-[#f4f7f7] dark:bg-stone-800 hover:border-[#0E766E] border border-neutral-200 dark:border-stone-700 text-left"
                      >
                        <p className="text-neutral-500 dark:text-stone-400">Reward Points</p>
                        <p className="font-mono font-bold text-base text-neutral-900 dark:text-stone-100 mt-0.5 tabular-nums">
                          {profile.rewardPoints}
                        </p>
                      </button>
                    </div>
                  )}

                  {/* Live Sync Bar inside Account Settings */}
                  <div className="pt-2.5 border-t border-neutral-100 dark:border-stone-800 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-2 min-w-0">
                      <div className="w-8 h-8 rounded-xl bg-[#e6f7f4] dark:bg-[#133834] border border-[#b8e8e0] dark:border-[#1e5750] flex items-center justify-center shrink-0">
                        {isOffline ? (
                          <WifiOff className="w-4 h-4 text-amber-600" />
                        ) : (
                          <Cloud className="w-4 h-4 text-[#0E766E] dark:text-[#5eead4]" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <p className="font-semibold text-neutral-900 dark:text-stone-100 truncate">
                          {authUser
                            ? `Live Sync Active · ${authUser.displayName || authUser.email}`
                            : 'Cloud Live Sync (Google)'}
                        </p>
                        <p className="text-[11px] text-neutral-500 dark:text-stone-400 truncate">
                          {authUser
                            ? 'Orders, real-time GPS tracking & rider chat synced across devices'
                            : 'Sign in with Google or email to sync orders & wallet across devices'}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {authUser ? (
                        <>
                          <button
                            type="button"
                            onClick={() => openAccountTab('live_sync')}
                            className="px-3 py-1.5 text-xs font-medium bg-[#f4f7f7] dark:bg-stone-800 border border-neutral-200 dark:border-stone-700 rounded-xl hover:border-[#0E766E]"
                          >
                            Sync Details
                          </button>
                          <button
                            type="button"
                            onClick={onSignOutGoogle}
                            disabled={isAuthBusy}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-red-600 bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900/50 rounded-xl hover:bg-red-100"
                          >
                            <LogOut className="w-3.5 h-3.5" />
                            <span>{isAuthBusy ? 'Signing out...' : 'Sign Out'}</span>
                          </button>
                        </>
                      ) : (
                        <button
                          type="button"
                          onClick={() =>
                            onOpenAuthModal ? onOpenAuthModal('signin', 'buyer') : onSignInGoogle?.()
                          }
                          disabled={isAuthBusy}
                          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-[#0E766E] hover:bg-[#095c55] disabled:opacity-60 rounded-xl whitespace-nowrap"
                        >
                          {isAuthBusy ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin motion-reduce:animate-none" />
                          ) : (
                            <LogIn className="w-3.5 h-3.5" />
                          )}
                          <span>{isAuthBusy ? 'Signing in...' : 'Sign In / Sync'}</span>
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                {/* Deep Teal Buyer Wallet Top Card */}
                <div className="lg:col-span-5 bg-gradient-to-br from-[#074742] via-[#0b615a] to-[#0E766E] text-white rounded-2xl p-3.5 sm:p-4 flex flex-col justify-between gap-3 shadow-sm">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-xs text-[#b8ece6]">{brandName} Wallet · Available Balance</p>
                      <p className="text-3xl font-bold font-mono tabular-nums mt-1">
                        PKR {walletBalancePkr.toLocaleString()}
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={submittingAction === 'deposit'}
                      onClick={() => void handleWalletDeposit(1000)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-white/15 hover:bg-white/25 border border-white/20 text-white rounded-xl whitespace-nowrap shrink-0 transition-colors"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>PKR 1,000</span>
                    </button>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5 pt-3 border-t border-white/15 text-xs">
                    <div>
                      <p className="text-[#b8ece6]">Withdrawable</p>
                      <p className="font-mono font-semibold tabular-nums">
                        PKR {walletBuckets.withdrawablePkr.toLocaleString()}
                      </p>
                    </div>
                    <div>
                      <p className="text-[#b8ece6]">Refund Balance</p>
                      <p className="font-mono font-semibold tabular-nums">
                        PKR {walletBuckets.refundCreditPkr.toLocaleString()}
                      </p>
                    </div>
                    <div>
                      <p className="text-[#b8ece6]">Cashback Balance</p>
                      <p className="font-mono font-semibold tabular-nums">
                        PKR {walletBuckets.cashbackPkr.toLocaleString()}
                      </p>
                    </div>
                    <div>
                      <p className="text-[#b8ece6]">Promo Credits</p>
                      <p className="font-mono font-semibold tabular-nums">
                        PKR {walletBuckets.promoCreditPkr.toLocaleString()}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center justify-between text-xs pt-2 border-t border-white/15">
                    <button
                      type="button"
                      onClick={() => openAccountTab('wallet')}
                      className="text-[#99f6e4] hover:underline font-semibold"
                    >
                      Deposit, Withdraw &amp; History
                    </button>
                    <button
                      type="button"
                      onClick={handleDownloadStatement}
                      className="text-white/85 hover:text-white inline-flex items-center gap-1"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Statement</span>
                    </button>
                  </div>
                </div>
              </section>

              {notice && (
                <div
                  className={`flex items-center gap-2 p-3.5 rounded-xl border text-xs ${
                    noticeTone === 'error'
                      ? 'bg-red-50 dark:bg-red-950/30 border-red-200 dark:border-red-900 text-red-900 dark:text-red-200'
                      : 'bg-[#e6f7f4] dark:bg-[#133834] border-[#99dfd6] dark:border-[#1e5750] text-neutral-900 dark:text-stone-100'
                  }`}
                >
                  <CheckCircle2 className="w-4 h-4 text-[#0E766E] dark:text-[#5eead4] shrink-0" />
                  <span>{notice}</span>
                </div>
              )}

              {/* Account Menu Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 items-start">
                {menuGroups.map((group) => (
                  <section
                    key={group.heading}
                    className="bg-white dark:bg-[#191f20] border border-neutral-200 dark:border-stone-800 rounded-2xl p-3 space-y-2"
                  >
                    <p className="px-2 text-[11px] font-semibold text-neutral-500 dark:text-stone-400 tracking-wide">
                      {group.heading}
                    </p>
                    <div className="space-y-1">
                      {group.items.map((item) => {
                        const Icon = item.icon;
                        return (
                          <button
                            key={item.id}
                            type="button"
                            onClick={item.onClick}
                            className="w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl text-xs font-medium transition-colors text-neutral-800 dark:text-stone-200 hover:bg-[#e6f7f4] dark:hover:bg-stone-800"
                          >
                            <span className="flex items-center gap-2.5 min-w-0">
                              <Icon className="w-4 h-4 shrink-0 text-[#0E766E] dark:text-[#5eead4]" />
                              <span className="truncate">{item.label}</span>
                            </span>
                            <span className="flex items-center gap-1.5 shrink-0">
                              {item.meta && (
                                <span className="font-mono tabular-nums text-[11px] text-neutral-500 dark:text-stone-400">
                                  {item.meta}
                                </span>
                              )}
                              <ChevronRight className="w-3.5 h-3.5 opacity-70" />
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </section>
                ))}

                <section className="md:col-span-2 bg-white dark:bg-[#191f20] border border-neutral-200 dark:border-stone-800 rounded-2xl p-3">
                  <button
                    type="button"
                    onClick={() => setLogoutConfirmOpen((v) => !v)}
                    className="w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-semibold text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30"
                  >
                    <span className="flex items-center gap-2">
                      <LogOut className="w-4 h-4" />
                      <span>Logout</span>
                    </span>
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>

                  {logoutConfirmOpen && (
                    <div className="mt-2 p-3 rounded-xl bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900 text-xs space-y-2">
                      <p className="text-red-900 dark:text-red-200 font-medium">
                        Sign out of this device session?
                      </p>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setLogoutConfirmOpen(false);
                            if (authUser && onSignOutGoogle) {
                              onSignOutGoogle();
                            } else {
                              showToast('Signed out safely. Re-authenticated in preview mode.');
                            }
                          }}
                          className="px-3 py-1.5 bg-red-600 text-white font-semibold rounded-lg"
                        >
                          Confirm Logout
                        </button>
                        <button
                          type="button"
                          onClick={() => setLogoutConfirmOpen(false)}
                          className="px-3 py-1.5 bg-white dark:bg-stone-800 border border-neutral-200 dark:border-stone-700 rounded-lg"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  )}
                </section>
              </div>
            </div>
          ) : (
            <div key={`account-panel-${openedPanel}`} className="space-y-3 animate-slide-in-right">
              {/* Dedicated Opened Account Sub-Tab Header + Quick Tab Strip */}
              <div className="bg-white dark:bg-[#191f20] border border-neutral-200 dark:border-stone-800 rounded-2xl p-2.5 sm:p-3 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => setOpenedPanel(null)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-neutral-800 dark:text-stone-100 bg-[#f4f7f7] dark:bg-stone-800 hover:bg-[#e6f7f4] dark:hover:bg-stone-700 border border-neutral-200 dark:border-stone-700 rounded-xl whitespace-nowrap"
                  >
                    <ArrowLeft className="w-3.5 h-3.5 text-[#0E766E] dark:text-[#5eead4]" />
                    <span>All Account Settings</span>
                  </button>

                  <span className="text-xs font-semibold text-[#0E766E] dark:text-[#5eead4]">
                    {ACCOUNT_TABS_META.find((t) => t.id === openedPanel)?.label}
                  </span>
                </div>

                <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
                  {ACCOUNT_TABS_META.map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setOpenedPanel(tab.id)}
                      className={`px-3 py-1.5 text-xs font-semibold rounded-xl border whitespace-nowrap shrink-0 transition-colors ${
                        openedPanel === tab.id
                          ? 'bg-[#0E766E] text-white border-[#0E766E]'
                          : 'bg-[#f4f7f7] dark:bg-stone-800 text-neutral-700 dark:text-stone-300 border-neutral-200 dark:border-stone-700 hover:border-[#0E766E]'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>
              </div>

              {notice && (
                <div
                  className={`flex items-center gap-2 p-3.5 rounded-xl border text-xs ${
                    noticeTone === 'error'
                      ? 'bg-red-50 dark:bg-red-950/30 border-red-200 dark:border-red-900 text-red-900 dark:text-red-200'
                      : 'bg-[#e6f7f4] dark:bg-[#133834] border-[#99dfd6] dark:border-[#1e5750] text-neutral-900 dark:text-stone-100'
                  }`}
                >
                  <CheckCircle2 className="w-4 h-4 text-[#0E766E] dark:text-[#5eead4] shrink-0" />
                  <span>{notice}</span>
                </div>
              )}

              {/* Dedicated Opened Tab Panel */}
              <div className="bg-white dark:bg-[#191f20] border border-neutral-200 dark:border-stone-800 rounded-2xl p-3 sm:p-4 space-y-3">
                {/* =========================================================
                    PANEL: SHOPPING HUB
                ========================================================= */}
                {activePanel === 'shopping' && (
                  <div className="space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <h2 className="text-lg font-semibold text-neutral-900 dark:text-stone-100">
                          My Shopping Hub
                        </h2>
                        <p className="text-xs text-neutral-500 dark:text-stone-400">
                          Wishlist, saved stores, recently viewed, buy again, reviews, refunds &amp; custom requests
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => onNavigateTab('orders')}
                        className="px-3.5 py-2 text-xs font-semibold text-white bg-[#0E766E] hover:bg-[#095c55] rounded-xl whitespace-nowrap"
                      >
                        Open Full Orders Screen
                      </button>
                    </div>

                    <div className="flex items-center gap-2 overflow-x-auto pb-1">
                      {(
                        [
                          { id: 'wishlist', label: `Wishlist (${wishlistProducts.length})` },
                          { id: 'shops', label: `Favourite Shops (${favShops.length})` },
                          { id: 'recent', label: `Recently Viewed (${recentProducts.length})` },
                          { id: 'buy_again', label: `Buy Again (${buyAgainProducts.length})` },
                          { id: 'reviews', label: `My Reviews (${reviewedOrders.length})` },
                          { id: 'refunds', label: `Returns & Refunds (${refunds.length})` },
                          { id: 'custom', label: `Custom Requests (${customOrders.length})` },
                        ] as const
                      ).map((t) => (
                        <button
                          key={t.id}
                          type="button"
                          onClick={() => setShoppingSubTab(t.id)}
                          className={`px-3.5 py-2 text-xs font-semibold rounded-xl border whitespace-nowrap shrink-0 ${
                            shoppingSubTab === t.id
                              ? 'bg-[#0E766E] text-white border-[#0E766E]'
                              : 'bg-[#f4f7f7] dark:bg-stone-800 text-neutral-700 dark:text-stone-300 border-neutral-200 dark:border-stone-700'
                          }`}
                        >
                          {t.label}
                        </button>
                      ))}
                    </div>

                    {(shoppingSubTab === 'wishlist' ||
                      shoppingSubTab === 'recent' ||
                      shoppingSubTab === 'buy_again') && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        {(shoppingSubTab === 'wishlist'
                          ? wishlistProducts
                          : shoppingSubTab === 'recent'
                          ? recentProducts
                          : buyAgainProducts
                        ).map((p) => (
                          <div
                            key={p.id}
                            className="p-3 rounded-xl border border-neutral-200 dark:border-stone-700 flex items-center justify-between gap-3"
                          >
                            <div
                              role="button"
                              tabIndex={0}
                              onClick={() => onOpenProductDetail(p)}
                              onKeyDown={(e) => e.key === 'Enter' && onOpenProductDetail(p)}
                              className="flex items-center gap-3 min-w-0 cursor-pointer"
                            >
                              <div className="w-12 h-12 rounded-lg overflow-hidden bg-neutral-100 shrink-0">
                                <ImageWithFallback
                                  src={p.image}
                                  alt={p.name}
                                  category={p.category}
                                  className="w-full h-full object-cover"
                                />
                              </div>
                              <div className="min-w-0 text-xs">
                                <p className="font-semibold text-neutral-900 dark:text-stone-100 truncate">
                                  {p.name}
                                </p>
                                <p className="font-mono text-[#0E766E] dark:text-[#5eead4]">
                                  PKR {(p.discountPricePkr ?? p.pricePkr).toLocaleString()}
                                </p>
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() => {
                                onUpdateCart(p, 1, p.variations?.[0]);
                                showToast(`Added ${p.name} to bag.`);
                              }}
                              className="px-3 py-1.5 text-xs font-semibold text-white bg-[#0E766E] hover:bg-[#095c55] rounded-lg shrink-0"
                            >
                              Add
                            </button>
                          </div>
                        ))}
                        {(shoppingSubTab === 'wishlist'
                          ? wishlistProducts
                          : shoppingSubTab === 'recent'
                          ? recentProducts
                          : buyAgainProducts
                        ).length === 0 && (
                          <p className="text-xs text-neutral-500 col-span-full py-6 text-center">
                            No products in this list yet.
                          </p>
                        )}
                      </div>
                    )}

                    {shoppingSubTab === 'shops' && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        {favShops.map((s) => (
                          <button
                            key={s.id}
                            type="button"
                            onClick={() => onOpenShopDetail(s)}
                            className="p-3.5 rounded-xl border border-neutral-200 dark:border-stone-700 text-left flex items-center justify-between gap-3 hover:border-[#0E766E]"
                          >
                            <div className="flex items-center gap-3 min-w-0">
                              <Store className="w-5 h-5 text-[#0E766E] dark:text-[#5eead4] shrink-0" />
                              <div className="min-w-0 text-xs">
                                <p className="font-semibold text-neutral-900 dark:text-stone-100 truncate">
                                  {s.name}
                                </p>
                                <p className="text-neutral-500">
                                  {s.rating}★ · {s.etaMinutes} min · {s.zone}
                                </p>
                              </div>
                            </div>
                            <ChevronRight className="w-4 h-4 text-neutral-400" />
                          </button>
                        ))}
                      </div>
                    )}

                    {shoppingSubTab === 'reviews' && (
                      <div className="divide-y divide-neutral-200 dark:divide-stone-800 text-xs">
                        {reviewedOrders.map((o) => (
                          <div key={o.id} className="py-3 space-y-1">
                            <div className="flex items-center justify-between">
                              <span className="font-semibold text-neutral-900 dark:text-stone-100">
                                {o.shopName} · Order #{o.id}
                              </span>
                              <span className="inline-flex items-center gap-1 text-amber-500 font-semibold">
                                <Star className="w-3.5 h-3.5 fill-current" />
                                {o.rating}/5 Shop · {o.riderRating || o.rating}/5 Rider
                              </span>
                            </div>
                            <p className="text-neutral-600 dark:text-stone-300">{o.reviewComment}</p>
                          </div>
                        ))}
                      </div>
                    )}

                    {shoppingSubTab === 'refunds' && (
                      <div className="divide-y divide-neutral-200 dark:divide-stone-800 text-xs">
                        {refunds.map((r) => (
                          <div key={r.id} className="py-3 flex items-center justify-between gap-3">
                            <div>
                              <p className="font-semibold text-neutral-900 dark:text-stone-100">
                                #{r.id} · Order #{r.orderId} ({r.shopName})
                              </p>
                              <p className="text-neutral-500">{r.reason}</p>
                            </div>
                            <div className="text-right">
                              <p className="font-mono font-bold text-[#0E766E] dark:text-[#5eead4]">
                                PKR {r.amountPkr.toLocaleString()}
                              </p>
                              <p className="capitalize text-neutral-500">{r.status}</p>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}

                    {shoppingSubTab === 'custom' && (
                      <div className="space-y-2.5 text-xs">
                        {customOrders.map((o) => (
                          <div
                            key={o.id}
                            className="p-3.5 rounded-xl border border-neutral-200 dark:border-stone-700 flex items-center justify-between gap-3"
                          >
                            <div>
                              <p className="font-semibold text-neutral-900 dark:text-stone-100">
                                #{o.id} · {o.productName || o.anythingPrompt}
                              </p>
                              <p className="text-neutral-500">
                                {o.customStage || o.status} · Budget PKR{' '}
                                {(o.budgetCapPkr || o.totalPkr).toLocaleString()}
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() => onNavigateTab('dropr_custom')}
                              className="px-3 py-1.5 font-semibold text-[#0E766E] bg-[#e6f7f4] rounded-lg"
                            >
                              Open {brandName} (+)
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {/* =========================================================
                    PANEL: WALLET & LEDGER (Real-Time Deposit & Withdraw)
                ========================================================= */}
                {activePanel === 'wallet' && (
                  <div className="space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <h2 className="text-lg font-semibold text-neutral-900 dark:text-stone-100">
                          {brandName} Wallet &amp; Ledger
                        </h2>
                        <p className="text-xs text-neutral-500 dark:text-stone-400">
                          Real-time JazzCash, Easypaisa &amp; Raast deposits, withdrawals &amp; separated credits
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateProfile({ walletPinSet: !profile.walletPinSet })
                        }
                        className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-xl border whitespace-nowrap ${
                          profile.walletPinSet
                            ? 'bg-[#e6f7f4] dark:bg-[#133834] border-[#99dfd6] dark:border-[#1e5750] text-[#0E766E] dark:text-[#5eead4]'
                            : 'bg-neutral-100 dark:bg-stone-800 border-neutral-200 dark:border-stone-700 text-neutral-700 dark:text-stone-200'
                        }`}
                      >
                        <Lock className="w-3.5 h-3.5" />
                        <span>{profile.walletPinSet ? 'Wallet PIN Lock On' : 'Enable Wallet PIN'}</span>
                      </button>
                    </div>

                    {/* 4 Separate Wallet Buckets */}
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
                      <div className="p-3 rounded-xl bg-[#f4f7f7] dark:bg-stone-800 border border-neutral-200 dark:border-stone-700">
                        <p className="text-neutral-500 dark:text-stone-400">Withdrawable Balance</p>
                        <p className="text-base font-mono font-bold text-neutral-900 dark:text-stone-100 mt-1 tabular-nums">
                          PKR {walletBuckets.withdrawablePkr.toLocaleString()}
                        </p>
                      </div>
                      <div className="p-3 rounded-xl bg-[#f4f7f7] dark:bg-stone-800 border border-neutral-200 dark:border-stone-700">
                        <p className="text-neutral-500 dark:text-stone-400">Refund Balance</p>
                        <p className="text-base font-mono font-bold text-[#0E766E] dark:text-[#5eead4] mt-1 tabular-nums">
                          PKR {walletBuckets.refundCreditPkr.toLocaleString()}
                        </p>
                      </div>
                      <div className="p-3 rounded-xl bg-[#f4f7f7] dark:bg-stone-800 border border-neutral-200 dark:border-stone-700">
                        <p className="text-neutral-500 dark:text-stone-400">Cashback Balance</p>
                        <p className="text-base font-mono font-bold text-neutral-900 dark:text-stone-100 mt-1 tabular-nums">
                          PKR {walletBuckets.cashbackPkr.toLocaleString()}
                        </p>
                      </div>
                      <div className="p-3 rounded-xl bg-[#f4f7f7] dark:bg-stone-800 border border-neutral-200 dark:border-stone-700">
                        <p className="text-neutral-500 dark:text-stone-400">Promotional Credits</p>
                        <p className="text-base font-mono font-bold text-neutral-900 dark:text-stone-100 mt-1 tabular-nums">
                          PKR {walletBuckets.promoCreditPkr.toLocaleString()}
                        </p>
                      </div>
                    </div>

                    {/* Deposit & Withdraw Controls */}
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 pt-3 border-t border-neutral-200 dark:border-stone-800 items-start">
                      <div className="space-y-2.5 text-xs">
                        <p className="font-semibold text-neutral-900 dark:text-stone-100">
                          Deposit Money (Real-Time Wallet Top-Up)
                        </p>
                        <div className="grid grid-cols-2 gap-1.5">
                          {WALLET_DEPOSIT_CHANNELS.map((ch) => (
                            <button
                              key={ch.id}
                              type="button"
                              onClick={() => setDepositChannel(ch.id)}
                              className={`px-2.5 py-2 rounded-xl border text-left font-medium transition-colors ${
                                depositChannel === ch.id
                                  ? 'bg-[#e6f7f4] dark:bg-[#133834] border-[#0E766E] text-[#0E766E] dark:text-[#5eead4]'
                                  : 'bg-[#f4f7f7] dark:bg-stone-800 border-neutral-200 dark:border-stone-700 text-neutral-700 dark:text-stone-300'
                              }`}
                            >
                              {ch.label}
                            </button>
                          ))}
                        </div>
                        <div className="grid grid-cols-4 gap-1.5">
                          {[500, 1000, 2500, 5000].map((amt) => (
                            <button
                              key={amt}
                              type="button"
                              disabled={submittingAction === 'deposit'}
                              onClick={() => void handleWalletDeposit(amt)}
                              className="px-2 py-2 min-h-[38px] font-mono font-semibold bg-[#e6f7f4] dark:bg-[#133834] hover:bg-[#d2f0eb] text-[#0E766E] dark:text-[#5eead4] border border-[#99dfd6] dark:border-[#1e5750] rounded-xl text-center whitespace-nowrap"
                            >
                              +{amt}
                            </button>
                          ))}
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                          <input
                            type="number"
                            min={100}
                            max={250000}
                            value={customDepositAmt}
                            onChange={(e) => setCustomDepositAmt(e.target.value)}
                            placeholder="Amount"
                            aria-label="Custom deposit amount in PKR"
                            className="sm:col-span-4 min-h-[38px] px-3 py-2 bg-[#f4f7f7] dark:bg-stone-800 border border-neutral-200 dark:border-stone-700 rounded-xl font-mono text-neutral-900 dark:text-stone-100"
                          />
                          <input
                            type="text"
                            value={depositRefNote}
                            onChange={(e) => setDepositRefNote(e.target.value)}
                            placeholder="Account / Mobile (optional)"
                            className="sm:col-span-5 min-h-[38px] px-3 py-2 bg-[#f4f7f7] dark:bg-stone-800 border border-neutral-200 dark:border-stone-700 rounded-xl text-neutral-900 dark:text-stone-100"
                          />
                          <button
                            type="button"
                            disabled={submittingAction === 'deposit'}
                            onClick={() => void handleWalletDeposit(Number(customDepositAmt))}
                            className="sm:col-span-3 min-h-[38px] inline-flex items-center justify-center gap-1 px-3 py-2 font-semibold text-white bg-[#0E766E] hover:bg-[#095c55] disabled:opacity-60 rounded-xl whitespace-nowrap"
                          >
                            {submittingAction === 'deposit' && (
                              <Loader2 className="w-3.5 h-3.5 animate-spin motion-reduce:animate-none" />
                            )}
                            <span>Deposit</span>
                          </button>
                        </div>
                      </div>

                      <div className="space-y-2.5 text-xs">
                        <p className="font-semibold text-neutral-900 dark:text-stone-100">
                          Withdraw Eligible Balance (Max PKR{' '}
                          {walletBuckets.withdrawablePkr.toLocaleString()})
                        </p>
                        <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-stretch">
                          <input
                            type="number"
                            min={100}
                            max={walletBuckets.withdrawablePkr}
                            value={withdrawAmount}
                            onChange={(e) => setWithdrawAmount(e.target.value)}
                            aria-label="Withdrawal amount in PKR"
                            className="sm:col-span-3 w-full min-h-[38px] px-3 py-2 bg-[#f4f7f7] dark:bg-stone-800 border border-neutral-200 dark:border-stone-700 rounded-xl font-mono text-neutral-900 dark:text-stone-100"
                          />
                          <select
                            value={withdrawDest}
                            onChange={(e) => setWithdrawDest(e.target.value)}
                            aria-label="Withdrawal destination"
                            className="sm:col-span-5 w-full min-h-[38px] px-3 py-2 bg-[#f4f7f7] dark:bg-stone-800 border border-neutral-200 dark:border-stone-700 rounded-xl text-neutral-900 dark:text-stone-100"
                          >
                            <option value="JazzCash · +92 300 1234567">
                              JazzCash · +92 300 1234567
                            </option>
                            <option value="Easypaisa · +92 345 9876543">
                              Easypaisa · +92 345 9876543
                            </option>
                            <option value="Meezan Raast IBAN · 9104">
                              Meezan Raast IBAN · 9104
                            </option>
                          </select>
                          <button
                            type="button"
                            disabled={submittingAction === 'withdraw'}
                            onClick={() => void handleWalletWithdraw()}
                            className="sm:col-span-4 w-full min-h-[38px] inline-flex items-center justify-center gap-1.5 px-3.5 py-2 font-semibold text-white bg-[#0E766E] hover:bg-[#095c55] disabled:opacity-60 rounded-xl whitespace-nowrap"
                          >
                            {submittingAction === 'withdraw' && (
                              <Loader2 className="w-3.5 h-3.5 animate-spin motion-reduce:animate-none" />
                            )}
                            <span>
                              {submittingAction === 'withdraw' ? 'Processing...' : 'Withdraw'}
                            </span>
                          </button>
                        </div>
                      </div>
                    </div>

                    {/* Transaction & Payment History + Statement */}
                    <div className="space-y-3 pt-2 border-t border-neutral-200 dark:border-stone-800">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-1 p-1 bg-neutral-100 dark:bg-stone-800 rounded-xl text-xs">
                          <button
                            type="button"
                            onClick={() => setWalletFilter('all')}
                            className={`px-3 py-1 rounded-lg font-medium ${
                              walletFilter === 'all'
                                ? 'bg-white dark:bg-stone-900 text-neutral-900 dark:text-stone-100 shadow-xs'
                                : 'text-neutral-600 dark:text-stone-400'
                            }`}
                          >
                            Transaction History
                          </button>
                          <button
                            type="button"
                            onClick={() => setWalletFilter('payments')}
                            className={`px-3 py-1 rounded-lg font-medium ${
                              walletFilter === 'payments'
                                ? 'bg-white dark:bg-stone-900 text-neutral-900 dark:text-stone-100 shadow-xs'
                                : 'text-neutral-600 dark:text-stone-400'
                            }`}
                          >
                            Order Payments
                          </button>
                        </div>
                        <button
                          type="button"
                          onClick={handleDownloadStatement}
                          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0E766E] dark:text-[#5eead4] hover:underline"
                        >
                          <Download className="w-3.5 h-3.5" />
                          <span>Download Wallet Statement</span>
                        </button>
                      </div>

                      <div className="divide-y divide-neutral-100 dark:divide-stone-800 text-xs max-h-64 overflow-y-auto">
                        {walletTxns
                          .filter((t) => (walletFilter === 'payments' ? t.type === 'debit' : true))
                          .map((t) => (
                            <div key={t.id} className="py-2.5 flex items-center justify-between gap-3">
                              <div>
                                <p className="font-medium text-neutral-900 dark:text-stone-100">
                                  {t.label}
                                </p>
                                <p className="text-neutral-500">
                                  {t.id} · {t.date}
                                </p>
                              </div>
                              <span
                                className={`font-mono font-semibold tabular-nums ${
                                  t.type === 'credit'
                                    ? 'text-[#0E766E] dark:text-[#5eead4]'
                                    : 'text-neutral-900 dark:text-stone-100'
                                }`}
                              >
                                {t.type === 'credit' ? '+' : '-'}PKR {t.amountPkr.toLocaleString()}
                              </span>
                            </div>
                          ))}
                      </div>
                    </div>
                  </div>
                )}

                {/* =========================================================
                    PANEL: ADDRESSES
                ========================================================= */}
                {activePanel === 'addresses' && (
                  <div className="space-y-5">
                    <div>
                      <h2 className="text-lg font-semibold text-neutral-900 dark:text-stone-100">
                        My Saved &amp; Gift Addresses
                      </h2>
                      <p className="text-xs text-neutral-500 dark:text-stone-400">
                        Home, Office, Family, and Gift addresses with building floor, map pins &amp; instructions
                      </p>
                    </div>

                    <div className="space-y-2.5">
                      {savedAddresses.map((addr) => {
                        const isDefault = addr.id === activeAddressId || addr.isDefault;
                        return (
                          <div
                            key={addr.id}
                            className={`p-4 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs ${
                              isDefault
                                ? 'bg-[#e6f7f4] dark:bg-stone-800 border-[#0E766E]'
                                : 'bg-white dark:bg-stone-900 border-neutral-200 dark:border-stone-700'
                            }`}
                          >
                            <div className="space-y-1">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="font-semibold text-neutral-900 dark:text-stone-100">
                                  {addr.label} · {addr.zone}
                                </span>
                                {isDefault && (
                                  <span className="text-[#0E766E] dark:text-[#5eead4] font-semibold">
                                    · Default Delivery Address
                                  </span>
                                )}
                                {addr.recipientName && (
                                  <span className="text-neutral-500">· For {addr.recipientName}</span>
                                )}
                              </div>
                              <p className="text-neutral-700 dark:text-stone-300">
                                {addr.street}
                                {addr.buildingFloor ? `, ${addr.buildingFloor}` : ''}
                              </p>
                              <p className="text-neutral-500">
                                {addr.mapPinLabel || '24.8138° N, 67.0299° E'} ·{' '}
                                {addr.contactPhone || profile.phone}
                                {addr.instructions ? ` · ${addr.instructions}` : ''}
                              </p>
                            </div>

                            <div className="flex items-center gap-2 shrink-0">
                              {!isDefault && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    onSelectAddress(addr);
                                    onUpdateAddress({ ...addr, isDefault: true });
                                    showToast(`${addr.label} set as default address.`);
                                  }}
                                  className="px-3 py-1.5 font-semibold text-[#0E766E] bg-white dark:bg-stone-900 border border-[#99dfd6] rounded-lg"
                                >
                                  Set Default
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingAddrId(addr.id);
                                  setAddrLabel(addr.label);
                                  setAddrZone(addr.zone);
                                  setAddrStreet(addr.street);
                                  setAddrBuilding(addr.buildingFloor || '');
                                  setAddrInstructions(addr.instructions || '');
                                  setAddrContact(addr.contactPhone || profile.phone);
                                  setAddrRecipient(addr.recipientName || '');
                                }}
                                className="p-2 text-neutral-600 dark:text-stone-300 hover:bg-neutral-100 dark:hover:bg-stone-700 rounded-lg"
                                aria-label={`Edit ${addr.label}`}
                              >
                                <Edit3 className="w-3.5 h-3.5" />
                              </button>
                              {savedAddresses.length > 1 && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    onDeleteAddress(addr.id);
                                    showToast('Address removed.');
                                  }}
                                  className="p-2 text-red-600 hover:bg-red-50 rounded-lg"
                                  aria-label={`Delete ${addr.label}`}
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    <form
                      onSubmit={handleSaveAddressForm}
                      className="p-4 rounded-xl bg-[#f4f7f7] dark:bg-stone-800 border border-neutral-200 dark:border-stone-700 space-y-3 text-xs"
                    >
                      <p className="font-semibold text-neutral-900 dark:text-stone-100">
                        {editingAddrId ? 'Edit Saved Address' : 'Add New Delivery / Gift Address'}
                      </p>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                        <select
                          value={addrLabel}
                          onChange={(e) => setAddrLabel(e.target.value as AddressLabel)}
                          className="min-h-[38px] px-3 py-2 bg-white dark:bg-stone-900 border border-neutral-200 dark:border-stone-700 rounded-lg text-neutral-900 dark:text-stone-100"
                        >
                          <option value="Home">Home</option>
                          <option value="Office">Office</option>
                          <option value="Other">Other</option>
                          <option value="Family">Family Address</option>
                          <option value="Gift">Gift Address</option>
                        </select>
                        <select
                          value={addrZone}
                          onChange={(e) => setAddrZone(e.target.value as KarachiZone)}
                          className="min-h-[38px] px-3 py-2 bg-white dark:bg-stone-900 border border-neutral-200 dark:border-stone-700 rounded-lg text-neutral-900 dark:text-stone-100"
                        >
                          {KARACHI_ZONES.map((z) => (
                            <option key={z.zone} value={z.zone}>
                              {z.zone}
                            </option>
                          ))}
                        </select>
                        <input
                          type="text"
                          value={addrContact}
                          onChange={(e) => setAddrContact(e.target.value)}
                          placeholder="Contact Phone"
                          className="min-h-[38px] px-3 py-2 bg-white dark:bg-stone-900 border border-neutral-200 dark:border-stone-700 rounded-lg text-neutral-900 dark:text-stone-100"
                        />
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <input
                          type="text"
                          value={addrStreet}
                          onChange={(e) => setAddrStreet(e.target.value)}
                          placeholder="Street & Area (required)"
                          className="min-h-[38px] px-3 py-2 bg-white dark:bg-stone-900 border border-neutral-200 dark:border-stone-700 rounded-lg text-neutral-900 dark:text-stone-100"
                        />
                        <input
                          type="text"
                          value={addrBuilding}
                          onChange={(e) => setAddrBuilding(e.target.value)}
                          placeholder="Building / Floor / Apartment"
                          className="min-h-[38px] px-3 py-2 bg-white dark:bg-stone-900 border border-neutral-200 dark:border-stone-700 rounded-lg text-neutral-900 dark:text-stone-100"
                        />
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <input
                          type="text"
                          value={addrInstructions}
                          onChange={(e) => setAddrInstructions(e.target.value)}
                          placeholder="Delivery instructions"
                          className="min-h-[38px] px-3 py-2 bg-white dark:bg-stone-900 border border-neutral-200 dark:border-stone-700 rounded-lg text-neutral-900 dark:text-stone-100"
                        />
                        {(addrLabel === 'Gift' || addrLabel === 'Family') && (
                          <input
                            type="text"
                            value={addrRecipient}
                            onChange={(e) => setAddrRecipient(e.target.value)}
                            placeholder="Recipient Name"
                            className="min-h-[38px] px-3 py-2 bg-white dark:bg-stone-900 border border-neutral-200 dark:border-stone-700 rounded-lg text-neutral-900 dark:text-stone-100"
                          />
                        )}
                      </div>
                      <div className="flex gap-2">
                        <button
                          type="submit"
                          disabled={submittingAction === 'address' || !addrStreet.trim()}
                          className="inline-flex items-center gap-1.5 px-4 py-2 font-semibold text-white bg-[#0E766E] hover:bg-[#095c55] disabled:opacity-60 rounded-lg"
                        >
                          {submittingAction === 'address' && (
                            <Loader2 className="w-3.5 h-3.5 animate-spin motion-reduce:animate-none" />
                          )}
                          <span>
                            {submittingAction === 'address'
                              ? 'Saving...'
                              : editingAddrId
                              ? 'Save Changes'
                              : 'Save Address'}
                          </span>
                        </button>
                        {editingAddrId && (
                          <button
                            type="button"
                            onClick={() => setEditingAddrId(null)}
                            className="px-3 py-2 bg-white dark:bg-stone-900 border border-neutral-200 dark:border-stone-700 rounded-lg"
                          >
                            Cancel
                          </button>
                        )}
                      </div>
                    </form>
                  </div>
                )}

                {/* =========================================================
                    PANEL: PAYMENT METHODS
                ========================================================= */}
                {activePanel === 'payments' && (
                  <div className="space-y-5">
                    <div>
                      <h2 className="text-lg font-semibold text-neutral-900 dark:text-stone-100">
                        Saved Payment Methods
                      </h2>
                      <p className="text-xs text-neutral-500 dark:text-stone-400">
                        Tokenized cards, JazzCash, Easypaisa, Bank Raast, COD &amp; {brandName} Wallet
                      </p>
                    </div>

                    <div className="space-y-2.5">
                      {paymentMethods.map((pm) => (
                        <div
                          key={pm.id}
                          className={`p-3.5 rounded-xl border flex items-center justify-between gap-3 text-xs ${
                            pm.isDefault
                              ? 'bg-[#e6f7f4] dark:bg-stone-800 border-[#0E766E]'
                              : 'border-neutral-200 dark:border-stone-700'
                          }`}
                        >
                          <div>
                            <p className="font-semibold text-neutral-900 dark:text-stone-100">
                              {pm.label}
                              {pm.isDefault && (
                                <span className="ml-2 text-[#0E766E] dark:text-[#5eead4]">
                                  · Default
                                </span>
                              )}
                            </p>
                            <p className="text-neutral-500">
                              {pm.maskedDetail} · Managed securely via {pm.provider}
                            </p>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            {!pm.isDefault && (
                              <button
                                type="button"
                                onClick={() => {
                                  onSetDefaultPayment(pm.id);
                                  showToast(`${pm.label} set as default payment method.`);
                                }}
                                className="px-3 py-1.5 font-semibold text-[#0E766E] bg-white dark:bg-stone-900 border border-[#99dfd6] rounded-lg"
                              >
                                Set Default
                              </button>
                            )}
                            {pm.type !== 'wallet' && pm.type !== 'cod' && (
                              <button
                                type="button"
                                onClick={() => onDeletePaymentMethod(pm.id)}
                                className="p-2 text-red-600 hover:bg-red-50 rounded-lg"
                                aria-label={`Remove ${pm.label}`}
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>

                    <div className="p-4 rounded-xl bg-[#f4f7f7] dark:bg-stone-800 border border-neutral-200 dark:border-stone-700 space-y-3 text-xs">
                      <p className="font-semibold text-neutral-900 dark:text-stone-100">
                        Link New Card / Mobile Wallet / Bank IBAN
                      </p>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                        <select
                          value={newPmType}
                          onChange={(e) => setNewPmType(e.target.value as PaymentMethod)}
                          className="min-h-[38px] px-3 py-2 bg-white dark:bg-stone-900 border border-neutral-200 dark:border-stone-700 rounded-lg text-neutral-900 dark:text-stone-100"
                        >
                          <option value="card">Debit / Credit Card</option>
                          <option value="jazzcash">JazzCash</option>
                          <option value="easypaisa">Easypaisa</option>
                          <option value="bank_transfer">Bank Raast IBAN</option>
                        </select>
                        <input
                          type="text"
                          value={newPmLabel}
                          onChange={(e) => setNewPmLabel(e.target.value)}
                          placeholder="Label (e.g., SadaPay Mastercard)"
                          className="min-h-[38px] px-3 py-2 bg-white dark:bg-stone-900 border border-neutral-200 dark:border-stone-700 rounded-lg text-neutral-900 dark:text-stone-100"
                        />
                        <input
                          type="text"
                          value={newPmDetail}
                          onChange={(e) => setNewPmDetail(e.target.value)}
                          placeholder="Last 4 digits / mobile"
                          className="min-h-[38px] px-3 py-2 bg-white dark:bg-stone-900 border border-neutral-200 dark:border-stone-700 rounded-lg text-neutral-900 dark:text-stone-100"
                        />
                      </div>
                      <button
                        type="button"
                        disabled={submittingAction === 'payment' || !newPmLabel.trim()}
                        onClick={() => {
                          if (!newPmLabel.trim()) return;
                          runAccountSubmit('payment', () => {
                            onAddPaymentMethod({
                              type: newPmType,
                              label: newPmLabel.trim(),
                              maskedDetail: newPmDetail.trim() || 'Verified token active',
                              provider:
                                newPmType === 'card'
                                  ? 'PayFast Tokenized Vault'
                                  : newPmType === 'bank_transfer'
                                  ? 'Raast Instant Transfer'
                                  : newPmType.toUpperCase(),
                              isDefault: false,
                            });
                            setNewPmLabel('');
                            setNewPmDetail('');
                            showToast('Payment method added via secure vault.');
                          });
                        }}
                        className="inline-flex items-center justify-center gap-1.5 px-4 py-2 min-h-[38px] font-semibold text-white bg-[#0E766E] hover:bg-[#095c55] disabled:opacity-60 rounded-lg"
                      >
                        {submittingAction === 'payment' && (
                          <Loader2 className="w-3.5 h-3.5 animate-spin motion-reduce:animate-none" />
                        )}
                        <span>
                          {submittingAction === 'payment' ? 'Saving...' : 'Save Payment Method'}
                        </span>
                      </button>
                    </div>
                  </div>
                )}

                {/* =========================================================
                    PANEL: REWARDS & PLUS
                ========================================================= */}
                {activePanel === 'rewards' && (
                  <div className="space-y-5">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <h2 className="text-lg font-semibold text-neutral-900 dark:text-stone-100">
                          {brandName} Rewards, Coupons &amp; Membership
                        </h2>
                        <p className="text-xs text-neutral-500 dark:text-stone-400">
                          Redeem loyalty points, activate daily &amp; birthday offers, or manage {brandName} Plus
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="text-xl font-mono font-bold text-[#0E766E] dark:text-[#5eead4] tabular-nums">
                          {profile.rewardPoints} Points
                        </p>
                        <button
                          type="button"
                          disabled={profile.rewardPoints < 100}
                          onClick={() => {
                            onRedeemPoints(100);
                            showToast('Redeemed 100 points for PKR 100 wallet cashback!');
                          }}
                          className="text-xs font-semibold text-[#0E766E] dark:text-[#5eead4] hover:underline disabled:opacity-40"
                        >
                          Redeem 100 pts → PKR 100
                        </button>
                      </div>
                    </div>

                    <div className="p-4 rounded-xl bg-[#e6f7f4] dark:bg-stone-800 border border-[#99dfd6] dark:border-stone-700 flex flex-wrap items-center justify-between gap-3">
                      <div className="space-y-1 text-xs">
                        <p className="font-semibold text-neutral-900 dark:text-stone-100">
                          {brandName} Plus Membership · PKR 499 / month
                        </p>
                        <p className="text-neutral-600 dark:text-stone-300">
                          Free standard delivery, 2x reward points, priority support &amp; birthday surprise gift
                        </p>
                        <p className="text-[#0E766E] dark:text-[#5eead4] font-medium">
                          {hasDroprPlus
                            ? 'Active · Next renewal on 24 Dec 2026'
                            : 'Inactive · Cancel anytime'}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          onToggleDroprPlus();
                          showToast(
                            hasDroprPlus
                              ? `${brandName} Plus cancelled.`
                              : `${brandName} Plus activated!`
                          );
                        }}
                        className={`px-4 py-2 text-xs font-semibold rounded-xl whitespace-nowrap ${
                          hasDroprPlus
                            ? 'bg-white dark:bg-stone-900 text-neutral-900 dark:text-stone-100 border border-neutral-300'
                            : 'bg-[#0E766E] hover:bg-[#095c55] text-white'
                        }`}
                      >
                        {hasDroprPlus ? 'Manage / Cancel' : 'Activate Plus'}
                      </button>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                      {promoCodes.map((pc) => (
                        <div
                          key={pc.code}
                          className="p-3.5 rounded-xl border border-neutral-200 dark:border-stone-700 flex items-center justify-between gap-3"
                        >
                          <div>
                            <p className="font-mono font-bold text-neutral-900 dark:text-stone-100">
                              {pc.code}
                            </p>
                            <p className="text-neutral-500 mt-0.5">{pc.description}</p>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              navigator.clipboard?.writeText(pc.code).catch(() => {});
                              showToast(`Coupon ${pc.code} copied!`);
                            }}
                            className="inline-flex items-center gap-1 px-3 py-1.5 font-semibold text-[#0E766E] bg-[#e6f7f4] rounded-lg"
                          >
                            <Copy className="w-3 h-3" />
                            <span>Copy</span>
                          </button>
                        </div>
                      ))}
                      <div className="p-3.5 rounded-xl border border-neutral-200 dark:border-stone-700">
                        <p className="font-semibold text-neutral-900 dark:text-stone-100">
                          Daily Offer · Free Bakery Item
                        </p>
                        <p className="text-neutral-500 mt-0.5">
                          Unlocks on grocery orders above PKR 2,000 today.
                        </p>
                      </div>
                      <div className="p-3.5 rounded-xl border border-neutral-200 dark:border-stone-700">
                        <p className="font-semibold text-neutral-900 dark:text-stone-100">
                          Birthday Reward · PKR 500 Voucher
                        </p>
                        <p className="text-neutral-500 mt-0.5">
                          Automatically credited during your birthday week.
                        </p>
                      </div>
                    </div>
                  </div>
                )}

                {/* =========================================================
                    PANEL: REFERRALS
                ========================================================= */}
                {activePanel === 'referrals' && (
                  <div className="space-y-5">
                    <div>
                      <h2 className="text-lg font-semibold text-neutral-900 dark:text-stone-100">
                        Refer &amp; Earn PKR 250 Credits
                      </h2>
                      <p className="text-xs text-neutral-500 dark:text-stone-400">
                        Rewards unlock once your friend verifies their mobile and completes their first order ≥ PKR 800
                      </p>
                    </div>

                    <div className="p-4 rounded-xl bg-[#e6f7f4] dark:bg-stone-800 border border-[#99dfd6] dark:border-stone-700 flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <p className="text-xs text-neutral-600 dark:text-stone-400">
                          Your Referral Code
                        </p>
                        <p className="text-xl font-mono font-bold text-neutral-900 dark:text-stone-100">
                          NEARFIX-KHI25
                        </p>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            navigator.clipboard
                              ?.writeText('https://nearfix.pk/invite/NEARFIX-KHI25')
                              .catch(() => {});
                            showToast('Referral link copied!');
                          }}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-white dark:bg-stone-900 border border-neutral-200 dark:border-stone-700 rounded-xl"
                        >
                          <Share2 className="w-3.5 h-3.5" />
                          <span>Copy Invite Link</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            const text = `Order anything on ${brandName} with my code NEARFIX-KHI25 for PKR 250 off! https://nearfix.pk/invite/NEARFIX-KHI25`;
                            navigator.clipboard?.writeText(text).catch(() => {});
                            showToast('WhatsApp invite message copied — ready to paste & send.');
                          }}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#0E766E] hover:bg-[#095c55] rounded-xl"
                        >
                          <MessageCircle className="w-3.5 h-3.5" />
                          <span>Share on WhatsApp</span>
                        </button>
                      </div>
                    </div>

                    <div className="flex flex-col sm:flex-row gap-2 text-xs">
                      <input
                        type="text"
                        value={friendNameInput}
                        onChange={(e) => setFriendNameInput(e.target.value)}
                        placeholder="Invite friend by name or phone..."
                        className="flex-1 min-h-[38px] px-3 py-2 bg-[#f4f7f7] dark:bg-stone-800 border border-neutral-200 dark:border-stone-700 rounded-xl text-neutral-900 dark:text-stone-100"
                      />
                      <button
                        type="button"
                        disabled={submittingAction === 'invite' || !friendNameInput.trim()}
                        onClick={() => {
                          if (!friendNameInput.trim()) return;
                          runAccountSubmit('invite', () => {
                            onInviteFriend(friendNameInput.trim());
                            setFriendNameInput('');
                            showToast(
                              'Referral invite sent! Credit unlocks upon qualifying first order.'
                            );
                          });
                        }}
                        className="inline-flex items-center justify-center gap-1.5 px-4 py-2 min-h-[38px] font-semibold text-white bg-[#0E766E] hover:bg-[#095c55] disabled:opacity-60 rounded-xl whitespace-nowrap"
                      >
                        {submittingAction === 'invite' && (
                          <Loader2 className="w-3.5 h-3.5 animate-spin motion-reduce:animate-none" />
                        )}
                        <span>
                          {submittingAction === 'invite' ? 'Sending...' : 'Invite Friend'}
                        </span>
                      </button>
                    </div>

                    <div className="divide-y divide-neutral-200 dark:divide-stone-800 text-xs">
                      {referrals.map((r) => (
                        <div key={r.id} className="py-3 flex items-center justify-between gap-3">
                          <div>
                            <p className="font-semibold text-neutral-900 dark:text-stone-100">
                              {r.friendName}
                            </p>
                            <p className="text-neutral-500">
                              {r.date} ·{' '}
                              {r.status === 'qualified'
                                ? 'Qualifying condition met'
                                : 'Awaiting first completed order'}
                            </p>
                          </div>
                          <span
                            className={`font-mono font-semibold ${
                              r.status === 'qualified'
                                ? 'text-[#0E766E] dark:text-[#5eead4]'
                                : 'text-neutral-500'
                            }`}
                          >
                            {r.status === 'qualified' ? `+PKR ${r.rewardPkr}` : 'Pending'}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* =========================================================
                    PANEL: FAMILY & BUSINESS
                ========================================================= */}
                {activePanel === 'family_business' && (
                  <div className="space-y-6">
                    <div>
                      <h2 className="text-lg font-semibold text-neutral-900 dark:text-stone-100">
                        Family Profiles, Business Account &amp; Spending Controls
                      </h2>
                      <p className="text-xs text-neutral-500 dark:text-stone-400">
                        Manage family allowances, company invoices, monthly limits &amp; scheduled orders
                      </p>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 p-4 rounded-xl bg-[#f4f7f7] dark:bg-stone-800 border border-neutral-200 dark:border-stone-700 text-xs">
                      <div>
                        <p className="text-neutral-500">Monthly Shopping Expenditure</p>
                        <p className="text-xl font-mono font-bold text-neutral-900 dark:text-stone-100 mt-1 tabular-nums">
                          PKR {monthlySpendPkr.toLocaleString()}
                        </p>
                        <p className="text-neutral-500 mt-0.5">
                          Personal Monthly Cap: PKR {profile.monthlyOrderLimitPkr.toLocaleString()}
                        </p>
                      </div>
                      <div className="space-y-2">
                        <label className="font-semibold text-neutral-900 dark:text-stone-100 block">
                          Adjust Monthly Order Limit (PKR)
                        </label>
                        <input
                          type="range"
                          min={10000}
                          max={150000}
                          step={5000}
                          value={profile.monthlyOrderLimitPkr}
                          onChange={(e) =>
                            onUpdateProfile({ monthlyOrderLimitPkr: Number(e.target.value) })
                          }
                          className="w-full accent-[#0E766E]"
                        />
                      </div>
                    </div>

                    <div className="p-4 rounded-xl border border-neutral-200 dark:border-stone-700 flex flex-wrap items-center justify-between gap-3 text-xs">
                      <div className="space-y-0.5">
                        <p className="font-semibold text-neutral-900 dark:text-stone-100 flex items-center gap-1.5">
                          <Building2 className="w-4 h-4 text-[#0E766E] dark:text-[#5eead4]" />
                          <span>
                            Business Account: {profile.businessName} ({profile.businessNtn})
                          </span>
                        </p>
                        <p className="text-neutral-500">
                          Enable corporate billing and export monthly tax purchase statements
                        </p>
                      </div>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateProfile({
                              accountMode:
                                profile.accountMode === 'business' ? 'personal' : 'business',
                            })
                          }
                          className="px-3 py-2 font-semibold rounded-lg border border-neutral-200 dark:border-stone-700"
                        >
                          {profile.accountMode === 'business'
                            ? 'Business Active'
                            : 'Enable Business'}
                        </button>
                        <button
                          type="button"
                          onClick={handleDownloadBusinessInvoice}
                          className="inline-flex items-center gap-1.5 px-3 py-2 font-semibold text-white bg-[#0E766E] hover:bg-[#095c55] rounded-lg"
                        >
                          <FileText className="w-3.5 h-3.5" />
                          <span>Business Invoices</span>
                        </button>
                      </div>
                    </div>

                    <div className="space-y-3 text-xs">
                      <p className="font-semibold text-neutral-900 dark:text-stone-100">
                        Family Member Sub-Profiles ({familyMembers.length})
                      </p>
                      <div className="space-y-2">
                        {familyMembers.map((fm) => (
                          <div
                            key={fm.id}
                            className="p-3 rounded-xl border border-neutral-200 dark:border-stone-700 flex items-center justify-between gap-3"
                          >
                            <div>
                              <p className="font-semibold text-neutral-900 dark:text-stone-100">
                                {fm.name} · {fm.relation}
                              </p>
                              <p className="text-neutral-500">
                                {fm.phone} · Monthly Allowance PKR{' '}
                                {fm.monthlyAllowancePkr.toLocaleString()}
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() => onToggleFamilyMember(fm.id)}
                              className={`px-3 py-1.5 font-semibold rounded-lg ${
                                fm.active
                                  ? 'bg-[#e6f7f4] text-[#0E766E]'
                                  : 'bg-neutral-100 text-neutral-500'
                              }`}
                            >
                              {fm.active ? 'Active' : 'Paused'}
                            </button>
                          </div>
                        ))}
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-4 gap-2 pt-2">
                        <input
                          type="text"
                          value={newFamilyName}
                          onChange={(e) => setNewFamilyName(e.target.value)}
                          placeholder="Member Name"
                          className="min-h-[38px] px-3 py-2 bg-[#f4f7f7] dark:bg-stone-800 border border-neutral-200 dark:border-stone-700 rounded-lg text-neutral-900 dark:text-stone-100"
                        />
                        <input
                          type="text"
                          value={newFamilyRelation}
                          onChange={(e) => setNewFamilyRelation(e.target.value)}
                          placeholder="Relation"
                          className="min-h-[38px] px-3 py-2 bg-[#f4f7f7] dark:bg-stone-800 border border-neutral-200 dark:border-stone-700 rounded-lg text-neutral-900 dark:text-stone-100"
                        />
                        <input
                          type="text"
                          value={newFamilyPhone}
                          onChange={(e) => setNewFamilyPhone(e.target.value)}
                          placeholder="+92 3XX..."
                          className="min-h-[38px] px-3 py-2 bg-[#f4f7f7] dark:bg-stone-800 border border-neutral-200 dark:border-stone-700 rounded-lg text-neutral-900 dark:text-stone-100"
                        />
                        <button
                          type="button"
                          disabled={submittingAction === 'family' || !newFamilyName.trim()}
                          onClick={() => {
                            if (!newFamilyName.trim()) return;
                            runAccountSubmit('family', () => {
                              onAddFamilyMember({
                                name: newFamilyName.trim(),
                                relation: newFamilyRelation.trim() || 'Family',
                                phone: newFamilyPhone.trim() || '+92 300 0000000',
                                monthlyAllowancePkr: Number(newFamilyAllowance) || 10000,
                                active: true,
                              });
                              setNewFamilyName('');
                              setNewFamilyPhone('');
                              showToast('Family profile added.');
                            });
                          }}
                          className="min-h-[38px] inline-flex items-center justify-center gap-1.5 px-3 py-2 font-semibold text-white bg-[#0E766E] hover:bg-[#095c55] disabled:opacity-60 rounded-lg"
                        >
                          {submittingAction === 'family' && (
                            <Loader2 className="w-3.5 h-3.5 animate-spin motion-reduce:animate-none" />
                          )}
                          <span>{submittingAction === 'family' ? 'Adding...' : 'Add Member'}</span>
                        </button>
                      </div>
                    </div>

                    <div className="pt-3 border-t border-neutral-200 dark:border-stone-800 grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                      <div>
                        <p className="font-semibold text-neutral-900 dark:text-stone-100 mb-2">
                          Scheduled &amp; Recurring Orders ({scheduledRecurringOrders.length})
                        </p>
                        {scheduledRecurringOrders.map((o) => (
                          <div
                            key={o.id}
                            className="p-2.5 rounded-lg bg-[#f4f7f7] dark:bg-stone-800 mb-1.5 flex items-center justify-between"
                          >
                            <span>
                              #{o.id} · {o.shopName}
                            </span>
                            <button
                              type="button"
                              onClick={() => onReorder(o)}
                              className="text-[#0E766E] dark:text-[#5eead4] font-semibold inline-flex items-center gap-1"
                            >
                              <RefreshCw className="w-3 h-3" />
                              <span>{o.recurringInterval || o.scheduledSlot}</span>
                            </button>
                          </div>
                        ))}
                      </div>
                      <div>
                        <p className="font-semibold text-neutral-900 dark:text-stone-100 mb-2">
                          Preferred Brands &amp; Categories
                        </p>
                        <p className="text-neutral-500">{profile.preferredBrands.join(' · ')}</p>
                        <p className="text-neutral-500 mt-1 capitalize">
                          Categories: {profile.preferredCategories.join(', ')}
                        </p>
                      </div>
                    </div>
                  </div>
                )}

                {/* =========================================================
                    PANEL: NOTIFICATIONS
                ========================================================= */}
                {activePanel === 'notifications' && (
                  <div className="space-y-5">
                    <div>
                      <h2 className="text-lg font-semibold text-neutral-900 dark:text-stone-100">
                        Notification Preferences
                      </h2>
                      <p className="text-xs text-neutral-500 dark:text-stone-400">
                        Choose which alerts you receive and across which channels
                      </p>
                    </div>

                    <div className="grid grid-cols-3 gap-2.5 text-xs">
                      {(
                        [
                          { key: 'pushEnabled', label: 'Push Notifications' },
                          { key: 'smsEnabled', label: 'SMS Notifications' },
                          { key: 'emailEnabled', label: 'Email Notifications' },
                        ] as const
                      ).map((ch) => (
                        <button
                          key={ch.key}
                          type="button"
                          onClick={() => onToggleNotifPref(ch.key)}
                          className={`p-3 rounded-xl border font-semibold ${
                            notifPrefs[ch.key]
                              ? 'bg-[#0E766E] text-white border-[#0E766E]'
                              : 'bg-[#f4f7f7] dark:bg-stone-800 text-neutral-600 dark:text-stone-400 border-neutral-200 dark:border-stone-700'
                          }`}
                        >
                          {ch.label}: {notifPrefs[ch.key] ? 'On' : 'Off'}
                        </button>
                      ))}
                    </div>

                    <div className="divide-y divide-neutral-200 dark:divide-stone-800 text-xs">
                      {TOPIC_TOGGLES.map((t) => (
                        <div key={t.key} className="py-3 flex items-center justify-between gap-3">
                          <span className="font-medium text-neutral-900 dark:text-stone-100">
                            {t.label}
                          </span>
                          <button
                            type="button"
                            onClick={() => onToggleNotifPref(t.key)}
                            className={`px-3.5 py-1.5 rounded-lg font-semibold ${
                              notifPrefs[t.key]
                                ? 'bg-[#e6f7f4] text-[#0E766E] border border-[#99dfd6]'
                                : 'bg-neutral-100 dark:bg-stone-800 text-neutral-500'
                            }`}
                          >
                            {notifPrefs[t.key] ? 'Enabled' : 'Muted'}
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* =========================================================
                    PANEL: SUPPORT
                ========================================================= */}
                {activePanel === 'support' && (
                  <div className="space-y-5">
                    <div>
                      <h2 className="text-lg font-semibold text-neutral-900 dark:text-stone-100">
                        Help Centre, Live Chat &amp; Complaints
                      </h2>
                      <p className="text-xs text-neutral-500 dark:text-stone-400">
                        FAQs, 24/7 live support chat, problem reporting, and ticket history
                      </p>
                    </div>

                    <div className="space-y-2 text-xs">
                      {FAQS.map((f) => (
                        <div
                          key={f.q}
                          className="p-3.5 rounded-xl bg-[#f4f7f7] dark:bg-stone-800 border border-neutral-200 dark:border-stone-700"
                        >
                          <p className="font-semibold text-neutral-900 dark:text-stone-100">
                            {f.q}
                          </p>
                          <p className="text-neutral-600 dark:text-stone-300 mt-1">{f.a}</p>
                        </div>
                      ))}
                    </div>

                    <div className="p-4 rounded-xl border border-neutral-200 dark:border-stone-700 space-y-3 text-xs">
                      <p className="font-semibold text-neutral-900 dark:text-stone-100">
                        Live Support Chat
                      </p>
                      <div className="space-y-2 max-h-36 overflow-y-auto">
                        {chatLog.map((m, i) => (
                          <div
                            key={i}
                            className={`p-2.5 rounded-lg ${
                              m.sender === 'user'
                                ? 'bg-[#e6f7f4] text-neutral-900 ml-8'
                                : 'bg-neutral-100 dark:bg-stone-800 mr-8'
                            }`}
                          >
                            {m.text}
                          </div>
                        ))}
                      </div>
                      <div className="flex gap-2">
                        <input
                          type="text"
                          value={chatInput}
                          onChange={(e) => setChatInput(e.target.value)}
                          placeholder="Ask live support..."
                          className="flex-1 min-h-[38px] px-3 py-2 bg-[#f4f7f7] dark:bg-stone-800 border border-neutral-200 dark:border-stone-700 rounded-lg text-neutral-900 dark:text-stone-100"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            if (!chatInput.trim()) return;
                            const txt = chatInput.trim();
                            setChatLog((prev) => [
                              ...prev,
                              { sender: 'user', text: txt },
                              {
                                sender: 'agent',
                                text: 'Support Agent Zainab: Thanks! Looking into your account details right away.',
                              },
                            ]);
                            setChatInput('');
                          }}
                          className="min-h-[38px] px-4 py-2 font-semibold text-white bg-[#0E766E] hover:bg-[#095c55] rounded-lg whitespace-nowrap"
                        >
                          Send
                        </button>
                      </div>
                    </div>

                    <div className="p-4 rounded-xl bg-[#f4f7f7] dark:bg-stone-800 border border-neutral-200 dark:border-stone-700 space-y-3 text-xs">
                      <p className="font-semibold text-neutral-900 dark:text-stone-100">
                        Report a Problem / Complaint
                      </p>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <select
                          value={supportIssueOrder}
                          onChange={(e) => setSupportIssueOrder(e.target.value)}
                          className="min-h-[38px] px-3 py-2 bg-white dark:bg-stone-900 border border-neutral-200 dark:border-stone-700 rounded-lg text-neutral-900 dark:text-stone-100"
                        >
                          {orders.map((o) => (
                            <option key={o.id} value={o.id}>
                              Order #{o.id} ({o.shopName || 'Custom'})
                            </option>
                          ))}
                        </select>
                        <select
                          value={supportIssueType}
                          onChange={(e) =>
                            setSupportIssueType(e.target.value as SupportTicket['issueType'])
                          }
                          className="min-h-[38px] px-3 py-2 bg-white dark:bg-stone-900 border border-neutral-200 dark:border-stone-700 rounded-lg text-neutral-900 dark:text-stone-100"
                        >
                          <option value="Missing Item">Missing Product Complaint</option>
                          <option value="Wrong Item">Wrong Product Complaint</option>
                          <option value="Damaged Product">Damaged Product Complaint</option>
                          <option value="Payment Issue">Payment Issue</option>
                          <option value="Delivery Issue">Delivery Issue</option>
                          <option value="Refund Complaint">Refund Complaint</option>
                        </select>
                      </div>
                      <div className="flex flex-col sm:flex-row gap-2">
                        <input
                          type="text"
                          value={supportMessage}
                          onChange={(e) => setSupportMessage(e.target.value)}
                          placeholder="Describe your complaint..."
                          className="flex-1 min-h-[38px] px-3 py-2 bg-white dark:bg-stone-900 border border-neutral-200 dark:border-stone-700 rounded-lg text-neutral-900 dark:text-stone-100"
                        />
                        <button
                          type="button"
                          disabled={submittingAction === 'ticket' || !supportMessage.trim()}
                          onClick={() => {
                            if (!supportMessage.trim()) return;
                            runAccountSubmit('ticket', () => {
                              onSubmitTicket({
                                orderId: supportIssueOrder,
                                issueType: supportIssueType,
                                message: supportMessage.trim(),
                              });
                              setSupportMessage('');
                              showToast('Support ticket submitted.');
                            });
                          }}
                          className="min-h-[38px] inline-flex items-center justify-center gap-1.5 px-4 py-2 font-semibold text-white bg-[#0E766E] hover:bg-[#095c55] disabled:opacity-60 rounded-lg whitespace-nowrap"
                        >
                          {submittingAction === 'ticket' && (
                            <Loader2 className="w-3.5 h-3.5 animate-spin motion-reduce:animate-none" />
                          )}
                          <span>
                            {submittingAction === 'ticket' ? 'Submitting...' : 'Submit Ticket'}
                          </span>
                        </button>
                      </div>
                    </div>

                    <div className="divide-y divide-neutral-200 dark:divide-stone-800 text-xs">
                      {supportTickets.map((t) => (
                        <div key={t.id} className="py-2.5 flex items-center justify-between gap-3">
                          <div>
                            <p className="font-semibold text-neutral-900 dark:text-stone-100">
                              #{t.id} · {t.issueType} (Order #{t.orderId})
                            </p>
                            <p className="text-neutral-500">{t.message}</p>
                          </div>
                          <span className="font-semibold text-[#0E766E] dark:text-[#5eead4] capitalize">
                            {t.status}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* =========================================================
                    PANEL: SECURITY
                ========================================================= */}
                {activePanel === 'security' && (
                  <div className="space-y-5 text-xs">
                    <div>
                      <h2 className="text-lg font-semibold text-neutral-900 dark:text-stone-100">
                        Account, Privacy &amp; Security
                      </h2>
                      <p className="text-xs text-neutral-500 dark:text-stone-400">
                        Two-step verification, password, OTP checks, active devices, and account lifecycle
                      </p>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="p-3.5 rounded-xl border border-neutral-200 dark:border-stone-700 flex items-center justify-between">
                        <div>
                          <p className="font-semibold text-neutral-900 dark:text-stone-100">
                            Two-Step Verification
                          </p>
                          <p className="text-neutral-500">SMS + Authenticator OTP on login</p>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateProfile({ twoStepEnabled: !profile.twoStepEnabled })
                          }
                          className={`px-3 py-1.5 font-semibold rounded-lg ${
                            profile.twoStepEnabled
                              ? 'bg-[#0E766E] text-white'
                              : 'bg-neutral-100 text-neutral-700'
                          }`}
                        >
                          {profile.twoStepEnabled ? 'Enabled' : 'Disabled'}
                        </button>
                      </div>

                      <div className="p-3.5 rounded-xl border border-neutral-200 dark:border-stone-700 flex items-center justify-between">
                        <div>
                          <p className="font-semibold text-neutral-900 dark:text-stone-100">
                            Identity Verification (CNIC)
                          </p>
                          <p className="text-neutral-500">Required for high-value custom orders</p>
                        </div>
                        <span className="font-semibold text-[#0E766E] dark:text-[#5eead4]">
                          {profile.identityVerified ? 'Verified' : 'Pending'}
                        </span>
                      </div>
                    </div>

                    <div className="p-4 rounded-xl bg-[#f4f7f7] dark:bg-stone-800 border border-neutral-200 dark:border-stone-700 space-y-3">
                      <p className="font-semibold text-neutral-900 dark:text-stone-100">
                        Update Password &amp; Phone/Email OTP Verification
                      </p>
                      <div className="flex flex-col sm:flex-row sm:flex-wrap gap-2">
                        <input
                          type="password"
                          value={newPassword}
                          onChange={(e) => setNewPassword(e.target.value)}
                          placeholder="New Password"
                          className="flex-1 min-w-[160px] min-h-[38px] px-3 py-2 bg-white dark:bg-stone-900 border border-neutral-200 dark:border-stone-700 rounded-lg text-neutral-900 dark:text-stone-100"
                        />
                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              if (!newPassword.trim()) return;
                              setNewPassword('');
                              showToast('Password updated securely.');
                            }}
                            className="flex-1 sm:flex-none min-h-[38px] px-3.5 py-2 font-semibold text-white bg-[#0E766E] hover:bg-[#095c55] rounded-lg whitespace-nowrap"
                          >
                            Change Password
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setOtpSent(true);
                              showToast(`6-digit OTP sent to ${profile.phone}.`);
                            }}
                            className="flex-1 sm:flex-none min-h-[38px] px-3.5 py-2 font-semibold border border-neutral-300 dark:border-stone-600 text-neutral-800 dark:text-stone-200 rounded-lg whitespace-nowrap"
                          >
                            Send OTP
                          </button>
                        </div>
                      </div>
                      {otpSent && (
                        <div className="flex gap-2">
                          <input
                            type="text"
                            value={otpInput}
                            onChange={(e) => setOtpInput(e.target.value)}
                            placeholder="Enter 6-digit OTP"
                            className="flex-1 sm:flex-none min-h-[38px] px-3 py-2 bg-white dark:bg-stone-900 border border-neutral-200 dark:border-stone-700 rounded-lg font-mono text-neutral-900 dark:text-stone-100"
                          />
                          <button
                            type="button"
                            onClick={() => {
                              setOtpSent(false);
                              setOtpInput('');
                              onUpdateProfile({ verified: true });
                              showToast('OTP verified.');
                            }}
                            className="min-h-[38px] px-3.5 py-2 font-semibold text-white bg-[#0E766E] rounded-lg whitespace-nowrap"
                          >
                            Verify OTP
                          </button>
                        </div>
                      )}
                    </div>

                    <div className="space-y-2">
                      <p className="font-semibold text-neutral-900 dark:text-stone-100">
                        Active Sessions &amp; Devices
                      </p>
                      {sessions.map((s) => (
                        <div
                          key={s.id}
                          className="p-3 rounded-xl border border-neutral-200 dark:border-stone-700 flex items-center justify-between gap-3"
                        >
                          <div>
                            <p className="font-semibold text-neutral-900 dark:text-stone-100">
                              {s.device}
                            </p>
                            <p className="text-neutral-500">
                              {s.location} · {s.lastActive}
                            </p>
                          </div>
                          {!s.current ? (
                            <button
                              type="button"
                              onClick={() => {
                                onRevokeSession(s.id);
                                showToast('Device session revoked.');
                              }}
                              className="px-3 py-1.5 text-red-600 bg-red-50 rounded-lg font-semibold"
                            >
                              Revoke
                            </button>
                          ) : (
                            <span className="text-[#0E766E] dark:text-[#5eead4] font-semibold">
                              This Device
                            </span>
                          )}
                        </div>
                      ))}
                    </div>

                    <div className="pt-3 border-t border-neutral-200 dark:border-stone-800 flex flex-wrap items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          onUpdateProfile({ isDeactivated: !profile.isDeactivated });
                          showToast(
                            profile.isDeactivated
                              ? 'Account reactivated.'
                              : 'Temporary account pause enabled.'
                          );
                        }}
                        className="px-3.5 py-2 font-semibold border border-neutral-300 dark:border-stone-700 rounded-xl"
                      >
                        {profile.isDeactivated ? 'Reactivate Account' : 'Temporarily Deactivate'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteConfirmOpen((v) => !v)}
                        className="px-3.5 py-2 font-semibold text-red-600 bg-red-50 rounded-xl"
                      >
                        Delete Account
                      </button>
                    </div>
                    {deleteConfirmOpen && (
                      <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-900 space-y-2">
                        <p className="font-semibold">
                          Account deletion schedules permanent removal in 14 days after settling active orders.
                        </p>
                        <button
                          type="button"
                          onClick={() => {
                            setDeleteConfirmOpen(false);
                            showToast('Deletion request logged cleanly for review.');
                          }}
                          className="px-3 py-1.5 bg-red-600 text-white font-semibold rounded-lg"
                        >
                          Confirm Request
                        </button>
                      </div>
                    )}
                  </div>
                )}

                {/* =========================================================
                    PANEL: APP SETTINGS
                ========================================================= */}
                {activePanel === 'settings' && (
                  <div className="space-y-5 text-xs">
                    <div>
                      <h2 className="text-lg font-semibold text-neutral-900 dark:text-stone-100">
                        App Settings, Data Export &amp; Legal
                      </h2>
                      <p className="text-xs text-neutral-500 dark:text-stone-400">
                        Language, Light/Dark appearance, currency, permissions, accessibility, cache &amp; policies
                      </p>
                    </div>

                    <div className="divide-y divide-neutral-200 dark:divide-stone-800">
                      <div className="py-3 flex items-center justify-between">
                        <span className="font-medium text-neutral-900 dark:text-stone-100">
                          Language
                        </span>
                        <div className="inline-flex gap-1 bg-neutral-100 dark:bg-stone-800 p-1 rounded-lg">
                          {(['English', 'Urdu (اردو)'] as const).map((lang) => (
                            <button
                              key={lang}
                              type="button"
                              onClick={() => onUpdateProfile({ language: lang })}
                              className={`px-3 py-1 rounded-md font-semibold ${
                                profile.language === lang
                                  ? 'bg-white dark:bg-stone-900 text-neutral-900 dark:text-stone-100 shadow-xs'
                                  : 'text-neutral-600 dark:text-stone-400'
                              }`}
                            >
                              {lang}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="py-3 flex items-center justify-between">
                        <span className="font-medium text-neutral-900 dark:text-stone-100">
                          Appearance
                        </span>
                        <div className="inline-flex gap-1 bg-neutral-100 dark:bg-stone-800 p-1 rounded-lg">
                          {(
                            [
                              { id: 'light', label: 'Light Mode' },
                              { id: 'dark', label: 'Dark Mode' },
                            ] as const
                          ).map((m) => (
                            <button
                              key={m.id}
                              type="button"
                              onClick={() => onUpdateProfile({ appearance: m.id })}
                              className={`px-3 py-1 rounded-md font-semibold ${
                                profile.appearance === m.id
                                  ? 'bg-white dark:bg-stone-900 text-neutral-900 dark:text-stone-100 shadow-xs'
                                  : 'text-neutral-600 dark:text-stone-400'
                              }`}
                            >
                              {m.label}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="py-3 flex items-center justify-between">
                        <span className="font-medium text-neutral-900 dark:text-stone-100">
                          Currency
                        </span>
                        <div className="inline-flex gap-1 bg-neutral-100 dark:bg-stone-800 p-1 rounded-lg">
                          {(['PKR', 'USD'] as const).map((cur) => (
                            <button
                              key={cur}
                              type="button"
                              onClick={() => onUpdateProfile({ currency: cur })}
                              className={`px-3 py-1 rounded-md font-semibold ${
                                profile.currency === cur
                                  ? 'bg-white dark:bg-stone-900 text-neutral-900 dark:text-stone-100 shadow-xs'
                                  : 'text-neutral-600 dark:text-stone-400'
                              }`}
                            >
                              {cur}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="py-3 flex items-center justify-between">
                        <span className="font-medium text-neutral-900 dark:text-stone-100">
                          Location &amp; GPS Permissions
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateProfile({ locationPermission: !profile.locationPermission })
                          }
                          className={`px-3 py-1.5 rounded-lg font-semibold ${
                            profile.locationPermission
                              ? 'bg-[#e6f7f4] text-[#0E766E]'
                              : 'bg-neutral-100 text-neutral-600'
                          }`}
                        >
                          {profile.locationPermission ? 'While Using App' : 'Denied'}
                        </button>
                      </div>

                      <div className="py-3 flex items-center justify-between">
                        <span className="font-medium text-neutral-900 dark:text-stone-100">
                          Accessibility High Contrast Text
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateProfile({
                              accessibilityHighContrast: !profile.accessibilityHighContrast,
                            })
                          }
                          className={`px-3 py-1.5 rounded-lg font-semibold inline-flex items-center gap-1 ${
                            profile.accessibilityHighContrast
                              ? 'bg-[#0E766E] text-white'
                              : 'bg-neutral-100 dark:bg-stone-800 text-neutral-600 dark:text-stone-300'
                          }`}
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>{profile.accessibilityHighContrast ? 'On' : 'Standard'}</span>
                        </button>
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-2 pt-2">
                      <button
                        type="button"
                        onClick={() => {
                          onClearCache();
                          showToast('Local image & search cache cleared.');
                        }}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 font-semibold bg-[#f4f7f7] dark:bg-stone-800 border border-neutral-200 dark:border-stone-700 rounded-xl"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>Clear Cache</span>
                      </button>
                      <button
                        type="button"
                        onClick={handleExportAccountData}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 font-semibold text-white bg-[#0E766E] hover:bg-[#095c55] rounded-xl"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>Export Account Data (JSON)</span>
                      </button>
                    </div>

                    <div className="p-4 rounded-xl bg-[#e6f7f4] dark:bg-[#133834] border border-[#99dfd6] dark:border-[#1e5750] space-y-2.5">
                      <div className="flex items-start justify-between gap-3 flex-wrap">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div className="w-9 h-9 rounded-xl bg-white dark:bg-stone-900 border border-[#99dfd6] dark:border-[#1e5750] flex items-center justify-center shrink-0">
                            <Smartphone className="w-4 h-4 text-[#0E766E] dark:text-[#5eead4]" />
                          </div>
                          <div className="min-w-0">
                            <p className="font-semibold text-neutral-900 dark:text-stone-100">
                              {brandName} Android App &amp; Mobile Install
                            </p>
                            <p className="text-[11px] text-neutral-600 dark:text-stone-300">
                              Install as a standalone mobile app, or build APK releases via GitHub Actions.
                            </p>
                          </div>
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          <PWAInstallButton />
                        </div>
                      </div>
                    </div>

                    <div className="p-4 rounded-xl bg-[#f4f7f7] dark:bg-stone-800 border border-neutral-200 dark:border-stone-700 space-y-1 text-neutral-600 dark:text-stone-300">
                      <p className="font-semibold text-neutral-900 dark:text-stone-100">
                        About {brandName} · App Release 2.8.0
                      </p>
                      <p>
                        Terms &amp; Conditions · Privacy Policy · Hyperlocal Karachi Commerce &amp; Delivery Platform
                      </p>
                    </div>
                  </div>
                )}

                {/* =========================================================
                    PANEL: LIVE SYNC
                ========================================================= */}
                {activePanel === 'live_sync' && (
                  <div className="space-y-4 text-xs">
                    <div>
                      <h2 className="text-lg font-semibold text-neutral-900 dark:text-stone-100">
                        Cloud Live Sync (Google &amp; Email Account)
                      </h2>
                      <p className="text-xs text-neutral-500 dark:text-stone-400">
                        Sync wallet balance, Flex rider bids, real-time GPS tracking, and live rider chat across devices
                      </p>
                    </div>

                    <div className="p-4 rounded-2xl border border-neutral-200 dark:border-stone-700 bg-[#f4f7f7] dark:bg-stone-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-11 h-11 rounded-2xl bg-[#e6f7f4] dark:bg-[#133834] border border-[#99dfd6] dark:border-[#1e5750] flex items-center justify-center shrink-0">
                          {isOffline ? (
                            <WifiOff className="w-5 h-5 text-amber-600" />
                          ) : (
                            <Cloud className="w-5 h-5 text-[#0E766E] dark:text-[#5eead4]" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-neutral-900 dark:text-stone-100 truncate">
                            {authUser
                              ? authUser.displayName || authUser.email || 'Signed In'
                              : 'Not Signed In (Local Device Mode)'}
                          </p>
                          <p className="text-xs text-neutral-500 dark:text-stone-400 truncate">
                            {authUser
                              ? `${authUser.email || 'Account'} · Live Firestore Sync Active`
                              : 'Sign in with Google or email to enable real-time multi-device dispatch'}
                          </p>
                        </div>
                      </div>

                      {authUser ? (
                        <button
                          type="button"
                          onClick={onSignOutGoogle}
                          disabled={isAuthBusy}
                          className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold text-red-600 bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900/50 rounded-xl whitespace-nowrap shrink-0"
                        >
                          <LogOut className="w-3.5 h-3.5" />
                          <span>{isAuthBusy ? 'Signing out...' : 'Sign Out Live Sync'}</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() =>
                            onOpenAuthModal ? onOpenAuthModal('signin', 'buyer') : onSignInGoogle?.()
                          }
                          disabled={isAuthBusy}
                          className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#0E766E] hover:bg-[#095c55] disabled:opacity-60 rounded-xl whitespace-nowrap shrink-0"
                        >
                          {isAuthBusy ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin motion-reduce:animate-none" />
                          ) : (
                            <LogIn className="w-3.5 h-3.5" />
                          )}
                          <span>{isAuthBusy ? 'Signing in...' : 'Sign In / Sign Up'}</span>
                        </button>
                      )}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div className="p-3.5 rounded-xl border border-neutral-200 dark:border-stone-700">
                        <p className="font-semibold text-neutral-900 dark:text-stone-100">
                          Real-Time GPS Map
                        </p>
                        <p className="text-neutral-500 dark:text-stone-400 mt-1">
                          Streams live rider coordinates between rider and customer phones every 4 seconds.
                        </p>
                      </div>
                      <div className="p-3.5 rounded-xl border border-neutral-200 dark:border-stone-700">
                        <p className="font-semibold text-neutral-900 dark:text-stone-100">
                          Flex Price Negotiation
                        </p>
                        <p className="text-neutral-500 dark:text-stone-400 mt-1">
                          Riders see your fare offers instantly and send real-time counteroffers.
                        </p>
                      </div>
                      <div className="p-3.5 rounded-xl border border-neutral-200 dark:border-stone-700">
                        <p className="font-semibold text-neutral-900 dark:text-stone-100">
                          Two-Way Order Chat
                        </p>
                        <p className="text-neutral-500 dark:text-stone-400 mt-1">
                          Synced messaging between customer and assigned rider from header or Orders.
                        </p>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
