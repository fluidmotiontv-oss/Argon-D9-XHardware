import React, { useState } from 'react';
import { Download, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  variant?: 'primary' | 'secondary';
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({ variant = 'secondary' }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  const baseClass =
    variant === 'primary'
      ? 'inline-flex items-center justify-center gap-2 min-h-[44px] px-5 py-2.5 text-sm font-medium bg-blue-700 text-white rounded-lg hover:bg-blue-800 transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700'
      : 'inline-flex items-center justify-center gap-2 min-h-[44px] px-5 py-2.5 text-sm font-medium bg-white text-slate-900 border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900';

  if (isInstallable) {
    return (
      <button type="button" onClick={install} className={baseClass}>
        <Download className="w-4 h-4" />
        Install App
      </button>
    );
  }

  return (
    <>
      <button type="button" onClick={() => setShowGuide(true)} className={baseClass}>
        <Smartphone className="w-4 h-4" />
        {isIOS ? 'Install on iOS' : 'Install PWA'}
      </button>

      {showGuide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 backdrop-blur-xs p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="pwa-install-title"
        >
          <div className="w-full max-w-md rounded-xl bg-white border border-slate-200 p-6 shadow-xl">
            <div className="flex items-start justify-between gap-4">
              <h3 id="pwa-install-title" className="text-lg font-semibold text-slate-900">
                Install Argon Dragon 9
              </h3>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition-colors cursor-pointer"
                aria-label="Close install instructions"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            {isIOS ? (
              <ol className="mt-4 space-y-2.5 text-sm text-slate-600 leading-relaxed list-decimal list-inside">
                <li>
                  Tap the <strong className="font-semibold text-slate-900">Share</strong> button in
                  Safari&apos;s toolbar.
                </li>
                <li>
                  Scroll down and select{' '}
                  <strong className="font-semibold text-slate-900">Add to Home Screen</strong>.
                </li>
                <li>
                  Confirm <strong className="font-semibold text-slate-900">Argon 9</strong> to launch
                  in standalone mode with offline catalog support.
                </li>
              </ol>
            ) : (
              <div className="mt-4 space-y-2.5 text-sm text-slate-600 leading-relaxed">
                <p>
                  Argon Dragon 9 runs with an active Workbox service worker and standalone Web App
                  Manifest.
                </p>
                <p>
                  To install directly on desktop or Android, use your browser&apos;s{' '}
                  <strong className="font-semibold text-slate-900">Install App</strong> address-bar
                  icon or menu entry when opened outside an embedded iframe.
                </p>
              </div>
            )}
            <div className="mt-6 flex justify-end">
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="min-h-[44px] px-5 py-2 text-sm font-medium bg-slate-900 text-white rounded-lg hover:bg-slate-800 transition-colors cursor-pointer"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
