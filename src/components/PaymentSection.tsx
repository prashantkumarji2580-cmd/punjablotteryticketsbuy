import { useEffect, useState } from 'react';
import { QrCode } from 'lucide-react';
import { PAYMENT_QR_PLACEHOLDER_SRC } from '../data/lotteryData';
import { useLanguage } from '../i18n/LanguageContext';

interface PaymentSectionProps {
  selectedCount: number;
  totalAmount: number;
  paymentQrImageUrl: string;
}

export function PaymentSection({
  selectedCount,
  totalAmount,
  paymentQrImageUrl,
}: PaymentSectionProps) {
  const { t } = useLanguage();
  const [qrFailed, setQrFailed] = useState(false);

  const activeQrUrl = paymentQrImageUrl || PAYMENT_QR_PLACEHOLDER_SRC;
  const isPlaceholder = activeQrUrl === PAYMENT_QR_PLACEHOLDER_SRC;

  useEffect(() => {
    setQrFailed(false);
  }, [activeQrUrl]);

  return (
    <section
      id="make-payment"
      aria-labelledby="make-payment-heading"
      className="border-t border-slate-200/80 bg-[#F8FAFC] py-12 sm:py-16"
    >
      <div className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8">
        <div className="text-center">
          <h2
            id="make-payment-heading"
            className="font-display text-2xl font-bold tracking-tight text-[#0A192F] sm:text-4xl [text-wrap:balance]"
          >
            {t.payment.heading}
          </h2>
          <p className="mt-3 text-sm text-slate-600 sm:text-base">
            {t.payment.instruction}
          </p>
        </div>

        <div className="mt-8 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-10">
          {selectedCount > 0 && (
            <div className="mb-6 border-b border-slate-100 pb-4 text-center">
              <p className="text-xs font-medium text-slate-500">
                {t.payment.selectedSummaryLabel}
              </p>
              <p className="mt-1 text-base font-bold text-[#0A192F] tabular-nums sm:text-lg">
                {t.payment.ticketsCountLabel(selectedCount)}{' '}
                <span className="mx-1.5 text-slate-400" aria-hidden="true">
                  ·
                </span>
                <span className="font-mono-tabular text-[#9A6F18]">
                  ₹{totalAmount}
                </span>
              </p>
            </div>
          )}

          {/* Dedicated square QR image area preserving exact 1:1 aspect ratio */}
          <div className="mx-auto flex w-full max-w-[300px] items-center justify-center rounded-2xl border border-slate-200 bg-white p-4 sm:max-w-[340px] sm:p-5">
            {!qrFailed ? (
              <img
                src={activeQrUrl}
                alt={t.payment.qrAlt}
                referrerPolicy="no-referrer"
                onError={() => setQrFailed(true)}
                className="aspect-square h-auto w-full object-contain"
              />
            ) : (
              <div className="flex aspect-square w-full flex-col items-center justify-center rounded-xl bg-slate-50 p-6 text-center text-slate-600">
                <QrCode
                  className="h-14 w-14 text-[#0A192F]"
                  aria-hidden="true"
                />
                <p className="mt-3 text-sm font-semibold text-[#0A192F]">
                  {t.payment.qrFallbackTitle}
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  {t.payment.qrFallbackSubtitle}
                </p>
              </div>
            )}
          </div>

          {isPlaceholder && (
            <p className="mx-auto mt-6 max-w-md text-center text-xs leading-relaxed text-slate-500 sm:text-sm">
              {t.payment.placeholderNotice}
            </p>
          )}
        </div>
      </div>
    </section>
  );
}
