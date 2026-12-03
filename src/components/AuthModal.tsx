import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  LogIn,
  Mail,
  MapPin,
  Phone,
  ShoppingBag,
  Store,
  User,
  UserPlus,
  X,
} from 'lucide-react';
import { CategoryMeta, KarachiZone } from '../types/dropr';
import { KARACHI_ZONES } from '../data/seedData';

export interface BuyerSignupInput {
  name: string;
  phone: string;
  zone: KarachiZone;
  email: string;
  password: string;
}

export interface SellerSignupInput {
  ownerName: string;
  shopName: string;
  category: string;
  zone: KarachiZone;
  phone: string;
  email: string;
  password: string;
}

interface AuthModalProps {
  isOpen: boolean;
  initialTab?: 'signin' | 'signup';
  initialAccountRole?: 'buyer' | 'seller';
  brandName: string;
  categories: CategoryMeta[];
  defaultZone: KarachiZone;
  isBusy: boolean;
  errorMessage: string | null;
  onClose: () => void;
  onClearError: () => void;
  onSignInGoogle: (
    accountRole: 'buyer' | 'seller',
    sellerSetup?: Omit<SellerSignupInput, 'email' | 'password'>
  ) => Promise<void>;
  onSignInEmail: (
    email: string,
    password: string,
    accountRole: 'buyer' | 'seller'
  ) => Promise<void>;
  onSignUpBuyer: (payload: BuyerSignupInput) => Promise<void>;
  onSignUpSeller: (payload: SellerSignupInput) => Promise<void>;
  onForgotPassword: (email: string) => Promise<void>;
}

export const AuthModal: React.FC<AuthModalProps> = ({
  isOpen,
  initialTab = 'signin',
  initialAccountRole = 'buyer',
  brandName,
  categories,
  defaultZone,
  isBusy,
  errorMessage,
  onClose,
  onClearError,
  onSignInGoogle,
  onSignInEmail,
  onSignUpBuyer,
  onSignUpSeller,
  onForgotPassword,
}) => {
  const [authTab, setAuthTab] = useState<'signin' | 'signup'>(initialTab);
  const [accountRole, setAccountRole] = useState<'buyer' | 'seller'>(initialAccountRole);
  const [showPassword, setShowPassword] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const [resetNotice, setResetNotice] = useState<string | null>(null);

  // Sign In fields
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');

  // Buyer Sign Up fields
  const [buyerName, setBuyerName] = useState('');
  const [buyerPhone, setBuyerPhone] = useState('+92 300 ');
  const [buyerZone, setBuyerZone] = useState<KarachiZone>(defaultZone);
  const [buyerEmail, setBuyerEmail] = useState('');
  const [buyerPassword, setBuyerPassword] = useState('');

  // Seller Sign Up fields
  const [sellerOwnerName, setSellerOwnerName] = useState('');
  const [sellerShopName, setSellerShopName] = useState('');
  const [sellerCategory, setSellerCategory] = useState<string>(categories[0]?.id || 'groceries');
  const [sellerZone, setSellerZone] = useState<KarachiZone>(defaultZone);
  const [sellerPhone, setSellerPhone] = useState('+92 300 ');
  const [sellerEmail, setSellerEmail] = useState('');
  const [sellerPassword, setSellerPassword] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    setAuthTab(initialTab);
    setAccountRole(initialAccountRole);
    setLocalError(null);
    setResetNotice(null);
    onClearError();
  }, [isOpen, initialTab, initialAccountRole]);

  useEffect(() => {
    if (!isOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isBusy) onClose();
    };
    document.addEventListener('keydown', onEsc);
    return () => {
      document.body.style.overflow = prevOverflow;
      document.removeEventListener('keydown', onEsc);
    };
  }, [isOpen, isBusy, onClose]);

  if (!isOpen) return null;

  const displayError = localError || errorMessage;

  const handleSignInSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    setResetNotice(null);
    if (!loginEmail.trim() || !loginPassword) {
      setLocalError('Please enter both your email and password.');
      return;
    }
    await onSignInEmail(loginEmail.trim(), loginPassword, accountRole);
  };

  const handleBuyerSignUpSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    if (!buyerName.trim() || !buyerEmail.trim() || buyerPassword.length < 6) {
      setLocalError('Enter your name, email, and a password of at least 6 characters.');
      return;
    }
    await onSignUpBuyer({
      name: buyerName.trim(),
      phone: buyerPhone.trim() || '+92 300 0000000',
      zone: buyerZone,
      email: buyerEmail.trim(),
      password: buyerPassword,
    });
  };

  const handleSellerSignUpSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    if (
      !sellerOwnerName.trim() ||
      !sellerShopName.trim() ||
      !sellerEmail.trim() ||
      sellerPassword.length < 6
    ) {
      setLocalError(
        'Enter owner name, store name, email, and a password of at least 6 characters.'
      );
      return;
    }
    await onSignUpSeller({
      ownerName: sellerOwnerName.trim(),
      shopName: sellerShopName.trim(),
      category: sellerCategory,
      zone: sellerZone,
      phone: sellerPhone.trim() || '+92 300 0000000',
      email: sellerEmail.trim(),
      password: sellerPassword,
    });
  };

  const handleForgotClick = async () => {
    setLocalError(null);
    setResetNotice(null);
    if (!loginEmail.trim()) {
      setLocalError('Enter your email address above first to receive a password reset link.');
      return;
    }
    try {
      await onForgotPassword(loginEmail.trim());
      setResetNotice(`Password reset link sent to ${loginEmail.trim()}. Check your inbox.`);
    } catch {
      // handled by parent error state
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={`${brandName} Sign In and Sign Up`}
    >
      <div
        onClick={() => {
          if (!isBusy) onClose();
        }}
        className="fixed inset-0 bg-black/50 backdrop-blur-[2px]"
        aria-hidden="true"
      />

      <div className="relative z-10 w-full sm:max-w-md max-h-[92dvh] overflow-y-auto bg-white dark:bg-[#161c1d] border border-stone-200 dark:border-white/10 rounded-t-3xl sm:rounded-3xl shadow-2xl p-5 sm:p-6 space-y-4">
        {/* Header */}
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-xs font-semibold text-[#0f766e] dark:text-[#5eead4]">
              {brandName} Account · Real-Time Cloud Sync
            </p>
            <h2 className="text-xl font-bold text-stone-950 dark:text-white mt-0.5">
              {authTab === 'signin'
                ? 'Sign In to Your Account'
                : accountRole === 'buyer'
                ? 'Create Buyer Account'
                : 'Create Seller Account'}
            </h2>
          </div>
          <button
            type="button"
            disabled={isBusy}
            onClick={onClose}
            aria-label="Close authentication dialog"
            className="w-9 h-9 rounded-full bg-stone-100 dark:bg-[#232a2b] hover:bg-stone-200 dark:hover:bg-[#2d3638] text-stone-600 dark:text-stone-300 flex items-center justify-center shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Sign In / Sign Up Switch */}
        <div className="grid grid-cols-2 gap-1 p-1 rounded-2xl bg-stone-100 dark:bg-[#111718] border border-stone-200/80 dark:border-white/10">
          <button
            type="button"
            onClick={() => {
              setAuthTab('signin');
              setLocalError(null);
              onClearError();
            }}
            className={`min-h-[40px] px-3 py-2 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors ${
              authTab === 'signin'
                ? 'bg-white dark:bg-[#1f2829] text-stone-950 dark:text-white shadow-xs'
                : 'text-stone-600 dark:text-stone-400 hover:text-stone-950 dark:hover:text-white'
            }`}
          >
            <LogIn className="w-3.5 h-3.5" />
            <span>Sign In</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setAuthTab('signup');
              setLocalError(null);
              onClearError();
            }}
            className={`min-h-[40px] px-3 py-2 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors ${
              authTab === 'signup'
                ? 'bg-white dark:bg-[#1f2829] text-stone-950 dark:text-white shadow-xs'
                : 'text-stone-600 dark:text-stone-400 hover:text-stone-950 dark:hover:text-white'
            }`}
          >
            <UserPlus className="w-3.5 h-3.5" />
            <span>Sign Up</span>
          </button>
        </div>

        {/* Dedicated Buyer Account vs Seller Account Section Selector */}
        <div className="space-y-1.5">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-stone-500 dark:text-stone-400">
            {authTab === 'signup' ? 'Choose Account Section' : 'Open Portal After Sign In'}
          </p>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => {
                setAccountRole('buyer');
                setLocalError(null);
              }}
              className={`p-3 rounded-2xl border text-left transition-all ${
                accountRole === 'buyer'
                  ? 'border-[#0f766e] bg-[#e6f7f4]/80 dark:bg-[#142c2a] ring-1 ring-[#0f766e]/30'
                  : 'border-stone-200 dark:border-white/10 bg-stone-50 dark:bg-[#1b2223] hover:border-stone-300'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <ShoppingBag
                  className={`w-4 h-4 ${
                    accountRole === 'buyer'
                      ? 'text-[#0f766e] dark:text-[#5eead4]'
                      : 'text-stone-500 dark:text-stone-400'
                  }`}
                />
                {accountRole === 'buyer' && (
                  <CheckCircle2 className="w-3.5 h-3.5 text-[#0f766e] dark:text-[#5eead4]" />
                )}
              </div>
              <p className="text-xs font-bold text-stone-950 dark:text-white mt-1.5">
                Buyer Account
              </p>
              <p className="text-[11px] text-stone-500 dark:text-stone-400 leading-snug mt-0.5">
                Shop, track orders &amp; wallet
              </p>
            </button>

            <button
              type="button"
              onClick={() => {
                setAccountRole('seller');
                setLocalError(null);
              }}
              className={`p-3 rounded-2xl border text-left transition-all ${
                accountRole === 'seller'
                  ? 'border-[#0f766e] bg-[#e6f7f4]/80 dark:bg-[#142c2a] ring-1 ring-[#0f766e]/30'
                  : 'border-stone-200 dark:border-white/10 bg-stone-50 dark:bg-[#1b2223] hover:border-stone-300'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <Store
                  className={`w-4 h-4 ${
                    accountRole === 'seller'
                      ? 'text-[#0f766e] dark:text-[#5eead4]'
                      : 'text-stone-500 dark:text-stone-400'
                  }`}
                />
                {accountRole === 'seller' && (
                  <CheckCircle2 className="w-3.5 h-3.5 text-[#0f766e] dark:text-[#5eead4]" />
                )}
              </div>
              <p className="text-xs font-bold text-stone-950 dark:text-white mt-1.5">
                Seller Account
              </p>
              <p className="text-[11px] text-stone-500 dark:text-stone-400 leading-snug mt-0.5">
                Storefront, products &amp; sales
              </p>
            </button>
          </div>
        </div>

        {displayError && (
          <div className="p-3 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/50 text-xs text-red-700 dark:text-red-300">
            {displayError}
          </div>
        )}

        {resetNotice && (
          <div className="p-3 rounded-xl bg-[#e6f7f4] dark:bg-[#142c2a] border border-[#b5e9df] dark:border-[#2a3738] text-xs text-[#0f766e] dark:text-[#5eead4]">
            {resetNotice}
          </div>
        )}

        {/* SIGN IN FORM */}
        {authTab === 'signin' && (
          <form onSubmit={handleSignInSubmit} className="space-y-3">
            <label className="block space-y-1">
              <span className="text-xs font-medium text-stone-700 dark:text-stone-300">
                Email Address
              </span>
              <div className="relative">
                <Mail className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="email"
                  required
                  value={loginEmail}
                  onChange={(e) => setLoginEmail(e.target.value)}
                  placeholder="name@example.com"
                  className="w-full min-h-[42px] pl-9 pr-3 py-2 text-sm rounded-xl border border-stone-200 dark:border-white/10 bg-stone-50 dark:bg-[#1f2829] text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-[#0f766e]/40"
                />
              </div>
            </label>

            <label className="block space-y-1">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-stone-700 dark:text-stone-300">
                  Password
                </span>
                <button
                  type="button"
                  onClick={() => void handleForgotClick()}
                  className="text-[11px] font-semibold text-[#0f766e] dark:text-[#5eead4] hover:underline"
                >
                  Forgot password?
                </button>
              </div>
              <div className="relative">
                <Lock className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={loginPassword}
                  onChange={(e) => setLoginPassword(e.target.value)}
                  placeholder="Enter password"
                  className="w-full min-h-[42px] pl-9 pr-10 py-2 text-sm rounded-xl border border-stone-200 dark:border-white/10 bg-stone-50 dark:bg-[#1f2829] text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-[#0f766e]/40"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-stone-400 hover:text-stone-700 dark:hover:text-stone-200"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </label>

            <button
              type="submit"
              disabled={isBusy}
              className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-[#0f766e] hover:bg-[#115e59] disabled:opacity-60 text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors"
            >
              {isBusy && <Loader2 className="w-4 h-4 animate-spin motion-reduce:animate-none" />}
              <span>
                {isBusy
                  ? 'Signing in...'
                  : `Sign In (${accountRole === 'seller' ? 'Seller Portal' : 'Buyer Mode'})`}
              </span>
            </button>
          </form>
        )}

        {/* BUYER SIGN UP FORM */}
        {authTab === 'signup' && accountRole === 'buyer' && (
          <form onSubmit={handleBuyerSignUpSubmit} className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <label className="block space-y-1">
                <span className="text-xs font-medium text-stone-700 dark:text-stone-300">
                  Full Name
                </span>
                <div className="relative">
                  <User className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    required
                    value={buyerName}
                    onChange={(e) => setBuyerName(e.target.value)}
                    placeholder="Ayesha Siddiqui"
                    className="w-full min-h-[40px] pl-9 pr-3 py-2 text-sm rounded-xl border border-stone-200 dark:border-white/10 bg-stone-50 dark:bg-[#1f2829] text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-[#0f766e]/40"
                  />
                </div>
              </label>

              <label className="block space-y-1">
                <span className="text-xs font-medium text-stone-700 dark:text-stone-300">
                  Phone Number
                </span>
                <div className="relative">
                  <Phone className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="tel"
                    value={buyerPhone}
                    onChange={(e) => setBuyerPhone(e.target.value)}
                    placeholder="+92 300 1234567"
                    className="w-full min-h-[40px] pl-9 pr-3 py-2 text-sm rounded-xl border border-stone-200 dark:border-white/10 bg-stone-50 dark:bg-[#1f2829] text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-[#0f766e]/40"
                  />
                </div>
              </label>
            </div>

            <label className="block space-y-1">
              <span className="text-xs font-medium text-stone-700 dark:text-stone-300">
                Delivery Area (Karachi)
              </span>
              <div className="relative">
                <MapPin className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <select
                  value={buyerZone}
                  onChange={(e) => setBuyerZone(e.target.value as KarachiZone)}
                  className="w-full min-h-[40px] pl-9 pr-3 py-2 text-sm rounded-xl border border-stone-200 dark:border-white/10 bg-stone-50 dark:bg-[#1f2829] text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-[#0f766e]/40"
                >
                  {KARACHI_ZONES.map((z) => (
                    <option key={z.zone} value={z.zone}>
                      {z.zone}
                    </option>
                  ))}
                </select>
              </div>
            </label>

            <label className="block space-y-1">
              <span className="text-xs font-medium text-stone-700 dark:text-stone-300">
                Email Address
              </span>
              <div className="relative">
                <Mail className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="email"
                  required
                  value={buyerEmail}
                  onChange={(e) => setBuyerEmail(e.target.value)}
                  placeholder="buyer@example.com"
                  className="w-full min-h-[40px] pl-9 pr-3 py-2 text-sm rounded-xl border border-stone-200 dark:border-white/10 bg-stone-50 dark:bg-[#1f2829] text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-[#0f766e]/40"
                />
              </div>
            </label>

            <label className="block space-y-1">
              <span className="text-xs font-medium text-stone-700 dark:text-stone-300">
                Password (min 6 characters)
              </span>
              <div className="relative">
                <Lock className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  minLength={6}
                  value={buyerPassword}
                  onChange={(e) => setBuyerPassword(e.target.value)}
                  placeholder="Create password"
                  className="w-full min-h-[40px] pl-9 pr-10 py-2 text-sm rounded-xl border border-stone-200 dark:border-white/10 bg-stone-50 dark:bg-[#1f2829] text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-[#0f766e]/40"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-stone-400 hover:text-stone-700 dark:hover:text-stone-200"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </label>

            <button
              type="submit"
              disabled={isBusy}
              className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-[#0f766e] hover:bg-[#115e59] disabled:opacity-60 text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors"
            >
              {isBusy && <Loader2 className="w-4 h-4 animate-spin motion-reduce:animate-none" />}
              <span>{isBusy ? 'Creating Buyer Account...' : 'Create Buyer Account'}</span>
            </button>
          </form>
        )}

        {/* SELLER SIGN UP FORM */}
        {authTab === 'signup' && accountRole === 'seller' && (
          <form onSubmit={handleSellerSignUpSubmit} className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <label className="block space-y-1">
                <span className="text-xs font-medium text-stone-700 dark:text-stone-300">
                  Owner Full Name
                </span>
                <div className="relative">
                  <User className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    required
                    value={sellerOwnerName}
                    onChange={(e) => setSellerOwnerName(e.target.value)}
                    placeholder="Hamza Raza"
                    className="w-full min-h-[40px] pl-9 pr-3 py-2 text-sm rounded-xl border border-stone-200 dark:border-white/10 bg-stone-50 dark:bg-[#1f2829] text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-[#0f766e]/40"
                  />
                </div>
              </label>

              <label className="block space-y-1">
                <span className="text-xs font-medium text-stone-700 dark:text-stone-300">
                  Store / Business Name
                </span>
                <div className="relative">
                  <Store className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    required
                    value={sellerShopName}
                    onChange={(e) => setSellerShopName(e.target.value)}
                    placeholder="Al-Rehman Mart"
                    className="w-full min-h-[40px] pl-9 pr-3 py-2 text-sm rounded-xl border border-stone-200 dark:border-white/10 bg-stone-50 dark:bg-[#1f2829] text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-[#0f766e]/40"
                  />
                </div>
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <label className="block space-y-1">
                <span className="text-xs font-medium text-stone-700 dark:text-stone-300">
                  Store Category
                </span>
                <select
                  value={sellerCategory}
                  onChange={(e) => setSellerCategory(e.target.value)}
                  className="w-full min-h-[40px] px-3 py-2 text-sm rounded-xl border border-stone-200 dark:border-white/10 bg-stone-50 dark:bg-[#1f2829] text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-[#0f766e]/40"
                >
                  {categories.map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {cat.label}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block space-y-1">
                <span className="text-xs font-medium text-stone-700 dark:text-stone-300">
                  Store Area
                </span>
                <select
                  value={sellerZone}
                  onChange={(e) => setSellerZone(e.target.value as KarachiZone)}
                  className="w-full min-h-[40px] px-3 py-2 text-sm rounded-xl border border-stone-200 dark:border-white/10 bg-stone-50 dark:bg-[#1f2829] text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-[#0f766e]/40"
                >
                  {KARACHI_ZONES.map((z) => (
                    <option key={z.zone} value={z.zone}>
                      {z.zone}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <label className="block space-y-1">
              <span className="text-xs font-medium text-stone-700 dark:text-stone-300">
                Business Phone / JazzCash-Easypaisa
              </span>
              <div className="relative">
                <Phone className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="tel"
                  value={sellerPhone}
                  onChange={(e) => setSellerPhone(e.target.value)}
                  placeholder="+92 300 5550199"
                  className="w-full min-h-[40px] pl-9 pr-3 py-2 text-sm rounded-xl border border-stone-200 dark:border-white/10 bg-stone-50 dark:bg-[#1f2829] text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-[#0f766e]/40"
                />
              </div>
            </label>

            <label className="block space-y-1">
              <span className="text-xs font-medium text-stone-700 dark:text-stone-300">
                Seller Email Address
              </span>
              <div className="relative">
                <Mail className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="email"
                  required
                  value={sellerEmail}
                  onChange={(e) => setSellerEmail(e.target.value)}
                  placeholder="store@example.com"
                  className="w-full min-h-[40px] pl-9 pr-3 py-2 text-sm rounded-xl border border-stone-200 dark:border-white/10 bg-stone-50 dark:bg-[#1f2829] text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-[#0f766e]/40"
                />
              </div>
            </label>

            <label className="block space-y-1">
              <span className="text-xs font-medium text-stone-700 dark:text-stone-300">
                Password (min 6 characters)
              </span>
              <div className="relative">
                <Lock className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  minLength={6}
                  value={sellerPassword}
                  onChange={(e) => setSellerPassword(e.target.value)}
                  placeholder="Create password"
                  className="w-full min-h-[40px] pl-9 pr-10 py-2 text-sm rounded-xl border border-stone-200 dark:border-white/10 bg-stone-50 dark:bg-[#1f2829] text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-[#0f766e]/40"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-stone-400 hover:text-stone-700 dark:hover:text-stone-200"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </label>

            <button
              type="submit"
              disabled={isBusy}
              className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-[#0f766e] hover:bg-[#115e59] disabled:opacity-60 text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors"
            >
              {isBusy && <Loader2 className="w-4 h-4 animate-spin motion-reduce:animate-none" />}
              <span>
                {isBusy ? 'Opening Seller Storefront...' : 'Create Seller Account & Open Store'}
              </span>
            </button>
          </form>
        )}

        {/* Divider + Instant Google Auth */}
        <div className="relative flex items-center py-1">
          <div className="flex-grow border-t border-stone-200 dark:border-white/10" />
          <span className="shrink mx-3 text-[11px] font-medium uppercase tracking-wider text-stone-400 dark:text-stone-500">
            Instant Cloud Sync
          </span>
          <div className="flex-grow border-t border-stone-200 dark:border-white/10" />
        </div>

        <button
          type="button"
          disabled={isBusy}
          onClick={() =>
            void onSignInGoogle(
              accountRole,
              authTab === 'signup' && accountRole === 'seller' && sellerShopName.trim()
                ? {
                    ownerName: sellerOwnerName.trim() || 'Partner Merchant',
                    shopName: sellerShopName.trim(),
                    category: sellerCategory,
                    zone: sellerZone,
                    phone: sellerPhone.trim() || '+92 300 0000000',
                  }
                : undefined
            )
          }
          className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-[#0E766E] hover:bg-[#095c55] disabled:opacity-60 text-white text-sm font-semibold flex items-center justify-center gap-2 shadow-[0_6px_18px_rgba(14,118,110,0.28)] transition-colors"
        >
          {isBusy ? (
            <Loader2 className="w-4 h-4 animate-spin motion-reduce:animate-none" />
          ) : (
            <LogIn className="w-4 h-4" />
          )}
          <span>
            Continue with Google ({accountRole === 'seller' ? 'Seller Account' : 'Buyer Account'})
          </span>
        </button>
      </div>
    </div>
  );
};
