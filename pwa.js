if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js')
      .then((registration) => {
        registration.update().catch((error) => {
          console.warn('De controle op een Senergiek-appupdate is mislukt.', error);
        });
      })
      .catch((error) => {
        console.error('De offline ondersteuning kon niet worden gestart.', error);
      });
  });
}

const offlineDialogStyle = document.createElement('style');
offlineDialogStyle.textContent = `
  #senergiek-offline-dialog {
    width: min(440px, calc(100% - 32px));
    padding: 0;
    border: 1px solid #dcebf3;
    border-radius: 16px;
    color: #19384f;
    box-shadow: 0 16px 48px #102f4540;
  }
  #senergiek-offline-dialog::backdrop { background: #19384f80; }
  #senergiek-offline-dialog .senergiek-offline-card { padding: 24px; }
  #senergiek-offline-dialog h2 {
    margin: 0 0 10px;
    color: #237a43;
    font: 700 1.35rem/1.25 "Segoe UI", Arial, sans-serif;
  }
  #senergiek-offline-dialog p {
    margin: 0 0 20px;
    color: #587184;
    font: 16px/1.55 "Segoe UI", Arial, sans-serif;
  }
  #senergiek-offline-dialog button {
    min-height: 46px;
    padding: 10px 18px;
    border: 0;
    border-radius: 9px;
    background: #237a43;
    color: #fff;
    font: 700 16px/1.3 "Segoe UI", Arial, sans-serif;
    cursor: pointer;
  }
  #senergiek-offline-dialog button:focus-visible {
    outline: 3px solid #a9ddf4;
    outline-offset: 3px;
  }
`;
document.head.append(offlineDialogStyle);

const offlineDialog = document.createElement('dialog');
offlineDialog.id = 'senergiek-offline-dialog';
offlineDialog.setAttribute('aria-labelledby', 'senergiek-offline-title');
offlineDialog.setAttribute('aria-describedby', 'senergiek-offline-message');
offlineDialog.innerHTML = `
  <div class="senergiek-offline-card">
    <h2 id="senergiek-offline-title">Geen internetverbinding</h2>
    <p id="senergiek-offline-message">Deze externe pagina is nu niet bereikbaar. Controleer uw internetverbinding en probeer het opnieuw.</p>
    <button type="button">Sluiten</button>
  </div>
`;
document.body.append(offlineDialog);
offlineDialog.querySelector('button').addEventListener('click', () => offlineDialog.close());

function showOfflineMessage() {
  if (offlineDialog.open) return;
  if (typeof offlineDialog.showModal === 'function') offlineDialog.showModal();
  else offlineDialog.setAttribute('open', '');
}

async function externalPageIsReachable(url) {
  if (typeof window.fetch !== 'function') return navigator.onLine;

  const controller = typeof AbortController === 'function' ? new AbortController() : null;
  const timeoutId = controller
    ? window.setTimeout(() => controller.abort(), 6000)
    : null;

  try {
    await window.fetch(url, {
      method: 'HEAD',
      mode: 'no-cors',
      cache: 'no-store',
      redirect: 'follow',
      referrerPolicy: 'no-referrer',
      ...(controller ? { signal: controller.signal } : {})
    });
    // no-cors responses are opaque by design. A resolved request means the host responded;
    // do not inspect its status or body, which would be hidden by the same-origin policy.
    return true;
  } catch {
    // In no-cors mode a CORS response is opaque, not a rejected fetch. Rejection here
    // indicates a network failure or timeout, so navigator.onLine is not used as the verdict.
    return false;
  } finally {
    if (timeoutId !== null) window.clearTimeout(timeoutId);
  }
}

document.addEventListener('click', async (event) => {
  const target = event.target;
  const link = target instanceof Element ? target.closest('a[href]') : null;
  if (!link || link.hasAttribute('download')) return;

  let destination;
  try {
    destination = new URL(link.href, window.location.href);
  } catch {
    return;
  }

  if (!['http:', 'https:'].includes(destination.protocol)
    || destination.origin === window.location.origin) return;

  event.preventDefault();

  const opensNewTab = link.target.toLowerCase() === '_blank';
  let pendingTab = null;
  if (opensNewTab) {
    // Open synchronously during the user click so browsers do not block the later navigation.
    try {
      pendingTab = window.open('about:blank', '_blank');
      if (pendingTab) pendingTab.opener = null;
    } catch {
      pendingTab = null;
    }
  }

  const reachable = await externalPageIsReachable(destination.href);
  if (!reachable) {
    if (pendingTab && !pendingTab.closed) pendingTab.close();
    showOfflineMessage();
    return;
  }

  if (opensNewTab) {
    if (pendingTab && !pendingTab.closed) pendingTab.location.replace(destination.href);
    else if (!pendingTab) window.location.assign(destination.href);
    return;
  }

  window.location.assign(destination.href);
});
