import { useState } from 'react';
import { CheckCircle2, Download, PlusSquare, Share, X } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  variant?: 'header' | 'drawer' | 'footer';
  className?: string;
}

export function PWAInstallButton({ variant = 'header', className = '' }: PWAInstallButtonProps) {
  const { lang } = useLanguage();
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [guideOpen, setGuideOpen] = useState(false);

  const labelInstall = lang === 'hi' ? 'ऐप इंस्टॉल करें' : 'Install App';
  const labelInstalled = lang === 'hi' ? 'इंस्टॉल है' : 'Installed';

  if (isInstalled) {
    if (variant === 'header') {
      return (
        <span
          className={`inline-flex items-center gap-1 text-[#E09F24] text-[11px] font-medium whitespace-nowrap ${className}`}
          aria-label={labelInstalled}
        >
          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>{labelInstalled}</span>
        </span>
      );
    }

    return (
      <div
        className={`inline-flex items-center justify-center gap-2 text-xs font-medium text-[#2A6345] ${
          variant === 'drawer'
            ? 'w-full min-h-[44px] px-4 border border-[#2A6345]/30 bg-[#2A6345]/8 rounded-sm'
            : ''
        } ${className}`}
      >
        <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
        <span>{lang === 'hi' ? 'ऐप के रूप में इंस्टॉल है' : 'App Installed'}</span>
      </div>
    );
  }

  // Hide in the compact desktop header sub-bar unless a native prompt or iOS device is detected
  if (variant === 'header' && !isInstallable && !isIOS) {
    return null;
  }

  const handleClick = async () => {
    if (isInstallable) {
      await install();
      return;
    }
    setGuideOpen(true);
  };

  const buttonClasses =
    variant === 'header'
      ? 'inline-flex items-center gap-1.5 text-[#E09F24] hover:text-[#FAF7F1] text-[11px] font-semibold whitespace-nowrap cursor-pointer transition-colors'
      : variant === 'drawer'
        ? 'w-full min-h-[48px] px-4 border border-[#9A7434] bg-[#FAF7F1] text-[#1E2852] hover:bg-[#ECE4D6] text-sm font-medium inline-flex items-center justify-center gap-2 rounded-sm cursor-pointer transition-colors'
        : 'inline-flex items-center gap-1.5 min-h-[40px] px-3 border border-[#1E2852]/30 bg-[#FAF7F1] text-[#1E2852] hover:bg-[#1E2852] hover:text-[#FAF7F1] text-xs font-medium rounded-sm cursor-pointer transition-colors whitespace-nowrap';

  return (
    <>
      <button
        type="button"
        onClick={() => void handleClick()}
        className={`${buttonClasses} ${className}`}
        aria-label={labelInstall}
      >
        <Download className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        <span>{labelInstall}</span>
      </button>

      {guideOpen && (
        <div
          className="fixed inset-0 z-[70] flex items-center justify-center bg-[#1F1B18]/55 p-4"
          role="dialog"
          aria-modal="true"
          aria-label={lang === 'hi' ? 'ऐप इंस्टॉल निर्देश' : 'Install KalasanskritiBazar'}
        >
          <div className="w-full max-w-sm bg-[#FAF7F1] text-[#1F1B18] border border-[#DDD2C0] rounded-sm p-6 shadow-xl space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <img
                  src="/pwa-192x192.png"
                  alt="KalasanskritiBazar"
                  width={44}
                  height={44}
                  className="w-11 h-11 rounded-md shrink-0"
                />
                <div className="min-w-0">
                  <h3 className="font-display text-xl font-bold text-[#1E2852] leading-tight">
                    {lang === 'hi' ? 'होम स्क्रीन पर जोड़ें' : 'Install KalasanskritiBazar'}
                  </h3>
                  <p className="text-xs text-[#635A50]">
                    {isIOS
                      ? 'iPhone / iPad Safari'
                      : lang === 'hi'
                        ? 'ब्राउज़र मेनू से इंस्टॉल करें'
                        : 'Direct from your browser'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setGuideOpen(false)}
                aria-label={lang === 'hi' ? 'बंद करें' : 'Close'}
                className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center text-[#635A50] hover:text-[#1F1B18] cursor-pointer"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            {isIOS ? (
              <ol className="space-y-3 text-sm text-[#1F1B18] leading-relaxed">
                <li className="flex items-start gap-2.5">
                  <span className="mt-0.5 inline-flex items-center justify-center w-6 h-6 rounded-sm bg-[#ECE4D6] text-[#1E2852] shrink-0">
                    <Share className="w-3.5 h-3.5" aria-hidden="true" />
                  </span>
                  <span>
                    {lang === 'hi' ? (
                      <>
                        Safari टूलबार में <strong>Share</strong> बटन दबाएँ।
                      </>
                    ) : (
                      <>
                        Tap the <strong>Share</strong> button in the Safari toolbar.
                      </>
                    )}
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="mt-0.5 inline-flex items-center justify-center w-6 h-6 rounded-sm bg-[#ECE4D6] text-[#1E2852] shrink-0">
                    <PlusSquare className="w-3.5 h-3.5" aria-hidden="true" />
                  </span>
                  <span>
                    {lang === 'hi' ? (
                      <>
                        नीचे स्क्रॉल करके <strong>Add to Home Screen</strong> चुनें और{' '}
                        <strong>Add</strong> दबाएँ।
                      </>
                    ) : (
                      <>
                        Scroll down, tap <strong>Add to Home Screen</strong>, and confirm{' '}
                        <strong>Add</strong>.
                      </>
                    )}
                  </span>
                </li>
              </ol>
            ) : (
              <p className="text-sm text-[#1F1B18] leading-relaxed">
                {lang === 'hi'
                  ? 'Chrome या Edge में पता पट्टी (address bar) के दाईं ओर स्थित इंस्टॉल आइकन दबाएँ, या ब्राउज़र मेनू खोलकर "Install app" / "Add to Home screen" चुनें।'
                  : 'In Chrome or Edge, click the install icon on the right side of the address bar, or open the browser menu and select "Install app" or "Add to Home screen".'}
              </p>
            )}

            <button
              type="button"
              onClick={() => setGuideOpen(false)}
              className="w-full min-h-[44px] bg-[#1E2852] hover:bg-[#161E3E] text-[#FAF7F1] text-sm font-medium rounded-sm cursor-pointer transition-colors"
            >
              {lang === 'hi' ? 'समझ गया' : 'Got it'}
            </button>
          </div>
        </div>
      )}
    </>
  );
}
