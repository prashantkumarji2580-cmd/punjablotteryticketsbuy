import { useEffect, useRef, useState } from 'react';
import { Check, Copy } from 'lucide-react';
import {
  calculateTotalAmount,
  formatPriceSequence,
  formatSelectedTicketsForClipboard,
  type SelectedTicket,
} from '../data/lotteryData';
import { useLanguage } from '../i18n/LanguageContext';

interface SelectionSummaryBarProps {
  selectedTickets: SelectedTicket[];
  onClearSelection: () => void;
}

async function copyTextToClipboard(text: string): Promise<boolean> {
  if (navigator.clipboard && window.isSecureContext) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fall through to legacy textarea copy inside restricted iframes
    }
  }

  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.top = '-9999px';
    textarea.style.left = '-9999px';
    document.body.appendChild(textarea);
    textarea.focus();
    textarea.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}

export function SelectionSummaryBar({
  selectedTickets,
  onClearSelection,
}: SelectionSummaryBarProps) {
  const { language, t } = useLanguage();
  const [copyStatus, setCopyStatus] = useState<'idle' | 'copied' | 'error'>(
    'idle',
  );
  const timeoutRef = useRef<number | null>(null);

  const hasSelection = selectedTickets.length > 0;
  const totalAmount = calculateTotalAmount(selectedTickets);
  const priceSequence = formatPriceSequence(selectedTickets);

  useEffect(() => {
    return () => {
      if (timeoutRef.current !== null) {
        window.clearTimeout(timeoutRef.current);
      }
    };
  }, []);

  // Reset confirmation banner if user clears selection
  useEffect(() => {
    if (!hasSelection && copyStatus !== 'idle') {
      setCopyStatus('idle');
    }
  }, [hasSelection, copyStatus]);

  const handleCopy = async () => {
    if (!hasSelection) {
      return;
    }

    const formatted = formatSelectedTicketsForClipboard(
      selectedTickets,
      language,
    );
    const success = await copyTextToClipboard(formatted);

    setCopyStatus(success ? 'copied' : 'error');

    if (timeoutRef.current !== null) {
      window.clearTimeout(timeoutRef.current);
    }

    timeoutRef.current = window.setTimeout(() => {
      setCopyStatus('idle');
      timeoutRef.current = null;
    }, 3500);
  };

  return (
    <aside
      aria-label={t.summaryBar.asideAriaLabel}
      className="fixed inset-x-0 bottom-0 z-40 border-t border-[#D4AF37]/45 bg-[#0A192F]/95 text-white shadow-[0_-8px_28px_rgba(10,25,47,0.28)] backdrop-blur-md"
    >
      {/* Confirmation message banner */}
      {copyStatus === 'copied' && (
        <div
          role="status"
          aria-live="polite"
          className="border-b border-emerald-400/30 bg-emerald-950/95 px-4 py-1.5 text-center text-xs font-semibold text-emerald-200 sm:text-sm"
        >
          <span className="inline-flex items-center justify-center gap-1.5">
            <Check
              className="h-4 w-4 shrink-0 text-emerald-300"
              aria-hidden="true"
            />
            {t.summaryBar.copiedSuccessMessage}
          </span>
        </div>
      )}

      {copyStatus === 'error' && (
        <div
          role="status"
          aria-live="polite"
          className="border-b border-amber-400/30 bg-amber-950/95 px-4 py-1.5 text-center text-xs font-medium text-amber-200"
        >
          {t.summaryBar.copiedErrorMessage}
        </div>
      )}

      <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-3 py-2.5 sm:gap-6 sm:px-6 sm:py-3 lg:px-8">
        {/* LEFT SIDE: Live Price Sequence & Total Amount */}
        <div className="min-w-0 flex-1">
          {hasSelection ? (
            <div
              className="price-trail-scroll overflow-x-auto whitespace-nowrap pb-0.5 text-xs font-medium text-[#E5C169] sm:text-sm font-mono-tabular"
              aria-label={t.summaryBar.priceSequenceAriaLabel}
            >
              {priceSequence}
            </div>
          ) : (
            <p className="truncate text-xs text-slate-300 sm:text-sm">
              {t.summaryBar.emptyMessage}
            </p>
          )}

          <div className="mt-0.5 flex items-baseline gap-3">
            <p className="text-sm font-bold tracking-tight text-white sm:text-lg tabular-nums">
              {t.summaryBar.totalAmountLabel}{' '}
              <span className="font-mono-tabular text-[#E5C169]">
                ₹{totalAmount}
              </span>
            </p>

            {hasSelection && (
              <button
                type="button"
                onClick={onClearSelection}
                className="text-xs font-medium text-slate-300 underline decoration-slate-500 underline-offset-2 transition-colors hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E5C169] whitespace-nowrap shrink-0"
              >
                {t.summaryBar.clearButtonLabel(selectedTickets.length)}
              </button>
            )}
          </div>
        </div>

        {/* RIGHT SIDE: Copy Selected Tickets Button */}
        <div className="shrink-0">
          <button
            type="button"
            onClick={handleCopy}
            disabled={!hasSelection}
            aria-disabled={!hasSelection}
            title={
              hasSelection
                ? t.summaryBar.copyButtonTitleEnabled
                : t.summaryBar.copyButtonTitleDisabled
            }
            className={`inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl px-3.5 py-2 text-xs font-bold tracking-wide transition-all duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E5C169] whitespace-nowrap shrink-0 sm:px-5 sm:text-sm ${
              hasSelection
                ? 'cursor-pointer bg-[#E5C169] text-[#0A192F] shadow-sm hover:bg-[#EED082] active:scale-[0.98]'
                : 'cursor-not-allowed bg-slate-700/80 text-slate-300 opacity-75'
            }`}
          >
            {copyStatus === 'copied' ? (
              <Check className="h-4 w-4 shrink-0" aria-hidden="true" />
            ) : (
              <Copy className="h-4 w-4 shrink-0" aria-hidden="true" />
            )}
            <span>{t.summaryBar.copyButtonLabel}</span>
          </button>
        </div>
      </div>
    </aside>
  );
}
