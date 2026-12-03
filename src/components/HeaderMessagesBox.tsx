import React, { useEffect, useMemo, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  CheckCircle2,
  Loader2,
  MessageSquare,
  Phone,
  PhoneCall,
  Send,
  ShieldCheck,
  Store,
  Truck,
  X,
} from 'lucide-react';
import { subscribeOrderMessages } from '../firebase';
import { Order, RequestChatMessage } from '../types/dropr';

interface HeaderMessagesBoxProps {
  brandName: string;
  orders: Order[];
  authUser: User | null;
  onSendMessage: (
    order: Order,
    target: 'merchant' | 'rider' | 'support',
    text: string
  ) => Promise<void> | void;
  onOpenOrder?: (orderId: string) => void;
}

const QUICK_REPLIES = [
  'I am at the main gate',
  'Please call on arrival',
  'Share updated ETA',
  'Keep items sealed',
];

export const HeaderMessagesBox: React.FC<HeaderMessagesBoxProps> = ({
  brandName,
  orders,
  authUser,
  onSendMessage,
  onOpenOrder,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [selectedOrderId, setSelectedOrderId] = useState<string>('');
  const [channel, setChannel] = useState<'rider' | 'merchant' | 'support'>('rider');
  const [draft, setDraft] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [syncedMessages, setSyncedMessages] = useState<RequestChatMessage[]>([]);
  const [callOverlay, setCallOverlay] = useState<'rider' | 'shop' | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);

  const threadOrders = useMemo(() => {
    const active = orders.filter((o) => o.status !== 'delivered' && o.status !== 'cancelled');
    const recent = orders.filter((o) => o.status === 'delivered' || o.status === 'cancelled');
    return [...active, ...recent].slice(0, 8);
  }, [orders]);

  const selectedOrder = useMemo(
    () => threadOrders.find((o) => o.id === selectedOrderId) || threadOrders[0] || null,
    [threadOrders, selectedOrderId]
  );

  useEffect(() => {
    if (!selectedOrder) return;
    if (selectedOrder.riderName) {
      setChannel('rider');
    } else if (selectedOrder.shopId || selectedOrder.type === 'anything_request') {
      setChannel('merchant');
    } else {
      setChannel('support');
    }
    setCallOverlay(null);
  }, [selectedOrder?.id, selectedOrder?.riderName, selectedOrder?.shopId, selectedOrder?.type]);

  useEffect(() => {
    if (!isOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [isOpen]);

  const canUseSyncedChat = Boolean(
    isOpen &&
      selectedOrder?.isSynced &&
      authUser &&
      (selectedOrder.customerUid === authUser.uid || selectedOrder.riderUid === authUser.uid)
  );

  useEffect(() => {
    if (!canUseSyncedChat || !selectedOrder || !authUser) {
      setSyncedMessages([]);
      return;
    }
    const unsub = subscribeOrderMessages(selectedOrder, authUser.uid, (msgs) => {
      setSyncedMessages(msgs);
    });
    return () => unsub();
  }, [canUseSyncedChat, selectedOrder?.id, selectedOrder?.customerUid, selectedOrder?.riderUid, authUser?.uid]);

  const activeMessages = useMemo(() => {
    if (!selectedOrder) return [];
    if (canUseSyncedChat && channel === 'rider') {
      return syncedMessages;
    }
    return selectedOrder.chatMessages || [];
  }, [selectedOrder, canUseSyncedChat, channel, syncedMessages]);

  const activeChatsCount = useMemo(() => {
    return threadOrders.filter(
      (o) =>
        (o.status !== 'delivered' && o.status !== 'cancelled') ||
        (o.chatMessages && o.chatMessages.length > 0)
    ).length;
  }, [threadOrders]);

  const handleSend = async (textOverride?: string) => {
    if (!selectedOrder || isSending) return;
    const text = (textOverride ?? draft).trim();
    if (!text) return;
    setIsSending(true);
    try {
      await onSendMessage(selectedOrder, channel, text);
      if (!textOverride) setDraft('');
    } finally {
      setIsSending(false);
    }
  };

  const riderPhone = selectedOrder?.riderPhone || '+92 321 9841203';
  const shopPhone = '+92 21 3586 0000';

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setIsOpen((v) => !v)}
        aria-label="Messages and calls"
        title="Messages"
        aria-expanded={isOpen}
        className={`relative inline-flex items-center justify-center w-9 h-9 rounded-xl border transition-colors shrink-0 ${
          isOpen
            ? 'bg-[#0f766e] text-white border-[#0f766e]'
            : 'bg-stone-100 dark:bg-[#1f2829] hover:bg-stone-200 dark:hover:bg-[#2a3738] text-stone-800 dark:text-stone-100 border-stone-200 dark:border-[#2a3738]'
        }`}
      >
        <MessageSquare className="w-4 h-4 shrink-0" />
        {activeChatsCount > 0 && (
          <span
            className={`absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 rounded-full text-[10px] font-mono font-bold flex items-center justify-center tabular-nums ${
              isOpen
                ? 'bg-amber-400 text-stone-950'
                : 'bg-[#0f766e] text-white'
            }`}
          >
            {activeChatsCount}
          </span>
        )}
      </button>

      {isOpen && (
        <div className="fixed sm:absolute left-2 right-2 sm:left-auto sm:right-0 top-14 sm:top-11 z-50 sm:w-[440px] max-w-[calc(100vw-1rem)] bg-white dark:bg-[#191f20] border border-stone-200 dark:border-[#2a3738] rounded-2xl shadow-2xl overflow-hidden animate-slide-up">
          {/* Header Bar */}
          <div className="px-3.5 py-2.5 border-b border-stone-200 dark:border-[#2a3738] bg-stone-50 dark:bg-[#111718] flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <MessageSquare className="w-4 h-4 text-[#0f766e] dark:text-[#5eead4] shrink-0" />
              <div className="min-w-0">
                <h2 className="text-xs font-semibold text-stone-900 dark:text-stone-100 truncate">
                  {brandName} Messages &amp; Calls
                </h2>
                <p className="text-[11px] text-stone-500 dark:text-stone-400 truncate">
                  Direct Rider, Shop &amp; Support communication
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setIsOpen(false)}
              aria-label="Close messages"
              className="p-1.5 rounded-lg text-stone-500 dark:text-stone-400 hover:bg-stone-200/70 dark:hover:bg-[#1f2829]"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {threadOrders.length === 0 ? (
            <div className="p-6 text-center text-xs text-stone-500 dark:text-stone-400">
              Place an order or post a Flex request to chat with riders and shops here.
            </div>
          ) : (
            <>
              {/* Horizontal Order Thread Selector */}
              <div className="px-3 py-2 border-b border-stone-200 dark:border-[#2a3738] flex items-center gap-1.5 overflow-x-auto bg-white dark:bg-[#191f20]">
                {threadOrders.map((ord) => {
                  const active = selectedOrder?.id === ord.id;
                  return (
                    <button
                      key={ord.id}
                      type="button"
                      onClick={() => setSelectedOrderId(ord.id)}
                      className={`px-2.5 py-1.5 rounded-xl border text-left transition-colors shrink-0 ${
                        active
                          ? 'border-[#0f766e] bg-[#e6f7f4] dark:bg-[#1f2829]'
                          : 'border-stone-200 dark:border-[#2a3738] bg-stone-50 dark:bg-[#111718] hover:border-stone-300'
                      }`}
                    >
                      <div className="flex items-center gap-1.5 text-[11px]">
                        <span className="font-mono font-semibold text-stone-900 dark:text-stone-100">
                          #{ord.id}
                        </span>
                        {ord.isSynced && (
                          <span className="text-[9px] font-semibold text-[#0f766e] dark:text-[#5eead4]">
                            Live
                          </span>
                        )}
                      </div>
                      <p className="text-[10px] text-stone-500 dark:text-stone-400 truncate max-w-[110px]">
                        {ord.riderName || ord.shopName || ord.productName || 'Order Chat'}
                      </p>
                    </button>
                  );
                })}
              </div>

              {selectedOrder && (
                <div className="p-3 space-y-2.5">
                  {/* Active Contact Card + One-Tap Call Actions */}
                  <div className="p-2.5 rounded-xl bg-stone-50 dark:bg-[#111718] border border-stone-200 dark:border-[#2a3738] flex flex-wrap items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-stone-900 dark:text-stone-100 truncate">
                        {selectedOrder.riderName
                          ? `${selectedOrder.riderName} · ${selectedOrder.riderVehicle || 'Rider'}`
                          : selectedOrder.shopName || `${brandName} Concierge`}
                      </p>
                      <p className="text-[11px] text-stone-500 dark:text-stone-400 truncate">
                        Order #{selectedOrder.id} · OTP {selectedOrder.deliveryOtp}
                      </p>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      {selectedOrder.riderName && (
                        <button
                          type="button"
                          onClick={() =>
                            setCallOverlay((prev) => (prev === 'rider' ? null : 'rider'))
                          }
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-semibold text-white bg-[#0f766e] hover:bg-[#115e59] rounded-lg whitespace-nowrap"
                        >
                          <Phone className="w-3 h-3" />
                          <span>Call Rider</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() =>
                          setCallOverlay((prev) => (prev === 'shop' ? null : 'shop'))
                        }
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-medium text-stone-800 dark:text-stone-200 bg-white dark:bg-[#191f20] border border-stone-200 dark:border-[#2a3738] hover:border-[#0f766e] rounded-lg whitespace-nowrap"
                      >
                        <PhoneCall className="w-3 h-3 text-[#0f766e] dark:text-[#5eead4]" />
                        <span>{selectedOrder.shopName ? 'Call Shop' : 'Helpline'}</span>
                      </button>
                    </div>
                  </div>

                  {/* Interactive Call Sheet */}
                  {callOverlay && (
                    <div className="p-2.5 rounded-xl bg-[#e6f7f4] dark:bg-[#1f2829] border border-[#b5e9df] dark:border-[#2a3738] flex items-center justify-between gap-2 text-xs">
                      <div className="min-w-0">
                        <p className="font-semibold text-stone-900 dark:text-stone-100">
                          {callOverlay === 'rider'
                            ? `Call ${selectedOrder.riderName || 'Rider'}`
                            : `Call ${selectedOrder.shopName || `${brandName} Support`}`}
                        </p>
                        <p className="font-mono text-[11px] text-stone-600 dark:text-stone-300">
                          {callOverlay === 'rider' ? riderPhone : shopPhone}
                        </p>
                      </div>
                      <a
                        href={`tel:${(callOverlay === 'rider' ? riderPhone : shopPhone).replace(/\s+/g, '')}`}
                        className="inline-flex items-center gap-1 px-3 py-1.5 text-[11px] font-semibold text-white bg-[#0f766e] hover:bg-[#115e59] rounded-lg whitespace-nowrap shrink-0"
                      >
                        <Phone className="w-3 h-3" />
                        <span>Dial Now</span>
                      </a>
                    </div>
                  )}

                  {/* Channel Switcher */}
                  <div className="flex items-center justify-between gap-2">
                    <div className="inline-flex gap-1 bg-stone-50 dark:bg-[#111718] p-1 rounded-xl border border-stone-200 dark:border-[#2a3738] text-[11px]">
                      <button
                        type="button"
                        onClick={() => setChannel('rider')}
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg font-semibold whitespace-nowrap ${
                          channel === 'rider'
                            ? 'bg-[#0f766e] text-white'
                            : 'text-stone-600 dark:text-stone-300'
                        }`}
                      >
                        <Truck className="w-3 h-3" />
                        <span>Rider</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setChannel('merchant')}
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg font-semibold whitespace-nowrap ${
                          channel === 'merchant'
                            ? 'bg-[#0f766e] text-white'
                            : 'text-stone-600 dark:text-stone-300'
                        }`}
                      >
                        <Store className="w-3 h-3" />
                        <span>Shop</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setChannel('support')}
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg font-semibold whitespace-nowrap ${
                          channel === 'support'
                            ? 'bg-[#0f766e] text-white'
                            : 'text-stone-600 dark:text-stone-300'
                        }`}
                      >
                        <ShieldCheck className="w-3 h-3" />
                        <span>Support</span>
                      </button>
                    </div>

                    {onOpenOrder && (
                      <button
                        type="button"
                        onClick={() => {
                          onOpenOrder(selectedOrder.id);
                          setIsOpen(false);
                        }}
                        className="text-[11px] font-semibold text-[#0f766e] dark:text-[#5eead4] hover:underline whitespace-nowrap"
                      >
                        Track Order
                      </button>
                    )}
                  </div>

                  {/* Live Sync Indicator */}
                  {canUseSyncedChat && channel === 'rider' && (
                    <div className="flex items-center gap-1.5 text-[10px] text-[#0f766e] dark:text-[#5eead4]">
                      <CheckCircle2 className="w-3 h-3 shrink-0" />
                      <span>Real-time cloud chat active between Customer &amp; Rider</span>
                    </div>
                  )}

                  {/* Messages Feed */}
                  <div className="h-44 overflow-y-auto space-y-2 p-2.5 rounded-xl bg-stone-50 dark:bg-[#111718] border border-stone-200 dark:border-[#2a3738]">
                    {activeMessages.length === 0 ? (
                      <div className="h-full flex items-center justify-center text-center text-[11px] text-stone-500 dark:text-stone-400 px-4">
                        No messages on this thread yet. Send a quick note or tap a shortcut below.
                      </div>
                    ) : (
                      activeMessages.map((msg) => {
                        const isMine =
                          authUser && msg.senderUid
                            ? msg.senderUid === authUser.uid
                            : msg.sender === 'customer';
                        return (
                          <div
                            key={msg.id}
                            className={`p-2 rounded-xl text-xs max-w-[85%] ${
                              isMine
                                ? 'bg-[#0f766e] text-white ml-auto'
                                : 'bg-white dark:bg-[#191f20] border border-stone-200 dark:border-[#2a3738] text-stone-900 dark:text-stone-100 mr-auto'
                            }`}
                          >
                            {!isMine && (
                              <p className="text-[10px] font-semibold opacity-80 mb-0.5 capitalize">
                                {msg.senderName || msg.sender}
                              </p>
                            )}
                            <p className="leading-snug">{msg.text}</p>
                            <span className="text-[10px] opacity-75 block mt-0.5">{msg.time}</span>
                          </div>
                        );
                      })
                    )}
                  </div>

                  {/* Quick Replies */}
                  <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
                    {QUICK_REPLIES.map((qr) => (
                      <button
                        key={qr}
                        type="button"
                        disabled={isSending}
                        onClick={() => void handleSend(qr)}
                        className="px-2 py-1 text-[11px] bg-stone-50 dark:bg-[#1f2829] hover:bg-[#e6f7f4] dark:hover:bg-[#2a3738] border border-stone-200 dark:border-[#2a3738] rounded-lg text-stone-700 dark:text-stone-300 whitespace-nowrap shrink-0"
                      >
                        {qr}
                      </button>
                    ))}
                  </div>

                  {/* Input Bar */}
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      void handleSend();
                    }}
                    className="flex items-center gap-2"
                  >
                    <input
                      type="text"
                      value={draft}
                      onChange={(e) => setDraft(e.target.value)}
                      placeholder={`Message ${channel === 'merchant' ? 'shop' : channel}...`}
                      className="flex-1 px-3 py-2 text-xs bg-stone-50 dark:bg-[#111718] border border-stone-200 dark:border-[#2a3738] rounded-xl text-stone-900 dark:text-stone-100 placeholder:text-stone-400 focus:bg-white dark:focus:bg-[#191f20] focus:outline-none focus:border-[#0f766e]"
                    />
                    <button
                      type="submit"
                      disabled={isSending || !draft.trim()}
                      aria-label="Send message"
                      className="inline-flex items-center justify-center gap-1 px-3.5 py-2 text-xs font-semibold text-white bg-[#0f766e] hover:bg-[#115e59] disabled:opacity-50 rounded-xl whitespace-nowrap"
                    >
                      {isSending ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin motion-reduce:animate-none" />
                      ) : (
                        <Send className="w-3.5 h-3.5" />
                      )}
                      <span>Send</span>
                    </button>
                  </form>
                </div>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
};
