import React, { useEffect, useState } from 'react';

// Small "add to home screen" banner.
// - Android / desktop Chrome & Edge: the browser fires `beforeinstallprompt`; we show an Install button that opens
//   the browser's own install dialog.
// - iPhone / iPad Safari: there is no install API, so we show a one-line tip ("Share, then Add to Home Screen").
// Hidden when the app is already running from the home screen, or after the visitor dismisses it.
const DISMISS_KEY = 'dce_install_dismissed';

function isStandalone() {
  return window.matchMedia?.('(display-mode: standalone)').matches || window.navigator.standalone === true;
}
function isIos() {
  const ua = window.navigator.userAgent || '';
  return /iphone|ipad|ipod/i.test(ua) || (/macintosh/i.test(ua) && navigator.maxTouchPoints > 1);
}
function wasDismissed() {
  try { return localStorage.getItem(DISMISS_KEY) === '1'; } catch (e) { return false; }
}

function InstallPrompt() {
  const [deferred, setDeferred] = useState(null);
  const [showIosTip, setShowIosTip] = useState(false);
  const [hidden, setHidden] = useState(() => isStandalone() || wasDismissed());

  useEffect(() => {
    if (hidden) return undefined;
    const onPrompt = (e) => { e.preventDefault(); setDeferred(e); };
    const onInstalled = () => setHidden(true);
    window.addEventListener('beforeinstallprompt', onPrompt);
    window.addEventListener('appinstalled', onInstalled);
    if (isIos()) setShowIosTip(true);
    return () => {
      window.removeEventListener('beforeinstallprompt', onPrompt);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, [hidden]);

  function dismiss() {
    try { localStorage.setItem(DISMISS_KEY, '1'); } catch (e) { /* storage unavailable */ }
    setHidden(true);
  }

  async function install() {
    if (!deferred) return;
    deferred.prompt();
    try { await deferred.userChoice; } catch (e) { /* ignore */ }
    setDeferred(null);
    setHidden(true);
  }

  if (hidden || (!deferred && !showIosTip)) return null;

  return (
    <div className="install-banner" role="region" aria-label="Install app">
      <img src="/icon-192.png" alt="" className="install-icon" />
      {deferred ? (
        <>
          <span className="install-text">Get Dane County Events on your home screen.</span>
          <button type="button" className="install-btn" onClick={install}>Install</button>
        </>
      ) : (
        <span className="install-text">
          Add this to your home screen: tap <strong>Share</strong> then <strong>Add to Home Screen</strong>.
        </span>
      )}
      <button type="button" className="install-close" aria-label="Dismiss" onClick={dismiss}>×</button>
    </div>
  );
}

export default InstallPrompt;
