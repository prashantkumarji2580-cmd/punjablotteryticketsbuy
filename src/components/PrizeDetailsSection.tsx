import { useState } from 'react';
import {
  GOLD_COIN_IMAGE_SRC,
  PRIZE_CARDS,
  type PrizeTier,
} from '../data/lotteryData';
import { useLanguage } from '../i18n/LanguageContext';

export function PrizeDetailsSection() {
  const { t } = useLanguage();
  const [coinImgFailed, setCoinImgFailed] = useState(false);

  const formatPrizeReward = (tier: PrizeTier): string => {
    if (tier.isGoldCoin) {
      return t.prizes.goldCoinReward;
    }
    if (tier.amountValue && tier.amountUnit) {
      return `₹${tier.amountValue} ${t.prizes.units[tier.amountUnit]}`;
    }
    return '';
  };

  return (
    <section
      id="prize-details"
      aria-labelledby="prize-details-heading"
      className="mx-auto max-w-7xl px-4 py-12 sm:px-6 sm:py-16 lg:px-8"
    >
      <div className="mx-auto max-w-3xl text-center">
        <h1
          id="prize-details-heading"
          className="font-display text-2xl font-bold tracking-tight text-[#0A192F] sm:text-4xl [text-wrap:balance]"
        >
          {t.prizes.heading}
        </h1>
        <p className="mt-3 text-sm text-slate-600 sm:text-base">
          {t.prizes.subtitle}
        </p>
      </div>

      <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-2 xl:grid-cols-4">
        {PRIZE_CARDS.map((card) => {
          const firstPrize = card.prizes[0];
          const middlePrizes = card.prizes.slice(1, 6);
          const seventhPrize = card.prizes[6];

          return (
            <article
              key={card.price}
              className="flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition-shadow duration-200 hover:shadow-md"
            >
              {/* Card Header with prominent ticket price */}
              <div className="flex items-baseline justify-between gap-3 border-b border-slate-100 bg-white px-5 py-4">
                <h2 className="text-base font-bold tracking-tight text-[#0A192F] sm:text-lg">
                  {t.prizes.cardHeading(card.price)}
                </h2>
                <span className="font-mono-tabular shrink-0 text-lg font-bold text-[#9A6F18]">
                  ₹{card.price}
                </span>
              </div>

              {/* Visually Prominent 1st Prize Showcase */}
              <div className="bg-[#0A192F] px-5 py-5 text-white">
                <p className="text-xs font-medium tracking-wide text-slate-300">
                  {t.prizes.ranks[firstPrize.rankKey]}
                </p>
                <p className="mt-1 font-display text-3xl font-bold tracking-tight text-[#E5C169] tabular-nums">
                  {formatPrizeReward(firstPrize)}
                </p>
              </div>

              {/* Prize Tiers 2nd through 6th */}
              <div className="flex-1 px-5 py-3">
                <ul className="divide-y divide-slate-100">
                  {middlePrizes.map((tier) => (
                    <li
                      key={tier.rankKey}
                      className="flex items-center justify-between gap-3 py-2.5 text-sm"
                    >
                      <span className="font-medium text-slate-600">
                        {t.prizes.ranks[tier.rankKey]}
                      </span>
                      <span className="font-mono-tabular font-semibold text-[#0A192F]">
                        {formatPrizeReward(tier)}
                      </span>
                    </li>
                  ))}
                </ul>

                {/* 7th Prize with attractive 24K Gold Coin image */}
                <div className="mt-2 flex items-center justify-between gap-3 border-t border-slate-200 pt-3.5 pb-2">
                  <div className="min-w-0">
                    <p className="text-xs font-medium text-slate-500">
                      {t.prizes.ranks[seventhPrize.rankKey]}
                    </p>
                    <p className="mt-0.5 text-sm font-semibold leading-snug text-[#0A192F]">
                      {formatPrizeReward(seventhPrize)}
                    </p>
                  </div>

                  <div className="h-14 w-14 shrink-0 overflow-hidden rounded-full border border-[#D4AF37]/60 bg-white p-1 shadow-xs">
                    {!coinImgFailed ? (
                      <img
                        src={GOLD_COIN_IMAGE_SRC}
                        alt={t.prizes.goldCoinAlt}
                        referrerPolicy="no-referrer"
                        onError={() => setCoinImgFailed(true)}
                        className="h-full w-full rounded-full object-contain"
                      />
                    ) : (
                      <div
                        className="flex h-full w-full items-center justify-center rounded-full bg-gradient-to-br from-[#F3D786] via-[#D4AF37] to-[#9A6F18] text-[10px] font-bold text-[#0A192F]"
                        aria-hidden="true"
                      >
                        24K
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Daily Draw Schedule Footer */}
              <div className="border-t border-[#E5C169]/30 bg-[#FBF8F0] px-5 py-3.5 text-center">
                <p className="text-xs font-semibold text-[#0A192F] sm:text-[13px]">
                  {t.prizes.drawSchedule}
                </p>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}
