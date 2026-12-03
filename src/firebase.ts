import { initializeApp } from 'firebase/app';
import {
  User,
  createUserWithEmailAndPassword,
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  reload,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
} from 'firebase/auth';
import {
  Timestamp,
  collection,
  doc,
  getDoc,
  getDocFromServer,
  getFirestore,
  onSnapshot,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';
import { resolveOrderCoordinates } from './data/geoCoords';
import {
  CustomQuote,
  FlexVehicleType,
  GpsTrackingStatus,
  KarachiZone,
  LiveTrackingSnapshot,
  Order,
  OrderStatus,
  PaymentMethod,
  PricingMode,
  Product,
  RequestChatMessage,
  RiderFlexOffer,
  Shop,
  WalletBuckets,
  WalletTransaction,
} from './types/dropr';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);

const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId: string | undefined;
    email: string | null | undefined;
    emailVerified: boolean | undefined;
    isAnonymous: boolean | undefined;
    tenantId: string | null | undefined;
    providerInfo: {
      providerId: string;
      displayName: string | null;
      email: string | null;
      photoUrl: string | null;
    }[];
  };
}

export function buildFirestoreErrorInfo(
  error: unknown,
  operationType: OperationType,
  path: string | null
): FirestoreErrorInfo {
  return {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          displayName: provider.displayName,
          email: provider.email,
          photoUrl: provider.photoURL,
        })) || [],
    },
    operationType,
    path,
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo = buildFirestoreErrorInfo(error, operationType, path);
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export async function testFirestoreConnection(): Promise<{ ok: boolean; offline: boolean }> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
    return { ok: true, offline: false };
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error);
    if (msg.includes('client is offline') || msg.includes('unavailable')) {
      console.error('Please check your Firebase configuration.');
      return { ok: false, offline: true };
    }
    return { ok: true, offline: false };
  }
}

void testFirestoreConnection();

export function formatFirebaseAuthError(err: unknown): string {
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code?: unknown }).code || '')
      : '';
  switch (code) {
    case 'auth/operation-not-allowed':
      return 'Email/Password sign-in is not enabled in Firebase Authentication Console yet. Enable Email/Password in Firebase Console -> Authentication -> Sign-in method, or use Google Sign-In.';
    case 'auth/email-already-in-use':
      return 'An account already exists with this email address. Please Sign In instead.';
    case 'auth/invalid-email':
      return 'Please enter a valid email address.';
    case 'auth/weak-password':
      return 'Password must be at least 6 characters long.';
    case 'auth/user-not-found':
    case 'auth/wrong-password':
    case 'auth/invalid-credential':
      return 'Incorrect email or password. Please check your credentials and try again.';
    case 'auth/too-many-requests':
      return 'Too many attempts. Please wait a moment before trying again.';
    case 'auth/popup-closed-by-user':
      return 'Google Sign-In popup was closed before completing.';
    default:
      return err instanceof Error ? err.message : 'Authentication could not be completed.';
  }
}

export async function signInWithGoogleAccount(): Promise<User> {
  const cred = await signInWithPopup(auth, googleProvider);
  return cred.user;
}

export async function signUpWithEmailPassword(
  email: string,
  password: string,
  displayName: string
): Promise<User> {
  const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
  const cleanName = displayName.trim().slice(0, 100);
  if (cleanName) {
    await updateProfile(cred.user, { displayName: cleanName });
  }
  try {
    await sendEmailVerification(cred.user);
  } catch {
    // Verification email send failure should not block account creation
  }
  return cred.user;
}

export async function signInWithEmailPassword(email: string, password: string): Promise<User> {
  const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
  return cred.user;
}

export async function sendResetPasswordEmail(email: string): Promise<void> {
  await sendPasswordResetEmail(auth, email.trim());
}

export async function resendVerificationEmail(): Promise<void> {
  if (!auth.currentUser) {
    throw new Error('No signed-in account found.');
  }
  await sendEmailVerification(auth.currentUser);
}

export async function reloadCurrentAuthUser(): Promise<User | null> {
  if (!auth.currentUser) return null;
  await reload(auth.currentUser);
  return auth.currentUser;
}

export async function signOutAccount(): Promise<void> {
  await signOut(auth);
}

export function subscribeAuthUser(callback: (user: User | null) => void): () => void {
  return onAuthStateChanged(auth, callback);
}

export interface SyncedUserLocationPatch {
  selectedZone?: string;
  liveAreaLabel?: string | null;
  liveDetail?: string | null;
  liveLat?: number | null;
  liveLng?: number | null;
}

export async function syncUserProfile(
  user: User,
  role: 'customer' | 'rider' | 'merchant',
  phone?: string,
  locationPatch?: SyncedUserLocationPatch
): Promise<void> {
  const path = `users/${user.uid}`;
  const payload: Record<string, unknown> = {
    uid: user.uid,
    name: (user.displayName || user.email?.split('@')[0] || 'NearFix User').slice(0, 100),
    email: (user.email || '').slice(0, 160),
    phone: (phone || '').slice(0, 30),
    role,
    updatedAt: serverTimestamp(),
  };
  if (locationPatch) {
    if (typeof locationPatch.selectedZone === 'string') {
      payload.selectedZone = locationPatch.selectedZone.slice(0, 80);
    }
    if (locationPatch.liveAreaLabel !== undefined) {
      payload.liveAreaLabel = locationPatch.liveAreaLabel
        ? locationPatch.liveAreaLabel.slice(0, 140)
        : null;
    }
    if (locationPatch.liveDetail !== undefined) {
      payload.liveDetail = locationPatch.liveDetail
        ? locationPatch.liveDetail.slice(0, 220)
        : null;
    }
    if (
      typeof locationPatch.liveLat === 'number' &&
      typeof locationPatch.liveLng === 'number'
    ) {
      payload.liveLat = locationPatch.liveLat;
      payload.liveLng = locationPatch.liveLng;
    } else if (locationPatch.liveLat === null && locationPatch.liveLng === null) {
      payload.liveLat = null;
      payload.liveLng = null;
    }
  }
  try {
    await setDoc(doc(db, 'users', user.uid), payload, { merge: true });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export function subscribeUserProfile(
  uid: string,
  callback: (data: {
    role?: string;
    selectedZone?: string;
    liveAreaLabel?: string | null;
    liveDetail?: string | null;
    liveLat?: number | null;
    liveLng?: number | null;
  } | null) => void,
  onError?: (err: FirestoreErrorInfo) => void
): () => void {
  const path = `users/${uid}`;
  return onSnapshot(
    doc(db, 'users', uid),
    (snap) => {
      if (!snap.exists()) {
        callback(null);
        return;
      }
      callback(snap.data() as Record<string, unknown>);
    },
    (err) => {
      const info = buildFirestoreErrorInfo(err, OperationType.GET, path);
      console.error('Firestore Error: ', JSON.stringify(info));
      onError?.(info);
    }
  );
}

function formatRelativeTime(ms: number): string {
  const diffSec = Math.max(0, Math.round((Date.now() - ms) / 1000));
  if (diffSec < 15) return 'Just now';
  if (diffSec < 60) return `${diffSec}s ago`;
  const mins = Math.round(diffSec / 60);
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.round(mins / 60);
  return `${hrs}h ago`;
}

function mapDocToOrder(docId: string, data: Record<string, unknown>): Order {
  const createdTs = data.createdAt as Timestamp | undefined;
  const createdAtMs =
    createdTs && typeof createdTs.toMillis === 'function' ? createdTs.toMillis() : Date.now();
  const rawType = String(data.orderType || 'marketplace');
  const orderType = (
    rawType === 'anything_request' || rawType === 'parcel_pickup' ? rawType : 'marketplace'
  ) as Order['type'];
  const summary = String(data.summary || 'NearFix Order');
  const shopId = typeof data.shopId === 'string' ? data.shopId : undefined;
  const shopName = typeof data.shopName === 'string' ? data.shopName : undefined;
  const itemsCount = Number(data.itemsCount || 1);
  const subtotalPkr = Number(data.subtotalPkr ?? data.totalPkr ?? 0);
  const pricingMode = (data.pricingMode === 'flex' ? 'flex' : 'normal') as PricingMode;
  const rawVehicle = String(data.vehicleType || 'bike');
  const vehicleType = (
    rawVehicle === 'car_van' || rawVehicle === 'parcel_pickup' ? rawVehicle : 'bike'
  ) as FlexVehicleType;

  return {
    id: String(data.id || docId),
    type: orderType,
    pricingMode,
    vehicleType,
    offeredDeliveryFeePkr:
      typeof data.offeredDeliveryFeePkr === 'number'
        ? data.offeredDeliveryFeePkr
        : Number(data.deliveryFeePkr || 0),
    customerUid: typeof data.customerUid === 'string' ? data.customerUid : undefined,
    customerName: typeof data.customerName === 'string' ? data.customerName : undefined,
    shopOwnerUid: typeof data.shopOwnerUid === 'string' ? data.shopOwnerUid : null,
    customerAddress: String(data.zone || 'Clifton Block 4') as KarachiZone,
    customerStreet: String(data.dropoffAddress || 'Karachi'),
    dropoffLat: typeof data.dropoffLat === 'number' ? data.dropoffLat : undefined,
    dropoffLng: typeof data.dropoffLng === 'number' ? data.dropoffLng : undefined,
    shopId,
    shopName,
    pickupAddress: typeof data.pickupAddress === 'string' ? data.pickupAddress : undefined,
    pickupLat: typeof data.pickupLat === 'number' ? data.pickupLat : undefined,
    pickupLng: typeof data.pickupLng === 'number' ? data.pickupLng : undefined,
    items:
      orderType === 'marketplace'
        ? [
            {
              productId: 'synced_item',
              name: summary,
              shopId: shopId || 'shop_naheed',
              shopName: shopName || 'Partner Shop',
              quantity: Math.max(1, itemsCount),
              unitPricePkr: Math.max(0, Math.round(subtotalPkr / Math.max(1, itemsCount))),
            },
          ]
        : [],
    productName: orderType !== 'marketplace' ? summary : undefined,
    anythingPrompt: orderType !== 'marketplace' ? summary : undefined,
    subtotalPkr,
    deliveryFeePkr: Number(data.deliveryFeePkr || 0),
    expressFeePkr: 0,
    serviceFeePkr: 0,
    discountPkr: 0,
    commissionPkr: 0,
    totalPkr: Number(data.totalPkr || 0),
    actualSourcedPkr:
      typeof data.actualSourcedPkr === 'number' ? data.actualSourcedPkr : undefined,
    paymentMethod: String(data.paymentMethod || 'cod') as Order['paymentMethod'],
    deliverySpeed: String(data.deliverySpeed || 'standard') as Order['deliverySpeed'],
    fleetMode: data.fleetMode === 'shop_own' ? 'shop_own' : 'nearfix_fleet',
    deliveryOtp: String(data.deliveryOtp || '4829'),
    status: String(data.status || 'placed') as OrderStatus,
    customStage:
      typeof data.customStage === 'string'
        ? (data.customStage as Order['customStage'])
        : undefined,
    riderUid: typeof data.riderUid === 'string' ? data.riderUid : null,
    riderName: typeof data.riderName === 'string' ? data.riderName : undefined,
    riderEmail: typeof data.riderEmail === 'string' ? data.riderEmail : undefined,
    riderPhone: typeof data.riderPhone === 'string' ? data.riderPhone : undefined,
    riderRating: typeof data.riderRating === 'number' ? data.riderRating : undefined,
    riderVehicle: typeof data.riderVehicle === 'string' ? data.riderVehicle : undefined,
    riderProgress: Number(data.riderProgress || 0),
    estimatedArrivalLabel:
      typeof data.estimatedArrivalLabel === 'string' ? data.estimatedArrivalLabel : undefined,
    createdAt: formatRelativeTime(createdAtMs),
    createdAtMs,
    isSynced: true,
  };
}

export async function createSyncedOrder(order: Order, user: User): Promise<void> {
  const path = `orders/${order.id}`;
  const coords = resolveOrderCoordinates(order);
  const summary =
    order.type === 'marketplace'
      ? (order.items.map((i) => `${i.quantity}x ${i.name}`).join(', ') || 'Marketplace Order').slice(
          0,
          300
        )
      : (order.productName || order.anythingPrompt || 'Parcel Pickup / Custom Delivery').slice(
          0,
          300
        );
  const itemsCount =
    order.type === 'marketplace'
      ? Math.max(
          1,
          order.items.reduce((s, i) => s + i.quantity, 0)
        )
      : Math.max(1, order.anythingQuantity || 1);

  const payload: Record<string, unknown> = {
    id: order.id,
    customerUid: user.uid,
    customerName: (order.customerName || user.displayName || 'NearFix Customer').slice(0, 100),
    shopOwnerUid: order.shopOwnerUid || null,
    zone: order.customerAddress,
    dropoffAddress: (order.customerStreet || 'Karachi').slice(0, 220),
    dropoffLat: coords.dropoffLat,
    dropoffLng: coords.dropoffLng,
    shopId: order.shopId || null,
    shopName:
      order.shopName ||
      (order.type === 'parcel_pickup'
        ? 'Point-to-Point Parcel'
        : order.type === 'anything_request'
        ? 'NearFix Concierge'
        : 'Partner Shop'),
    pickupAddress: coords.pickupAddress.slice(0, 220),
    pickupLat: coords.pickupLat,
    pickupLng: coords.pickupLng,
    orderType: order.type,
    pricingMode: order.pricingMode || 'normal',
    vehicleType: order.vehicleType || 'bike',
    offeredDeliveryFeePkr: Number(order.offeredDeliveryFeePkr ?? order.deliveryFeePkr ?? 0),
    summary,
    itemsCount,
    subtotalPkr: Number(order.subtotalPkr || 0),
    deliveryFeePkr: Number(order.deliveryFeePkr || 0),
    totalPkr: Number(order.totalPkr || 0),
    paymentMethod: order.paymentMethod,
    deliverySpeed: order.deliverySpeed,
    fleetMode: order.fleetMode === 'shop_own' ? 'shop_own' : 'nearfix_fleet',
    deliveryOtp: order.deliveryOtp,
    status: order.status === 'awaiting_quote' ? 'awaiting_quote' : 'placed',
    customStage: order.customStage || 'Order Confirmed',
    riderUid: null,
    riderName: null,
    riderEmail: null,
    riderPhone: null,
    riderRating: null,
    riderVehicle: null,
    riderProgress: order.riderProgress || 10,
    estimatedArrivalLabel:
      order.estimatedArrivalLabel ||
      (order.pricingMode === 'flex'
        ? 'Receiving rider offers'
        : 'Awaiting rider assignment'),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'orders', order.id), payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function claimSyncedOrder(
  orderId: string,
  riderUser: User,
  riderPhone = '+92 321 9841203',
  vehicleLabel = 'Honda CD 70 (KHI-4821)'
): Promise<void> {
  const path = `orders/${orderId}`;
  try {
    await updateDoc(doc(db, 'orders', orderId), {
      riderUid: riderUser.uid,
      riderName: (riderUser.displayName || riderUser.email?.split('@')[0] || 'NearFix Rider').slice(
        0,
        100
      ),
      riderEmail: (riderUser.email || '').slice(0, 160),
      riderPhone: riderPhone.slice(0, 30),
      riderRating: 4.9,
      riderVehicle: vehicleLabel.slice(0, 80),
      status: 'rider_assigned',
      customStage: 'Rider Assigned',
      riderProgress: 35,
      estimatedArrivalLabel: 'Rider heading to pickup',
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

function mapDocToOffer(docId: string, data: Record<string, unknown>): RiderFlexOffer {
  const createdTs = data.createdAt as Timestamp | undefined;
  const createdAtMs =
    createdTs && typeof createdTs.toMillis === 'function' ? createdTs.toMillis() : Date.now();
  return {
    id: String(data.id || docId),
    orderId: String(data.orderId || ''),
    customerUid: typeof data.customerUid === 'string' ? data.customerUid : undefined,
    riderUid: typeof data.riderUid === 'string' ? data.riderUid : docId,
    riderName: String(data.riderName || 'NearFix Rider'),
    riderPhone: String(data.riderPhone || '+92 321 9841203'),
    riderRating: Number(data.riderRating || 4.8),
    vehicleType: (String(data.vehicleType || 'bike') as FlexVehicleType),
    vehiclePlate: String(data.vehiclePlate || 'Honda CD 70'),
    offeredFeePkr: Number(data.offeredFeePkr || 150),
    originalCustomerOfferPkr: Number(data.originalCustomerOfferPkr || 150),
    etaMinutes: Number(data.etaMinutes || 8),
    note: typeof data.note === 'string' ? data.note : undefined,
    status: (String(data.status || 'pending') as RiderFlexOffer['status']),
    createdAt: formatRelativeTime(createdAtMs),
    createdAtMs,
  };
}

export async function submitSyncedRiderOffer(
  order: Order,
  riderUser: User,
  payload: {
    offeredFeePkr: number;
    etaMinutes: number;
    vehicleType: FlexVehicleType;
    vehiclePlate: string;
    riderPhone?: string;
    riderRating?: number;
    note?: string;
  }
): Promise<void> {
  if (!order.customerUid) {
    throw new Error('Order customerUid is missing for synced offer.');
  }
  const path = `orders/${order.id}/offers/${riderUser.uid}`;
  const offerRef = doc(db, 'orders', order.id, 'offers', riderUser.uid);
  try {
    const existingSnap = await getDoc(offerRef);
    if (existingSnap.exists()) {
      await updateDoc(offerRef, {
        offeredFeePkr: Math.max(50, Math.round(payload.offeredFeePkr)),
        etaMinutes: Math.max(1, Math.min(240, Math.round(payload.etaMinutes))),
        vehicleType: payload.vehicleType,
        vehiclePlate: payload.vehiclePlate.slice(0, 80),
        note: (payload.note || '').slice(0, 200) || null,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(offerRef, {
        id: riderUser.uid,
        orderId: order.id,
        customerUid: order.customerUid,
        riderUid: riderUser.uid,
        riderName: (riderUser.displayName || riderUser.email?.split('@')[0] || 'NearFix Rider').slice(
          0,
          100
        ),
        riderPhone: (payload.riderPhone || '+92 321 9841203').slice(0, 30),
        riderRating: Number(payload.riderRating || 4.9),
        vehicleType: payload.vehicleType,
        vehiclePlate: payload.vehiclePlate.slice(0, 80),
        offeredFeePkr: Math.max(50, Math.round(payload.offeredFeePkr)),
        originalCustomerOfferPkr: Math.max(
          50,
          Math.round(order.offeredDeliveryFeePkr ?? order.deliveryFeePkr ?? 150)
        ),
        etaMinutes: Math.max(1, Math.min(240, Math.round(payload.etaMinutes))),
        note: (payload.note || '').slice(0, 200) || null,
        status: 'pending',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function acceptSyncedRiderOffer(order: Order, offer: RiderFlexOffer): Promise<void> {
  const riderUid = offer.riderUid || offer.id;
  const path = `orders/${order.id}`;
  const nextTotal = Math.max(
    0,
    order.subtotalPkr + offer.offeredFeePkr + order.expressFeePkr + order.serviceFeePkr - order.discountPkr
  );
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'orders', order.id, 'offers', riderUid), {
      status: 'accepted',
      updatedAt: serverTimestamp(),
    });
    batch.update(doc(db, 'orders', order.id), {
      riderUid,
      riderName: offer.riderName.slice(0, 100),
      riderPhone: offer.riderPhone.slice(0, 30),
      riderRating: offer.riderRating,
      riderVehicle: offer.vehiclePlate.slice(0, 80),
      deliveryFeePkr: offer.offeredFeePkr,
      totalPkr: nextTotal,
      status: 'rider_assigned',
      customStage: 'Rider Assigned',
      riderProgress: 35,
      estimatedArrivalLabel: `Rider arriving in ${offer.etaMinutes} mins`,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function declineSyncedRiderOffer(orderId: string, riderUid: string): Promise<void> {
  const path = `orders/${orderId}/offers/${riderUid}`;
  try {
    await updateDoc(doc(db, 'orders', orderId, 'offers', riderUid), {
      status: 'declined',
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function raiseSyncedFlexOffer(
  order: Order,
  newOfferedFeePkr: number
): Promise<void> {
  const path = `orders/${order.id}`;
  const cleanFee = Math.max(50, Math.round(newOfferedFeePkr));
  const nextTotal = Math.max(
    0,
    order.subtotalPkr + cleanFee + order.expressFeePkr + order.serviceFeePkr - order.discountPkr
  );
  try {
    await updateDoc(doc(db, 'orders', order.id), {
      offeredDeliveryFeePkr: cleanFee,
      deliveryFeePkr: cleanFee,
      totalPkr: nextTotal,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export function subscribeOrderOffers(
  orderId: string,
  customerUid: string,
  callback: (offers: RiderFlexOffer[]) => void,
  onError?: (err: FirestoreErrorInfo) => void
): () => void {
  const path = `orders/${orderId}/offers`;
  const q = query(collection(db, 'orders', orderId, 'offers'), where('customerUid', '==', customerUid));
  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs
        .map((d) => mapDocToOffer(d.id, d.data() as Record<string, unknown>))
        .sort((a, b) => a.offeredFeePkr - b.offeredFeePkr);
      callback(items);
    },
    (err) => {
      const info = buildFirestoreErrorInfo(err, OperationType.LIST, path);
      console.error('Firestore Error: ', JSON.stringify(info));
      onError?.(info);
    }
  );
}

export function subscribeMyRiderOffer(
  orderId: string,
  riderUid: string,
  callback: (offer: RiderFlexOffer | null) => void,
  onError?: (err: FirestoreErrorInfo) => void
): () => void {
  const path = `orders/${orderId}/offers/${riderUid}`;
  return onSnapshot(
    doc(db, 'orders', orderId, 'offers', riderUid),
    (snap) => {
      if (!snap.exists()) {
        callback(null);
        return;
      }
      callback(mapDocToOffer(snap.id, snap.data() as Record<string, unknown>));
    },
    (err) => {
      const info = buildFirestoreErrorInfo(err, OperationType.GET, path);
      console.error('Firestore Error: ', JSON.stringify(info));
      onError?.(info);
    }
  );
}

const STATUS_STAGE_MAP: Partial<Record<OrderStatus, Order['customStage']>> = {
  placed: 'Order Confirmed',
  accepted: 'Preparing',
  ready_for_pickup: 'Preparing',
  rider_assigned: 'Rider Assigned',
  picked_up: 'Picked Up',
  on_the_way: 'On the Way',
  arriving_soon: 'Arriving Soon',
  delivered: 'Delivered',
  cancelled: 'Cancelled',
};

export async function updateSyncedOrderStatus(
  orderId: string,
  status: OrderStatus,
  riderProgress: number,
  options?: {
    actualSourcedPkr?: number;
    subtotalPkr?: number;
    totalPkr?: number;
    estimatedArrivalLabel?: string;
  }
): Promise<void> {
  const path = `orders/${orderId}`;
  const patch: Record<string, unknown> = {
    status,
    customStage: STATUS_STAGE_MAP[status] || 'Order Confirmed',
    riderProgress,
    updatedAt: serverTimestamp(),
  };
  if (typeof options?.actualSourcedPkr === 'number') {
    patch.actualSourcedPkr = options.actualSourcedPkr;
  }
  if (typeof options?.subtotalPkr === 'number') {
    patch.subtotalPkr = options.subtotalPkr;
  }
  if (typeof options?.totalPkr === 'number') {
    patch.totalPkr = options.totalPkr;
  }
  if (typeof options?.estimatedArrivalLabel === 'string') {
    patch.estimatedArrivalLabel = options.estimatedArrivalLabel.slice(0, 80);
  }

  try {
    await updateDoc(doc(db, 'orders', orderId), patch);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function completeOrderWithTrackingStop(
  orderId: string,
  riderUid: string
): Promise<void> {
  const path = `orders/${orderId}`;
  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'orders', orderId, 'tracking', 'live'), {
      riderUid,
      active: false,
      gpsStatus: 'stopped',
      lat: null,
      lng: null,
      accuracy: null,
      heading: null,
      speed: null,
      updatedAt: serverTimestamp(),
    });
    batch.update(doc(db, 'orders', orderId), {
      status: 'delivered',
      customStage: 'Delivered',
      riderProgress: 100,
      estimatedArrivalLabel: 'Delivered safely with OTP',
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function cancelSyncedOrder(orderId: string): Promise<void> {
  const path = `orders/${orderId}`;
  try {
    await updateDoc(doc(db, 'orders', orderId), {
      status: 'cancelled',
      customStage: 'Cancelled',
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function publishRiderTracking(
  orderId: string,
  riderUid: string,
  payload: {
    active: boolean;
    gpsStatus: GpsTrackingStatus;
    lat?: number | null;
    lng?: number | null;
    accuracy?: number | null;
    heading?: number | null;
    speed?: number | null;
  }
): Promise<void> {
  const path = `orders/${orderId}/tracking/live`;
  const headingValid =
    typeof payload.heading === 'number' &&
    Number.isFinite(payload.heading) &&
    payload.heading >= 0 &&
    payload.heading <= 360
      ? payload.heading
      : null;
  const speedValid =
    typeof payload.speed === 'number' && Number.isFinite(payload.speed) && payload.speed >= 0
      ? payload.speed
      : null;
  const accuracyValid =
    typeof payload.accuracy === 'number' &&
    Number.isFinite(payload.accuracy) &&
    payload.accuracy >= 0
      ? payload.accuracy
      : null;

  try {
    await setDoc(doc(db, 'orders', orderId, 'tracking', 'live'), {
      riderUid,
      active: payload.active,
      gpsStatus: payload.gpsStatus,
      lat: payload.active && typeof payload.lat === 'number' ? payload.lat : null,
      lng: payload.active && typeof payload.lng === 'number' ? payload.lng : null,
      accuracy: payload.active ? accuracyValid : null,
      heading: payload.active ? headingValid : null,
      speed: payload.active ? speedValid : null,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export function subscribeCustomerOrders(
  customerUid: string,
  callback: (orders: Order[]) => void,
  onError?: (err: FirestoreErrorInfo) => void
): () => void {
  const q = query(collection(db, 'orders'), where('customerUid', '==', customerUid));
  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs
        .map((d) => mapDocToOrder(d.id, d.data() as Record<string, unknown>))
        .sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0));
      callback(items);
    },
    (err) => {
      const info = buildFirestoreErrorInfo(err, OperationType.LIST, 'orders?customerUid');
      console.error('Firestore Error: ', JSON.stringify(info));
      onError?.(info);
    }
  );
}

export function subscribeRiderOrders(
  riderUid: string,
  callback: (orders: Order[]) => void,
  onError?: (err: FirestoreErrorInfo) => void
): () => void {
  const q = query(collection(db, 'orders'), where('riderUid', '==', riderUid));
  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs
        .map((d) => mapDocToOrder(d.id, d.data() as Record<string, unknown>))
        .sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0));
      callback(items);
    },
    (err) => {
      const info = buildFirestoreErrorInfo(err, OperationType.LIST, 'orders?riderUid');
      console.error('Firestore Error: ', JSON.stringify(info));
      onError?.(info);
    }
  );
}

export function subscribeMerchantOrders(
  shopOwnerUid: string,
  callback: (orders: Order[]) => void,
  onError?: (err: FirestoreErrorInfo) => void
): () => void {
  const q = query(collection(db, 'orders'), where('shopOwnerUid', '==', shopOwnerUid));
  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs
        .map((d) => mapDocToOrder(d.id, d.data() as Record<string, unknown>))
        .sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0));
      callback(items);
    },
    (err) => {
      const info = buildFirestoreErrorInfo(err, OperationType.LIST, 'orders?shopOwnerUid');
      console.error('Firestore Error: ', JSON.stringify(info));
      onError?.(info);
    }
  );
}

export function subscribeAvailableDispatchOrders(
  callback: (orders: Order[]) => void,
  onError?: (err: FirestoreErrorInfo) => void
): () => void {
  const q = query(collection(db, 'orders'), where('riderUid', '==', null));
  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs
        .map((d) => mapDocToOrder(d.id, d.data() as Record<string, unknown>))
        .filter((o) =>
          [
            'placed',
            'awaiting_quote',
            'quote_received',
            'accepted',
            'ready_for_pickup',
            'sourcing',
          ].includes(o.status)
        )
        .sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0));
      callback(items);
    },
    (err) => {
      const info = buildFirestoreErrorInfo(err, OperationType.LIST, 'orders?riderUid==null');
      console.error('Firestore Error: ', JSON.stringify(info));
      onError?.(info);
    }
  );
}

export function subscribeOrderTracking(
  orderId: string,
  callback: (tracking: LiveTrackingSnapshot | null) => void,
  onError?: (err: FirestoreErrorInfo) => void
): () => void {
  const path = `orders/${orderId}/tracking/live`;
  return onSnapshot(
    doc(db, 'orders', orderId, 'tracking', 'live'),
    (snap) => {
      if (!snap.exists()) {
        callback(null);
        return;
      }
      const d = snap.data() as Record<string, unknown>;
      const updatedTs = d.updatedAt as Timestamp | undefined;
      callback({
        riderUid: String(d.riderUid || ''),
        active: Boolean(d.active),
        gpsStatus: (String(d.gpsStatus || 'stopped') as GpsTrackingStatus),
        lat: typeof d.lat === 'number' ? d.lat : null,
        lng: typeof d.lng === 'number' ? d.lng : null,
        accuracy: typeof d.accuracy === 'number' ? d.accuracy : null,
        heading: typeof d.heading === 'number' ? d.heading : null,
        speed: typeof d.speed === 'number' ? d.speed : null,
        updatedAtMs:
          updatedTs && typeof updatedTs.toMillis === 'function' ? updatedTs.toMillis() : Date.now(),
      });
    },
    (err) => {
      const info = buildFirestoreErrorInfo(err, OperationType.GET, path);
      console.error('Firestore Error: ', JSON.stringify(info));
      onError?.(info);
    }
  );
}

export async function sendSyncedOrderMessage(
  order: Order,
  user: User,
  senderRole: 'customer' | 'rider',
  text: string
): Promise<void> {
  if (!order.customerUid) {
    throw new Error('Order customerUid is required for synced messaging.');
  }
  const cleanText = text.trim().slice(0, 500);
  if (!cleanText) return;
  if (senderRole === 'rider' && order.riderUid !== user.uid) {
    throw new Error('Only the assigned rider can send rider messages.');
  }
  if (senderRole === 'customer' && order.customerUid !== user.uid) {
    throw new Error('Only the order customer can send customer messages.');
  }

  const messageId = `msg_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const path = `orders/${order.id}/messages/${messageId}`;
  const senderName = (
    user.displayName ||
    user.email?.split('@')[0] ||
    (senderRole === 'rider' ? 'NearFix Rider' : 'NearFix Customer')
  ).slice(0, 100);

  try {
    await setDoc(doc(db, 'orders', order.id, 'messages', messageId), {
      id: messageId,
      orderId: order.id,
      customerUid: order.customerUid,
      riderUid: senderRole === 'rider' ? user.uid : order.riderUid || null,
      senderUid: user.uid,
      senderRole,
      senderName,
      text: cleanText,
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export function subscribeOrderMessages(
  order: Pick<Order, 'id' | 'customerUid' | 'riderUid'>,
  userUid: string,
  callback: (messages: RequestChatMessage[]) => void,
  onError?: (err: FirestoreErrorInfo) => void
): () => void {
  const path = `orders/${order.id}/messages`;
  const filterField = order.customerUid === userUid ? 'customerUid' : 'riderUid';
  const q = query(collection(db, 'orders', order.id, 'messages'), where(filterField, '==', userUid));
  return onSnapshot(
    q,
    (snap) => {
      const items: RequestChatMessage[] = snap.docs
        .map((d) => {
          const data = d.data() as Record<string, unknown>;
          const createdTs = data.createdAt as Timestamp | undefined;
          const createdAtMs =
            createdTs && typeof createdTs.toMillis === 'function'
              ? createdTs.toMillis()
              : Date.now();
          const role: RequestChatMessage['sender'] =
            data.senderRole === 'rider' ? 'rider' : 'customer';
          return {
            id: String(data.id || d.id),
            orderId: String(data.orderId || order.id),
            customerUid: typeof data.customerUid === 'string' ? data.customerUid : undefined,
            riderUid: typeof data.riderUid === 'string' ? data.riderUid : null,
            senderUid: typeof data.senderUid === 'string' ? data.senderUid : undefined,
            senderName: typeof data.senderName === 'string' ? data.senderName : undefined,
            sender: role,
            text: String(data.text || ''),
            time: formatRelativeTime(createdAtMs),
            createdAtMs,
            isSynced: true,
          };
        })
        .sort((a, b) => (a.createdAtMs || 0) - (b.createdAtMs || 0));
      callback(items);
    },
    (err) => {
      const info = buildFirestoreErrorInfo(err, OperationType.LIST, path);
      console.error('Firestore Error: ', JSON.stringify(info));
      onError?.(info);
    }
  );
}

// ---------- Live Shops & Products Sync ----------

function mapDocToShop(docId: string, d: Record<string, unknown>): Shop {
  return {
    id: String(d.id || docId),
    ownerUid: typeof d.ownerUid === 'string' ? d.ownerUid : undefined,
    isSynced: true,
    name: String(d.name || 'NearFix Shop'),
    tagline: typeof d.tagline === 'string' ? d.tagline : undefined,
    image: typeof d.image === 'string' ? d.image : undefined,
    category: String(d.category || 'groceries'),
    zone: String(d.zone || 'Clifton Block 4') as KarachiZone,
    address: typeof d.address === 'string' ? d.address : undefined,
    phone: typeof d.phone === 'string' ? d.phone : undefined,
    ownerName: typeof d.ownerName === 'string' ? d.ownerName : undefined,
    offeringType: (d.offeringType as Shop['offeringType']) || 'both',
    payoutMethod: (d.payoutMethod as Shop['payoutMethod']) || 'jazzcash',
    payoutAccount: typeof d.payoutAccount === 'string' ? d.payoutAccount : undefined,
    etaMinutes: Number(d.etaMinutes || 25),
    minOrderPkr: Number(d.minOrderPkr || 0),
    deliveryFeePkr: Number(d.deliveryFeePkr || 99),
    openingHours: String(d.openingHours || '9:00 AM - 11:00 PM'),
    isOpen: Boolean(d.isOpen),
    approved: Boolean(d.approved),
    rating: Number(d.rating || 5.0),
    reviewCount: Number(d.reviewCount || 1),
    plan: (d.plan as Shop['plan']) || 'growth',
    commissionRate: Number(d.commissionRate ?? 0.1),
    supportsOwnDelivery: Boolean(d.supportsOwnDelivery),
    featured: Boolean(d.featured),
    cnicVerified: Boolean(d.cnicVerified),
  };
}

export async function createSyncedShop(shop: Shop, ownerUid: string): Promise<void> {
  const path = `shops/${shop.id}`;
  try {
    await setDoc(doc(db, 'shops', shop.id), {
      id: shop.id,
      ownerUid,
      name: shop.name.slice(0, 120),
      tagline: shop.tagline ? shop.tagline.slice(0, 200) : null,
      image: shop.image ? shop.image.slice(0, 500) : null,
      category: shop.category.slice(0, 60),
      zone: shop.zone.slice(0, 80),
      address: shop.address ? shop.address.slice(0, 220) : null,
      phone: shop.phone ? shop.phone.slice(0, 30) : null,
      ownerName: shop.ownerName ? shop.ownerName.slice(0, 100) : null,
      offeringType: shop.offeringType || 'both',
      payoutMethod: shop.payoutMethod || 'jazzcash',
      payoutAccount: shop.payoutAccount ? shop.payoutAccount.slice(0, 120) : null,
      etaMinutes: Math.max(5, Math.min(240, Math.round(shop.etaMinutes || 25))),
      minOrderPkr: Math.max(0, Math.min(100000, Math.round(shop.minOrderPkr || 0))),
      deliveryFeePkr: Math.max(0, Math.min(10000, Math.round(shop.deliveryFeePkr || 99))),
      openingHours: (shop.openingHours || '9:00 AM - 11:00 PM').slice(0, 80),
      isOpen: Boolean(shop.isOpen),
      approved: Boolean(shop.approved),
      rating: Math.max(1, Math.min(5, Number(shop.rating || 5))),
      reviewCount: Math.max(0, Math.round(shop.reviewCount || 1)),
      plan: shop.plan || 'growth',
      commissionRate: Number(shop.commissionRate ?? 0.1),
      supportsOwnDelivery: Boolean(shop.supportsOwnDelivery),
      featured: Boolean(shop.featured),
      cnicVerified: Boolean(shop.cnicVerified),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function updateSyncedShop(shopId: string, patch: Partial<Shop>): Promise<void> {
  const path = `shops/${shopId}`;
  const cleanPatch: Record<string, unknown> = { updatedAt: serverTimestamp() };
  if (typeof patch.isOpen === 'boolean') cleanPatch.isOpen = patch.isOpen;
  if (typeof patch.openingHours === 'string') cleanPatch.openingHours = patch.openingHours.slice(0, 80);
  if (typeof patch.deliveryFeePkr === 'number') {
    cleanPatch.deliveryFeePkr = Math.max(0, Math.min(10000, Math.round(patch.deliveryFeePkr)));
  }
  if (typeof patch.minOrderPkr === 'number') {
    cleanPatch.minOrderPkr = Math.max(0, Math.min(100000, Math.round(patch.minOrderPkr)));
  }
  if (typeof patch.supportsOwnDelivery === 'boolean') {
    cleanPatch.supportsOwnDelivery = patch.supportsOwnDelivery;
  }
  if (patch.tagline !== undefined) cleanPatch.tagline = patch.tagline ? patch.tagline.slice(0, 200) : null;
  if (patch.address !== undefined) cleanPatch.address = patch.address ? patch.address.slice(0, 220) : null;
  if (patch.phone !== undefined) cleanPatch.phone = patch.phone ? patch.phone.slice(0, 30) : null;
  if (patch.ownerName !== undefined) {
    cleanPatch.ownerName = patch.ownerName ? patch.ownerName.slice(0, 100) : null;
  }
  if (patch.offeringType) cleanPatch.offeringType = patch.offeringType;
  if (patch.payoutMethod) cleanPatch.payoutMethod = patch.payoutMethod;
  if (patch.payoutAccount !== undefined) {
    cleanPatch.payoutAccount = patch.payoutAccount ? patch.payoutAccount.slice(0, 120) : null;
  }
  try {
    await updateDoc(doc(db, 'shops', shopId), cleanPatch);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export function subscribeLiveShops(
  callback: (shops: Shop[]) => void,
  onError?: (err: FirestoreErrorInfo) => void
): () => void {
  const q = query(collection(db, 'shops'), where('approved', '==', true));
  return onSnapshot(
    q,
    (snap) => {
      callback(snap.docs.map((d) => mapDocToShop(d.id, d.data() as Record<string, unknown>)));
    },
    (err) => {
      const info = buildFirestoreErrorInfo(err, OperationType.LIST, 'shops');
      console.error('Firestore Error: ', JSON.stringify(info));
      onError?.(info);
    }
  );
}

function mapDocToProduct(docId: string, d: Record<string, unknown>): Product {
  return {
    id: String(d.id || docId),
    ownerUid: typeof d.ownerUid === 'string' ? d.ownerUid : undefined,
    isSynced: true,
    shopId: String(d.shopId || ''),
    name: String(d.name || 'Item'),
    brand: typeof d.brand === 'string' ? d.brand : undefined,
    category: String(d.category || 'groceries'),
    listingType: d.listingType === 'service' ? 'service' : 'product',
    serviceDuration: typeof d.serviceDuration === 'string' ? d.serviceDuration : undefined,
    pricePkr: Number(d.pricePkr || 0),
    discountPricePkr: typeof d.discountPricePkr === 'number' ? d.discountPricePkr : undefined,
    unit: String(d.unit || '1 pc'),
    description: typeof d.description === 'string' ? d.description : undefined,
    image: typeof d.image === 'string' ? d.image : undefined,
    inStock: Boolean(d.inStock),
    rating: typeof d.rating === 'number' ? d.rating : 4.8,
    orderCount: typeof d.orderCount === 'number' ? d.orderCount : 0,
  };
}

export async function createSyncedProduct(product: Product, ownerUid: string): Promise<void> {
  const path = `products/${product.id}`;
  const safeImage =
    product.image && !product.image.startsWith('data:') && product.image.length <= 500
      ? product.image
      : null;
  try {
    await setDoc(doc(db, 'products', product.id), {
      id: product.id,
      ownerUid,
      shopId: product.shopId,
      name: product.name.slice(0, 140),
      brand: product.brand ? product.brand.slice(0, 80) : null,
      category: product.category.slice(0, 60),
      listingType: product.listingType === 'service' ? 'service' : 'product',
      serviceDuration: product.serviceDuration ? product.serviceDuration.slice(0, 60) : null,
      pricePkr: Math.max(1, Math.min(5000000, Math.round(product.pricePkr))),
      discountPricePkr:
        typeof product.discountPricePkr === 'number'
          ? Math.max(1, Math.min(5000000, Math.round(product.discountPricePkr)))
          : null,
      unit: (product.unit || '1 pc').slice(0, 60),
      description: product.description ? product.description.slice(0, 400) : null,
      image: safeImage,
      inStock: Boolean(product.inStock),
      isPublic: true,
      rating: product.rating ?? 4.9,
      orderCount: product.orderCount ?? 0,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function updateSyncedProduct(
  productId: string,
  patch: Partial<
    Pick<Product, 'inStock' | 'name' | 'pricePkr' | 'discountPricePkr' | 'unit' | 'description'> & {
      isPublic: boolean;
    }
  >
): Promise<void> {
  const path = `products/${productId}`;
  const cleanPatch: Record<string, unknown> = { updatedAt: serverTimestamp() };
  if (typeof patch.inStock === 'boolean') cleanPatch.inStock = patch.inStock;
  if (typeof patch.isPublic === 'boolean') cleanPatch.isPublic = patch.isPublic;
  if (typeof patch.name === 'string') cleanPatch.name = patch.name.slice(0, 140);
  if (typeof patch.pricePkr === 'number') {
    cleanPatch.pricePkr = Math.max(1, Math.min(5000000, Math.round(patch.pricePkr)));
  }
  if (patch.discountPricePkr !== undefined) {
    cleanPatch.discountPricePkr =
      typeof patch.discountPricePkr === 'number'
        ? Math.max(1, Math.min(5000000, Math.round(patch.discountPricePkr)))
        : null;
  }
  if (typeof patch.unit === 'string') cleanPatch.unit = patch.unit.slice(0, 60);
  if (patch.description !== undefined) {
    cleanPatch.description = patch.description ? patch.description.slice(0, 400) : null;
  }
  try {
    await updateDoc(doc(db, 'products', productId), cleanPatch);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export function subscribeLiveProducts(
  callback: (products: Product[]) => void,
  onError?: (err: FirestoreErrorInfo) => void
): () => void {
  const q = query(collection(db, 'products'), where('isPublic', '==', true));
  return onSnapshot(
    q,
    (snap) => {
      callback(snap.docs.map((d) => mapDocToProduct(d.id, d.data() as Record<string, unknown>)));
    },
    (err) => {
      const info = buildFirestoreErrorInfo(err, OperationType.LIST, 'products');
      console.error('Firestore Error: ', JSON.stringify(info));
      onError?.(info);
    }
  );
}

export async function advanceMerchantSyncedOrder(
  orderId: string,
  status: OrderStatus,
  riderProgress: number,
  fleetMode?: Order['fleetMode'],
  riderName?: string
): Promise<void> {
  const path = `orders/${orderId}`;
  const patch: Record<string, unknown> = {
    status,
    customStage: STATUS_STAGE_MAP[status] || 'Preparing',
    riderProgress,
    updatedAt: serverTimestamp(),
  };
  if (fleetMode) patch.fleetMode = fleetMode;
  if (riderName) patch.riderName = riderName.slice(0, 100);
  try {
    await updateDoc(doc(db, 'orders', orderId), patch);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

// ---------- Live Custom Quotes & Reviews Sync ----------

export async function submitSyncedCustomQuote(
  order: Order,
  merchantUser: User,
  shop: Pick<Shop, 'id' | 'name' | 'etaMinutes'>,
  quotedPricePkr: number,
  note: string
): Promise<void> {
  if (!order.customerUid) {
    throw new Error('Order customerUid is missing for synced quote.');
  }
  const cleanPrice = Math.max(50, Math.min(500000, Math.round(quotedPricePkr)));
  const quoteId = shop.id;
  const path = `orders/${order.id}/quotes/${quoteId}`;
  try {
    const ref = doc(db, 'orders', order.id, 'quotes', quoteId);
    const snap = await getDoc(ref);
    if (snap.exists()) {
      await updateDoc(ref, {
        quotedPricePkr: cleanPrice,
        etaMinutes: Math.max(5, Math.min(240, Math.round(shop.etaMinutes || 35))),
        note: (note || '').slice(0, 300),
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        id: quoteId,
        orderId: order.id,
        customerUid: order.customerUid,
        merchantUid: merchantUser.uid,
        shopId: shop.id,
        shopName: shop.name.slice(0, 120),
        quotedPricePkr: cleanPrice,
        etaMinutes: Math.max(5, Math.min(240, Math.round(shop.etaMinutes || 35))),
        note: (note || '').slice(0, 300),
        status: 'pending',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function negotiateSyncedCustomQuote(
  orderId: string,
  quote: CustomQuote,
  counterOfferPkr: number
): Promise<void> {
  const quoteId = quote.id || quote.shopId;
  const path = `orders/${orderId}/quotes/${quoteId}`;
  const cleanOffer = Math.max(50, Math.min(500000, Math.round(counterOfferPkr)));
  const autoAccept = cleanOffer >= Math.round(quote.quotedPricePkr * 0.88);
  try {
    await updateDoc(doc(db, 'orders', orderId, 'quotes', quoteId), {
      quotedPricePkr: autoAccept ? cleanOffer : quote.quotedPricePkr,
      counterOfferPkr: cleanOffer,
      counterStatus: autoAccept ? 'accepted' : 'pending',
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function approveSyncedCustomQuote(
  order: Order,
  selectedQuote: CustomQuote,
  paymentMethod: PaymentMethod
): Promise<void> {
  const quoteId = selectedQuote.id || selectedQuote.shopId;
  const path = `orders/${order.id}`;
  const totalPkr =
    selectedQuote.quotedPricePkr +
    order.deliveryFeePkr +
    order.serviceFeePkr +
    order.expressFeePkr;
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'orders', order.id, 'quotes', quoteId), {
      status: 'accepted',
      updatedAt: serverTimestamp(),
    });
    batch.update(doc(db, 'orders', order.id), {
      shopId: selectedQuote.shopId.slice(0, 80),
      shopName: selectedQuote.shopName.slice(0, 120),
      shopOwnerUid: selectedQuote.merchantUid || null,
      subtotalPkr: selectedQuote.quotedPricePkr,
      totalPkr,
      paymentMethod,
      status: 'ready_for_pickup',
      customStage: 'Preparing',
      riderProgress: 35,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export function subscribeOrderQuotes(
  orderId: string,
  userUid: string,
  role: 'customer' | 'merchant',
  callback: (quotes: CustomQuote[]) => void,
  onError?: (err: FirestoreErrorInfo) => void
): () => void {
  const path = `orders/${orderId}/quotes`;
  const filterField = role === 'customer' ? 'customerUid' : 'merchantUid';
  const q = query(collection(db, 'orders', orderId, 'quotes'), where(filterField, '==', userUid));
  return onSnapshot(
    q,
    (snap) => {
      const items: CustomQuote[] = snap.docs.map((d) => {
        const data = d.data() as Record<string, unknown>;
        return {
          id: String(data.id || d.id),
          orderId: String(data.orderId || orderId),
          shopId: String(data.shopId || d.id),
          shopName: String(data.shopName || 'Partner Shop'),
          merchantUid: typeof data.merchantUid === 'string' ? data.merchantUid : undefined,
          quotedPricePkr: Number(data.quotedPricePkr || 0),
          etaMinutes: typeof data.etaMinutes === 'number' ? data.etaMinutes : 35,
          note: String(data.note || ''),
          counterOfferPkr:
            typeof data.counterOfferPkr === 'number' ? data.counterOfferPkr : undefined,
          counterStatus:
            data.counterStatus === 'accepted' || data.counterStatus === 'pending'
              ? data.counterStatus
              : undefined,
          status: (data.status as CustomQuote['status']) || 'pending',
        };
      });
      callback(items);
    },
    (err) => {
      const info = buildFirestoreErrorInfo(err, OperationType.LIST, path);
      console.error('Firestore Error: ', JSON.stringify(info));
      onError?.(info);
    }
  );
}

export async function submitSyncedOrderReview(
  orderId: string,
  customerUid: string,
  shopRating: number,
  riderRating: number,
  comment: string
): Promise<void> {
  const path = `orders/${orderId}/reviews/customer_review`;
  try {
    await setDoc(doc(db, 'orders', orderId, 'reviews', 'customer_review'), {
      customerUid,
      shopRating: Math.max(1, Math.min(5, Math.round(shopRating))),
      riderRating: Math.max(1, Math.min(5, Math.round(riderRating))),
      comment: comment.slice(0, 500),
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

// ---------- Real-Time User Wallet, Deposits, Withdrawals & Payouts Sync ----------

export interface SyncedWalletState {
  uid: string;
  buckets: WalletBuckets;
  totalBalancePkr: number;
  riderEarningsPkr: number;
  updatedAtMs: number;
}

function mapDocToWalletTransaction(
  docId: string,
  data: Record<string, unknown>
): WalletTransaction {
  const createdTs = data.createdAt as Timestamp | undefined;
  const createdAtMs =
    createdTs && typeof createdTs.toMillis === 'function' ? createdTs.toMillis() : Date.now();
  const rawCat = String(data.category || 'deposit');
  const category = (
    ['deposit', 'withdrawal', 'order', 'refund', 'cashback', 'payout'].includes(rawCat)
      ? rawCat
      : 'deposit'
  ) as WalletTransaction['category'];
  return {
    id: String(data.id || docId),
    label: String(data.label || 'Wallet Activity'),
    amountPkr: Number(data.amountPkr || 0),
    type: data.type === 'debit' ? 'debit' : 'credit',
    date: formatRelativeTime(createdAtMs),
    method: typeof data.method === 'string' ? data.method : undefined,
    destination: typeof data.destination === 'string' ? data.destination : undefined,
    referenceId: typeof data.referenceId === 'string' ? data.referenceId : undefined,
    category,
    status: data.status === 'processing' ? 'processing' : 'completed',
    createdAtMs,
    isSynced: true,
  };
}

async function ensureParentUserDoc(user: User): Promise<void> {
  const userRef = doc(db, 'users', user.uid);
  const snap = await getDoc(userRef);
  if (!snap.exists()) {
    await setDoc(
      userRef,
      {
        uid: user.uid,
        name: (user.displayName || user.email?.split('@')[0] || 'NearFix User').slice(0, 100),
        email: (user.email || '').slice(0, 160),
        phone: '',
        role: 'customer',
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );
  }
}

export async function ensureUserWalletInitialized(
  user: User,
  seedBuckets: WalletBuckets,
  seedRiderEarningsPkr: number
): Promise<void> {
  const path = `users/${user.uid}/wallet/main`;
  try {
    await ensureParentUserDoc(user);
    const walletRef = doc(db, 'users', user.uid, 'wallet', 'main');
    const snap = await getDoc(walletRef);
    if (!snap.exists()) {
      const withdrawablePkr = Math.max(0, Math.round(seedBuckets.withdrawablePkr));
      const refundCreditPkr = Math.max(0, Math.round(seedBuckets.refundCreditPkr));
      const cashbackPkr = Math.max(0, Math.round(seedBuckets.cashbackPkr));
      const promoCreditPkr = Math.max(0, Math.round(seedBuckets.promoCreditPkr));
      const totalBalancePkr = withdrawablePkr + refundCreditPkr + cashbackPkr + promoCreditPkr;
      await setDoc(walletRef, {
        uid: user.uid,
        withdrawablePkr,
        refundCreditPkr,
        cashbackPkr,
        promoCreditPkr,
        totalBalancePkr,
        riderEarningsPkr: Math.max(0, Math.round(seedRiderEarningsPkr)),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export function subscribeUserWallet(
  uid: string,
  onWalletState: (state: SyncedWalletState | null) => void,
  onWalletTxns: (txns: WalletTransaction[]) => void,
  onError?: (err: FirestoreErrorInfo) => void
): () => void {
  const walletPath = `users/${uid}/wallet/main`;
  const txnsPath = `users/${uid}/walletTransactions`;

  const unsubState = onSnapshot(
    doc(db, 'users', uid, 'wallet', 'main'),
    (snap) => {
      if (!snap.exists()) {
        onWalletState(null);
        return;
      }
      const d = snap.data() as Record<string, unknown>;
      const updatedTs = d.updatedAt as Timestamp | undefined;
      const withdrawablePkr = Math.max(0, Number(d.withdrawablePkr || 0));
      const refundCreditPkr = Math.max(0, Number(d.refundCreditPkr || 0));
      const cashbackPkr = Math.max(0, Number(d.cashbackPkr || 0));
      const promoCreditPkr = Math.max(0, Number(d.promoCreditPkr || 0));
      onWalletState({
        uid,
        buckets: {
          withdrawablePkr,
          refundCreditPkr,
          cashbackPkr,
          promoCreditPkr,
        },
        totalBalancePkr: withdrawablePkr + refundCreditPkr + cashbackPkr + promoCreditPkr,
        riderEarningsPkr: Math.max(0, Number(d.riderEarningsPkr || 0)),
        updatedAtMs:
          updatedTs && typeof updatedTs.toMillis === 'function' ? updatedTs.toMillis() : Date.now(),
      });
    },
    (err) => {
      const info = buildFirestoreErrorInfo(err, OperationType.GET, walletPath);
      console.error('Firestore Error: ', JSON.stringify(info));
      onError?.(info);
    }
  );

  const q = query(collection(db, 'users', uid, 'walletTransactions'), where('uid', '==', uid));
  const unsubTxns = onSnapshot(
    q,
    (snap) => {
      const items = snap.docs
        .map((d) => mapDocToWalletTransaction(d.id, d.data() as Record<string, unknown>))
        .sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0));
      onWalletTxns(items);
    },
    (err) => {
      const info = buildFirestoreErrorInfo(err, OperationType.LIST, txnsPath);
      console.error('Firestore Error: ', JSON.stringify(info));
      onError?.(info);
    }
  );

  return () => {
    unsubState();
    unsubTxns();
  };
}

export interface WalletMutationInput {
  kind: 'deposit' | 'withdrawal' | 'order_debit' | 'refund_credit' | 'cashback_credit' | 'rider_payout';
  amountPkr: number;
  methodLabel: string;
  destination?: string;
  label: string;
  referenceId: string;
  initialStatus: 'processing' | 'completed';
}

export async function executeSyncedWalletMutation(
  user: User,
  seedBuckets: WalletBuckets,
  seedRiderEarningsPkr: number,
  input: WalletMutationInput
): Promise<{
  txnId: string;
  buckets: WalletBuckets;
  totalBalancePkr: number;
  riderEarningsPkr: number;
}> {
  const cleanAmt = Math.max(1, Math.round(input.amountPkr));
  const txnId = `txn_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const path = `users/${user.uid}/walletTransactions/${txnId}`;

  try {
    await ensureParentUserDoc(user);
    const walletRef = doc(db, 'users', user.uid, 'wallet', 'main');
    const txnRef = doc(db, 'users', user.uid, 'walletTransactions', txnId);

    const result = await runTransaction(db, async (tx) => {
      const snap = await tx.get(walletRef);
      const current = snap.exists()
        ? {
            withdrawablePkr: Math.max(0, Number(snap.data().withdrawablePkr || 0)),
            refundCreditPkr: Math.max(0, Number(snap.data().refundCreditPkr || 0)),
            cashbackPkr: Math.max(0, Number(snap.data().cashbackPkr || 0)),
            promoCreditPkr: Math.max(0, Number(snap.data().promoCreditPkr || 0)),
            riderEarningsPkr: Math.max(0, Number(snap.data().riderEarningsPkr || 0)),
          }
        : {
            withdrawablePkr: Math.max(0, Math.round(seedBuckets.withdrawablePkr)),
            refundCreditPkr: Math.max(0, Math.round(seedBuckets.refundCreditPkr)),
            cashbackPkr: Math.max(0, Math.round(seedBuckets.cashbackPkr)),
            promoCreditPkr: Math.max(0, Math.round(seedBuckets.promoCreditPkr)),
            riderEarningsPkr: Math.max(0, Math.round(seedRiderEarningsPkr)),
          };

      let {
        withdrawablePkr,
        refundCreditPkr,
        cashbackPkr,
        promoCreditPkr,
        riderEarningsPkr,
      } = current;

      let txnType: 'credit' | 'debit' = 'credit';
      let category: WalletTransaction['category'] = 'deposit';

      if (input.kind === 'deposit') {
        withdrawablePkr += cleanAmt;
        txnType = 'credit';
        category = 'deposit';
      } else if (input.kind === 'withdrawal') {
        if (cleanAmt > withdrawablePkr) {
          throw new Error(
            `Insufficient withdrawable balance (Available: PKR ${withdrawablePkr.toLocaleString()}).`
          );
        }
        withdrawablePkr -= cleanAmt;
        txnType = 'debit';
        category = 'withdrawal';
      } else if (input.kind === 'order_debit') {
        const totalAvail = withdrawablePkr + refundCreditPkr + cashbackPkr + promoCreditPkr;
        if (cleanAmt > totalAvail) {
          throw new Error(
            `Insufficient wallet balance (Available: PKR ${totalAvail.toLocaleString()}).`
          );
        }
        let rem = cleanAmt;
        const fromPromo = Math.min(rem, promoCreditPkr);
        promoCreditPkr -= fromPromo;
        rem -= fromPromo;
        const fromCash = Math.min(rem, cashbackPkr);
        cashbackPkr -= fromCash;
        rem -= fromCash;
        const fromRefund = Math.min(rem, refundCreditPkr);
        refundCreditPkr -= fromRefund;
        rem -= fromRefund;
        withdrawablePkr = Math.max(0, withdrawablePkr - rem);
        txnType = 'debit';
        category = 'order';
      } else if (input.kind === 'refund_credit') {
        refundCreditPkr += cleanAmt;
        txnType = 'credit';
        category = 'refund';
      } else if (input.kind === 'cashback_credit') {
        cashbackPkr += cleanAmt;
        txnType = 'credit';
        category = 'cashback';
      } else if (input.kind === 'rider_payout') {
        if (cleanAmt > riderEarningsPkr) {
          throw new Error(
            `Insufficient rider earnings (Available: PKR ${riderEarningsPkr.toLocaleString()}).`
          );
        }
        riderEarningsPkr -= cleanAmt;
        txnType = 'debit';
        category = 'payout';
      }

      const totalBalancePkr =
        withdrawablePkr + refundCreditPkr + cashbackPkr + promoCreditPkr;

      if (snap.exists()) {
        tx.update(walletRef, {
          withdrawablePkr,
          refundCreditPkr,
          cashbackPkr,
          promoCreditPkr,
          totalBalancePkr,
          riderEarningsPkr,
          updatedAt: serverTimestamp(),
        });
      } else {
        tx.set(walletRef, {
          uid: user.uid,
          withdrawablePkr,
          refundCreditPkr,
          cashbackPkr,
          promoCreditPkr,
          totalBalancePkr,
          riderEarningsPkr,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      tx.set(txnRef, {
        id: txnId,
        uid: user.uid,
        label: input.label.slice(0, 160),
        amountPkr: cleanAmt,
        type: txnType,
        category,
        method: input.methodLabel.slice(0, 80),
        destination: input.destination ? input.destination.slice(0, 140) : null,
        referenceId: input.referenceId.slice(0, 60),
        status: input.initialStatus,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      return {
        txnId,
        buckets: {
          withdrawablePkr,
          refundCreditPkr,
          cashbackPkr,
          promoCreditPkr,
        },
        totalBalancePkr,
        riderEarningsPkr,
      };
    });

    return result;
  } catch (err) {
    if (
      err instanceof Error &&
      (err.message.includes('Insufficient withdrawable balance') ||
        err.message.includes('Insufficient wallet balance') ||
        err.message.includes('Insufficient rider earnings'))
    ) {
      throw err;
    }
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function completeSyncedWalletTransaction(
  uid: string,
  txnId: string
): Promise<void> {
  const path = `users/${uid}/walletTransactions/${txnId}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'walletTransactions', txnId), {
      status: 'completed',
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}


