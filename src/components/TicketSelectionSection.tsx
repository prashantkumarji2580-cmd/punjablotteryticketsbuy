import { Check } from 'lucide-react';
import {
  TICKET_CATEGORIES,
  type SelectedTicket,
  type TicketItem,
} from '../data/lotteryData';
import { useLanguage } from '../i18n/LanguageContext';

interface TicketSelectionSectionProps {
  selectedTickets: SelectedTicket[];
  onToggleTicket: (ticket: TicketItem) => void;
}

export function TicketSelectionSection({
  selectedTickets,
  onToggleTicket,
}: TicketSelectionSectionProps) {
  const { t } = useLanguage();
  const selectedIds = new Set(selectedTickets.map((item) => item.id));

  return (
    <section
      id="select-tickets"
      aria-labelledby="select-tickets-heading"
      className="border-t border-slate-200/80 bg-white py-12 sm:py-16"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-3xl text-center">
          <h2
            id="select-tickets-heading"
            className="font-display text-2xl font-bold tracking-tight text-[#0A192F] sm:text-4xl [text-wrap:balance]"
          >
            {t.ticketSelection.heading}
          </h2>
          <p className="mt-3 text-sm text-slate-600 sm:text-base">
            {t.ticketSelection.subtitle}
          </p>
        </div>

        <div className="mt-10 space-y-10">
          {TICKET_CATEGORIES.map((category) => {
            const selectedInCategory = selectedTickets.filter(
              (item) => item.price === category.price,
            ).length;
            const categoryHeading = t.ticketSelection.categoryHeading(
              category.price,
            );

            return (
              <div
                key={category.price}
                id={`category-${category.price}`}
                className="rounded-2xl border border-slate-200 bg-[#F8FAFC] p-4 sm:p-6"
              >
                <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-slate-200 pb-3.5">
                  <h3 className="font-display text-xl font-bold text-[#0A192F] sm:text-2xl">
                    {categoryHeading}
                  </h3>
                  <p className="text-xs font-medium text-slate-600 sm:text-sm tabular-nums">
                    <span>
                      {t.ticketSelection.uniqueCountLabel(
                        category.tickets.length,
                      )}
                    </span>
                    <span className="mx-2 text-slate-400" aria-hidden="true">
                      ·
                    </span>
                    {selectedInCategory > 0 ? (
                      <span className="font-semibold text-[#9A6F18]">
                        {t.ticketSelection.selectedCountLabel(
                          selectedInCategory,
                        )}
                      </span>
                    ) : (
                      <span className="text-slate-500">
                        {t.ticketSelection.noneSelectedLabel}
                      </span>
                    )}
                  </p>
                </div>

                <div
                  className="mt-4 grid grid-cols-3 gap-2.5 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-8 xl:grid-cols-9"
                  role="group"
                  aria-label={categoryHeading}
                >
                  {category.tickets.map((ticket) => {
                    const isSelected = selectedIds.has(ticket.id);
                    const buttonTitle = isSelected
                      ? t.ticketSelection.deselectTicketTitle(
                          ticket.code,
                          ticket.price,
                        )
                      : t.ticketSelection.selectTicketTitle(
                          ticket.code,
                          ticket.price,
                        );

                    return (
                      <button
                        key={ticket.id}
                        type="button"
                        aria-pressed={isSelected}
                        title={buttonTitle}
                        onClick={() => onToggleTicket(ticket)}
                        className={`flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-xl border px-2 py-2.5 text-sm font-semibold transition-all duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C89B3C] active:scale-[0.97] ${
                          isSelected
                            ? 'border-[#D4AF37] bg-[#0A192F] text-white shadow-sm ring-2 ring-[#D4AF37]/35'
                            : 'border-slate-200 bg-white text-[#0A192F] hover:border-[#C89B3C] hover:bg-[#FFFDF7]'
                        }`}
                      >
                        <span className="font-mono-tabular tracking-wide">
                          {ticket.code}
                        </span>
                        {isSelected && (
                          <Check
                            className="h-3.5 w-3.5 shrink-0 text-[#E5C169]"
                            strokeWidth={2.75}
                            aria-hidden="true"
                          />
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
