(() => {
  const $ = (id) => document.getElementById(id);
  const isBackendPage = location.port === '8000' || location.port === '8001';
  const reachableHost = location.hostname || '127.0.0.1';
  const queryApi = new URLSearchParams(location.search).get('api');
  const backendOrigin = window.SECUREPIXEL_API_URL || queryApi || (isBackendPage ? '' : `http://${reachableHost}:8000`);
  const API = `${backendOrigin}/api`;
  const DOWNLOADS = `${backendOrigin}/downloads`;
  const isAndroid = /Android/i.test(navigator.userAgent || '');
  let installPrompt = null;

  function setStatus(el, text, type = '') { el.textContent = text; el.className = `status ${type}`; }
  function setLoading(button, loading, label) { button.disabled = loading; button.classList.toggle('loading', loading); button.querySelector('span').textContent = loading ? 'Working…' : label; }
  function formatBytes(bytes) { if (!bytes) return '—'; if (bytes < 1024) return `${bytes} B`; if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`; return `${(bytes / 1024 / 1024).toFixed(1)} MB`; }
  function formatTime(value) { const date = new Date(value); return Number.isNaN(date.getTime()) ? '—' : date.toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }); }

  async function request(url, options = {}) {
    const response = await fetch(url, options);
    let body = {};
    try { body = await response.json(); } catch (_) { /* handled below */ }
    if (!response.ok) throw new Error(body.detail || `Request failed (${response.status})`);
    return body;
  }

  async function checkHealth() {
    const pill = $('connection-pill'); const label = $('api-status');
    try { const data = await request(`${API}/health`); pill.classList.add('online'); label.textContent = `${data.service} online`; } catch (_) { pill.classList.add('offline'); label.textContent = 'Start FastAPI backend'; }
  }

  function previewInput(inputId, previewId, chipId) {
    const input = $(inputId), preview = $(previewId), chip = $(chipId);
    input.addEventListener('change', () => { const file = input.files[0]; if (!file) return; preview.src = URL.createObjectURL(file); preview.classList.remove('hidden'); chip.textContent = `✓ ${file.name} · ${formatBytes(file.size)}`; chip.classList.remove('hidden'); });
  }
  previewInput('cover-image', 'cover-preview', 'cover-file-chip'); previewInput('stego-image', 'stego-input-preview', 'stego-file-chip');

  document.querySelectorAll('.eye').forEach((button) => button.addEventListener('click', () => { const input = $(button.dataset.target); input.type = input.type === 'password' ? 'text' : 'password'; button.textContent = input.type === 'password' ? 'Show' : 'Hide'; }));
  $('secret-message').addEventListener('input', (event) => { $('message-count').textContent = event.target.value.length.toLocaleString(); });

  function wireDrop(zoneId, inputId) {
    const zone = $(zoneId), input = $(inputId);
    zone.addEventListener('keydown', (event) => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); input.click(); } });
    ['dragenter', 'dragover'].forEach((name) => zone.addEventListener(name, (event) => { event.preventDefault(); zone.classList.add('drag'); }));
    ['dragleave', 'drop'].forEach((name) => zone.addEventListener(name, (event) => { event.preventDefault(); zone.classList.remove('drag'); }));
    zone.addEventListener('drop', (event) => { const file = event.dataTransfer.files[0]; if (!file) return; const transfer = new DataTransfer(); transfer.items.add(file); input.files = transfer.files; input.dispatchEvent(new Event('change')); });
  }
  wireDrop('cover-zone', 'cover-image'); wireDrop('stego-zone', 'stego-image');

  $('hide-btn').addEventListener('click', async () => {
    const image = $('cover-image').files[0], message = $('secret-message').value, password = $('hide-password').value, status = $('hide-status'), button = $('hide-btn');
    if (!image || !message.trim() || !password) return setStatus(status, 'Choose an image, enter a message, and provide a password.', 'error');
    const form = new FormData(); form.append('cover_image', image); form.append('message', message); form.append('password', password);
    setLoading(button, true, 'Encrypt & hide message'); setStatus(status, 'Encrypting and embedding your message…'); $('hide-result').classList.add('hidden');
    try {
      const data = await request(`${API}/hide`, { method: 'POST', body: form });
      $('stego-preview').src = data.image_base64; $('download-link').href = `${DOWNLOADS}/${encodeURIComponent(data.filename)}`;
      const m = data.metrics; $('metrics').innerHTML = `<div class="metric"><b>${m.psnr_db} dB</b><small>PSNR</small></div><div class="metric"><b>${m.ssim}</b><small>SSIM</small></div><div class="metric"><b>${formatBytes(m.capacity_bytes)}</b><small>Capacity</small></div>`;
      $('hide-result').classList.remove('hidden'); setStatus(status, 'Your encrypted stego image is ready.', 'ok'); await loadHistory();
    } catch (error) { setStatus(status, error.message, 'error'); } finally { setLoading(button, false, 'Encrypt & hide message'); }
  });

  $('extract-btn').addEventListener('click', async () => {
    const image = $('stego-image').files[0], password = $('extract-password').value, status = $('extract-status'), button = $('extract-btn');
    if (!image || !password) return setStatus(status, 'Choose a stego image and enter its password.', 'error');
    const form = new FormData(); form.append('stego_image', image); form.append('password', password);
    setLoading(button, true, 'Extract & decrypt'); setStatus(status, 'Reading and authenticating the hidden payload…'); $('extract-result').classList.add('hidden');
    try { const data = await request(`${API}/extract`, { method: 'POST', body: form }); $('message-output').textContent = data.message; $('extract-result').classList.remove('hidden'); setStatus(status, 'Message recovered successfully.', 'ok'); await loadHistory(); }
    catch (error) { setStatus(status, error.message, 'error'); } finally { setLoading(button, false, 'Extract & decrypt'); }
  });

  $('copy-btn').addEventListener('click', async () => { try { await navigator.clipboard.writeText($('message-output').textContent); $('copy-btn').textContent = 'Copied to clipboard'; setTimeout(() => { $('copy-btn').textContent = 'Copy message'; }, 1600); } catch (_) { setStatus($('extract-status'), 'Clipboard access is unavailable in this browser.', 'error'); } });

  async function loadHistory() {
    const list = $('history-list');
    try {
      const items = await request(`${API}/history`);
      if (!items.length) { list.innerHTML = '<div class="empty-history">No processing activity yet. Hide or extract a message to begin.</div>'; return; }
      list.innerHTML = items.slice(0, 8).map((item) => `<div class="history-row"><span class="operation ${item.operation.toLowerCase()}"><i>${item.operation === 'Hide' ? '↑' : '↓'}</i>${item.operation}</span><span class="history-file" title="${item.original_filename}">${item.original_filename}</span><span>${formatBytes(item.message_size)}</span><time>${formatTime(item.created_at)}</time></div>`).join('');
    } catch (_) { list.innerHTML = '<div class="empty-history">Backend history will appear here when FastAPI is running.</div>'; }
  }
  $('refresh-history').addEventListener('click', loadHistory);
  const menuTrigger = $('android-menu-trigger'), menu = $('android-menu'), menuBackdrop = $('android-menu-backdrop');
  const closeAndroidMenu = () => { menu.classList.add('hidden'); menuBackdrop.classList.add('hidden'); menuTrigger.setAttribute('aria-expanded', 'false'); document.body.classList.remove('menu-open'); };
  const openAndroidMenu = () => { menu.classList.remove('hidden'); menuBackdrop.classList.remove('hidden'); menuTrigger.setAttribute('aria-expanded', 'true'); document.body.classList.add('menu-open'); };
  if (isAndroid) menuTrigger.classList.remove('hidden');
  menuTrigger.addEventListener('click', () => menu.classList.contains('hidden') ? openAndroidMenu() : closeAndroidMenu());
  $('android-menu-close').addEventListener('click', closeAndroidMenu); menuBackdrop.addEventListener('click', closeAndroidMenu);
  menu.querySelectorAll('a').forEach((link) => link.addEventListener('click', closeAndroidMenu));
  window.addEventListener('keydown', (event) => { if (event.key === 'Escape') closeAndroidMenu(); });
  const showInstallButtons = () => { $('install-app').classList.remove('hidden'); $('android-install-menu').classList.add('available'); };
  const launchInstall = async () => { if (!installPrompt) return; installPrompt.prompt(); await installPrompt.userChoice; installPrompt = null; $('install-app').classList.add('hidden'); $('android-install-menu').classList.remove('available'); closeAndroidMenu(); };
  $('install-app').addEventListener('click', launchInstall); $('android-install-menu').addEventListener('click', launchInstall);
  window.addEventListener('beforeinstallprompt', (event) => { event.preventDefault(); installPrompt = event; showInstallButtons(); });
  window.addEventListener('appinstalled', () => { $('install-app').classList.add('hidden'); });
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) navigator.serviceWorker.register('service-worker.js').catch(() => {});
  checkHealth(); loadHistory();
})();
