import { useEffect, useRef, useState } from 'react';
import {
  ArrowLeftRight,
  BellRing,
  Check,
  Clock,
  Coins,
  Flame,
  Newspaper,
  Send,
  Store,
  X
} from 'lucide-react';
import type { RoomClientSnapshot, TradingMarketClientState } from '../../shared/types';
import { soundFX } from '../../utils/sound';
import { triggerHaptic } from '../../utils/haptics';
import { parseNormalizedNumber } from '../../utils/digits';
import { SecretRoleReveal } from '../SecretRoleReveal';

interface Props {
  room: RoomClientSnapshot;
  state: TradingMarketClientState;
  onReadyLeaks: () => void;
  onProposeTrade: (payload: {
    toId: string;
    offerCash: number;
    offerItems: Record<string, number>;
    requestCash: number;
    requestItems: Record<string, number>;
  }) => Promise<{ ok: boolean; error?: string }>;
  onRespondTrade: (offerId: string, accept: boolean) => Promise<{ ok: boolean; error?: string }>;
  onCancelTrade: (offerId: string) => void;
  onNextPhase: () => void;
}

export function TradingMarketGame({
  room,
  state,
  onReadyLeaks,
  onProposeTrade,
  onRespondTrade,
  onCancelTrade,
  onNextPhase
}: Props) {
  const isHost = room.hostId === room.myPlayerId;
  const otherTraders = room.players.filter((p) => p.id !== room.myPlayerId);
  const [targetId, setTargetId] = useState<string>(otherTraders[0]?.id ?? '');
  const [offerCashInput, setOfferCashInput] = useState<string>('');
  const [requestCashInput, setRequestCashInput] = useState<string>('');
  const [offerItems, setOfferItems] = useState<Record<string, number>>({});
  const [requestItems, setRequestItems] = useState<Record<string, number>>({});
  const [tradeMsg, setTradeMsg] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [now, setNow] = useState<number>(() => Date.now());
  const urgencyPlayedRef = useRef(false);

  useEffect(() => {
    if (!otherTraders.some((t) => t.id === targetId)) {
      setTargetId(otherTraders[0]?.id ?? '');
    }
  }, [otherTraders, targetId]);

  useEffect(() => {
    setSubmitting(false);
    setTradeMsg(null);
    urgencyPlayedRef.current = false;
    if (state.phase === 'leaks') {
      setOfferCashInput('');
      setRequestCashInput('');
      setOfferItems({});
      setRequestItems({});
    }
  }, [state.phase, room.currentRound]);

  useEffect(() => {
    if (state.phase !== 'trading') return;
    setNow(Date.now());
    const id = setInterval(() => {
      setNow(Date.now());
    }, 500);
    return () => clearInterval(id);
  }, [state.phase]);

  const secondsLeft =
    state.phase === 'trading' && room.phaseEndsAt
      ? Math.max(0, Math.ceil((room.phaseEndsAt - now) / 1000))
      : 999;
  const isFinalRush = state.phase === 'trading' && secondsLeft > 0 && secondsLeft <= 25;

  useEffect(() => {
    if (isFinalRush && !urgencyPlayedRef.current) {
      urgencyPlayedRef.current = true;
      soundFX.playAlert();
      triggerHaptic(45);
    }
  }, [isFinalRush]);

  const itemById = new Map(state.roundItems.map((i) => [i.id, i]));

  const adjustQty = (
    map: Record<string, number>,
    setMap: (next: Record<string, number>) => void,
    itemId: string,
    delta: number,
    maxAllowed: number
  ) => {
    const cur = map[itemId] ?? 0;
    const nextVal = Math.max(0, Math.min(maxAllowed, cur + delta));
    setMap({ ...map, [itemId]: nextVal });
  };

  const handleSendOffer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting || !targetId) return;
    setTradeMsg(null);
    const parsedOffer = parseNormalizedNumber(offerCashInput);
    const parsedRequest = parseNormalizedNumber(requestCashInput);
    const offerCash = Math.max(0, Math.min(state.myCash, Math.floor(parsedOffer ?? 0)));
    const requestCash = Math.max(0, Math.min(5000, Math.floor(parsedRequest ?? 0)));

    setSubmitting(true);
    const res = await onProposeTrade({
      toId: targetId,
      offerCash,
      offerItems,
      requestCash,
      requestItems
    });
    setSubmitting(false);
    if (!res.ok) {
      setTradeMsg(res.error || 'تعذر إرسال العرض');
      soundFX.playAlert();
    } else {
      soundFX.playSuccess();
      triggerHaptic(35);
      setOfferCashInput('');
      setRequestCashInput('');
      setOfferItems({});
      setRequestItems({});
      setTradeMsg('تم إرسال العرض للتاجر (صالح لمدة ٢٠ ثانية)!');
    }
  };

  if (state.phase === 'market_close' && state.roundResult) {
    return (
      <div className="animate-pop-in space-y-5 rounded-3xl border border-slate-800 bg-slate-900 p-6">
        <div className="text-center">
          <Store className="mx-auto mb-2 h-8 w-8 text-orange-400" />
          <h2 className="text-2xl font-extrabold text-white">إغلاق السوق والأسعار الحقيقية</h2>
        </div>

        <div className="grid gap-2.5 sm:grid-cols-3">
          {state.roundItems.map((item) => (
            <div key={item.id} className="rounded-2xl bg-slate-950 p-3.5 text-center">
              <span className="text-2xl">{item.emoji}</span>
              <p className="mt-1 text-sm font-bold text-white">{item.name}</p>
              <p className="mt-1 text-lg font-extrabold text-amber-400 tabular-nums">
                {state.roundResult!.finalPrices[item.id] ?? 0} ريال
              </p>
            </div>
          ))}
        </div>

        <div className="space-y-2">
          {state.roundResult.standings.map((st, idx) => (
            <div
              key={st.playerId}
              className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-slate-950 px-4 py-3"
            >
              <div className="flex items-center gap-2.5">
                <span className="font-extrabold text-slate-400 tabular-nums">#{idx + 1}</span>
                <span className="text-xl">{st.avatar}</span>
                <span className="font-extrabold text-white">{st.playerName}</span>
              </div>
              <div className="text-left text-xs tabular-nums sm:text-sm">
                <span className="text-slate-400">
                  كاش {st.cash} + سلع {st.inventoryValue} ={' '}
                </span>
                <strong className="text-amber-400">{st.totalWealth} ريال</strong>
                <span className="mr-2 font-extrabold text-emerald-400">
                  (+{st.pointsEarned} نقطة)
                </span>
              </div>
            </div>
          ))}
        </div>

        {isHost && (
          <button
            type="button"
            onClick={onNextPhase}
            className="flex min-h-[52px] w-full items-center justify-center rounded-2xl bg-amber-500 px-6 text-base font-extrabold text-slate-950 transition-colors hover:bg-amber-400"
          >
            {room.currentRound >= room.totalRounds
              ? 'عرض النتائج النهائية 🏆'
              : 'الجولة التالية ➡️'}
          </button>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Final-25s Rush Alert */}
      {isFinalRush && (
        <div
          role="alert"
          className="animate-pop-in flex items-center justify-center gap-2 rounded-2xl border-2 border-rose-400 bg-rose-500/20 px-4 py-3 text-sm font-extrabold text-rose-200 tabular-nums"
        >
          <Flame className="h-5 w-5 shrink-0 text-amber-400" />
          <span>حمّى اللحظة الأخيرة ⚡ تبقّى {secondsLeft} ثانية قبل إغلاق السوق!</span>
        </div>
      )}

      {/* Live Incoming Offer Alert Banner */}
      {state.phase === 'trading' && state.incomingOffers.length > 0 && (
        <div
          role="status"
          className="animate-pop-in flex items-center justify-center gap-2 rounded-2xl border border-amber-400 bg-amber-500/20 px-4 py-3 text-sm font-extrabold text-amber-200"
        >
          <BellRing className="h-4 w-4 shrink-0 text-amber-400" />
          <span>لديك {state.incomingOffers.length} عرض تجاري جديد بانتظار قرارك بالأسفل!</span>
        </div>
      )}

      {/* Live Market Ticker */}
      {state.phase === 'trading' && (
        <div className="rounded-2xl border border-slate-800 bg-slate-900 px-4 py-3">
          <div className="mb-1.5 flex items-center gap-1.5 text-xs font-extrabold text-orange-400">
            <Newspaper className="h-4 w-4" />
            <span>شريط أخبار السوق 📰</span>
          </div>
          {state.tradeFeed.length === 0 ? (
            <p className="text-xs text-slate-500">لم تُبرم أي صفقات علنية بعد — بادر بعرضك!</p>
          ) : (
            <ul className="max-h-24 space-y-1 overflow-y-auto text-xs font-bold text-slate-200">
              {state.tradeFeed.slice(0, 5).map((item) => (
                <li key={item.id} className="truncate">
                  {item.text}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {/* Secret Insider Leak + My Portfolio */}
      <div className="grid gap-4 lg:grid-cols-12">
        <div className="rounded-3xl border border-slate-800 bg-slate-900 p-5 lg:col-span-5">
          <SecretRoleReveal
            title="معلومة مسربة خاصة بك فقط"
            hideLabel="إخفاء التسريب 👁️"
            showLabel="إظهار التسريب 👁️"
          >
            <p className="text-base font-extrabold leading-relaxed text-white">
              {state.myLeak.text}
            </p>
          </SecretRoleReveal>

          <div className="mt-4 flex items-center justify-between border-t border-slate-800 pt-3">
            <span className="text-xs font-bold text-slate-400">رصيدك النقدي</span>
            <span className="flex items-center gap-1.5 text-xl font-extrabold text-emerald-400 tabular-nums">
              <Coins className="h-5 w-5" />
              {state.myCash} ريال
            </span>
          </div>
        </div>

        <div className="rounded-3xl border border-slate-800 bg-slate-900 p-5 lg:col-span-7">
          <h3 className="mb-3 text-sm font-extrabold text-slate-300">محفظتك من السلع</h3>
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
            {state.roundItems.map((item) => {
              const count = state.myInventory[item.id] ?? 0;
              return (
                <div
                  key={item.id}
                  className={`rounded-2xl border p-3 ${
                    count > 0 ? 'border-slate-700 bg-slate-950' : 'border-slate-800/50 bg-slate-950/40 opacity-60'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xl">{item.emoji}</span>
                    <span className="text-base font-extrabold text-amber-400 tabular-nums">
                      ×{count}
                    </span>
                  </div>
                  <p className="mt-1 truncate text-xs font-bold text-white">{item.name}</p>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {state.phase === 'leaks' && (() => {
        const ready = Boolean(room.players.find((p) => p.id === room.myPlayerId)?.hasSubmitted);
        return (
          <div className="space-y-4 rounded-3xl border border-slate-800 bg-slate-900 p-6 text-center">
            <p className="text-base font-bold text-slate-200">
              اقرأ تسريبك السري جيداً واحفظ الأسعار قبل افتتاح السوق المفتوح!
            </p>
            {ready ? (
              <div className="rounded-2xl border border-emerald-500/40 bg-emerald-500/15 p-3.5 text-xs font-extrabold text-emerald-300">
                تم تأكيد حفظ التسريب ✓ بانتظار بقية التجار...
              </div>
            ) : (
              <button
                type="button"
                onClick={() => {
                  soundFX.playSuccess();
                  triggerHaptic(30);
                  onReadyLeaks();
                }}
                className="flex min-h-[50px] w-full items-center justify-center rounded-2xl bg-orange-500 px-6 text-base font-extrabold text-slate-950 transition-colors hover:bg-orange-400"
              >
                حفظت التسريب 👍
              </button>
            )}
            {isHost && (
              <button
                type="button"
                onClick={onNextPhase}
                className="flex min-h-[46px] w-full items-center justify-center rounded-2xl border border-slate-700 bg-slate-950 px-5 text-sm font-extrabold text-slate-200 hover:border-orange-400"
              >
                افتتاح السوق 🚀
              </button>
            )}
          </div>
        );
      })()}

      {state.phase === 'trading' && (
        <div className="grid gap-5 lg:grid-cols-12">
          {/* Incoming / Outgoing Offers */}
          <div className="space-y-4 lg:col-span-5">
            <div className="rounded-3xl border border-slate-800 bg-slate-900 p-5">
              <h3 className="mb-3 text-base font-extrabold text-white">
                العروض الواردة ({state.incomingOffers.length})
              </h3>
              {state.incomingOffers.length === 0 ? (
                <p className="text-sm text-slate-500">لا توجد عروض واردة حالياً.</p>
              ) : (
                <div className="space-y-3">
                  {state.incomingOffers.map((offer) => {
                    const ttlSec = Math.max(0, Math.ceil((offer.expiresAt - now) / 1000));
                    return (
                      <div key={offer.id} className="animate-pop-in rounded-2xl border border-amber-500/40 bg-slate-950 p-4">
                        <div className="flex items-center justify-between gap-2">
                          <p className="text-sm font-extrabold text-amber-400">
                            عرض من {offer.fromName}
                          </p>
                          <span className="flex items-center gap-1 rounded-lg bg-slate-900 px-2 py-0.5 text-[11px] font-bold text-amber-300 tabular-nums">
                            <Clock className="h-3 w-3" />
                            {ttlSec}ث
                          </span>
                        </div>
                        <div className="mt-2 space-y-1 text-xs text-slate-200">
                          <p>
                            <strong className="text-emerald-400">يعرض عليك:</strong>{' '}
                            {offer.offerCash > 0 ? `${offer.offerCash} ريال` : ''}{' '}
                            {Object.entries(offer.offerItems)
                              .filter(([, q]) => q > 0)
                              .map(([id, q]) => `${itemById.get(id)?.name ?? id} (×${q})`)
                              .join('، ')}
                          </p>
                          <p>
                            <strong className="text-rose-400">يطلب منك:</strong>{' '}
                            {offer.requestCash > 0 ? `${offer.requestCash} ريال` : ''}{' '}
                            {Object.entries(offer.requestItems)
                              .filter(([, q]) => q > 0)
                              .map(([id, q]) => `${itemById.get(id)?.name ?? id} (×${q})`)
                              .join('، ')}
                          </p>
                        </div>
                        <div className="mt-3 grid grid-cols-2 gap-2">
                          <button
                            type="button"
                            disabled={submitting}
                            onClick={async () => {
                              if (submitting) return;
                              setSubmitting(true);
                              const res = await onRespondTrade(offer.id, true);
                              setSubmitting(false);
                              if (res.ok) {
                                soundFX.playSuccess();
                                triggerHaptic(35);
                              } else {
                                setTradeMsg(res.error || 'تعذر قبول العرض');
                                soundFX.playAlert();
                              }
                            }}
                            className="flex min-h-[44px] items-center justify-center gap-1 rounded-xl bg-emerald-500 text-xs font-extrabold text-slate-950 hover:bg-emerald-400 disabled:opacity-50"
                          >
                            <Check className="h-4 w-4" />
                            <span>قبول ✅</span>
                          </button>
                          <button
                            type="button"
                            disabled={submitting}
                            onClick={async () => {
                              if (submitting) return;
                              setSubmitting(true);
                              triggerHaptic(35);
                              await onRespondTrade(offer.id, false);
                              setSubmitting(false);
                            }}
                            className="flex min-h-[44px] items-center justify-center gap-1 rounded-xl bg-rose-500/20 text-xs font-extrabold text-rose-300 hover:bg-rose-500/30 disabled:opacity-50"
                          >
                            <X className="h-4 w-4" />
                            <span>رفض ❌</span>
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {state.outgoingOffers.length > 0 && (
                <div className="mt-4 border-t border-slate-800 pt-3">
                  <p className="mb-2 text-xs font-bold text-slate-400">عروضك المرسلة</p>
                  <div className="space-y-2">
                    {state.outgoingOffers.map((o) => {
                      const ttlSec = Math.max(0, Math.ceil((o.expiresAt - now) / 1000));
                      return (
                        <div
                          key={o.id}
                          className="flex items-center justify-between rounded-xl bg-slate-950 px-3 py-2 text-xs"
                        >
                          <span className="text-slate-300 tabular-nums">
                            بانتظار رد {o.toName} ({ttlSec}ث)
                          </span>
                          <button
                            type="button"
                            onClick={() => onCancelTrade(o.id)}
                            className="font-bold text-rose-400 hover:underline"
                          >
                            إلغاء
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Propose Trade Form */}
          <form
            onSubmit={handleSendOffer}
            className="space-y-4 rounded-3xl border border-slate-800 bg-slate-900 p-5 lg:col-span-7"
          >
            <div className="flex items-center gap-2">
              <ArrowLeftRight className="h-5 w-5 text-orange-400" />
              <h3 className="text-base font-extrabold text-white">تقديم عرض تجاري مباشر</h3>
            </div>

            <div>
              <label htmlFor="trader-select" className="mb-1.5 block text-xs font-bold text-slate-300">
                اختر التاجر المستهدف
              </label>
              <select
                id="trader-select"
                value={targetId}
                onChange={(e) => setTargetId(e.target.value)}
                className="min-h-[46px] w-full rounded-xl border border-slate-700 bg-slate-950 px-3 text-base font-bold text-white"
              >
                {otherTraders.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.avatar} {t.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              {/* What I Offer */}
              <div className="space-y-2.5 rounded-2xl bg-slate-950 p-3.5">
                <p className="text-xs font-extrabold text-emerald-400">ماذا ستعطيه؟</p>
                <div>
                  <label htmlFor="offer-cash" className="text-xs text-slate-400">
                    كاش (حدك {state.myCash})
                  </label>
                  <input
                    id="offer-cash"
                    type="text"
                    inputMode="numeric"
                    enterKeyHint="done"
                    value={offerCashInput}
                    onChange={(e) => setOfferCashInput(e.target.value.replace(/[^0-9٠-٩۰-۹]/g, ''))}
                    placeholder="اكتب المبلغ..."
                    dir="ltr"
                    className="mt-1 w-full rounded-xl border border-slate-800 bg-slate-900 px-3 py-2 text-base font-bold text-white placeholder:text-slate-600 tabular-nums"
                  />
                </div>
                <div className="space-y-1.5">
                  {state.roundItems.map((item) => {
                    const owned = state.myInventory[item.id] ?? 0;
                    if (owned === 0) return null;
                    const chosen = offerItems[item.id] ?? 0;
                    return (
                      <div key={item.id} className="flex items-center justify-between text-xs">
                        <span className="truncate text-slate-200">{item.emoji} {item.name}</span>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => adjustQty(offerItems, setOfferItems, item.id, -1, owned)}
                            className="h-8 w-8 rounded-lg bg-slate-800 font-bold text-white"
                          >
                            -
                          </button>
                          <span className="w-5 text-center font-bold tabular-nums">{chosen}</span>
                          <button
                            type="button"
                            onClick={() => adjustQty(offerItems, setOfferItems, item.id, 1, owned)}
                            className="h-8 w-8 rounded-lg bg-slate-800 font-bold text-white"
                          >
                            +
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* What I Request */}
              <div className="space-y-2.5 rounded-2xl bg-slate-950 p-3.5">
                <p className="text-xs font-extrabold text-amber-400">ماذا تطلب بالمقابل؟</p>
                <div>
                  <label htmlFor="request-cash" className="text-xs text-slate-400">
                    كاش مطلوب
                  </label>
                  <input
                    id="request-cash"
                    type="text"
                    inputMode="numeric"
                    enterKeyHint="done"
                    value={requestCashInput}
                    onChange={(e) => setRequestCashInput(e.target.value.replace(/[^0-9٠-٩۰-۹]/g, ''))}
                    placeholder="اكتب المبلغ..."
                    dir="ltr"
                    className="mt-1 w-full rounded-xl border border-slate-800 bg-slate-900 px-3 py-2 text-base font-bold text-white placeholder:text-slate-600 tabular-nums"
                  />
                </div>
                <div className="space-y-1.5">
                  {state.roundItems.map((item) => {
                    const chosen = requestItems[item.id] ?? 0;
                    return (
                      <div key={item.id} className="flex items-center justify-between text-xs">
                        <span className="truncate text-slate-200">{item.emoji} {item.name}</span>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => adjustQty(requestItems, setRequestItems, item.id, -1, 6)}
                            className="h-8 w-8 rounded-lg bg-slate-800 font-bold text-white"
                          >
                            -
                          </button>
                          <span className="w-5 text-center font-bold tabular-nums">{chosen}</span>
                          <button
                            type="button"
                            onClick={() => adjustQty(requestItems, setRequestItems, item.id, 1, 6)}
                            className="h-8 w-8 rounded-lg bg-slate-800 font-bold text-white"
                          >
                            +
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            {tradeMsg && (
              <p className="rounded-xl bg-slate-950 px-3 py-2 text-center text-xs font-bold text-amber-300">
                {tradeMsg}
              </p>
            )}

            <button
              type="submit"
              disabled={submitting || !targetId}
              className="flex min-h-[50px] w-full items-center justify-center gap-2 rounded-2xl bg-orange-500 px-6 text-sm font-extrabold text-slate-950 hover:bg-orange-400 disabled:opacity-50"
            >
              <Send className="h-4 w-4" />
              <span>{submitting ? 'جاري الإرسال...' : 'إرسال العرض التجاري'}</span>
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
