import { MessageCircle } from 'lucide-react';
import { buildWhatsAppQuoteUrl } from '../lib/quoteDispatch';

interface WhatsAppFloatButtonProps {
  whatsappSupport: string;
}

export function WhatsAppFloatButton({ whatsappSupport }: WhatsAppFloatButtonProps) {
  const cleanNumber = (whatsappSupport || '').trim();
  const message =
    'Assalamu Alaikum BayQube Desk, I want help quoting/pre-ordering a global product.';
  const href = buildWhatsAppQuoteUrl(cleanNumber, message);

  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="WhatsApp Live Help"
      className="fixed bottom-5 right-5 z-40 inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-slate-950 text-white border border-[#FFA500]/60 shadow-lg hover:bg-[#FFA500] hover:text-slate-950 transition-all duration-200 hover:-translate-y-0.5 print:hidden group"
    >
      <span className="w-6 h-6 rounded-full bg-emerald-600 text-white flex items-center justify-center shrink-0">
        <MessageCircle className="w-3.5 h-3.5" />
      </span>
      <span className="text-xs font-semibold whitespace-nowrap">WhatsApp Help</span>
    </a>
  );
}
