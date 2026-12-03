import React, { useMemo, useState } from 'react';
import {
  X,
  ArrowDownLeft,
  ArrowUpRight,
  Plus,
  Loader2,
  Building2,
  Smartphone,
  CreditCard,
  CheckCircle2,
  AlertCircle,
  Send,
  Clock3,
} from 'lucide-react';
import { SavedPaymentMethod, WalletActionResult, WalletTransaction } from '../types/dropr';

interface WalletModalProps {
  isOpen: boolean;
  onClose: () => void;
  balancePkr: number;
  withdrawablePkr?: number;
  transactions: WalletTransaction[];
  paymentMethods?: SavedPaymentMethod[];
  onTopUp: (
    amountPkr: number,
    methodLabel?: string,
    referenceNote?: string
  ) => Promise<WalletActionResult> | WalletActionResult | void;
  onWithdraw?: (
    amountPkr: number,
    destination: string
  ) => Promise<WalletActionResult> | WalletActionResult | void;
  onOpenFullWallet?: () => void;
  isCloudSynced?: boolean;
  onConnectCloudSync?: () => void;
}

const DEPOSIT_CHANNELS = [
  { id: 'jazzcash', label: 'JazzCash Mobile', sub: 'Instant · Zero fee', icon: Smartphone },
  { id: 'easypaisa', label: 'Easypaisa Mobile', sub: 'Instant · Zero fee', icon: Smartphone },
  { id: 'raast', label: 'Bank / Raast IBAN', sub: '1Link IBFT · Instant', icon: Building2 },
  { id: 'card', label: 'Visa / MasterCard', sub: '3DS Secured', icon: CreditCard },
] as const;

export const WalletModal: React.FC<WalletModalProps> = ({
  isOpen,
  onClose,
  balancePkr,
  withdrawablePkr,
  transactions,
  paymentMethods = [],
  onTopUp,
  onWithdraw,
  onOpenFullWallet,
  isCloudSynced = false,
  onConnectCloudSync,
}) => {
  const savedWithdrawOptions = useMemo(() => {
    const saved = paymentMethods
      .filter((pm) => pm.type === 'jazzcash' || pm.type === 'easypaisa' || pm.type === 'bank_transfer')
      .map((pm) => `${pm.label} · ${pm.maskedDetail}`);
    const defaults =
      saved.length > 0
        ? saved
        : ['JazzCash · +92 300 1234567', 'Meezan Raast IBAN · 9104'];
    return [...defaults, 'Custom IBAN / Mobile Wallet'];
  }, [paymentMethods]);

  const [modalTab, setModalTab] = useState<'deposit' | 'withdraw' | 'activity'>('deposit');
  const [depositChannel, setDepositChannel] = useState<(typeof DEPOSIT_CHANNELS)[number]['id']>('jazzcash');
  const [depositAmt, setDepositAmt] = useState('1000');
  const [depositAccountRef, setDepositAccountRef] = useState('');
  const [withdrawAmt, setWithdrawAmt] = useState('500');
  const [withdrawDest, setWithdrawDest] = useState(
    () => savedWithdrawOptions[0] || 'JazzCash · +92 300 1234567'
  );
  const [customWithdrawDest, setCustomWithdrawDest] = useState('');
  const [isBusy, setIsBusy] = useState(false);
  const [statusBanner, setStatusBanner] = useState<{
    tone: 'success' | 'error';
    text: string;
  } | null>(null);

  if (!isOpen) return null;

  const maxWithdrawable = withdrawablePkr ?? balancePkr;
  const resolvedDropdownDest = savedWithdrawOptions.includes(withdrawDest)
    ? withdrawDest
    : savedWithdrawOptions[0];

  const handleDeposit = async (rawAmount: number) => {
    if (isBusy) return;
    const amount = Math.round(rawAmount);
    if (!Number.isFinite(amount) || amount < 100 || amount > 250000) {
      setStatusBanner({
        tone: 'error',
        text: 'Enter a valid deposit amount between PKR 100 and PKR 250,000.',
      });
      return;
    }

    setIsBusy(true);
    setStatusBanner(null);
    const channelMeta =
      DEPOSIT_CHANNELS.find((c) => c.id === depositChannel) || DEPOSIT_CHANNELS[0];
    try {
      const res = await onTopUp(amount, channelMeta.label, depositAccountRef.trim() || undefined);
      if (res && !res.ok) {
        setStatusBanner({
          tone: 'error',
          text: res.error || 'Could not process deposit. Please try again.',
        });
        return;
      }
      setStatusBanner({
        tone: 'success',
        text: `Deposited PKR ${amount.toLocaleString()} via ${channelMeta.label}${
          res?.referenceId ? ` (Ref: ${res.referenceId})` : ''
        }. Balance updated in real time.`,
      });
      setDepositAccountRef('');
    } catch (err) {
      setStatusBanner({
        tone: 'error',
        text: err instanceof Error ? err.message : 'Deposit failed. Please check your connection.',
      });
    } finally {
      setIsBusy(false);
    }
  };

  const handleWithdrawSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!onWithdraw || isBusy) return;
    const val = Math.round(Number(withdrawAmt) || 0);
    if (val < 100 || val > maxWithdrawable) {
      setStatusBanner({
        tone: 'error',
        text: `Enter an amount between PKR 100 and PKR ${maxWithdrawable.toLocaleString()}.`,
      });
      return;
    }
    const finalDest =
      resolvedDropdownDest === 'Custom IBAN / Mobile Wallet'
        ? customWithdrawDest.trim()
        : resolvedDropdownDest;

    if (!finalDest || finalDest.length < 3) {
      setStatusBanner({
        tone: 'error',
        text: 'Please enter a valid JazzCash / Easypaisa number or Bank IBAN.',
      });
      return;
    }

    setIsBusy(true);
    setStatusBanner(null);
    try {
      const res = await onWithdraw(val, finalDest);
      if (res && !res.ok) {
        setStatusBanner({
          tone: 'error',
          text: res.error || 'Could not process withdrawal.',
        });
        return;
      }
      setStatusBanner({
        tone: 'success',
        text: `Withdrawal of PKR ${val.toLocaleString()} initiated to ${finalDest}${
          res?.referenceId ? ` (Ref: ${res.referenceId})` : ''
        }.`,
      });
      setCustomWithdrawDest('');
    } catch (err) {
      setStatusBanner({
        tone: 'error',
        text: err instanceof Error ? err.message : 'Withdrawal failed. Please try again.',
      });
    } finally {
      setIsBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-stone-950/55 backdrop-blur-[2px] animate-fade-in"
      role="dialog"
      aria-modal="true"
      aria-label="NearFix Wallet"
    >
      <div className="w-full max-w-lg bg-white dark:bg-[#191f20] border border-stone-200 dark:border-[#2a3738] rounded-2xl shadow-2xl overflow-hidden max-h-[90vh] flex flex-col">
        <div className="flex items-center justify-between px-4 py-3 border-b border-stone-200 dark:border-[#2a3738]">
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-lg font-bold text-stone-900 dark:text-stone-100">
                NearFix Wallet &amp; Payouts
              </h2>
              <span
                className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                  isCloudSynced
                    ? 'bg-[#e6f7f4] dark:bg-[#182c2a] text-[#0f766e] dark:text-[#5eead4]'
                    : 'bg-stone-100 dark:bg-[#1f2829] text-stone-600 dark:text-stone-300'
                }`}
              >
                <span className="w-1.5 h-1.5 rounded-full bg-[#0d9488] animate-pulse" />
                <span>{isCloudSynced ? 'Real-Time Cloud Synced' : 'Live Instant Mode'}</span>
              </span>
            </div>
            <p className="text-xs text-stone-500 dark:text-stone-400">
              Deposit funds, withdraw to JazzCash / Bank Raast, and track live receipts
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close wallet"
            className="p-2 text-stone-500 hover:text-stone-900 dark:text-stone-400 dark:hover:text-stone-100 rounded-xl hover:bg-stone-100 dark:hover:bg-[#1f2829] shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-4 space-y-3.5 overflow-y-auto flex-1">
          {!isCloudSynced && onConnectCloudSync && (
            <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-stone-50 dark:bg-[#111718] border border-stone-200 dark:border-[#2a3738] text-[11px]">
              <span className="text-stone-600 dark:text-stone-300">
                Sign in with Google to sync wallet deposits &amp; withdrawals across devices.
              </span>
              <button
                type="button"
                onClick={onConnectCloudSync}
                className="px-2.5 py-1 rounded-lg bg-[#0f766e] hover:bg-[#115e59] text-white font-semibold shrink-0"
              >
                Sync Account
              </button>
            </div>
          )}

          {/* Balance Hero */}
          <div className="bg-gradient-to-br from-[#074742] via-[#0b615a] to-[#0E766E] text-white rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3 border border-teal-400/25 shadow-sm">
            <div>
              <p className="text-xs text-teal-100">Total Wallet Balance</p>
              <p className="text-2xl font-bold font-mono tabular-nums mt-0.5">
                PKR {balancePkr.toLocaleString()}
              </p>
              <p className="text-[11px] text-[#99f6e4] font-mono tabular-nums mt-1">
                Withdrawable: PKR {maxWithdrawable.toLocaleString()}
              </p>
            </div>
            <div className="flex items-center gap-1 p-1 bg-white/10 rounded-xl text-xs border border-white/15">
              {(
                [
                  { id: 'deposit', label: 'Deposit' },
                  { id: 'withdraw', label: 'Withdraw' },
                  { id: 'activity', label: 'History' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    setModalTab(tab.id);
                    setStatusBanner(null);
                  }}
                  className={`px-3 py-1.5 rounded-lg font-semibold transition-colors whitespace-nowrap ${
                    modalTab === tab.id
                      ? 'bg-[#0f766e] text-white'
                      : 'text-stone-300 hover:text-white'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {statusBanner && (
            <div
              className={`flex items-center gap-2 p-3 rounded-xl border text-xs ${
                statusBanner.tone === 'error'
                  ? 'bg-red-50 dark:bg-red-950/30 border-red-200 dark:border-red-900/60 text-red-800 dark:text-red-300'
                  : 'bg-[#e6f7f4] dark:bg-[#1f2829] border-[#b5e9df] dark:border-[#2a3738] text-stone-900 dark:text-stone-100'
              }`}
            >
              {statusBanner.tone === 'error' ? (
                <AlertCircle className="w-4 h-4 text-red-600 dark:text-red-400 shrink-0" />
              ) : (
                <CheckCircle2 className="w-4 h-4 text-[#0f766e] dark:text-[#5eead4] shrink-0" />
              )}
              <span>{statusBanner.text}</span>
            </div>
          )}

          {modalTab === 'deposit' && (
            <div className="space-y-3">
              <div>
                <p className="text-xs font-semibold text-stone-700 dark:text-stone-300 mb-1.5">
                  Select Deposit Channel
                </p>
                <div className="grid grid-cols-2 gap-2">
                  {DEPOSIT_CHANNELS.map((ch) => {
                    const Icon = ch.icon;
                    const active = depositChannel === ch.id;
                    return (
                      <button
                        key={ch.id}
                        type="button"
                        onClick={() => setDepositChannel(ch.id)}
                        className={`p-2.5 rounded-xl border text-left transition-colors ${
                          active
                            ? 'border-[#0f766e] bg-[#e6f7f4] dark:bg-[#1f2829] text-stone-900 dark:text-stone-100'
                            : 'border-stone-200 dark:border-[#2a3738] bg-stone-50 dark:bg-[#111718] text-stone-700 dark:text-stone-300'
                        }`}
                      >
                        <div className="flex items-center gap-1.5 text-xs font-semibold">
                          <Icon className="w-3.5 h-3.5 text-[#0f766e] dark:text-[#5eead4] shrink-0" />
                          <span className="truncate">{ch.label}</span>
                        </div>
                        <p className="text-[11px] text-stone-500 dark:text-stone-400 mt-0.5">
                          {ch.sub}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-2">
                <p className="text-xs font-semibold text-stone-700 dark:text-stone-300">
                  Quick Amount (PKR)
                </p>
                <div className="grid grid-cols-4 gap-2">
                  {[500, 1000, 2500, 5000].map((amt) => (
                    <button
                      key={amt}
                      type="button"
                      onClick={() => setDepositAmt(String(amt))}
                      className={`py-2 text-xs font-mono font-semibold rounded-xl border transition-colors ${
                        depositAmt === String(amt)
                          ? 'border-[#0f766e] bg-[#0f766e] text-white'
                          : 'border-stone-200 dark:border-[#2a3738] bg-stone-50 dark:bg-[#111718] text-stone-800 dark:text-stone-200 hover:border-[#0f766e]'
                      }`}
                    >
                      {amt.toLocaleString()}
                    </button>
                  ))}
                </div>
              </div>

              <form
                noValidate
                onSubmit={(e) => {
                  e.preventDefault();
                  void handleDeposit(Number(depositAmt) || 0);
                }}
                className="space-y-2.5"
              >
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <input
                    type="number"
                    min={100}
                    max={250000}
                    step={50}
                    required
                    value={depositAmt}
                    onChange={(e) => setDepositAmt(e.target.value)}
                    placeholder="Amount (PKR)"
                    aria-label="Deposit amount in PKR"
                    className="px-3 py-2 text-xs font-mono bg-stone-50 dark:bg-[#111718] border border-stone-200 dark:border-[#2a3738] rounded-xl dark:text-stone-100"
                  />
                  <input
                    type="text"
                    value={depositAccountRef}
                    onChange={(e) => setDepositAccountRef(e.target.value)}
                    placeholder="Account / Mobile or Ref (optional)"
                    aria-label="Deposit account or reference"
                    className="px-3 py-2 text-xs bg-stone-50 dark:bg-[#111718] border border-stone-200 dark:border-[#2a3738] rounded-xl dark:text-stone-100"
                  />
                </div>
                <button
                  type="submit"
                  disabled={isBusy}
                  className="w-full inline-flex items-center justify-center gap-1.5 py-2.5 px-4 text-xs font-semibold text-white bg-[#0f766e] hover:bg-[#115e59] disabled:opacity-60 rounded-xl transition-colors"
                >
                  {isBusy ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin motion-reduce:animate-none" />
                  ) : (
                    <Plus className="w-3.5 h-3.5" />
                  )}
                  <span>
                    {isBusy
                      ? 'Processing Deposit...'
                      : `Deposit PKR ${(Number(depositAmt) || 0).toLocaleString()} Now`}
                  </span>
                </button>
              </form>
            </div>
          )}

          {modalTab === 'withdraw' && (
            <form noValidate onSubmit={(e) => void handleWithdrawSubmit(e)} className="space-y-3 text-xs">
              <div className="space-y-1.5">
                <label className="font-semibold text-stone-700 dark:text-stone-300 block">
                  Payout Destination
                </label>
                <select
                  value={resolvedDropdownDest}
                  onChange={(e) => setWithdrawDest(e.target.value)}
                  aria-label="Withdrawal payout destination"
                  className="w-full px-3 py-2 bg-stone-50 dark:bg-[#111718] border border-stone-200 dark:border-[#2a3738] rounded-xl text-stone-900 dark:text-stone-100"
                >
                  {savedWithdrawOptions.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
                {resolvedDropdownDest === 'Custom IBAN / Mobile Wallet' && (
                  <input
                    type="text"
                    required
                    value={customWithdrawDest}
                    onChange={(e) => setCustomWithdrawDest(e.target.value)}
                    placeholder="Enter JazzCash / Easypaisa # or Bank IBAN"
                    aria-label="Custom withdrawal IBAN or mobile wallet"
                    className="w-full px-3 py-2 bg-stone-50 dark:bg-[#111718] border border-stone-200 dark:border-[#2a3738] rounded-xl text-stone-900 dark:text-stone-100"
                  />
                )}
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="font-semibold text-stone-700 dark:text-stone-300">
                    Withdraw Amount (PKR)
                  </label>
                  <div className="flex items-center gap-1.5">
                    {[0.25, 0.5, 1].map((ratio) => (
                      <button
                        key={ratio}
                        type="button"
                        onClick={() =>
                          setWithdrawAmt(String(Math.max(0, Math.floor(maxWithdrawable * ratio))))
                        }
                        className="px-2 py-0.5 text-[11px] font-semibold rounded-md bg-stone-100 dark:bg-[#1f2829] text-stone-700 dark:text-stone-300 hover:text-[#0f766e] dark:hover:text-[#5eead4]"
                      >
                        {ratio === 1 ? 'Max' : `${ratio * 100}%`}
                      </button>
                    ))}
                  </div>
                </div>
                <input
                  type="number"
                  min={100}
                  max={maxWithdrawable}
                  value={withdrawAmt}
                  onChange={(e) => setWithdrawAmt(e.target.value)}
                  aria-label="Withdrawal amount in PKR"
                  className="w-full px-3 py-2 font-mono bg-stone-50 dark:bg-[#111718] border border-stone-200 dark:border-[#2a3738] rounded-xl text-stone-900 dark:text-stone-100"
                />
                <p className="text-[11px] text-stone-500 dark:text-stone-400">
                  Transfer Fee: <strong className="text-[#0f766e] dark:text-[#5eead4]">PKR 0</strong> · Instant Raast / Mobile Settlement
                </p>
              </div>

              <button
                type="submit"
                disabled={isBusy || maxWithdrawable < 100 || !onWithdraw}
                className="w-full inline-flex items-center justify-center gap-1.5 py-2.5 px-4 font-semibold text-white bg-[#0E766E] hover:bg-[#095c55] disabled:opacity-50 rounded-xl transition-colors"
              >
                {isBusy ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin motion-reduce:animate-none" />
                ) : (
                  <Send className="w-3.5 h-3.5" />
                )}
                <span>
                  {isBusy
                    ? 'Sending Withdrawal...'
                    : `Withdraw PKR ${(Number(withdrawAmt) || 0).toLocaleString()}`}
                </span>
              </button>
            </form>
          )}

          {modalTab === 'activity' && (
            <div>
              <h3 className="text-xs font-semibold text-stone-500 dark:text-stone-400 mb-1.5">
                Recent Ledger Activity ({transactions.length})
              </h3>
              <div className="divide-y divide-stone-200 dark:divide-[#2a3738] max-h-64 overflow-y-auto">
                {transactions.map((txn) => (
                  <div key={txn.id} className="py-2.5 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-8 h-8 rounded-lg bg-stone-100 dark:bg-[#1f2829] flex items-center justify-center shrink-0">
                        {txn.type === 'credit' ? (
                          <ArrowDownLeft className="w-4 h-4 text-[#0f766e] dark:text-[#5eead4]" />
                        ) : (
                          <ArrowUpRight className="w-4 h-4 text-stone-600 dark:text-stone-400" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <p className="text-xs font-medium text-stone-900 dark:text-stone-100 truncate">
                            {txn.label}
                          </p>
                          {txn.status === 'processing' ? (
                            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full text-[10px] font-semibold bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300">
                              <Clock3 className="w-2.5 h-2.5 animate-spin motion-reduce:animate-none" />
                              Processing
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full text-[10px] font-semibold bg-[#e6f7f4] dark:bg-[#182c2a] text-[#0f766e] dark:text-[#5eead4]">
                              Completed
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-stone-500 dark:text-stone-400 truncate">
                          {txn.date}
                          {txn.method ? ` · ${txn.method}` : ''}
                          {txn.referenceId ? ` · ${txn.referenceId}` : ''}
                        </p>
                      </div>
                    </div>
                    <span
                      className={`text-xs font-mono tabular-nums font-semibold shrink-0 ${
                        txn.type === 'credit'
                          ? 'text-[#0f766e] dark:text-[#5eead4]'
                          : 'text-stone-900 dark:text-stone-100'
                      }`}
                    >
                      {txn.type === 'credit' ? '+' : '-'}PKR {txn.amountPkr.toLocaleString()}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {onOpenFullWallet && (
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenFullWallet();
              }}
              className="w-full py-2 text-xs font-semibold text-[#115e59] dark:text-[#5eead4] bg-[#e6f7f4] dark:bg-[#1f2829] border border-[#b5e9df] dark:border-[#2a3738] hover:border-[#0f766e] rounded-xl transition-colors"
            >
              Open Full Wallet, Cards &amp; Withdrawals in Settings
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
