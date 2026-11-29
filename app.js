const urlInput = document.getElementById('urlInput');
const tabCountInput = document.getElementById('tabCount');
const launchBtn = document.getElementById('launchBtn');
const gridColsSelect = document.getElementById('gridCols');
const proxyToggle = document.getElementById('proxyToggle');
const muteToggle = document.getElementById('muteToggle');
const lazyToggle = document.getElementById('lazyToggle');
const reloadAllBtn = document.getElementById('reloadAllBtn');
const saveWorkspaceBtn = document.getElementById('saveWorkspaceBtn');
const clearAllBtn = document.getElementById('clearAllBtn');
const tabsGrid = document.getElementById('tabsGrid');
const emptyState = document.getElementById('emptyState');
const statusPill = document.getElementById('statusPill');
const loadedPill = document.getElementById('loadedPill');
const workspaceList = document.getElementById('workspaceList');

const STORAGE_KEY = 'multiview_pro_workspaces_v3';
let activeTabs = [];
let loadedCount = 0;
let lazyObserver = null;

function parseUrlClientFallback(rawUrl, mute, useProxy) {
  let url = rawUrl.trim();
  if (!/^https?:\/\//i.test(url)) url = 'https://' + url;
  const parsed = new URL(url);
  const host = parsed.hostname.replace('www.', '').toLowerCase();
  let ytId = null;

  if (host === 'youtu.be') {
    ytId = parsed.pathname.slice(1).split('/')[0];
  } else if (host === 'youtube.com' || host === 'm.youtube.com') {
    if (parsed.pathname === '/watch') ytId = parsed.searchParams.get('v');
    else if (parsed.pathname.startsWith('/shorts/')) ytId = parsed.pathname.split('/shorts/')[1].split('/')[0];
    else if (parsed.pathname.startsWith('/live/')) ytId = parsed.pathname.split('/live/')[1].split('/')[0];
    else if (parsed.pathname.startsWith('/embed/')) ytId = parsed.pathname.split('/embed/')[1].split('/')[0];
  }

  if (ytId) {
    const params = new URLSearchParams({
      rel: '0',
      modestbranding: '1',
      mute: mute ? '1' : '0',
      autoplay: '0'
    });
    return {
      type: 'youtube',
      originalUrl: url,
      embedUrl: `https://www.youtube.com/embed/${ytId}?${params.toString()}`
    };
  }

  return {
    type: 'website',
    originalUrl: url,
    embedUrl: useProxy ? `/api/proxy?url=${encodeURIComponent(url)}` : url
  };
}

async function resolveUrl(rawUrl, forceProxy = null) {
  const useProxy = forceProxy !== null ? forceProxy : proxyToggle.checked;
  try {
    const res = await fetch('/api/parse-url', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        url: rawUrl,
        mute: muteToggle.checked,
        autoplay: false,
        useProxy
      })
    });
    if (res.ok) {
      return await res.json();
    }
  } catch (err) {
    // Fallback to client-side parser
  }
  return parseUrlClientFallback(rawUrl, muteToggle.checked, useProxy);
}

function updateStatus() {
  statusPill.textContent = `${activeTabs.length} Tab${activeTabs.length === 1 ? '' : 's'} Active`;
  loadedPill.textContent = `${loadedCount} Loaded`;
  emptyState.style.display = activeTabs.length === 0 ? 'block' : 'none';
}

function mountIframe(card, tabObj) {
  const body = card.querySelector('.tab-body');
  if (body.dataset.loaded === 'true') return;

  body.dataset.loaded = 'true';
  body.innerHTML = '';

  const iframe = document.createElement('iframe');
  iframe.className = 'tab-frame';
  iframe.src = tabObj.embedUrl;
  iframe.allow = 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen';
  iframe.allowFullscreen = true;
  iframe.referrerPolicy = 'strict-origin-when-cross-origin';

  body.appendChild(iframe);
  loadedCount++;
  updateStatus();
}

function setupObserver() {
  if (lazyObserver) lazyObserver.disconnect();
  lazyObserver = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        const card = entry.target;
        const tabId = card.dataset.id;
        const tabObj = activeTabs.find(t => t.id === tabId);
        if (tabObj) {
          mountIframe(card, tabObj);
        }
        lazyObserver.unobserve(card);
      }
    });
  }, { rootMargin: '250px' });
}

function createTabCard(tabObj, index) {
  const card = document.createElement('div');
  card.className = 'tab-card';
  card.dataset.id = tabObj.id;

  const isProxied = tabObj.embedUrl.startsWith('/api/proxy');

  card.innerHTML = `
    <div class="tab-header">
      <span class="tab-badge">#${index + 1}</span>
      <input type="text" class="tab-url-input" value="${tabObj.originalUrl}" title="Edit URL and press Enter" />
      <button class="icon-btn proxy-btn ${isProxied ? 'proxy-active' : ''}" title="Toggle Proxy Mode for this tab (if website is blocked)">⚡</button>
      <button class="icon-btn reload-btn" title="Reload tab">↻</button>
      <button class="icon-btn ext-btn" title="Open in new browser tab">↗</button>
      <button class="icon-btn expand-btn" title="Expand / Fullscreen">⛶</button>
      <button class="icon-btn close-btn" title="Close tab">✕</button>
    </div>
    <div class="tab-body" data-loaded="false">
      <div class="tab-placeholder">Loading tab #${index + 1}...</div>
    </div>
  `;

  const input = card.querySelector('.tab-url-input');
  const body = card.querySelector('.tab-body');
  const proxyBtn = card.querySelector('.proxy-btn');

  input.addEventListener('keydown', async (e) => {
    if (e.key === 'Enter') {
      try {
        const parsed = await resolveUrl(input.value, proxyBtn.classList.contains('proxy-active'));
        tabObj.originalUrl = parsed.originalUrl;
        tabObj.embedUrl = parsed.embedUrl;
        tabObj.type = parsed.type;
        input.value = parsed.originalUrl;
        const existingIframe = body.querySelector('.tab-frame');
        if (existingIframe) {
          existingIframe.src = parsed.embedUrl;
        } else {
          mountIframe(card, tabObj);
        }
      } catch (err) {
        alert('Invalid URL');
      }
    }
  });

  // Per-tab Proxy Toggle
  proxyBtn.addEventListener('click', async () => {
    if (tabObj.type === 'youtube') {
      alert('YouTube videos direct embed player mein best chalte hain (Proxy ki zaroorat nahi).');
      return;
    }
    const nextProxy = !proxyBtn.classList.contains('proxy-active');
    proxyBtn.classList.toggle('proxy-active', nextProxy);
    const parsed = await resolveUrl(tabObj.originalUrl, nextProxy);
    tabObj.embedUrl = parsed.embedUrl;
    const existingIframe = body.querySelector('.tab-frame');
    if (existingIframe) {
      existingIframe.src = parsed.embedUrl;
    } else {
      mountIframe(card, tabObj);
    }
  });

  card.querySelector('.reload-btn').addEventListener('click', () => {
    const existingIframe = body.querySelector('.tab-frame');
    if (existingIframe) {
      existingIframe.src = tabObj.embedUrl;
    } else {
      mountIframe(card, tabObj);
    }
  });

  card.querySelector('.ext-btn').addEventListener('click', () => {
    window.open(tabObj.originalUrl, '_blank', 'noopener,noreferrer');
  });

  card.querySelector('.expand-btn').addEventListener('click', () => {
    card.classList.toggle('expanded');
  });

  card.querySelector('.close-btn').addEventListener('click', () => {
    if (body.dataset.loaded === 'true') loadedCount = Math.max(0, loadedCount - 1);
    activeTabs = activeTabs.filter(t => t.id !== tabObj.id);
    card.remove();
    updateStatus();
  });

  return card;
}

function renderTabs() {
  tabsGrid.querySelectorAll('.tab-card').forEach(el => el.remove());
  loadedCount = 0;
  setupObserver();

  const useLazy = lazyToggle.checked;
  const fragment = document.createDocumentFragment();

  activeTabs.forEach((tab, idx) => {
    const card = createTabCard(tab, idx);
    fragment.appendChild(card);
    if (useLazy) {
      lazyObserver.observe(card);
    } else {
      mountIframe(card, tab);
    }
  });

  tabsGrid.appendChild(fragment);
  updateStatus();
}

async function openMultipleTabs(countOverride) {
  const rawUrl = urlInput.value.trim();
  if (!rawUrl) {
    alert('Pehle koi YouTube link ya Website URL enter karein.');
    urlInput.focus();
    return;
  }

  let count = countOverride || parseInt(tabCountInput.value, 10) || 10;
  if (count < 1) count = 1;

  if (count >= 100 && !lazyToggle.checked) {
    const proceed = confirm(
      `Aapne ${count} tabs bina Smart Load ke select kiye hain. Isse browser slow ya hang ho sakta hai. Continue karein?`
    );
    if (!proceed) return;
  }

  try {
    const parsed = await resolveUrl(rawUrl);
    activeTabs = [];
    const baseId = Date.now();
    for (let i = 0; i < count; i++) {
      activeTabs.push({
        id: `${baseId}-${i}`,
        type: parsed.type,
        originalUrl: parsed.originalUrl,
        embedUrl: parsed.embedUrl
      });
    }
    renderTabs();
  } catch (err) {
    alert('Error: Valid URL enter karein.');
  }
}

launchBtn.addEventListener('click', () => openMultipleTabs());

urlInput.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') openMultipleTabs();
});

document.querySelectorAll('.chip[data-count]').forEach(btn => {
  btn.addEventListener('click', () => {
    const c = parseInt(btn.dataset.count, 10);
    tabCountInput.value = c;
    if (urlInput.value.trim()) {
      openMultipleTabs(c);
    }
  });
});

gridColsSelect.addEventListener('change', () => {
  tabsGrid.className = `tabs-grid cols-${gridColsSelect.value}`;
});

reloadAllBtn.addEventListener('click', () => {
  tabsGrid.querySelectorAll('.tab-card').forEach((card) => {
    const frame = card.querySelector('.tab-frame');
    if (frame) {
      const tabObj = activeTabs.find(t => t.id === card.dataset.id);
      if (tabObj) frame.src = tabObj.embedUrl;
    }
  });
});

clearAllBtn.addEventListener('click', () => {
  activeTabs = [];
  loadedCount = 0;
  if (lazyObserver) lazyObserver.disconnect();
  tabsGrid.querySelectorAll('.tab-card').forEach(el => el.remove());
  updateStatus();
});

// LocalStorage Workspace Save & Load
function getWorkspaces() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
  } catch {
    return [];
  }
}

function renderWorkspaces() {
  const list = getWorkspaces();
  workspaceList.innerHTML = '';

  if (!list.length) {
    workspaceList.innerHTML = '<span class="muted-text">No saved setups yet</span>';
    return;
  }

  list.forEach(ws => {
    const chip = document.createElement('button');
    chip.className = 'chip';
    chip.textContent = `${ws.name} (${ws.count})`;
    chip.title = 'Click to load workspace';
    chip.addEventListener('click', async () => {
      urlInput.value = ws.sampleUrl;
      tabCountInput.value = ws.count;
      gridColsSelect.value = ws.columns || 'auto';
      tabsGrid.className = `tabs-grid cols-${gridColsSelect.value}`;
      await openMultipleTabs(ws.count);
    });
    workspaceList.appendChild(chip);
  });
}

saveWorkspaceBtn.addEventListener('click', () => {
  if (!activeTabs.length) {
    alert('Save karne ke liye pehle kuch tabs open karein.');
    return;
  }
  const name = prompt('Workspace ka naam dein (e.g. 100 Tabs, Study Setup):');
  if (!name || !name.trim()) return;

  const list = getWorkspaces();
  list.unshift({
    id: Date.now().toString(),
    name: name.trim().slice(0, 30),
    count: activeTabs.length,
    sampleUrl: activeTabs[0].originalUrl,
    columns: gridColsSelect.value
  });
  localStorage.setItem(STORAGE_KEY, JSON.stringify(list.slice(0, 12)));
  renderWorkspaces();
});

renderWorkspaces();
updateStatus();
