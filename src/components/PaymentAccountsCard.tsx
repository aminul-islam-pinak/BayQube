import { Check, Copy, MessageCircle, Wallet } from 'lucide-react';
import { useState } from 'react';
import { formatBdt } from '../lib/pricing';
import { buildWhatsAppQuoteUrl } from '../lib/quoteDispatch';
import { PaymentMethod, StorePaymentConfig } from '../types/preorder';

interface PaymentAccountsCardProps {
  paymentConfig: StorePaymentConfig;
  selectedMethod?: PaymentMethod;
  amountBdt?: number;
}

export function PaymentAccountsCard({
  paymentConfig,
  selectedMethod,
  amountBdt,
}: PaymentAccountsCardProps) {
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const hasBkash = Boolean(paymentConfig.bkashNumber?.trim());
  const hasNagad = Boolean(paymentConfig.nagadNumber?.trim());
  const hasBank = Boolean(paymentConfig.bankDetails?.trim());
  const hasAnyAccount = hasBkash || hasNagad || hasBank;
  const hasWhatsApp = Boolean(paymentConfig.whatsappSupport?.trim());

  const handleCopy = async (key: string, value: string) => {
    await navigator.clipboard.writeText(value);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 1800);
  };

  if (!hasAnyAccount) {
    return (
      <div className="p-3.5 bg-amber-50/70 border border-amber-200 rounded-lg text-xs text-slate-700 space-y-1.5">
        <div className="flex items-center gap-1.5 font-semibold text-slate-900">
          <Wallet className="w-3.5 h-3.5 text-amber-700" />
          Advance Payment Guide
        </div>
        <p className="leading-relaxed">
          You can submit your pre-order now without a TxID—our Dhaka desk sends the verified bKash,
          Nagad, or Bank account details along with your confirmed quote.
        </p>
        {hasWhatsApp && (
          <a
            href={buildWhatsAppQuoteUrl(
              paymentConfig.whatsappSupport,
              'Hi BayQube, please share the bKash/Nagad payment number for my pre-order advance.'
            )}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 text-emerald-700 font-semibold hover:underline"
          >
            <MessageCircle className="w-3.5 h-3.5" />
            Ask Payment Number on WhatsApp
          </a>
        )}
      </div>
    );
  }

  return (
    <div className="p-3.5 bg-amber-50/70 border border-amber-200 rounded-lg text-xs space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 font-semibold text-slate-900">
          <Wallet className="w-3.5 h-3.5 text-amber-700" />
          Official Payment Accounts
        </span>
        {typeof amountBdt === 'number' && amountBdt > 0 && (
          <span className="font-mono font-bold text-amber-800">
            Pay {formatBdt(amountBdt)}
          </span>
        )}
      </div>

      <div className="space-y-1.5">
        {hasBkash && (
          <div
            className={`flex items-center justify-between gap-2 px-2.5 py-2 rounded-md border ${
              selectedMethod === 'bKash'
                ? 'bg-white border-[#FFA500]'
                : 'bg-white/80 border-slate-200'
            }`}
          >
            <div className="min-w-0">
              <span className="font-semibold text-slate-900">
                bKash ({paymentConfig.bkashType}):{' '}
              </span>
              <span className="font-mono font-semibold text-slate-800">
                {paymentConfig.bkashNumber}
              </span>
            </div>
            <button
              type="button"
              onClick={() => void handleCopy('bkash', paymentConfig.bkashNumber)}
              className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded cursor-pointer shrink-0"
            >
              {copiedKey === 'bkash' ? (
                <>
                  <Check className="w-3 h-3 text-emerald-700" />
                  Copied
                </>
              ) : (
                <>
                  <Copy className="w-3 h-3" />
                  Copy
                </>
              )}
            </button>
          </div>
        )}

        {hasNagad && (
          <div
            className={`flex items-center justify-between gap-2 px-2.5 py-2 rounded-md border ${
              selectedMethod === 'Nagad'
                ? 'bg-white border-[#FFA500]'
                : 'bg-white/80 border-slate-200'
            }`}
          >
            <div className="min-w-0">
              <span className="font-semibold text-slate-900">
                Nagad ({paymentConfig.nagadType}):{' '}
              </span>
              <span className="font-mono font-semibold text-slate-800">
                {paymentConfig.nagadNumber}
              </span>
            </div>
            <button
              type="button"
              onClick={() => void handleCopy('nagad', paymentConfig.nagadNumber)}
              className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded cursor-pointer shrink-0"
            >
              {copiedKey === 'nagad' ? (
                <>
                  <Check className="w-3 h-3 text-emerald-700" />
                  Copied
                </>
              ) : (
                <>
                  <Copy className="w-3 h-3" />
                  Copy
                </>
              )}
            </button>
          </div>
        )}

        {hasBank && (
          <div
            className={`flex items-start justify-between gap-2 px-2.5 py-2 rounded-md border ${
              selectedMethod === 'Bank Transfer'
                ? 'bg-white border-[#FFA500]'
                : 'bg-white/80 border-slate-200'
            }`}
          >
            <div className="min-w-0">
              <span className="font-semibold text-slate-900">Bank Transfer: </span>
              <span className="font-mono text-slate-700 break-words">
                {paymentConfig.bankDetails}
              </span>
            </div>
            <button
              type="button"
              onClick={() => void handleCopy('bank', paymentConfig.bankDetails)}
              className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded cursor-pointer shrink-0"
            >
              {copiedKey === 'bank' ? (
                <>
                  <Check className="w-3 h-3 text-emerald-700" />
                  Copied
                </>
              ) : (
                <>
                  <Copy className="w-3 h-3" />
                  Copy
                </>
              )}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
