import { Suspense, lazy, useCallback, useEffect, useState } from 'react';
import { Phone } from 'lucide-react';
import { ImageSlider } from './components/ImageSlider';
import { PaymentSection } from './components/PaymentSection';
import { PrizeDetailsSection } from './components/PrizeDetailsSection';
import { SelectionSummaryBar } from './components/SelectionSummaryBar';
import { TicketSelectionSection } from './components/TicketSelectionSection';
import {
  calculateTotalAmount,
  type SelectedTicket,
  type TicketItem,
} from './data/lotteryData';
import { LanguageProvider, useLanguage } from './i18n/LanguageContext';
import { SUPPORTED_LANGUAGES } from './i18n/translations';
import {
  DEFAULT_WEBSITE_SETTINGS,
  fetchWebsiteSettings,
  logoutAdmin,
  verifyAdminSession,
  type AdminSession,
  type WebsiteSettings,
} from './services/settingsApi';

const AdminDashboard = lazy(() =>
  import('./components/AdminDashboard').then((m) => ({
    default: m.AdminDashboard,
  })),
);
const AdminLoginPage = lazy(() =>
  import('./components/AdminLoginPage').then((m) => ({
    default: m.AdminLoginPage,
  })),
);

function normalizePath(pathname: string): string {
  const trimmed = pathname.replace(/\/+$/, '');
  return trimmed || '/';
}

function buildTelHref(helplineNumber: string): string {
  const digitsOnly = helplineNumber.replace(/\D/g, '');
  return `tel:${digitsOnly}`;
}

function LotteryPageContent({
  settings,
}: {
  settings: WebsiteSettings;
}) {
  const { language, setLanguage, t } = useLanguage();
  const [selectedTickets, setSelectedTickets] = useState<SelectedTicket[]>([]);

  const handleToggleTicket = useCallback((ticket: TicketItem) => {
    setSelectedTickets((prev) => {
      const exists = prev.some((item) => item.id === ticket.id);
      if (exists) {
        return prev.filter((item) => item.id !== ticket.id);
      }
      return [
        ...prev,
        {
          id: ticket.id,
          code: ticket.code,
          price: ticket.price,
        },
      ];
    });
  }, []);

  const handleClearSelection = useCallback(() => {
    setSelectedTickets([]);
  }, []);

  const totalAmount = calculateTotalAmount(selectedTickets);
  const activeHelpline = settings.helplineNumber;
  const activeTelHref = buildTelHref(activeHelpline);

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#0A192F] pb-32 sm:pb-28">
      <header className="border-b border-white/10 bg-[#0A192F] text-white">
        {/* Top Utility Bar: Helpline Click-to-Dial + Language Switcher */}
        <div className="border-b border-[#D4AF37]/25 bg-[#071326]">
          <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-2 px-4 py-2 sm:flex-row sm:gap-4 sm:px-6 lg:px-8">
            <a
              href={activeTelHref}
              aria-label={t.header.helplineAriaLabel(activeHelpline)}
              title={t.header.helplineAriaLabel(activeHelpline)}
              className="inline-flex min-h-[40px] items-center justify-center gap-2 rounded-lg px-2.5 py-1.5 text-xs font-bold tracking-wide text-[#E5C169] transition-colors hover:bg-white/5 hover:text-[#F3D786] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E5C169] sm:text-sm"
            >
              <Phone
                className="h-4 w-4 shrink-0 text-[#E5C169]"
                aria-hidden="true"
              />
              <span className="whitespace-nowrap">
                {t.header.helplineLabel}:{' '}
                <span className="font-mono-tabular text-white">
                  {activeHelpline}
                </span>
              </span>
            </a>

            <div
              role="group"
              aria-label={t.header.languageSwitcherAriaLabel}
              className="inline-flex items-center gap-2 whitespace-nowrap text-xs sm:text-sm"
            >
              {SUPPORTED_LANGUAGES.map((item, idx) => {
                const isActive = language === item.code;
                return (
                  <span key={item.code} className="inline-flex items-center gap-2">
                    <button
                      type="button"
                      aria-pressed={isActive}
                      onClick={() => setLanguage(item.code)}
                      className={`cursor-pointer border-0 bg-transparent p-0 leading-none transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#E5C169] whitespace-nowrap ${
                        isActive
                          ? 'font-bold text-[#E5C169] underline decoration-[#E5C169] underline-offset-4'
                          : 'font-medium text-slate-300 hover:text-white'
                      }`}
                    >
                      {item.label}
                    </button>
                    {idx < SUPPORTED_LANGUAGES.length - 1 && (
                      <span
                        aria-hidden="true"
                        className="select-none text-slate-500"
                      >
                        |
                      </span>
                    )}
                  </span>
                );
              })}
            </div>
          </div>
        </div>

        {/* Main Header Bar: Preserved Logo + Navigation + Primary CTA */}
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-2.5 sm:gap-8 sm:px-6 lg:px-8">
          <a
            href="#top"
            aria-label={t.header.logoAriaLabel}
            className="flex items-center shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E5C169] rounded-md"
          >
            <img
              src="/assets/aistudio/Punjab_Lottery_Gold_Emblem_82663281.png"
              alt="Punjab Lottery Tickets Buy"
              referrerPolicy="no-referrer"
              className="h-11 w-auto object-contain sm:h-14"
            />
          </a>

          <nav
            aria-label={t.header.navAriaLabel}
            className="hidden items-center gap-6 text-sm font-medium text-slate-200 md:flex"
          >
            <a
              href="#prize-details"
              className="transition-colors hover:text-[#E5C169] whitespace-nowrap shrink-0"
            >
              {t.header.navPrizeDetails}
            </a>
            <a
              href="#select-tickets"
              className="transition-colors hover:text-[#E5C169] whitespace-nowrap shrink-0"
            >
              {t.header.navSelectNumbers}
            </a>
            <a
              href="#make-payment"
              className="transition-colors hover:text-[#E5C169] whitespace-nowrap shrink-0"
            >
              {t.header.navMakePayment}
            </a>
          </nav>

          <a
            href="#select-tickets"
            className="inline-flex min-h-[40px] items-center justify-center rounded-lg bg-[#E5C169] px-4 py-2 text-xs font-bold text-[#0A192F] transition-colors hover:bg-[#EED082] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E5C169] whitespace-nowrap shrink-0"
          >
            {t.header.ctaSelectTickets}
          </a>
        </div>
      </header>

      <main id="top">
        <ImageSlider />
        <PrizeDetailsSection />
        <TicketSelectionSection
          selectedTickets={selectedTickets}
          onToggleTicket={handleToggleTicket}
        />
        <PaymentSection
          selectedCount={selectedTickets.length}
          totalAmount={totalAmount}
          paymentQrImageUrl={settings.paymentQrImageUrl}
        />
      </main>

      {/* Simple copyright section only — no traditional footer */}
      <div className="border-t border-slate-200 bg-white px-4 py-6 text-center">
        <p className="text-xs font-medium text-slate-600 sm:text-sm">
          {t.copyright.text}
        </p>
      </div>

      <SelectionSummaryBar
        selectedTickets={selectedTickets}
        onClearSelection={handleClearSelection}
      />
    </div>
  );
}

export default function App() {
  const [currentPath, setCurrentPath] = useState<string>(() =>
    normalizePath(window.location.pathname),
  );
  const [settings, setSettings] = useState<WebsiteSettings>(
    DEFAULT_WEBSITE_SETTINGS,
  );
  // In-memory session state mirrored with server-verified HttpOnly cookie across page refreshes
  const [adminSession, setAdminSession] = useState<AdminSession | null>(null);
  const [sessionChecked, setSessionChecked] = useState(false);

  const navigate = useCallback((to: string, replace = false) => {
    const normalized = normalizePath(to);
    if (replace) {
      window.history.replaceState(null, '', normalized);
    } else {
      window.history.pushState(null, '', normalized);
    }
    setCurrentPath(normalized);
  }, []);

  useEffect(() => {
    const handlePopState = () => {
      setCurrentPath(normalizePath(window.location.pathname));
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  // Load latest saved public website settings (helpline number + payment QR code)
  const refreshSettings = useCallback(() => {
    fetchWebsiteSettings()
      .then((latest) => setSettings(latest))
      .catch(() => {
        // Keep current/default settings cleanly if request fails
      });
  }, []);

  useEffect(() => {
    refreshSettings();
  }, [refreshSettings, currentPath]);

  const isAdminLoginRoute = currentPath === '/asmita/login';
  const isAdminDashboardRoute =
    currentPath === '/asmita' ||
    (currentPath.startsWith('/asmita/') && !isAdminLoginRoute);
  const isAnyAdminRoute = isAdminLoginRoute || isAdminDashboardRoute;

  // Verify or restore server HttpOnly admin session on any /asmita route before redirecting
  useEffect(() => {
    if (!isAnyAdminRoute) {
      return;
    }

    let active = true;
    verifyAdminSession(adminSession?.token).then((verifiedSession) => {
      if (!active) {
        return;
      }
      setAdminSession(verifiedSession);
      setSessionChecked(true);
    });

    return () => {
      active = false;
    };
  }, [isAnyAdminRoute, currentPath]);

  // Enforce protected /asmita route redirects cleanly once server session check completes
  useEffect(() => {
    if (!sessionChecked) {
      return;
    }
    if (isAdminDashboardRoute && !adminSession) {
      navigate('/asmita/login', true);
      return;
    }
    if (isAdminLoginRoute && adminSession) {
      navigate('/asmita', true);
    }
  }, [
    sessionChecked,
    isAdminDashboardRoute,
    isAdminLoginRoute,
    adminSession,
    navigate,
  ]);

  const handleLoginSuccess = useCallback(
    (session: AdminSession) => {
      setAdminSession(session);
      setSessionChecked(true);
      refreshSettings();
      navigate('/asmita', true);
    },
    [navigate, refreshSettings],
  );

  const handleLogout = useCallback(async () => {
    await logoutAdmin(adminSession?.token);
    setAdminSession(null);
    setSessionChecked(true);
    navigate('/asmita/login', true);
  }, [adminSession, navigate]);

  if (isAnyAdminRoute && !sessionChecked) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#0A192F] text-sm font-medium text-[#E5C169]">
        Verifying administrator session...
      </div>
    );
  }

  if (isAdminLoginRoute) {
    if (adminSession) {
      return null;
    }
    return (
      <Suspense fallback={<div className="min-h-screen bg-[#0A192F]" />}>
        <AdminLoginPage
          onLoginSuccess={handleLoginSuccess}
          onNavigateHome={() => navigate('/')}
        />
      </Suspense>
    );
  }

  if (isAdminDashboardRoute) {
    if (!adminSession) {
      return null;
    }
    return (
      <Suspense fallback={<div className="min-h-screen bg-[#F8FAFC]" />}>
        <AdminDashboard
          session={adminSession}
          settings={settings}
          onSettingsUpdated={setSettings}
          onLogout={handleLogout}
          onNavigateHome={() => navigate('/')}
        />
      </Suspense>
    );
  }

  return (
    <LanguageProvider>
      <LotteryPageContent settings={settings} />
    </LanguageProvider>
  );
}
