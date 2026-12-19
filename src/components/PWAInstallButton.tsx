import { Download, Share, X } from 'lucide-react';
import { useState } from 'react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  compact?: boolean;
}

export function PWAInstallButton({ compact = false }: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) return null;

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => void install()}
        className={`pixel-btn inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0 border-2 border-[#072224] bg-[#16565a] text-[#eaf7f0] hover:bg-[#1d6e73] cursor-pointer font-semibold ${
          compact ? 'px-3 py-2 text-xs' : 'px-4 py-2.5 text-sm'
        }`}
      >
        <Download className="w-4 h-4 shrink-0" />
        <span>Install App</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className={`pixel-btn inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0 border-2 border-[#072224] bg-[#16565a] text-[#eaf7f0] hover:bg-[#1d6e73] cursor-pointer font-semibold ${
            compact ? 'px-3 py-2 text-xs' : 'px-4 py-2.5 text-sm'
          }`}
        >
          <Share className="w-4 h-4 shrink-0" />
          <span>Install</span>
        </button>

        {showIOSGuide && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4">
            <div className="animate-modal-pop pixel-panel w-full max-w-sm border-2 border-[#05191b] bg-[#0d3b3e] p-5 text-[#eaf7f0]">
              <div className="flex items-center justify-between gap-3">
                <h3 className="font-[family-name:var(--font-pixel)] text-base text-[#c9ebd8]">
                  Install on iPhone
                </h3>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  aria-label="Close"
                  className="p-1.5 text-[#9fd4b9] hover:text-white cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <ol className="mt-4 space-y-2.5 text-sm text-[#d4efe0] leading-relaxed list-decimal list-inside">
                <li>Tap the <strong>Share</strong> icon in Safari.</li>
                <li>Scroll down and tap <strong>Add to Home Screen</strong>.</li>
                <li>Launch TRAP DEVIL offline anytime.</li>
              </ol>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="pixel-btn-mint mt-5 w-full bg-[#c9ebd8] py-2.5 text-sm font-bold text-[#082729] hover:bg-[#dbf5e6] cursor-pointer"
              >
                Got it
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
}
