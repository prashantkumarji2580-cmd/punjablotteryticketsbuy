import {
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
} from 'react';
import {
  Check,
  ExternalLink,
  LogOut,
  Phone,
  QrCode,
  Upload,
} from 'lucide-react';
import {
  saveHelplineNumber,
  uploadPaymentQrCode,
  type AdminSession,
  type WebsiteSettings,
} from '../services/settingsApi';

interface AdminDashboardProps {
  session: AdminSession;
  settings: WebsiteSettings;
  onSettingsUpdated: (next: WebsiteSettings) => void;
  onLogout: () => void;
  onNavigateHome: () => void;
}

const ACCEPTED_MIME_TYPES = new Set(['image/png', 'image/jpeg', 'image/jpg']);
const MAX_FILE_SIZE_BYTES = 4 * 1024 * 1024; // 4 MB

export function AdminDashboard({
  session,
  settings,
  onSettingsUpdated,
  onLogout,
  onNavigateHome,
}: AdminDashboardProps) {
  // Setting 1: Helpline Number Management
  const [helplineInput, setHelplineInput] = useState(settings.helplineNumber);
  const [isSavingHelpline, setIsSavingHelpline] = useState(false);
  const [helplineMessage, setHelplineMessage] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  // Setting 2: Payment QR Code Management
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [selectedQrFile, setSelectedQrFile] = useState<File | null>(null);
  const [selectedQrPreviewUrl, setSelectedQrPreviewUrl] = useState<
    string | null
  >(null);
  const [isSavingQr, setIsSavingQr] = useState(false);
  const [qrMessage, setQrMessage] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  useEffect(() => {
    setHelplineInput(settings.helplineNumber);
  }, [settings.helplineNumber]);

  useEffect(() => {
    return () => {
      if (selectedQrPreviewUrl) {
        URL.revokeObjectURL(selectedQrPreviewUrl);
      }
    };
  }, [selectedQrPreviewUrl]);

  const handleHelplineSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setHelplineMessage(null);

    const trimmed = helplineInput.trim();
    if (!trimmed) {
      setHelplineMessage({
        type: 'error',
        text: 'Please enter a valid helpline number.',
      });
      return;
    }

    setIsSavingHelpline(true);
    try {
      const updated = await saveHelplineNumber(session.token, trimmed);
      onSettingsUpdated(updated);
      setHelplineMessage({
        type: 'success',
        text: 'Helpline number updated successfully and published to the website header.',
      });
    } catch (err) {
      setHelplineMessage({
        type: 'error',
        text:
          err instanceof Error
            ? err.message
            : 'Unable to save helpline number.',
      });
    } finally {
      setIsSavingHelpline(false);
    }
  };

  const handleQrFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    setQrMessage(null);
    const file = e.target.files?.[0];
    if (!file) {
      return;
    }

    const hasValidMime = ACCEPTED_MIME_TYPES.has(file.type.toLowerCase());
    const hasValidExtension = /\.(png|jpe?g)$/i.test(file.name);
    if (!hasValidMime && !(file.type === '' && hasValidExtension)) {
      setQrMessage({
        type: 'error',
        text: 'Invalid file format. Please upload a PNG, JPG, or JPEG image.',
      });
      e.target.value = '';
      return;
    }

    if (file.size > MAX_FILE_SIZE_BYTES) {
      setQrMessage({
        type: 'error',
        text: 'Image file is too large. Maximum allowed size is 4 MB.',
      });
      e.target.value = '';
      return;
    }

    if (selectedQrPreviewUrl) {
      URL.revokeObjectURL(selectedQrPreviewUrl);
    }

    const previewUrl = URL.createObjectURL(file);
    setSelectedQrFile(file);
    setSelectedQrPreviewUrl(previewUrl);
  };

  const handleCancelSelectedQr = () => {
    if (selectedQrPreviewUrl) {
      URL.revokeObjectURL(selectedQrPreviewUrl);
    }
    setSelectedQrFile(null);
    setSelectedQrPreviewUrl(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
    setQrMessage(null);
  };

  const handleQrSave = async () => {
    setQrMessage(null);
    if (!selectedQrFile) {
      setQrMessage({
        type: 'error',
        text: 'Please upload a new QR code image before saving.',
      });
      return;
    }

    setIsSavingQr(true);
    try {
      const updated = await uploadPaymentQrCode(session.token, selectedQrFile);
      onSettingsUpdated(updated);

      if (selectedQrPreviewUrl) {
        URL.revokeObjectURL(selectedQrPreviewUrl);
      }
      setSelectedQrFile(null);
      setSelectedQrPreviewUrl(null);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }

      setQrMessage({
        type: 'success',
        text: 'Payment QR code uploaded and published successfully to the website.',
      });
    } catch (err) {
      setQrMessage({
        type: 'error',
        text:
          err instanceof Error
            ? err.message
            : 'Unable to upload and save payment QR code.',
      });
    } finally {
      setIsSavingQr(false);
    }
  };

  const previewSource = selectedQrPreviewUrl || settings.paymentQrImageUrl;

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#0A192F]">
      {/* Royal Blue & Gold Admin Header */}
      <header className="border-b border-[#D4AF37]/30 bg-[#0A192F] text-white">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <img
              src="/assets/aistudio/Punjab_Lottery_Gold_Emblem_82663281.png"
              alt="Punjab Lottery Tickets Buy"
              referrerPolicy="no-referrer"
              className="h-10 w-auto object-contain sm:h-12"
            />
            <div className="border-l border-white/15 pl-3">
              <p className="text-sm font-bold text-[#E5C169] sm:text-base">
                Admin Panel
              </p>
              <p className="text-xs text-slate-300">{session.admin.username}</p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onNavigateHome}
              className="inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-lg border border-[#D4AF37]/40 bg-white/5 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-white/10 whitespace-nowrap shrink-0"
            >
              <ExternalLink className="h-4 w-4 shrink-0 text-[#E5C169]" aria-hidden="true" />
              <span>View Website</span>
            </button>

            <button
              type="button"
              onClick={onLogout}
              className="inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-lg bg-[#E5C169] px-3.5 py-2 text-xs font-bold text-[#0A192F] transition-colors hover:bg-[#EED082] whitespace-nowrap shrink-0"
            >
              <LogOut className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Logout</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Dashboard — Strictly ONLY TWO SETTINGS */}
      <main className="mx-auto max-w-5xl px-4 py-8 sm:px-6 sm:py-12">
        <div className="mb-8">
          <h1 className="font-display text-2xl font-bold tracking-tight text-[#0A192F] sm:text-3xl">
            Website Settings
          </h1>
          <p className="mt-1.5 text-sm text-slate-600">
            Manage the public website Helpline Number and Payment QR Code.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-8 lg:grid-cols-2">
          {/* SETTING 1: Helpline Number Management */}
          <section
            aria-labelledby="helpline-management-heading"
            className="flex flex-col rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-7"
          >
            <div className="flex items-center gap-3 border-b border-slate-100 pb-4">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#0A192F] text-[#E5C169]">
                <Phone className="h-5 w-5" aria-hidden="true" />
              </div>
              <h2
                id="helpline-management-heading"
                className="font-display text-xl font-bold text-[#0A192F]"
              >
                Helpline Number Management
              </h2>
            </div>

            <div className="mt-5 rounded-xl border border-slate-200 bg-[#F8FAFC] px-4 py-3.5">
              <p className="text-xs font-medium text-slate-500">
                Current Helpline Number
              </p>
              <p className="mt-1 font-mono-tabular text-lg font-bold text-[#0A192F]">
                {settings.helplineNumber}
              </p>
            </div>

            <form
              onSubmit={handleHelplineSubmit}
              className="mt-5 flex flex-1 flex-col justify-between space-y-5"
              noValidate
            >
              <div>
                <label
                  htmlFor="update-helpline-input"
                  className="block text-sm font-semibold text-[#0A192F]"
                >
                  Update Helpline Number
                </label>
                <input
                  id="update-helpline-input"
                  type="tel"
                  value={helplineInput}
                  onChange={(e) => setHelplineInput(e.target.value)}
                  placeholder="e.g. +91-98765-43210 or 0000-000-000"
                  required
                  className="mt-2 block w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 font-mono-tabular text-sm text-[#0A192F] placeholder:font-sans placeholder:text-slate-400 focus:border-[#0A192F] focus:outline-none focus:ring-2 focus:ring-[#D4AF37]/40"
                />
                <p className="mt-1.5 text-xs text-slate-500">
                  Saved formatting appears directly in the website header with
                  click-to-dial enabled.
                </p>
              </div>

              <div className="space-y-3">
                {helplineMessage && (
                  <div
                    role="status"
                    aria-live="polite"
                    className={`rounded-xl border px-3.5 py-2.5 text-xs font-medium sm:text-sm ${
                      helplineMessage.type === 'success'
                        ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                        : 'border-red-200 bg-red-50 text-red-800'
                    }`}
                  >
                    <span className="inline-flex items-start gap-2">
                      {helplineMessage.type === 'success' && (
                        <Check
                          className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700"
                          aria-hidden="true"
                        />
                      )}
                      <span>{helplineMessage.text}</span>
                    </span>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={isSavingHelpline}
                  className="inline-flex min-h-[46px] w-full cursor-pointer items-center justify-center rounded-xl bg-[#0A192F] px-5 py-2.5 text-sm font-bold tracking-wide text-[#E5C169] shadow-sm transition-colors hover:bg-[#13294B] disabled:cursor-not-allowed disabled:opacity-65"
                >
                  {isSavingHelpline ? 'SAVING...' : 'SAVE CHANGES'}
                </button>
              </div>
            </form>
          </section>

          {/* SETTING 2: Payment QR Code Management */}
          <section
            aria-labelledby="qr-management-heading"
            className="flex flex-col rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-7"
          >
            <div className="flex items-center gap-3 border-b border-slate-100 pb-4">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#0A192F] text-[#E5C169]">
                <QrCode className="h-5 w-5" aria-hidden="true" />
              </div>
              <h2
                id="qr-management-heading"
                className="font-display text-xl font-bold text-[#0A192F]"
              >
                Payment QR Code Management
              </h2>
            </div>

            <div className="mt-5 flex-1">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-semibold text-slate-600 sm:text-sm">
                  {selectedQrPreviewUrl
                    ? 'New Payment QR Code Preview (Unsaved)'
                    : 'Current Payment QR Code Preview'}
                </p>
                {selectedQrFile && (
                  <button
                    type="button"
                    onClick={handleCancelSelectedQr}
                    className="text-xs font-medium text-slate-500 underline underline-offset-2 hover:text-[#0A192F]"
                  >
                    Cancel
                  </button>
                )}
              </div>

              <div className="mx-auto mt-3 flex w-full max-w-[240px] items-center justify-center rounded-2xl border border-slate-200 bg-[#F8FAFC] p-4">
                <img
                  src={previewSource}
                  alt="Payment QR Code Preview"
                  referrerPolicy="no-referrer"
                  onError={(e) => {
                    if (
                      !e.currentTarget.src.endsWith(
                        '/payment-qr-placeholder.svg',
                      )
                    ) {
                      e.currentTarget.src = '/payment-qr-placeholder.svg';
                    }
                  }}
                  className="aspect-square h-auto w-full object-contain"
                />
              </div>

              <input
                ref={fileInputRef}
                type="file"
                accept=".png,.jpg,.jpeg,image/png,image/jpeg"
                onChange={handleQrFileChange}
                className="sr-only"
                aria-label="Upload New QR Code"
              />

              <div className="mt-5 flex flex-col gap-3">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={isSavingQr}
                  className="inline-flex min-h-[44px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-[#0A192F]/25 bg-[#F8FAFC] px-4 py-2.5 text-sm font-semibold text-[#0A192F] transition-colors hover:border-[#C89B3C] hover:bg-[#FFFDF7] disabled:cursor-not-allowed disabled:opacity-65"
                >
                  <Upload className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>Upload New QR Code</span>
                </button>

                <p className="text-center text-xs text-slate-500">
                  {selectedQrFile
                    ? `Selected: ${selectedQrFile.name}`
                    : 'Supports PNG, JPG, and JPEG formats (up to 4 MB).'}
                </p>
              </div>
            </div>

            <div className="mt-5 space-y-3">
              {qrMessage && (
                <div
                  role="status"
                  aria-live="polite"
                  className={`rounded-xl border px-3.5 py-2.5 text-xs font-medium sm:text-sm ${
                    qrMessage.type === 'success'
                      ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                      : 'border-red-200 bg-red-50 text-red-800'
                  }`}
                >
                  <span className="inline-flex items-start gap-2">
                    {qrMessage.type === 'success' && (
                      <Check
                        className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700"
                        aria-hidden="true"
                      />
                    )}
                    <span>{qrMessage.text}</span>
                  </span>
                </div>
              )}

              <button
                type="button"
                onClick={handleQrSave}
                disabled={isSavingQr || !selectedQrFile}
                className="inline-flex min-h-[46px] w-full cursor-pointer items-center justify-center rounded-xl bg-[#0A192F] px-5 py-2.5 text-sm font-bold tracking-wide text-[#E5C169] shadow-sm transition-colors hover:bg-[#13294B] disabled:cursor-not-allowed disabled:opacity-55"
              >
                {isSavingQr ? 'UPLOADING & SAVING...' : 'SAVE CHANGES'}
              </button>
            </div>
          </section>
        </div>
      </main>
    </div>
  );
}
