export type SystemApp = 'customer' | 'merchant' | 'rider';

export type CustomerTab =
  | 'home'
  | 'explore'
  | 'category'
  | 'section'
  | 'product'
  | 'shop'
  | 'dropr_custom'
  | 'reels'
  | 'orders'
  | 'account';
export type MerchantTab = 'dashboard' | 'orders' | 'products' | 'earnings' | 'account';
export type RiderTab = 'home' | 'deliveries' | 'earnings' | 'history' | 'account';
export type AccountPanelId =
  | 'shopping'
  | 'wallet'
  | 'payments'
  | 'rewards'
  | 'referrals'
  | 'addresses'
  | 'family_business'
  | 'live_sync'
  | 'support'
  | 'notifications'
  | 'security'
  | 'settings';

export type KarachiZone =
  | 'Clifton Block 4'
  | 'DHA Phase 6'
  | 'PECHS Block 2'
  | 'Bahadurabad'
  | 'Gulshan Block 13D';

export type AddressLabel = 'Home' | 'Office' | 'Other' | 'Gift' | 'Family';

export interface SavedAddress {
  id: string;
  label: AddressLabel;
  zone: KarachiZone;
  street: string;
  buildingFloor?: string;
  instructions?: string;
  contactPhone?: string;
  mapPinLabel?: string;
  isDefault?: boolean;
  addressKind?: 'personal' | 'family' | 'gift';
  recipientName?: string;
}

export interface ActiveLocationState {
  mode: 'live' | 'custom' | 'saved';
  label: string;
  detail: string;
  lat?: number;
  lng?: number;
  accuracy?: number | null;
  continuous?: boolean;
  updatedAt?: string;
}

export type DeliverySpeed = 'express' | 'standard' | 'scheduled';
export type DeliveryFleetMode = 'nearfix_fleet' | 'shop_own';
export type PricingMode = 'normal' | 'flex';
export type FlexVehicleType = 'bike' | 'car_van' | 'parcel_pickup';

export interface RiderFlexOffer {
  id: string;
  orderId: string;
  customerUid?: string;
  riderUid?: string | null;
  riderName: string;
  riderPhone: string;
  riderRating: number;
  vehicleType: FlexVehicleType;
  vehiclePlate: string;
  offeredFeePkr: number;
  originalCustomerOfferPkr: number;
  etaMinutes: number;
  note?: string;
  status: 'pending' | 'accepted' | 'declined';
  createdAt: string;
  createdAtMs: number;
}

export type PaymentMethod =
  | 'wallet'
  | 'cod'
  | 'jazzcash'
  | 'easypaisa'
  | 'bank_transfer'
  | 'card';

export type PayoutMethod = 'jazzcash' | 'easypaisa' | 'bank_transfer';

export type OrderStatus =
  | 'awaiting_quote'
  | 'quote_received'
  | 'placed'
  | 'accepted'
  | 'sourcing'
  | 'ready_for_pickup'
  | 'rider_assigned'
  | 'picked_up'
  | 'on_the_way'
  | 'arriving_soon'
  | 'delivered'
  | 'cancelled';

export type GpsTrackingStatus =
  | 'active'
  | 'permission_denied'
  | 'unavailable'
  | 'timeout'
  | 'stopped';

export interface LiveTrackingSnapshot {
  riderUid: string;
  active: boolean;
  gpsStatus: GpsTrackingStatus;
  lat?: number | null;
  lng?: number | null;
  accuracy?: number | null;
  heading?: number | null;
  speed?: number | null;
  updatedAtMs?: number;
}

export type MerchantPlan = 'starter' | 'growth' | 'featured';
export type OrderingModel = 'hybrid' | 'marketplace' | 'concierge';
export type FleetStrategy = 'dual_fleet' | 'nearfix_only' | 'merchant_only';

export interface CategoryMeta {
  id: string;
  label: string;
  subtitle: string;
  phase: 'phase_1' | 'phase_2';
  image?: string;
  subcategories?: string[];
  popular?: boolean;
}

export interface Shop {
  id: string;
  ownerUid?: string;
  isSynced?: boolean;
  name: string;
  tagline?: string;
  image?: string;
  category: string;
  zone: KarachiZone;
  address?: string;
  phone?: string;
  ownerName?: string;
  offeringType?: 'products' | 'services' | 'both';
  businessNtn?: string;
  payoutMethod?: PayoutMethod;
  payoutAccount?: string;
  fulfilledCount?: number;
  responseRatePct?: number;
  withdrawnPkr?: number;
  distanceKm?: number;
  etaMinutes: number;
  minOrderPkr: number;
  deliveryFeePkr: number;
  openingHours: string;
  isOpen: boolean;
  approved: boolean;
  rating: number;
  reviewCount: number;
  plan: MerchantPlan;
  commissionRate: number;
  supportsOwnDelivery: boolean;
  featured: boolean;
  cnicVerified: boolean;
}

export interface Product {
  id: string;
  ownerUid?: string;
  isSynced?: boolean;
  shopId: string;
  name: string;
  brand?: string;
  category: string;
  subcategory?: string;
  listingType?: 'product' | 'service';
  serviceDuration?: string;
  highlights?: string[];
  deliveryNote?: string;
  pricePkr: number;
  discountPricePkr?: number;
  unit: string;
  description?: string;
  variations?: string[];
  image?: string;
  inStock: boolean;
  rating?: number;
  orderCount?: number;
  isTrending?: boolean;
  isDeal?: boolean;
  isBestSeller?: boolean;
  isNewArrival?: boolean;
  isFlashSale?: boolean;
  note?: string;
  sourceProductId?: string;
  sourceShopId?: string;
  sourceShopName?: string;
}

export interface FeaturedCollection {
  id: string;
  title: string;
  subtitle: string;
  filterTag:
    | 'under_500'
    | 'deals'
    | 'essentials'
    | 'weekend'
    | 'gadgets'
    | 'beauty'
    | 'school'
    | 'home'
    | 'gifts'
    | 'premium'
    | 'custom';
  maxPricePkr?: number;
  categoryId?: string;
  active: boolean;
}

export interface AppNotification {
  id: string;
  title: string;
  body: string;
  time: string;
  unread: boolean;
}

export interface CartItem {
  product: Product;
  selectedVariation?: string;
  quantity: number;
}

export interface OrderItemSummary {
  productId: string;
  name: string;
  shopId: string;
  shopName: string;
  quantity: number;
  unitPricePkr: number;
  variation?: string;
}

export type RequestMethod = 'search' | 'photo' | 'voice' | 'description';
export type CustomFulfillmentMode = 'quotations' | 'buy_for_me' | 'both';
export type CustomRequestStage =
  | 'Submitted'
  | 'Searching for Product'
  | 'Shops Responded'
  | 'Quotation Received'
  | 'Waiting for Approval'
  | 'Payment Pending'
  | 'Order Confirmed'
  | 'Preparing'
  | 'Rider Assigned'
  | 'Picked Up'
  | 'On the Way'
  | 'Arriving Soon'
  | 'Out for Delivery'
  | 'Delivered'
  | 'Cancelled';

export interface RequestChatMessage {
  id: string;
  orderId?: string;
  customerUid?: string;
  riderUid?: string | null;
  senderUid?: string;
  senderName?: string;
  sender: 'customer' | 'merchant' | 'rider' | 'support';
  text: string;
  time: string;
  createdAtMs?: number;
  isSynced?: boolean;
}

export interface CustomQuote {
  id?: string;
  orderId?: string;
  shopId: string;
  shopName: string;
  merchantUid?: string;
  quotedPricePkr: number;
  etaMinutes?: number;
  note: string;
  alternativeSuggestion?: string;
  counterOfferPkr?: number;
  counterStatus?: 'pending' | 'accepted';
  status?: 'pending' | 'accepted' | 'declined';
}

export interface Order {
  id: string;
  checkoutGroupId?: string;
  type: 'marketplace' | 'anything_request' | 'parcel_pickup';
  pricingMode?: PricingMode;
  vehicleType?: FlexVehicleType;
  offeredDeliveryFeePkr?: number;
  flexOffers?: RiderFlexOffer[];
  distanceKm?: number;
  estimatedMins?: number;
  customerUid?: string;
  customerName?: string;
  shopOwnerUid?: string | null;
  customerAddress: KarachiZone;
  customerStreet: string;
  dropoffLat?: number;
  dropoffLng?: number;
  shopId?: string;
  shopName?: string;
  pickupAddress?: string;
  pickupLat?: number;
  pickupLng?: number;
  items: OrderItemSummary[];
  requestMethod?: RequestMethod;
  customFulfillmentMode?: CustomFulfillmentMode;
  productName?: string;
  brandPreference?: string;
  colourSize?: string;
  anythingPrompt?: string;
  anythingPickupHint?: string;
  anythingQuantity?: number;
  allowAlternative?: boolean;
  hasPhotoAttachment?: boolean;
  photoPreviewUrl?: string;
  voiceNoteDuration?: string;
  budgetCapPkr?: number;
  quote?: CustomQuote;
  quotes?: CustomQuote[];
  customStage?: CustomRequestStage;
  isFavouriteRequest?: boolean;
  expiresInMinutes?: number;
  chatMessages?: RequestChatMessage[];
  actualSourcedPkr?: number;
  subtotalPkr: number;
  deliveryFeePkr: number;
  expressFeePkr: number;
  serviceFeePkr: number;
  discountPkr: number;
  commissionPkr: number;
  totalPkr: number;
  promoCodeUsed?: string;
  deliverySpeed: DeliverySpeed;
  scheduledSlot?: string;
  contactless?: boolean;
  deliveryInstructions?: string;
  fleetMode: DeliveryFleetMode;
  paymentMethod: PaymentMethod;
  status: OrderStatus;
  deliveryOtp: string;
  createdAt: string;
  createdAtMs?: number;
  orderTimestamp?: string;
  estimatedArrivalLabel?: string;
  riderUid?: string | null;
  riderName?: string;
  riderEmail?: string;
  riderPhone?: string;
  riderRating?: number;
  riderVehicle?: string;
  riderProgress: number;
  isSynced?: boolean;
  liveTracking?: LiveTrackingSnapshot | null;
  rating?: number;
  reviewComment?: string;
  cancellationReason?: string;
  cancelledBy?: 'customer' | 'shop' | 'system';
  refundEligible?: boolean;
  refundStatus?: RefundStatus;
  isRecurring?: boolean;
  recurringInterval?: 'Weekly' | 'Bi-Weekly' | 'Monthly';
}

export type RefundStatus = 'requested' | 'approved' | 'processing' | 'completed' | 'rejected';

export interface RefundRecord {
  id: string;
  orderId: string;
  shopName: string;
  amountPkr: number;
  method: string;
  transactionId: string;
  reason: string;
  status: RefundStatus;
  createdAt: string;
}

export interface WalletTransaction {
  id: string;
  label: string;
  amountPkr: number;
  type: 'credit' | 'debit';
  date: string;
  method?: string;
  destination?: string;
  referenceId?: string;
  category?: 'deposit' | 'withdrawal' | 'order' | 'refund' | 'cashback' | 'payout';
  status?: 'completed' | 'processing';
  createdAtMs?: number;
  isSynced?: boolean;
}

export interface WalletActionResult {
  ok: boolean;
  referenceId?: string;
  status?: 'processing' | 'completed';
  error?: string;
}

export interface SellerPayoutRecord {
  id: string;
  shopId: string;
  shopName: string;
  amountPkr: number;
  method: 'jazzcash' | 'easypaisa' | 'bank_transfer';
  destination: string;
  referenceId: string;
  status: 'completed' | 'processing';
  createdAt: string;
}

export interface PromoCode {
  code: string;
  description: string;
  discountPkr: number;
  minOrderPkr: number;
  active: boolean;
}

export interface SupportTicket {
  id: string;
  orderId: string;
  issueType:
    | 'Missing Item'
    | 'Wrong Item'
    | 'Damaged Product'
    | 'Late Delivery'
    | 'Payment Issue'
    | 'Delivery Issue'
    | 'Refund Complaint'
    | 'Request Return'
    | 'Request Refund'
    | 'General';
  message: string;
  status: 'open' | 'refunded' | 'resolved';
  createdAt: string;
}

export interface WalletBuckets {
  withdrawablePkr: number;
  refundCreditPkr: number;
  cashbackPkr: number;
  promoCreditPkr: number;
}

export interface SavedPaymentMethod {
  id: string;
  type: PaymentMethod;
  label: string;
  maskedDetail: string;
  provider: string;
  isDefault: boolean;
}

export interface FamilyMember {
  id: string;
  name: string;
  relation: string;
  phone: string;
  monthlyAllowancePkr: number;
  active: boolean;
}

export interface ReferralRecord {
  id: string;
  friendName: string;
  status: 'qualified' | 'pending';
  rewardPkr: number;
  date: string;
}

export interface NotificationPreferences {
  orderUpdates: boolean;
  deliveryUpdates: boolean;
  paymentNotifications: boolean;
  promotionalOffers: boolean;
  discountAlerts: boolean;
  priceDropAlerts: boolean;
  customRequestUpdates: boolean;
  newShopNotifications: boolean;
  emailEnabled: boolean;
  smsEnabled: boolean;
  pushEnabled: boolean;
}

export interface AccountSession {
  id: string;
  device: string;
  location: string;
  lastActive: string;
  current?: boolean;
}

export interface CustomerProfile {
  name: string;
  phone: string;
  email: string;
  avatarUrl?: string;
  coverUrl?: string;
  verified: boolean;
  identityVerified: boolean;
  twoStepEnabled: boolean;
  walletPinSet: boolean;
  accountMode: 'personal' | 'business';
  businessName: string;
  businessNtn: string;
  monthlyOrderLimitPkr: number;
  preferredBrands: string[];
  preferredCategories: string[];
  language: 'English' | 'Urdu (اردو)';
  appearance: 'light' | 'dark';
  currency: 'PKR' | 'USD';
  accessibilityHighContrast: boolean;
  locationPermission: boolean;
  rewardPoints: number;
  isDeactivated: boolean;
  blockedShops: string[];
  buyerBio?: string;
  buyerTier?: string;
}

export interface BrandProposal {
  name: string;
  tagline: string;
  originNote: string;
  fitScoreLabel: string;
}
