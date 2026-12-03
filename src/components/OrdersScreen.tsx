import React, { useEffect, useMemo, useState } from 'react';
import type { User as FirebaseUser } from 'firebase/auth';
import {
  AlertCircle,
  Bell,
  CheckCircle2,
  ClipboardList,
  Download,
  Filter,
  Loader2,
  MessageCircle,
  Phone,
  RefreshCw,
  RotateCcw,
  Search,
  Share2,
  ShieldCheck,
  Star,
  Store,
  Truck,
  User,
  X,
} from 'lucide-react';
import {
  AppNotification,
  LiveTrackingSnapshot,
  Order,
  Product,
  RefundRecord,
  RequestChatMessage,
  RiderFlexOffer,
  Shop,
  SupportTicket,
} from '../types/dropr';
import { subscribeOrderMessages } from '../firebase';
import { LiveMapTracker } from './LiveMapTracker';
import { FlexOffersPanel } from './FlexOffersPanel';
import { ImageWithFallback } from './ImageWithFallback';
import { OrderHistorySkeleton } from './Skeletons';

interface OrdersScreenProps {
  brandName: string;
  orders: Order[];
  shops: Shop[];
  products: Product[];
  refunds: RefundRecord[];
  notifications: AppNotification[];
  selectedOrderId: string;
  onSelectOrderId: (id: string) => void;
  onMarkNotificationsRead: () => void;
  onCancelOrder: (orderId: string, reason?: string) => void;
  onCancelPartialItem: (orderId: string, productId: string) => void;
  onToggleRecurringOrder: (orderId: string, interval: 'Weekly' | 'Bi-Weekly' | 'Monthly') => void;
  onReorder: (order: Order) => void;
  onSubmitReview: (orderId: string, shopRating: number, riderRating: number, comment: string) => void;
  onSubmitTicket: (ticket: Omit<SupportTicket, 'id' | 'status' | 'createdAt'>) => void;
  onRequestRefund: (order: Order, amountPkr: number, reason: string) => void;
  onSendOrderChat: (orderId: string, target: 'merchant' | 'rider' | 'support', message: string) => void;
  onOpenShopDetail: (shop: Shop) => void;
  onSelectFlexOffer?: (order: Order, offer: RiderFlexOffer) => Promise<void> | void;
  onDeclineFlexOffer?: (order: Order, offer: RiderFlexOffer) => Promise<void> | void;
  onRaiseFlexOffer?: (orderId: string, newFeePkr: number) => Promise<void> | void;
  authUser?: FirebaseUser | null;
  localRiderTracking?: LiveTrackingSnapshot | null;
  isLoading?: boolean;
}

type OrdersTabFilter = 'active' | 'all' | 'completed' | 'cancelled' | 'refunds';

const MARKETPLACE_7_TIMELINE = [
  'Confirmed',
  'Preparing',
  'Rider Assigned',
  'Picked Up',
  'On the Way',
  'Arriving Soon',
  'Delivered',
] as const;

const CUSTOM_9_TIMELINE = [
  'Request Submitted',
  'Finding a Shop',
  'Quotations Received',
  'Awaiting Approval',
  'Payment Pending',
  'Confirmed',
  'Purchasing',
  'Delivery in Progress',
  'Completed',
] as const;

const STATUS_DISPLAY: Record<Order['status'], string> = {
  awaiting_quote: 'Finding a Shop',
  quote_received: 'Quotations Received',
  placed: 'Confirmed',
  accepted: 'Preparing',
  sourcing: 'Purchasing Item',
  ready_for_pickup: 'Preparing',
  rider_assigned: 'Rider Assigned',
  picked_up: 'Picked Up',
  on_the_way: 'On the Way',
  arriving_soon: 'Arriving Soon',
  delivered: 'Delivered',
  cancelled: 'Cancelled',
};

function getMarketplaceStepIdx(order: Order): number {
  if (order.status === 'delivered') return 6;
  if (order.status === 'arriving_soon') return 5;
  if (order.status === 'on_the_way') return 4;
  if (order.status === 'picked_up') return 3;
  if (order.status === 'rider_assigned' || order.riderName) return 2;
  if (order.status === 'accepted' || order.status === 'ready_for_pickup') return 1;
  return 0;
}

function getCustomStepIdx(order: Order): number {
  if (order.status === 'delivered') return 8;
  if (
    order.status === 'picked_up' ||
    order.status === 'on_the_way' ||
    order.status === 'arriving_soon'
  ) {
    return 7;
  }
  if (order.status === 'sourcing') return 6;
  if (
    order.status === 'ready_for_pickup' ||
    order.status === 'accepted' ||
    order.status === 'rider_assigned'
  ) {
    return 5;
  }
  if (order.status === 'quote_received') return 3;
  if (order.status === 'awaiting_quote') return 1;
  return 0;
}

export const OrdersScreen: React.FC<OrdersScreenProps> = ({
  brandName,
  orders,
  shops,
  products,
  refunds,
  notifications,
  selectedOrderId,
  onSelectOrderId,
  onMarkNotificationsRead,
  onCancelOrder,
  onCancelPartialItem,
  onToggleRecurringOrder,
  onReorder,
  onSubmitReview,
  onSubmitTicket,
  onRequestRefund,
  onSendOrderChat,
  onOpenShopDetail,
  onSelectFlexOffer,
  onDeclineFlexOffer,
  onRaiseFlexOffer,
  authUser = null,
  localRiderTracking = null,
  isLoading = false,
}) => {
  // Section 13 Recommendation: Active tab first!
  const [tabFilter, setTabFilter] = useState<OrdersTabFilter>('active');
  const [orderSearch, setOrderSearch] = useState('');
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [shopFilter, setShopFilter] = useState('all');
  const [paymentFilter, setPaymentFilter] = useState('all');
  const [dateFilter, setDateFilter] = useState<'all' | 'today' | 'week'>('all');
  const [onlyScheduledOrRecurring, setOnlyScheduledOrRecurring] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);

  // Action feedback & drawers
  const [feedbackBanner, setFeedbackBanner] = useState<string | null>(null);
  const [contactTarget, setContactTarget] = useState<'shop' | 'rider' | 'support' | null>(null);
  const [contactMsg, setContactMsg] = useState('');
  const [syncedOrderMessages, setSyncedOrderMessages] = useState<RequestChatMessage[]>([]);
  const [safetyModalOrderId, setSafetyModalOrderId] = useState<string | null>(null);
  const [cancelModalOrderId, setCancelModalOrderId] = useState<string | null>(null);
  const [cancelReason, setCancelReason] = useState('Ordered by mistake / wrong item');

  // Review & Issue state
  const [shopRatings, setShopRatings] = useState<Record<string, number>>({});
  const [riderRatings, setRiderRatings] = useState<Record<string, number>>({});
  const [reviewComments, setReviewComments] = useState<Record<string, string>>({});
  const [issuePanelOpen, setIssuePanelOpen] = useState(false);
  const [issueType, setIssueType] = useState<SupportTicket['issueType']>('Missing Item');
  const [issueMessage, setIssueMessage] = useState('');
  const [isSubmittingCancel, setIsSubmittingCancel] = useState(false);
  const [isSubmittingTicket, setIsSubmittingTicket] = useState(false);
  const [isSubmittingReview, setIsSubmittingReview] = useState(false);

  const unreadNotifCount = notifications.filter((n) => n.unread).length;

  const counts = useMemo(
    () => ({
      active: orders.filter((o) => o.status !== 'delivered' && o.status !== 'cancelled').length,
      all: orders.length,
      completed: orders.filter((o) => o.status === 'delivered').length,
      cancelled: orders.filter((o) => o.status === 'cancelled').length,
      refunds: refunds.length,
    }),
    [orders, refunds]
  );

  const filteredOrders = useMemo(() => {
    return orders.filter((o) => {
      if (tabFilter === 'active' && (o.status === 'delivered' || o.status === 'cancelled')) {
        return false;
      }
      if (tabFilter === 'completed' && o.status !== 'delivered') return false;
      if (tabFilter === 'cancelled' && o.status !== 'cancelled') return false;

      if (shopFilter !== 'all' && o.shopId !== shopFilter) return false;
      if (paymentFilter !== 'all' && o.paymentMethod !== paymentFilter) return false;
      if (dateFilter === 'today' && o.createdAt.toLowerCase().includes('day')) return false;
      if (onlyScheduledOrRecurring && !o.scheduledSlot && !o.isRecurring) return false;

      if (orderSearch.trim()) {
        const q = orderSearch.toLowerCase();
        const matchId = o.id.toLowerCase().includes(q);
        const matchShop = (o.shopName || '').toLowerCase().includes(q);
        const matchPrompt = (o.anythingPrompt || o.productName || '').toLowerCase().includes(q);
        const matchItem = o.items.some((i) => i.name.toLowerCase().includes(q));
        if (!matchId && !matchShop && !matchPrompt && !matchItem) return false;
      }
      return true;
    });
  }, [orders, tabFilter, shopFilter, paymentFilter, dateFilter, onlyScheduledOrRecurring, orderSearch]);

  const activeOrder =
    filteredOrders.find((o) => o.id === selectedOrderId) || filteredOrders[0] || orders[0];

  const canUseSyncedRiderChat = Boolean(
    contactTarget === 'rider' &&
      activeOrder?.isSynced &&
      authUser &&
      (activeOrder.customerUid === authUser.uid || activeOrder.riderUid === authUser.uid)
  );

  useEffect(() => {
    if (!canUseSyncedRiderChat || !activeOrder || !authUser) {
      setSyncedOrderMessages([]);
      return;
    }
    const unsub = subscribeOrderMessages(activeOrder, authUser.uid, (msgs) => {
      setSyncedOrderMessages(msgs);
    });
    return () => unsub();
  }, [
    canUseSyncedRiderChat,
    activeOrder?.id,
    activeOrder?.customerUid,
    activeOrder?.riderUid,
    authUser?.uid,
  ]);

  const showNotice = (msg: string) => {
    setFeedbackBanner(msg);
    setTimeout(() => setFeedbackBanner(null), 4000);
  };

  const handleDownloadInvoice = (order: Order) => {
    const lines = [
      `${brandName} — TAX & ORDER INVOICE`,
      `Order ID: #${order.id}`,
      `Date: ${order.orderTimestamp || order.createdAt}`,
      `Recipient: ${order.customerName || 'Verified Buyer'} (${order.customerStreet}, ${order.customerAddress})`,
      `Store: ${order.shopName || 'Custom Sourcing'}`,
      `Payment Method: ${order.paymentMethod.toUpperCase()}`,
      `----------------------------------------`,
      ...(order.type !== 'marketplace'
        ? [
            `${order.type === 'parcel_pickup' ? 'Parcel' : 'Custom Item'}: ${
              order.productName || order.anythingPrompt
            } — PKR ${order.subtotalPkr}`,
          ]
        : order.items.map(
            (i) =>
              `${i.quantity}x ${i.name} @ PKR ${i.unitPricePkr} = PKR ${i.quantity * i.unitPricePkr}`
          )),
      `----------------------------------------`,
      `Items Subtotal: PKR ${order.subtotalPkr.toLocaleString()}`,
      `Delivery Fee: PKR ${(order.deliveryFeePkr + order.expressFeePkr).toLocaleString()}`,
      ...(order.serviceFeePkr > 0 ? [`Handling Fee: PKR ${order.serviceFeePkr.toLocaleString()}`] : []),
      `Discount: -PKR ${order.discountPkr.toLocaleString()}`,
      `TOTAL PAID / PAYABLE: PKR ${order.totalPkr.toLocaleString()}`,
    ];
    const blob = new Blob([lines.join('\n')], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${brandName}-Invoice-${order.id}.txt`;
    a.click();
    URL.revokeObjectURL(url);
    showNotice(`Invoice downloaded for #${order.id}`);
  };

  const handleDownloadMonthlyHistory = () => {
    const csvRows = [
      'OrderID,Type,Shop,Status,PaymentMethod,TotalPKR,Date',
      ...orders.map(
        (o) =>
          `${o.id},${o.type},"${o.shopName || 'Custom Request'}",${o.status},${o.paymentMethod},${o.totalPkr},"${o.orderTimestamp || o.createdAt}"`
      ),
    ];
    const blob = new Blob([csvRows.join('\n')], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${brandName}-Monthly-Orders-History.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showNotice('Monthly order history CSV downloaded.');
  };

  const handleShareTracking = async (order: Order) => {
    const summary = `${brandName} Live Trip #${order.id} · ${STATUS_DISPLAY[order.status]}${
      order.riderName ? ` · Rider: ${order.riderName} (${order.riderVehicle || 'Partner'})` : ''
    } · Drop-off: ${order.customerStreet}, ${order.customerAddress}`;
    const link = `https://nearfix.pk/track/${order.id}?otp=${order.deliveryOtp}`;
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: `${brandName} Order #${order.id}`,
          text: summary,
          url: link,
        });
        showNotice(`Trip details shared for #${order.id}`);
        return;
      } catch {
        // User cancelled or share failed; fall back to clipboard
      }
    }
    if (navigator.clipboard) {
      navigator.clipboard.writeText(`${summary}\n${link}`).catch(() => {});
    }
    showNotice(`Live tracking summary & link copied for #${order.id}`);
  };

  return (
    <div className="space-y-3 pb-1">
      {/* =====================================================================
          1. ORDERS SCREEN – TOP HEADER (Title, Search, Notifications, History Filter)
      ===================================================================== */}
      <section className="bg-white dark:bg-[#191f20] border border-stone-200 dark:border-[#2a3738] rounded-2xl p-3 sm:p-3.5 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <ClipboardList className="w-5 h-5 text-[#0f766e] dark:text-[#5eead4]" />
              <h1 className="text-xl font-semibold text-stone-900 dark:text-stone-100">My Orders</h1>
            </div>
            <p className="text-xs text-stone-500 dark:text-stone-400 mt-0.5">
              Track live deliveries with OTP security, manage refunds, or reorder in 1 click
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleDownloadMonthlyHistory}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-stone-800 dark:text-stone-200 bg-stone-50 dark:bg-[#1f2829] hover:bg-stone-100 dark:hover:bg-[#2a3738] border border-stone-200 dark:border-[#2a3738] rounded-xl"
            >
              <Download className="w-3.5 h-3.5 text-[#0f766e] dark:text-[#5eead4]" />
              <span className="hidden sm:inline">Monthly History</span>
            </button>

            <div className="relative">
              <button
                type="button"
                onClick={() => setNotifOpen((v) => !v)}
                aria-label="Order notifications"
                className="relative w-9 h-9 rounded-xl border border-stone-200 dark:border-[#2a3738] bg-white dark:bg-[#1f2829] hover:bg-stone-50 dark:hover:bg-[#2a3738] flex items-center justify-center text-stone-800 dark:text-stone-200"
              >
                <Bell className="w-4 h-4" />
                {unreadNotifCount > 0 && (
                  <span className="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-rose-600 text-white text-[10px] font-mono font-bold flex items-center justify-center">
                    {unreadNotifCount}
                  </span>
                )}
              </button>
              {notifOpen && (
                <div className="absolute right-0 top-11 z-30 w-80 bg-white dark:bg-[#191f20] border border-stone-200 dark:border-[#2a3738] rounded-2xl shadow-xl p-3.5 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-stone-900 dark:text-stone-100">
                      Delivery &amp; Delay Alerts
                    </span>
                    <button
                      type="button"
                      onClick={onMarkNotificationsRead}
                      className="text-[11px] font-medium text-[#0f766e] dark:text-[#5eead4] hover:underline"
                    >
                      Mark all read
                    </button>
                  </div>
                  <div className="divide-y divide-stone-100 dark:divide-[#2a3738] max-h-60 overflow-y-auto">
                    {notifications.map((n) => (
                      <button
                        key={n.id}
                        type="button"
                        onClick={() => {
                          onMarkNotificationsRead();
                          setNotifOpen(false);
                          const match = `${n.title} ${n.body}`.match(/#((?:DRP|NFX)-\d+)/i);
                          if (match) {
                            setTabFilter('all');
                            onSelectOrderId(match[1].toUpperCase());
                          }
                        }}
                        className="w-full text-left py-2 px-1.5 rounded-lg hover:bg-stone-50 dark:hover:bg-[#1f2829] text-xs"
                      >
                        <p className="font-semibold text-stone-900 dark:text-stone-100">{n.title}</p>
                        <p className="text-stone-600 dark:text-stone-300 mt-0.5">{n.body}</p>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Search Orders + Filter Toggle */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
          <div className="flex-1 flex items-center gap-2 bg-stone-50 dark:bg-[#1f2829] border border-stone-200 dark:border-[#2a3738] rounded-xl px-3.5 py-2 focus-within:bg-white dark:focus-within:bg-[#191f20] focus-within:border-[#0f766e]">
            <Search className="w-4 h-4 text-stone-500 dark:text-stone-400 shrink-0" />
            <input
              type="text"
              value={orderSearch}
              onChange={(e) => setOrderSearch(e.target.value)}
              placeholder="Search orders by Order ID (e.g., NFX-4082), shop, or product..."
              className="flex-1 bg-transparent text-sm text-stone-900 dark:text-stone-100 placeholder:text-stone-400 dark:placeholder:text-stone-500 focus:outline-none min-w-0"
            />
            {orderSearch && (
              <button
                type="button"
                onClick={() => setOrderSearch('')}
                className="text-stone-400 hover:text-stone-700 dark:hover:text-stone-200"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={() => setFiltersOpen((v) => !v)}
            className={`inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-semibold rounded-xl border min-h-[38px] ${
              filtersOpen
                ? 'bg-[#0f766e] text-white border-[#0f766e]'
                : 'bg-white dark:bg-[#1f2829] text-stone-800 dark:text-stone-200 border-stone-200 dark:border-[#2a3738] hover:border-stone-300'
            }`}
          >
            <Filter className="w-3.5 h-3.5" />
            <span>History Filters</span>
          </button>
        </div>

        {/* 11. ADVANCED ORDER FILTERS */}
        {filtersOpen && (
          <div className="pt-3 border-t border-stone-200 dark:border-[#2a3738] grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 text-xs">
            <select
              value={dateFilter}
              onChange={(e) => setDateFilter(e.target.value as typeof dateFilter)}
              aria-label="Filter by date"
              className="px-3 py-2 bg-stone-50 dark:bg-[#1f2829] border border-stone-200 dark:border-[#2a3738] rounded-xl text-stone-900 dark:text-stone-100"
            >
              <option value="all">Date: All Time</option>
              <option value="today">Today</option>
              <option value="week">Last 7 Days</option>
            </select>

            <select
              value={shopFilter}
              onChange={(e) => setShopFilter(e.target.value)}
              aria-label="Filter by shop"
              className="px-3 py-2 bg-stone-50 dark:bg-[#1f2829] border border-stone-200 dark:border-[#2a3738] rounded-xl text-stone-900 dark:text-stone-100"
            >
              <option value="all">Store: All Stores</option>
              {shops.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>

            <select
              value={paymentFilter}
              onChange={(e) => setPaymentFilter(e.target.value)}
              aria-label="Filter by payment method"
              className="px-3 py-2 bg-stone-50 dark:bg-[#1f2829] border border-stone-200 dark:border-[#2a3738] rounded-xl text-stone-900 dark:text-stone-100"
            >
              <option value="all">Payment: All Methods</option>
              <option value="wallet">{brandName} Wallet</option>
              <option value="cod">Cash on Delivery</option>
              <option value="jazzcash">JazzCash</option>
              <option value="easypaisa">Easypaisa</option>
              <option value="bank_transfer">Bank / Raast IBFT</option>
              <option value="card">Card</option>
            </select>

            <button
              type="button"
              onClick={() => setOnlyScheduledOrRecurring((v) => !v)}
              className={`px-3 py-2 rounded-xl border font-medium text-left ${
                onlyScheduledOrRecurring
                  ? 'bg-[#0f766e] text-white border-[#0f766e]'
                  : 'bg-stone-50 dark:bg-[#1f2829] text-stone-700 dark:text-stone-300 border-stone-200 dark:border-[#2a3738]'
              }`}
            >
              Scheduled / Recurring Only
            </button>
          </div>
        )}

        {/* 2. 5 ORDER TABS: Active (Default), All, Completed, Cancelled, Refunds */}
        <div className="flex items-center gap-2 overflow-x-auto pb-0.5">
          {(
            [
              { id: 'active', label: `Active (${counts.active})` },
              { id: 'all', label: `All (${counts.all})` },
              { id: 'completed', label: `Completed (${counts.completed})` },
              { id: 'cancelled', label: `Cancelled (${counts.cancelled})` },
              { id: 'refunds', label: `Refunds (${counts.refunds})` },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTabFilter(t.id)}
              className={`px-3.5 py-1.5 text-xs font-semibold rounded-xl border whitespace-nowrap shrink-0 transition-colors ${
                tabFilter === t.id
                  ? 'bg-[#0f766e] text-white border-[#0f766e]'
                  : 'bg-stone-50 dark:bg-[#1f2829] text-stone-700 dark:text-stone-300 border-stone-200 dark:border-[#2a3738] hover:border-[#0f766e]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </section>

      {feedbackBanner && (
        <div className="flex items-center gap-2 p-3 bg-[#e6f7f4] dark:bg-[#1f2829]/50 border border-[#b5e9df] dark:border-[#2a3738] rounded-xl text-xs text-stone-900 dark:text-stone-100">
          <CheckCircle2 className="w-4 h-4 text-[#0f766e] dark:text-[#5eead4] shrink-0" />
          <span>{feedbackBanner}</span>
        </div>
      )}

      {/* =====================================================================
          9. REFUND MANAGEMENT TAB
      ===================================================================== */}
      {isLoading ? (
        <OrderHistorySkeleton count={4} />
      ) : tabFilter === 'refunds' ? (
        <section className="bg-white dark:bg-[#191f20] border border-stone-200 dark:border-[#2a3738] rounded-2xl p-3 sm:p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base sm:text-lg font-semibold text-stone-900 dark:text-stone-100">
                Refund Management &amp; History
              </h2>
              <p className="text-xs text-stone-500 dark:text-stone-400">
                Track requested, approved, processing, completed, and rejected refunds
              </p>
            </div>
            <button
              type="button"
              onClick={() => showNotice('Refund support team notified — average response under 5 mins.')}
              className="px-3.5 py-2 text-xs font-semibold text-[#0f766e] dark:text-[#5eead4] bg-[#e6f7f4] dark:bg-[#1f2829]/50 border border-[#b5e9df] dark:border-[#2a3738] rounded-xl"
            >
              Contact Refund Support
            </button>
          </div>

          {refunds.length === 0 ? (
            <p className="text-sm text-stone-500 dark:text-stone-400 py-6 text-center">
              No refund records found.
            </p>
          ) : (
            <div className="divide-y divide-stone-200 dark:divide-[#2a3738]">
              {refunds.map((ref) => (
                <div
                  key={ref.id}
                  className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-stone-500 dark:text-stone-400">
                      <span className="font-mono font-semibold text-stone-900 dark:text-stone-100">
                        #{ref.id}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>Order #{ref.orderId}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-semibold text-[#0f766e] dark:text-[#5eead4] capitalize">
                        {ref.status}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{ref.createdAt}</span>
                    </div>
                    <p className="text-sm font-semibold text-stone-900 dark:text-stone-100">{ref.shopName}</p>
                    <p className="text-xs text-stone-600 dark:text-stone-300">{ref.reason}</p>
                    <p className="text-[11px] font-mono text-stone-500 dark:text-stone-400">
                      Method: {ref.method} · TXN: {ref.transactionId}
                    </p>
                  </div>

                  <div className="text-right shrink-0">
                    <p className="text-base font-mono font-bold text-stone-900 dark:text-stone-100 tabular-nums">
                      PKR {ref.amountPkr.toLocaleString()}
                    </p>
                    <span className="text-[11px] text-[#0f766e] dark:text-[#5eead4] font-medium capitalize">
                      Status: {ref.status}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      ) : filteredOrders.length === 0 ? (
        <div className="bg-white dark:bg-[#191f20] border border-stone-200 dark:border-[#2a3738] rounded-2xl p-8 text-center text-sm text-stone-500 dark:text-stone-400">
          No {tabFilter} orders match your search or filters.
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
          {/* Left Column: Active & History Order Cards */}
          <div className="lg:col-span-5 space-y-2">
            {filteredOrders.map((order) => {
              const isSelected = activeOrder?.id === order.id;
              const shop = shops.find((s) => s.id === order.shopId);
              const totalItemCount =
                order.type === 'anything_request'
                  ? order.anythingQuantity || 1
                  : order.items.reduce((sum, i) => sum + i.quantity, 0);

              return (
                <article
                  key={order.id}
                  onClick={() => onSelectOrderId(order.id)}
                  className={`cursor-pointer p-3 rounded-2xl border transition-colors space-y-2 ${
                    isSelected
                      ? 'bg-white dark:bg-[#191f20] border-[#0f766e] shadow-xs'
                      : 'bg-white dark:bg-[#191f20] border-stone-200 dark:border-[#2a3738] hover:border-stone-300 dark:hover:border-[#0f766e]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-9 h-9 rounded-xl bg-[#e6f7f4] dark:bg-[#1f2829]/50 border border-[#b5e9df] dark:border-[#2a3738] flex items-center justify-center shrink-0">
                        <Store className="w-4 h-4 text-[#0f766e] dark:text-[#5eead4]" />
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 text-xs text-stone-500 dark:text-stone-400">
                          <span className="font-mono font-semibold text-stone-900 dark:text-stone-100">
                            #{order.id}
                          </span>
                          {order.isRecurring && (
                            <span className="text-[10px] font-medium text-[#0f766e] dark:text-[#5eead4]">
                              · {order.recurringInterval || 'Recurring'}
                            </span>
                          )}
                        </div>
                        <p className="text-sm font-semibold text-stone-900 dark:text-stone-100 truncate">
                          {order.shopName ||
                            (order.type === 'parcel_pickup'
                              ? 'Point-to-Point Parcel'
                              : order.type === 'anything_request'
                              ? `${brandName} (+) Custom`
                              : 'Store')}
                          {order.pricingMode === 'flex' ? ' · Custom Fare' : ''}
                        </p>
                      </div>
                    </div>

                    <span
                      className={`text-xs font-semibold shrink-0 ${
                        order.status === 'cancelled'
                          ? 'text-red-600 dark:text-red-400'
                          : 'text-[#0f766e] dark:text-[#5eead4]'
                      }`}
                    >
                      {STATUS_DISPLAY[order.status]}
                    </span>
                  </div>

                  {/* Product thumbnails + summary */}
                  <div className="flex items-center gap-2.5">
                    {order.items.slice(0, 3).map((item) => {
                      const p = products.find((prod) => prod.id === item.productId);
                      return (
                        <div
                          key={`${item.productId}-${item.shopId}`}
                          className="w-10 h-10 rounded-lg overflow-hidden bg-stone-100 dark:bg-[#1f2829] border border-stone-200 dark:border-[#2a3738] shrink-0"
                        >
                          <ImageWithFallback
                            src={p?.image}
                            alt={item.name}
                            category={p?.category || 'groceries'}
                            className="w-full h-full object-cover"
                          />
                        </div>
                      );
                    })}
                    <div className="min-w-0 text-xs">
                      <p className="font-medium text-stone-800 dark:text-stone-200 line-clamp-1">
                        {order.type !== 'marketplace'
                          ? order.productName || order.anythingPrompt
                          : order.items.map((i) => `${i.quantity}x ${i.name}`).join(', ')}
                      </p>
                      <p className="text-stone-500 dark:text-stone-400 mt-0.5">
                        {totalItemCount} item{totalItemCount > 1 ? 's' : ''} ·{' '}
                        {order.paymentMethod.toUpperCase()} · {order.orderTimestamp || order.createdAt}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-stone-100 dark:border-[#2a3738] text-xs">
                    <div>
                      <span className="font-mono font-bold text-stone-900 dark:text-stone-100 tabular-nums">
                        PKR {order.totalPkr.toLocaleString()}
                      </span>
                      <span className="text-stone-500 dark:text-stone-400 ml-2">
                        ·{' '}
                        {order.estimatedArrivalLabel ||
                          (order.status === 'delivered'
                            ? 'Delivered'
                            : `Arriving in ${shop?.etaMinutes || 25} min`)}
                      </span>
                    </div>

                    <div
                      className="flex items-center gap-1.5"
                      onClick={(e) => e.stopPropagation()}
                    >
                      {order.status !== 'delivered' && order.status !== 'cancelled' && (
                        <>
                          <button
                            type="button"
                            onClick={() => onSelectOrderId(order.id)}
                            className="px-2.5 py-1 text-[11px] font-semibold text-white bg-[#0f766e] hover:bg-[#115e59] rounded-lg"
                          >
                            Track Order
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              onSelectOrderId(order.id);
                              setContactTarget('shop');
                            }}
                            className="px-2.5 py-1 text-[11px] font-medium text-stone-700 dark:text-stone-200 bg-stone-100 dark:bg-[#1f2829] rounded-lg"
                          >
                            Shop
                          </button>
                          {order.riderName && (
                            <button
                              type="button"
                              onClick={() => {
                                onSelectOrderId(order.id);
                                setContactTarget('rider');
                              }}
                              className="px-2.5 py-1 text-[11px] font-medium text-stone-700 dark:text-stone-200 bg-stone-100 dark:bg-[#1f2829] rounded-lg"
                            >
                              Rider
                            </button>
                          )}
                        </>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>

          {/* Right Column: Timeline + Live Map + Order Details + Actions */}
          {activeOrder && (
            <div className="lg:col-span-7 space-y-3">
              <section className="bg-white dark:bg-[#191f20] border border-stone-200 dark:border-[#2a3738] rounded-2xl p-3 sm:p-4 space-y-3">
                {/* Order Summary Top */}
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2 text-xs text-stone-500 dark:text-stone-400">
                      <span className="font-mono font-semibold text-stone-900 dark:text-stone-100">
                        #{activeOrder.id}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{activeOrder.orderTimestamp || activeOrder.createdAt}</span>
                      <span aria-hidden="true">·</span>
                      <span className="uppercase">{activeOrder.paymentMethod}</span>
                    </div>
                    <h2 className="text-lg font-semibold text-stone-900 dark:text-stone-100 mt-0.5">
                      {STATUS_DISPLAY[activeOrder.status]}
                    </h2>
                    <p className="text-xs text-stone-500 dark:text-stone-400 mt-0.5">
                      {activeOrder.estimatedArrivalLabel ||
                        (activeOrder.status === 'delivered'
                          ? 'Completed safely with OTP'
                          : 'Arriving in 20–30 minutes')}
                    </p>
                  </div>

                  <div className="flex items-center gap-2.5">
                    <div className="text-right">
                      <span className="text-[11px] text-stone-500 dark:text-stone-400 block">
                        Delivery OTP
                      </span>
                      <span className="text-lg font-mono font-bold text-[#0f766e] dark:text-[#5eead4] tabular-nums">
                        {activeOrder.deliveryOtp}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setSafetyModalOrderId((prev) =>
                          prev === activeOrder.id ? null : activeOrder.id
                        )
                      }
                      aria-label="Trip safety and emergency share"
                      className="inline-flex items-center gap-1 px-2.5 py-2 rounded-xl bg-stone-50 dark:bg-[#1f2829] border border-stone-200 dark:border-[#2a3738] hover:border-[#0f766e] text-xs font-medium text-stone-700 dark:text-stone-200"
                    >
                      <ShieldCheck className="w-4 h-4 text-[#0f766e] dark:text-[#5eead4]" />
                      <span className="hidden sm:inline">Safety</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleShareTracking(activeOrder)}
                      aria-label="Share tracking link"
                      className="p-2 rounded-xl bg-stone-50 dark:bg-[#1f2829] border border-stone-200 dark:border-[#2a3738] hover:border-[#0f766e] text-stone-700 dark:text-stone-200"
                    >
                      <Share2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* Trip Safety & Share Sheet */}
                {safetyModalOrderId === activeOrder.id && (
                  <div className="p-3.5 rounded-xl bg-[#e6f7f4] dark:bg-[#1f2829]/40 border border-[#b5e9df] dark:border-[#2a3738] space-y-2.5 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <ShieldCheck className="w-4 h-4 text-[#0f766e] dark:text-[#5eead4]" />
                        <span className="font-semibold text-stone-900 dark:text-stone-100">
                          Trip Safety &amp; Trusted Contact Share
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => setSafetyModalOrderId(null)}
                        className="text-stone-500 hover:text-stone-800 dark:hover:text-stone-100"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                    <p className="text-stone-700 dark:text-stone-300">
                      Order #{activeOrder.id} · OTP{' '}
                      <strong className="font-mono">{activeOrder.deliveryOtp}</strong>
                      {activeOrder.riderName
                        ? ` · Rider: ${activeOrder.riderName} (${activeOrder.riderVehicle || 'Verified Partner'})`
                        : ' · Rider assignment pending'}
                    </p>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => void handleShareTracking(activeOrder)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 font-semibold text-white bg-[#0f766e] hover:bg-[#115e59] rounded-lg"
                      >
                        <Share2 className="w-3.5 h-3.5" />
                        <span>Share Live Trip</span>
                      </button>
                      <a
                        href="tel:021111632734"
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 font-semibold text-rose-700 dark:text-rose-200 bg-white dark:bg-[#191f20] border border-rose-200 dark:border-rose-900/50 rounded-lg"
                      >
                        <Phone className="w-3.5 h-3.5" />
                        <span>Safety Helpline</span>
                      </a>
                    </div>
                  </div>
                )}

                {/* 4 & 10. TIMELINE + FLEX OFFERS + LIVE MAP TRACKING */}
                {activeOrder.status !== 'cancelled' && (
                  <>
                    {activeOrder.pricingMode === 'flex' &&
                      !activeOrder.riderName &&
                      onSelectFlexOffer &&
                      onDeclineFlexOffer &&
                      onRaiseFlexOffer && (
                        <FlexOffersPanel
                          order={activeOrder}
                          onSelectOffer={onSelectFlexOffer}
                          onDeclineOffer={onDeclineFlexOffer}
                          onRaiseOffer={onRaiseFlexOffer}
                        />
                      )}

                    <LiveMapTracker
                      order={activeOrder}
                      localRiderTracking={localRiderTracking}
                    />

                    {/* Tracking Timeline */}
                    <div className="bg-stone-50 dark:bg-[#111718] border border-stone-200 dark:border-[#2a3738] rounded-xl p-3.5 space-y-2">
                      <p className="text-xs font-semibold text-stone-900 dark:text-stone-100">
                        {activeOrder.type === 'anything_request'
                          ? 'Custom Order Tracking Timeline'
                          : activeOrder.type === 'parcel_pickup'
                          ? 'Parcel Delivery Timeline'
                          : 'Live Order Timeline'}
                      </p>
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px]">
                        {(activeOrder.type === 'anything_request'
                          ? CUSTOM_9_TIMELINE
                          : MARKETPLACE_7_TIMELINE
                        ).map((step, idx) => {
                          const currentIdx =
                            activeOrder.type === 'anything_request'
                              ? getCustomStepIdx(activeOrder)
                              : getMarketplaceStepIdx(activeOrder);
                          const done = idx <= currentIdx;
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
                    </div>

                    {/* Rider Profile & Contact */}
                    {activeOrder.riderName && (
                      <div className="p-3.5 rounded-xl border border-stone-200 dark:border-[#2a3738] flex flex-wrap items-center justify-between gap-3">
                        <div className="flex items-center gap-3">
                          <div className="w-9 h-9 rounded-full bg-[#e6f7f4] dark:bg-[#1f2829]/50 border border-[#b5e9df] dark:border-[#2a3738] flex items-center justify-center">
                            <Truck className="w-4 h-4 text-[#0f766e] dark:text-[#5eead4]" />
                          </div>
                          <div>
                            <p className="text-xs font-semibold text-stone-900 dark:text-stone-100">
                              {activeOrder.riderName} · {activeOrder.riderRating || 4.9}★ Rider Partner
                            </p>
                            <p className="text-[11px] text-stone-500 dark:text-stone-400 font-mono">
                              {activeOrder.riderPhone || '+92 321 9841203'}
                              {activeOrder.riderVehicle ? ` · ${activeOrder.riderVehicle}` : ''}
                            </p>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          <a
                            href={`tel:${(activeOrder.riderPhone || '+923219841203').replace(/\s+/g, '')}`}
                            className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-white bg-[#0f766e] hover:bg-[#115e59] rounded-lg"
                          >
                            <Phone className="w-3.5 h-3.5" />
                            <span>Call Rider</span>
                          </a>
                          <button
                            type="button"
                            onClick={() => setContactTarget('rider')}
                            className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-stone-800 dark:text-stone-200 bg-stone-100 dark:bg-[#1f2829] hover:bg-stone-200 dark:hover:bg-[#2a3738] rounded-lg"
                          >
                            <MessageCircle className="w-3.5 h-3.5" />
                            <span>Chat Rider</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setContactTarget('shop')}
                            className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-stone-800 dark:text-stone-200 bg-stone-100 dark:bg-[#1f2829] hover:bg-stone-200 dark:hover:bg-[#2a3738] rounded-lg"
                          >
                            <MessageCircle className="w-3.5 h-3.5" />
                            <span>Shop</span>
                          </button>
                        </div>
                      </div>
                    )}
                  </>
                )}

                {/* 8. CANCELLED ORDER DETAILS */}
                {activeOrder.status === 'cancelled' && (
                  <div className="p-3.5 bg-red-50/70 dark:bg-red-950/30 border border-red-200 dark:border-red-900/50 rounded-xl space-y-1.5 text-xs">
                    <p className="font-semibold text-red-900 dark:text-red-200">
                      Cancelled by: {activeOrder.cancelledBy || 'Customer'}
                    </p>
                    <p className="text-red-800 dark:text-red-300">
                      Reason:{' '}
                      {activeOrder.cancellationReason ||
                        'Customer cancelled prior to rider pickup'}
                    </p>
                    <p className="text-stone-700 dark:text-stone-300 font-medium">
                      Refund Eligibility:{' '}
                      {activeOrder.paymentMethod === 'cod'
                        ? 'Not applicable (Cash on Delivery)'
                        : `Eligible · Status: ${activeOrder.refundStatus || 'completed'}`}
                    </p>
                  </div>
                )}

                {/* Contact Inline Drawer (Persisted + Real-Time Firestore Chat) */}
                {contactTarget && (
                  <div className="p-3.5 bg-stone-50 dark:bg-[#111718] border border-stone-200 dark:border-[#2a3738] rounded-xl space-y-2.5">
                    <div className="flex items-center justify-between text-xs">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-stone-900 dark:text-stone-100 capitalize">
                          Message {contactTarget === 'support' ? `${brandName} Support` : contactTarget}
                        </span>
                        {canUseSyncedRiderChat && (
                          <span className="text-[10px] font-semibold text-[#0f766e] dark:text-[#5eead4]">
                            Live Cloud Sync
                          </span>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => setContactTarget(null)}
                        className="text-stone-400 hover:text-stone-700 dark:hover:text-stone-200"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                    {(canUseSyncedRiderChat
                      ? syncedOrderMessages
                      : activeOrder.chatMessages || []
                    ).length > 0 && (
                      <div className="space-y-1.5 max-h-36 overflow-y-auto text-xs">
                        {(canUseSyncedRiderChat
                          ? syncedOrderMessages
                          : activeOrder.chatMessages || []
                        ).map((msg) => {
                          const isMine =
                            authUser && msg.senderUid
                              ? msg.senderUid === authUser.uid
                              : msg.sender === 'customer';
                          return (
                            <div
                              key={msg.id}
                              className={`p-2 rounded-lg ${
                                isMine
                                  ? 'bg-[#0f766e] text-white ml-8'
                                  : 'bg-white dark:bg-[#191f20] border border-stone-200 dark:border-[#2a3738] text-stone-800 dark:text-stone-200 mr-8'
                              }`}
                            >
                              {!isMine && msg.senderName && (
                                <p className="text-[10px] font-semibold opacity-75 mb-0.5">
                                  {msg.senderName}
                                </p>
                              )}
                              <p>{msg.text}</p>
                              <span className="text-[10px] opacity-75 block mt-0.5">{msg.time}</span>
                            </div>
                          );
                        })}
                      </div>
                    )}
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={contactMsg}
                        onChange={(e) => setContactMsg(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' && contactMsg.trim()) {
                            onSendOrderChat(
                              activeOrder.id,
                              contactTarget === 'shop' ? 'merchant' : contactTarget,
                              contactMsg.trim()
                            );
                            setContactMsg('');
                          }
                        }}
                        placeholder={`Write quick message to ${contactTarget}...`}
                        className="flex-1 px-3 py-2 text-xs bg-white dark:bg-[#191f20] border border-stone-200 dark:border-[#2a3738] rounded-lg text-stone-900 dark:text-stone-100"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          if (!contactMsg.trim()) return;
                          onSendOrderChat(
                            activeOrder.id,
                            contactTarget === 'shop' ? 'merchant' : contactTarget,
                            contactMsg.trim()
                          );
                          setContactMsg('');
                        }}
                        className="px-4 py-2 text-xs font-semibold text-white bg-[#0f766e] hover:bg-[#115e59] rounded-lg"
                      >
                        Send
                      </button>
                    </div>
                  </div>
                )}

                {/* 5. ORDER DETAILS & PRICE BREAKDOWN */}
                <div className="border-t border-stone-200 dark:border-[#2a3738] pt-3.5 space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs bg-stone-50 dark:bg-[#111718] p-3 rounded-xl border border-stone-200 dark:border-[#2a3738]">
                    <div>
                      <p className="text-stone-500 dark:text-stone-400">Recipient &amp; Delivery Address</p>
                      <p className="font-semibold text-stone-900 dark:text-stone-100 mt-0.5 flex items-center gap-1">
                        <User className="w-3.5 h-3.5 text-[#0f766e] dark:text-[#5eead4]" />
                        <span>{activeOrder.customerName || 'Delivery Recipient'}</span>
                      </p>
                      <p className="text-stone-600 dark:text-stone-300 mt-0.5">
                        {activeOrder.customerStreet}, {activeOrder.customerAddress}
                      </p>
                      {activeOrder.deliveryInstructions && (
                        <p className="text-stone-500 dark:text-stone-400 mt-0.5">
                          Note: {activeOrder.deliveryInstructions}
                        </p>
                      )}
                    </div>

                    <div>
                      <p className="text-stone-500 dark:text-stone-400">Shop &amp; Payment Details</p>
                      <button
                        type="button"
                        onClick={() => {
                          const s = shops.find((sh) => sh.id === activeOrder.shopId);
                          if (s) onOpenShopDetail(s);
                        }}
                        className="font-semibold text-[#0f766e] dark:text-[#5eead4] hover:underline mt-0.5 block"
                      >
                        {activeOrder.shopName || 'Custom Sourcing'}
                      </button>
                      <p className="text-stone-600 dark:text-stone-300 mt-0.5">
                        Paid via {activeOrder.paymentMethod.toUpperCase()} ·{' '}
                        {activeOrder.deliverySpeed}
                        {activeOrder.scheduledSlot ? ` (${activeOrder.scheduledSlot})` : ''}
                      </p>
                    </div>
                  </div>

                  {/* Products List + Partial Cancellation */}
                  <div className="space-y-2">
                    <p className="text-xs font-semibold text-stone-900 dark:text-stone-100">
                      Purchased Products
                    </p>
                    {activeOrder.type !== 'marketplace' ? (
                      <div className="p-3 rounded-xl border border-stone-200 dark:border-[#2a3738] text-xs flex justify-between">
                        <span className="font-medium text-stone-900 dark:text-stone-100">
                          {activeOrder.anythingQuantity || 1}x{' '}
                          {activeOrder.productName || activeOrder.anythingPrompt}
                        </span>
                        <span className="font-mono font-semibold text-stone-900 dark:text-stone-100 tabular-nums">
                          PKR {activeOrder.subtotalPkr.toLocaleString()}
                        </span>
                      </div>
                    ) : (
                      activeOrder.items.map((item) => {
                        const prod = products.find((p) => p.id === item.productId);
                        return (
                          <div
                            key={`${item.productId}-${item.shopId}`}
                            className="p-2.5 rounded-xl border border-stone-200 dark:border-[#2a3738] flex items-center justify-between gap-3 text-xs"
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <div className="w-10 h-10 rounded-lg overflow-hidden bg-stone-100 dark:bg-[#1f2829] shrink-0">
                                <ImageWithFallback
                                  src={prod?.image}
                                  alt={item.name}
                                  category={prod?.category || 'groceries'}
                                  className="w-full h-full object-cover"
                                />
                              </div>
                              <div className="min-w-0">
                                <p className="font-medium text-stone-900 dark:text-stone-100 truncate">
                                  {item.name}
                                </p>
                                <p className="text-stone-500 dark:text-stone-400">
                                  Qty: {item.quantity} × PKR {item.unitPricePkr.toLocaleString()}
                                </p>
                              </div>
                            </div>

                            <div className="flex items-center gap-2 shrink-0">
                              <span className="font-mono font-semibold text-stone-900 dark:text-stone-100 tabular-nums">
                                PKR {(item.unitPricePkr * item.quantity).toLocaleString()}
                              </span>
                              {(activeOrder.status === 'placed' ||
                                activeOrder.status === 'accepted') &&
                                activeOrder.items.length > 1 && (
                                  <button
                                    type="button"
                                    onClick={() => onCancelPartialItem(activeOrder.id, item.productId)}
                                    className="text-[11px] text-red-600 dark:text-red-400 hover:underline"
                                  >
                                    Remove
                                  </button>
                                )}
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>

                  {/* Price Breakdown Table */}
                  <div className="border-t border-stone-200 dark:border-[#2a3738] pt-2.5 space-y-1 text-xs text-stone-600 dark:text-stone-400">
                    <div className="flex justify-between">
                      <span>Items Subtotal</span>
                      <span className="font-mono tabular-nums">
                        PKR {activeOrder.subtotalPkr.toLocaleString()}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span>Delivery Fee</span>
                      <span className="font-mono tabular-nums">
                        PKR {(activeOrder.deliveryFeePkr + activeOrder.expressFeePkr).toLocaleString()}
                      </span>
                    </div>
                    {activeOrder.serviceFeePkr > 0 && (
                      <div className="flex justify-between">
                        <span>Protection &amp; Handling</span>
                        <span className="font-mono tabular-nums">
                          PKR {activeOrder.serviceFeePkr.toLocaleString()}
                        </span>
                      </div>
                    )}
                    {activeOrder.discountPkr > 0 && (
                      <div className="flex justify-between text-[#0f766e] dark:text-[#5eead4]">
                        <span>Discount</span>
                        <span className="font-mono tabular-nums">
                          -PKR {activeOrder.discountPkr.toLocaleString()}
                        </span>
                      </div>
                    )}
                    <div className="flex justify-between pt-2 border-t border-stone-100 dark:border-[#2a3738] text-sm font-semibold text-stone-900 dark:text-stone-100">
                      <span>Total</span>
                      <span className="font-mono tabular-nums">
                        PKR {activeOrder.totalPkr.toLocaleString()}
                      </span>
                    </div>
                  </div>
                </div>

                {/* 6 & 11. ORDER ACTIONS + RECURRING MANAGEMENT */}
                <div className="border-t border-stone-200 dark:border-[#2a3738] pt-3.5 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    {(activeOrder.status === 'placed' ||
                      activeOrder.status === 'awaiting_quote' ||
                      activeOrder.status === 'quote_received') && (
                      <button
                        type="button"
                        onClick={() => setCancelModalOrderId(activeOrder.id)}
                        className="px-3.5 py-2 text-xs font-medium text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-950/40 hover:bg-red-100 rounded-xl"
                      >
                        Cancel Order
                      </button>
                    )}

                    {activeOrder.type === 'marketplace' && (
                      <button
                        type="button"
                        onClick={() => onReorder(activeOrder)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#0f766e] hover:bg-[#115e59] rounded-xl"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>{activeOrder.status === 'delivered' ? 'Buy Again' : 'Reorder'}</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => handleDownloadInvoice(activeOrder)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-stone-800 dark:text-stone-200 bg-stone-100 dark:bg-[#1f2829] hover:bg-stone-200 dark:hover:bg-[#2a3738] rounded-xl"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Download Invoice</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => onToggleRecurringOrder(activeOrder.id, 'Weekly')}
                      className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-xl border ${
                        activeOrder.isRecurring
                          ? 'bg-[#e6f7f4] dark:bg-[#1f2829]/50 border-[#0f766e] text-[#0f766e] dark:text-[#5eead4]'
                          : 'bg-white dark:bg-[#1f2829] border-stone-200 dark:border-[#2a3738] text-stone-700 dark:text-stone-300'
                      }`}
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      <span>
                        {activeOrder.isRecurring ? 'Weekly Recurring On' : 'Set Recurring'}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setIssuePanelOpen((v) => !v)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-stone-700 dark:text-stone-200 bg-stone-100 dark:bg-[#1f2829] hover:bg-stone-200 dark:hover:bg-[#2a3738] rounded-xl"
                    >
                      <AlertCircle className="w-3.5 h-3.5" />
                      <span>Report / Return / Refund</span>
                    </button>
                  </div>
                </div>

                {/* Cancel Confirmation with Reason */}
                {cancelModalOrderId === activeOrder.id && (
                  <div className="p-3.5 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/50 rounded-xl space-y-2.5 text-xs">
                    <p className="font-semibold text-red-900 dark:text-red-200">
                      Confirm Order Cancellation (#{activeOrder.id})
                    </p>
                    <select
                      value={cancelReason}
                      onChange={(e) => setCancelReason(e.target.value)}
                      className="w-full px-3 py-2 bg-white dark:bg-[#191f20] border border-red-200 dark:border-red-900/50 rounded-lg text-stone-900 dark:text-stone-100"
                    >
                      <option value="Ordered by mistake / wrong item">
                        Ordered by mistake / wrong item
                      </option>
                      <option value="Delivery ETA is too long">Delivery ETA is too long</option>
                      <option value="Found better price / changing address">
                        Found better price / changing address
                      </option>
                    </select>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={isSubmittingCancel}
                        onClick={() => {
                          if (isSubmittingCancel) return;
                          setIsSubmittingCancel(true);
                          const orderIdToCancel = activeOrder.id;
                          const reasonToUse = cancelReason;
                          setTimeout(() => {
                            onCancelOrder(orderIdToCancel, reasonToUse);
                            setCancelModalOrderId(null);
                            setIsSubmittingCancel(false);
                            showNotice(`Order #${orderIdToCancel} cancelled.`);
                          }, 280);
                        }}
                        className="inline-flex items-center gap-1.5 px-4 py-2 font-semibold text-white bg-red-600 disabled:opacity-60 rounded-lg"
                      >
                        {isSubmittingCancel && (
                          <Loader2 className="w-3.5 h-3.5 animate-spin motion-reduce:animate-none" />
                        )}
                        <span>{isSubmittingCancel ? 'Cancelling...' : 'Confirm Cancel'}</span>
                      </button>
                      <button
                        type="button"
                        disabled={isSubmittingCancel}
                        onClick={() => setCancelModalOrderId(null)}
                        className="px-3 py-2 font-medium text-stone-700 dark:text-stone-200 bg-white dark:bg-[#191f20] border border-stone-200 dark:border-[#2a3738] disabled:opacity-60 rounded-lg"
                      >
                        Keep Order
                      </button>
                    </div>
                  </div>
                )}

                {/* Report Problem / Request Return / Request Refund */}
                {issuePanelOpen && (
                  <div className="p-3.5 bg-stone-50 dark:bg-[#111718] border border-stone-200 dark:border-[#2a3738] rounded-xl space-y-2.5">
                    <p className="text-xs font-semibold text-stone-900 dark:text-stone-100">
                      Complaint, Return or Refund Request
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <select
                        value={issueType}
                        onChange={(e) => setIssueType(e.target.value as SupportTicket['issueType'])}
                        className="px-3 py-2 text-xs bg-white dark:bg-[#191f20] border border-stone-200 dark:border-[#2a3738] rounded-lg text-stone-900 dark:text-stone-100"
                      >
                        <option value="Missing Item">Missing Item Complaint</option>
                        <option value="Wrong Item">Wrong Item Complaint</option>
                        <option value="Damaged Product">Damaged Item Complaint</option>
                        <option value="Late Delivery">Late Delivery Complaint</option>
                        <option value="Request Return">Request Return</option>
                        <option value="Request Refund">Request Refund</option>
                      </select>
                      <input
                        type="text"
                        value={issueMessage}
                        onChange={(e) => setIssueMessage(e.target.value)}
                        placeholder="Describe item or refund details..."
                        className="px-3 py-2 text-xs bg-white dark:bg-[#191f20] border border-stone-200 dark:border-[#2a3738] rounded-lg text-stone-900 dark:text-stone-100"
                      />
                    </div>
                    <button
                      type="button"
                      disabled={isSubmittingTicket || !issueMessage.trim()}
                      onClick={() => {
                        if (!issueMessage.trim() || isSubmittingTicket) return;
                        setIsSubmittingTicket(true);
                        const orderSnapshot = activeOrder;
                        const typeSnapshot = issueType;
                        const msgSnapshot = issueMessage.trim();
                        setTimeout(() => {
                          onSubmitTicket({
                            orderId: orderSnapshot.id,
                            issueType: typeSnapshot,
                            message: msgSnapshot,
                          });
                          if (
                            [
                              'Missing Item',
                              'Wrong Item',
                              'Damaged Product',
                              'Request Return',
                              'Request Refund',
                            ].includes(typeSnapshot)
                          ) {
                            onRequestRefund(
                              orderSnapshot,
                              Math.min(orderSnapshot.totalPkr, orderSnapshot.subtotalPkr || 350),
                              `${typeSnapshot}: ${msgSnapshot}`
                            );
                          }
                          setIssueMessage('');
                          setIssuePanelOpen(false);
                          setIsSubmittingTicket(false);
                          showNotice(`Ticket & refund request filed for #${orderSnapshot.id}.`);
                        }, 280);
                      }}
                      className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#0f766e] hover:bg-[#115e59] disabled:opacity-60 rounded-lg"
                    >
                      {isSubmittingTicket && (
                        <Loader2 className="w-3.5 h-3.5 animate-spin motion-reduce:animate-none" />
                      )}
                      <span>{isSubmittingTicket ? 'Submitting...' : 'Submit Request'}</span>
                    </button>
                  </div>
                )}

                {/* 7. COMPLETED ORDERS: RATE SHOP, RATE RIDER & WRITE REVIEW */}
                {activeOrder.status === 'delivered' && (
                  <div className="border-t border-stone-200 dark:border-[#2a3738] pt-3.5">
                    {activeOrder.rating ? (
                      <div className="flex items-start justify-between gap-4 text-xs">
                        <div>
                          <p className="font-semibold text-stone-900 dark:text-stone-100">
                            Shop Rating {activeOrder.rating}/5 · Rider Rating{' '}
                            {activeOrder.riderRating || activeOrder.rating}/5
                          </p>
                          <p className="text-stone-600 dark:text-stone-300 mt-1">
                            {activeOrder.reviewComment}
                          </p>
                        </div>
                        <div className="flex items-center gap-0.5 text-amber-500">
                          {Array.from({ length: activeOrder.rating }).map((_, idx) => (
                            <Star key={idx} className="w-4 h-4 fill-current" />
                          ))}
                        </div>
                      </div>
                    ) : (
                      <div className="space-y-2.5">
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div>
                            <p className="text-xs font-semibold text-stone-900 dark:text-stone-100 mb-1">
                              Rate Shop
                            </p>
                            <div className="flex items-center gap-1">
                              {[1, 2, 3, 4, 5].map((star) => (
                                <button
                                  key={star}
                                  type="button"
                                  onClick={() =>
                                    setShopRatings((prev) => ({
                                      ...prev,
                                      [activeOrder.id]: star,
                                    }))
                                  }
                                >
                                  <Star
                                    className={`w-5 h-5 ${
                                      (shopRatings[activeOrder.id] || 5) >= star
                                        ? 'text-amber-500 fill-current'
                                        : 'text-stone-300 dark:text-stone-600'
                                    }`}
                                  />
                                </button>
                              ))}
                            </div>
                          </div>
                          <div>
                            <p className="text-xs font-semibold text-stone-900 dark:text-stone-100 mb-1">
                              Rate Rider
                            </p>
                            <div className="flex items-center gap-1">
                              {[1, 2, 3, 4, 5].map((star) => (
                                <button
                                  key={star}
                                  type="button"
                                  onClick={() =>
                                    setRiderRatings((prev) => ({
                                      ...prev,
                                      [activeOrder.id]: star,
                                    }))
                                  }
                                >
                                  <Star
                                    className={`w-5 h-5 ${
                                      (riderRatings[activeOrder.id] || 5) >= star
                                        ? 'text-amber-500 fill-current'
                                        : 'text-stone-300 dark:text-stone-600'
                                    }`}
                                  />
                                </button>
                              ))}
                            </div>
                          </div>
                        </div>

                        <div className="flex gap-2">
                          <input
                            type="text"
                            value={reviewComments[activeOrder.id] || ''}
                            onChange={(e) =>
                              setReviewComments((prev) => ({
                                ...prev,
                                [activeOrder.id]: e.target.value,
                              }))
                            }
                            placeholder="Write review for shop & rider..."
                            className="flex-1 px-3 py-2 text-xs border border-stone-200 dark:border-[#2a3738] rounded-xl bg-stone-50 dark:bg-[#1f2829] text-stone-900 dark:text-stone-100"
                          />
                          <button
                            type="button"
                            disabled={isSubmittingReview}
                            onClick={() => {
                              if (isSubmittingReview) return;
                              setIsSubmittingReview(true);
                              const orderId = activeOrder.id;
                              const sRate = shopRatings[orderId] || 5;
                              const rRate = riderRatings[orderId] || 5;
                              const comment = reviewComments[orderId] || 'Great delivery experience.';
                              setTimeout(() => {
                                onSubmitReview(orderId, sRate, rRate, comment);
                                setIsSubmittingReview(false);
                                showNotice(`Review saved for #${orderId}.`);
                              }, 280);
                            }}
                            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#0f766e] hover:bg-[#115e59] disabled:opacity-60 rounded-xl whitespace-nowrap"
                          >
                            {isSubmittingReview && (
                              <Loader2 className="w-3.5 h-3.5 animate-spin motion-reduce:animate-none" />
                            )}
                            <span>{isSubmittingReview ? 'Saving...' : 'Submit Review'}</span>
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </section>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
