const STORAGE_KEYS = {
  SETTINGS: 'kwitansipro_settings_v2',
  HISTORY: 'kwitansipro_history_v2',
  COUNTER: 'kwitansipro_counter_v2',
  TEMPLATE: 'kwitansipro_template_v2',
  THEME: 'kwitansipro_theme_v2'
};

const defaultSettings = {
  appName: 'KwitansiPro',
  appCopyright: '© 2026 KwitansiPro',
  namaUsaha: 'CV. NUSANTARA KREATIF MANDIRI',
  alamat: 'Jl. Diponegoro No. 88, Bandung, Jawa Barat',
  phone: '0812-3456-7890',
  email: 'billing@nusantarakreatif.id',
  kota: 'Bandung',
  penandatangan: 'Rina Kartika, S.E.',
  jabatan: 'Finance & Admin',
  logoDataUrl: '',
  signatureDataUrl: ''
};

let appSettings = { ...defaultSettings };
let currentTemplate = localStorage.getItem(STORAGE_KEYS.TEMPLATE) || 'klasik';
let currentWatermarkColor = 'emerald';
let receiptHistory = [];
let pendingDeleteId = null;

window.addEventListener('DOMContentLoaded', () => {
  initTheme();
  loadSettingsFromStorage();
  loadHistoryFromStorage();
  applyHeaderBranding();
  initDefaultFormValues();
  initSignatureCanvas();
  selectTemplate(currentTemplate, false);
  renderPreview();
  updateHistoryBadges();
  safeRenderIcons();
  updateOfflineIndicator();
  window.addEventListener('online', updateOfflineIndicator);
  window.addEventListener('offline', updateOfflineIndicator);
  window.addEventListener('resize', adjustPreviewScale);
});

function safeRenderIcons() {
  try {
    if (window.lucide && typeof window.lucide.createIcons === 'function') {
      window.lucide.createIcons();
    }
  } catch (e) {}
}

function updateOfflineIndicator() {
  const isOnline = navigator.onLine;
  const copyEl = document.getElementById('headerAppCopyright');
  if (!copyEl) return;
  const base = appSettings.appCopyright || defaultSettings.appCopyright;
  copyEl.textContent = isOnline ? base : `${base} • Offline`;
}

// ==================== TEMA GELAP / TERANG ====================
function initTheme() {
  try {
    const savedTheme = localStorage.getItem(STORAGE_KEYS.THEME);
    const prefersDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
    applyTheme(savedTheme ? savedTheme === 'dark' : prefersDark, false);
  } catch (e) {
    applyTheme(false, false);
  }
}

function toggleTheme() {
  applyTheme(!document.documentElement.classList.contains('dark'), true);
}

function applyTheme(isDark, notify = true) {
  document.documentElement.classList.toggle('dark', isDark);
  try {
    localStorage.setItem(STORAGE_KEYS.THEME, isDark ? 'dark' : 'light');
  } catch (e) {}
  const iconEl = document.getElementById('themeIcon');
  if (iconEl) iconEl.setAttribute('data-lucide', isDark ? 'sun' : 'moon');
  safeRenderIcons();
  if (notify) showToast(isDark ? 'Mode Gelap' : 'Mode Terang', 'info');
}

function applyHeaderBranding() {
  const nameEl = document.getElementById('headerAppName');
  const copyEl = document.getElementById('headerAppCopyright');
  if (nameEl) nameEl.textContent = appSettings.appName || defaultSettings.appName;
  if (copyEl) copyEl.textContent = appSettings.appCopyright || defaultSettings.appCopyright;
  document.title = `${appSettings.appName || 'KwitansiPro'} — Kwitansi Digital`;
  updateOfflineIndicator();
}

function previewHeaderLive() {
  const nameInput = document.getElementById('setAppName');
  const copyInput = document.getElementById('setAppCopyright');
  const nameEl = document.getElementById('headerAppName');
  const copyEl = document.getElementById('headerAppCopyright');
  if (nameEl && nameInput) nameEl.textContent = nameInput.value.trim() || defaultSettings.appName;
  if (copyEl && copyInput) copyEl.textContent = copyInput.value.trim() || defaultSettings.appCopyright;
}

// ==================== NAVIGASI SUB-VIEW MOBILE ====================
function setMobileSubView(mode) {
  const formPanel = document.getElementById('panel-form');
  const prevPanel = document.getElementById('panel-preview');
  const btnForm = document.getElementById('subBtn-form');
  const btnPrev = document.getElementById('subBtn-preview');
  if (!formPanel || !prevPanel || !btnForm || !btnPrev) return;

  if (mode === 'preview') {
    formPanel.classList.add('hidden', 'lg:block');
    prevPanel.classList.remove('hidden');
    btnPrev.className = 'py-2 rounded-lg text-xs font-bold bg-white text-blue-600 shadow-2xs transition flex items-center justify-center gap-1.5';
    btnForm.className = 'py-2 rounded-lg text-xs font-semibold text-slate-600 transition flex items-center justify-center gap-1.5';
    setTimeout(adjustPreviewScale, 30);
  } else {
    prevPanel.classList.add('hidden', 'lg:block');
    formPanel.classList.remove('hidden');
    btnForm.className = 'py-2 rounded-lg text-xs font-bold bg-white text-blue-600 shadow-2xs transition flex items-center justify-center gap-1.5';
    btnPrev.className = 'py-2 rounded-lg text-xs font-semibold text-slate-600 transition flex items-center justify-center gap-1.5';
  }
  safeRenderIcons();
}

// ==================== INISIALISASI & HELPER FORM ====================
function initDefaultFormValues() {
  const today = new Date();
  const yyyy = today.getFullYear();
  const mm = String(today.getMonth() + 1).padStart(2, '0');
  const dd = String(today.getDate()).padStart(2, '0');

  const tanggalEl = document.getElementById('inTanggal');
  const nomorEl = document.getElementById('inNomor');
  const pembayarEl = document.getElementById('inPembayar');
  const ketEl = document.getElementById('inKeterangan');
  const signerNameEl = document.getElementById('inSignerName');
  const signerTitleEl = document.getElementById('inSignerTitle');

  if (tanggalEl) tanggalEl.value = `${yyyy}-${mm}-${dd}`;
  const savedCounter = parseInt(localStorage.getItem(STORAGE_KEYS.COUNTER) || '1', 10);
  if (nomorEl) nomorEl.value = formatReceiptNumber(yyyy, mm, savedCounter);

  if (pembayarEl) pembayarEl.value = 'Bpk. Ahmad Fauzi';
  setNominal(2500000);
  if (ketEl) ketEl.value = 'Pembayaran Pelunasan Paket Pengembangan Sistem';
  if (signerNameEl) signerNameEl.value = appSettings.penandatangan;
  if (signerTitleEl) signerTitleEl.value = appSettings.jabatan;
}

function formatReceiptNumber(yyyy, mm, seq) {
  return `KWT/${yyyy}/${mm}/${String(seq).padStart(3, '0')}`;
}

function incrementReceiptNumber() {
  const nomorEl = document.getElementById('inNomor');
  if (!nomorEl) return;
  const currentVal = nomorEl.value.trim();
  const match = currentVal.match(/(\d+)$/);
  if (match) {
    const numStr = match[1];
    const nextNum = parseInt(numStr, 10) + 1;
    const padded = String(nextNum).padStart(numStr.length, '0');
    nomorEl.value = currentVal.slice(0, -numStr.length) + padded;
    localStorage.setItem(STORAGE_KEYS.COUNTER, String(nextNum));
  } else {
    const today = new Date();
    const nextCounter = parseInt(localStorage.getItem(STORAGE_KEYS.COUNTER) || '1', 10) + 1;
    localStorage.setItem(STORAGE_KEYS.COUNTER, String(nextCounter));
    nomorEl.value = formatReceiptNumber(
      today.getFullYear(),
      String(today.getMonth() + 1).padStart(2, '0'),
      nextCounter
    );
  }
  renderPreview();
  showToast('Nomor +1', 'info');
}

function resetFormNew() {
  const today = new Date();
  const yyyy = today.getFullYear();
  const mm = String(today.getMonth() + 1).padStart(2, '0');
  const dd = String(today.getDate()).padStart(2, '0');
  const counter = parseInt(localStorage.getItem(STORAGE_KEYS.COUNTER) || '1', 10);

  const setVal = (id, val) => {
    const el = document.getElementById(id);
    if (el) el.value = val;
  };

  setVal('inNomor', formatReceiptNumber(yyyy, mm, counter));
  setVal('inTanggal', `${yyyy}-${mm}-${dd}`);
  setVal('inStatus', 'LUNAS');
  setWatermarkColor('emerald', false);
  setVal('inMetode', 'Transfer Bank');
  setVal('inPembayar', '');
  setNominal(0);
  setVal('inKeterangan', '');
  setVal('inSignerName', appSettings.penandatangan);
  setVal('inSignerTitle', appSettings.jabatan);

  switchTab('buat');
  setMobileSubView('form');
  renderPreview();
  showToast('Form baru siap', 'success');
}

function setWatermarkColor(colorKey, shouldRender = true) {
  currentWatermarkColor = colorKey || 'emerald';
  document.querySelectorAll('.wm-color-btn').forEach(btn => {
    const isMatch = btn.getAttribute('data-wm-color') === currentWatermarkColor;
    btn.classList.toggle('ring-2', isMatch);
    btn.classList.toggle('ring-offset-1', isMatch);
    btn.classList.toggle('opacity-70', !isMatch);
    btn.classList.remove('ring-emerald-600', 'ring-amber-500', 'ring-rose-600', 'ring-blue-600', 'ring-slate-700');
    if (isMatch) {
      const ringClass = currentWatermarkColor === 'amber'
        ? 'ring-amber-500'
        : currentWatermarkColor === 'slate'
          ? 'ring-slate-700'
          : `ring-${currentWatermarkColor}-600`;
      btn.classList.add(ringClass);
    }
  });
  if (shouldRender) renderPreview();
}

function applyWatermarkPreset(text, colorKey) {
  const statusEl = document.getElementById('inStatus');
  if (statusEl) statusEl.value = text;
  setWatermarkColor(colorKey, false);
  renderPreview();
}

function addNominal(amount) {
  setNominal(getRawNominal() + amount);
}

function getRawNominal() {
  const inputEl = document.getElementById('inNominal');
  if (!inputEl) return 0;
  const digitsOnly = String(inputEl.value || '').replace(/\D/g, '');
  return digitsOnly ? parseInt(digitsOnly, 10) : 0;
}

function formatRupiahNumber(amount) {
  const num = Math.floor(Math.abs(Number(amount) || 0));
  return num.toLocaleString('id-ID');
}

function handleNominalInput(inputEl) {
  if (!inputEl) return;
  const digitsOnly = String(inputEl.value || '').replace(/\D/g, '');
  const amount = digitsOnly ? parseInt(digitsOnly, 10) : 0;
  inputEl.value = amount > 0 ? formatRupiahNumber(amount) : '';
  updateTerbilangUI(amount);
  renderPreview();
}

function setNominal(amount) {
  const inputEl = document.getElementById('inNominal');
  if (inputEl) {
    inputEl.value = amount > 0 ? formatRupiahNumber(amount) : '';
  }
  updateTerbilangUI(amount);
  renderPreview();
}

function angkaKeTerbilang(nilai) {
  nilai = Math.floor(Math.abs(Number(nilai) || 0));
  if (nilai === 0) return 'Nol';

  const satuan = [
    '', 'Satu', 'Dua', 'Tiga', 'Empat', 'Lima',
    'Enam', 'Tujuh', 'Delapan', 'Sembilan', 'Sepuluh', 'Sebelas'
  ];

  function konversi(n) {
    if (n < 12) return satuan[n];
    if (n < 20) return konversi(n - 10) + ' Belas';
    if (n < 100) return konversi(Math.floor(n / 10)) + ' Puluh' + (n % 10 !== 0 ? ' ' + konversi(n % 10) : '');
    if (n < 200) return 'Seratus' + (n % 100 !== 0 ? ' ' + konversi(n % 100) : '');
    if (n < 1000) return konversi(Math.floor(n / 100)) + ' Ratus' + (n % 100 !== 0 ? ' ' + konversi(n % 100) : '');
    if (n < 2000) return 'Seribu' + (n % 1000 !== 0 ? ' ' + konversi(n % 1000) : '');
    if (n < 1000000) return konversi(Math.floor(n / 1000)) + ' Ribu' + (n % 1000 !== 0 ? ' ' + konversi(n % 1000) : '');
    if (n < 1000000000) return konversi(Math.floor(n / 1000000)) + ' Juta' + (n % 1000000 !== 0 ? ' ' + konversi(n % 1000000) : '');
    if (n < 1000000000000) return konversi(Math.floor(n / 1000000000)) + ' Miliar' + (n % 1000000000 !== 0 ? ' ' + konversi(n % 1000000000) : '');
    return konversi(Math.floor(n / 1000000000000)) + ' Triliun' + (n % 1000000000000 !== 0 ? ' ' + konversi(n % 1000000000000) : '');
  }

  return konversi(nilai).replace(/\s+/g, ' ').trim();
}

function updateTerbilangUI(num) {
  const box = document.getElementById('terbilangPreviewBox');
  if (box) box.textContent = `# ${angkaKeTerbilang(num)} Rupiah #`;
}

function formatTanggalIndo(dateStr) {
  if (!dateStr) return '-';
  const bulan = [
    'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
    'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'
  ];
  const parts = dateStr.split('-');
  if (parts.length !== 3) return dateStr;
  return `${parseInt(parts[2], 10)} ${bulan[parseInt(parts[1], 10) - 1] || ''} ${parts[0]}`;
}

function escapeHTML(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

// ==================== NAVIGASI TAB UTAMA ====================
function switchTab(tabName) {
  ['buat', 'riwayat', 'profil'].forEach(t => {
    const viewEl = document.getElementById(`view-${t}`);
    if (viewEl) viewEl.classList.toggle('hidden', t !== tabName);

    const deskBtn = document.getElementById(`desk-tab-${t}`);
    if (deskBtn) {
      deskBtn.className = (t === tabName)
        ? 'px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-blue-600 text-white transition flex items-center gap-1.5'
        : 'px-3.5 py-1.5 rounded-lg text-xs font-semibold text-slate-300 hover:text-white transition flex items-center gap-1.5';
    }

    const mobBtn = document.getElementById(`mob-tab-${t}`);
    if (mobBtn) {
      mobBtn.classList.toggle('text-blue-600', t === tabName);
      mobBtn.classList.toggle('font-bold', t === tabName);
      mobBtn.classList.toggle('text-slate-500', t !== tabName);
      mobBtn.classList.toggle('font-medium', t !== tabName);
    }
  });

  if (tabName === 'buat') {
    setTimeout(adjustPreviewScale, 50);
  } else if (tabName === 'riwayat') {
    renderHistoryList();
  }
  safeRenderIcons();
}

// ==================== RENDER 4 TEMPLATE KWITANSI ====================
function selectTemplate(tplKey, notify = true) {
  currentTemplate = tplKey;
  try {
    localStorage.setItem(STORAGE_KEYS.TEMPLATE, tplKey);
  } catch (e) {}

  document.querySelectorAll('.tpl-btn').forEach(btn => {
    btn.classList.remove('border-blue-600', 'bg-blue-50/70');
    btn.classList.add('border-transparent');
  });

  const activeBtn = document.getElementById(`tpl-btn-${tplKey}`);
  if (activeBtn) {
    activeBtn.classList.remove('border-transparent');
    activeBtn.classList.add('border-blue-600', 'bg-blue-50/70');
  }

  renderPreview();
  if (notify) showToast(`Desain ${tplKey.toUpperCase()} dipilih`, 'info');
}

function getCurrentFormData() {
  const nominal = getRawNominal();
  const nomorEl = document.getElementById('inNomor');
  const tanggalEl = document.getElementById('inTanggal');
  const statusEl = document.getElementById('inStatus');
  const metodeEl = document.getElementById('inMetode');
  const pembayarEl = document.getElementById('inPembayar');
  const keteranganEl = document.getElementById('inKeterangan');
  const signerNameEl = document.getElementById('inSignerName');
  const signerTitleEl = document.getElementById('inSignerTitle');

  const rawTanggal = tanggalEl ? tanggalEl.value : '';
  const rawStatus = statusEl ? statusEl.value.trim() : 'LUNAS';
  const rawPembayar = pembayarEl ? pembayarEl.value.trim() : '';

  return {
    nomor: (nomorEl ? nomorEl.value.trim() : '') || 'KWT/2026/001',
    tanggal: rawTanggal,
    tanggalFormatted: formatTanggalIndo(rawTanggal),
    status: rawStatus,
    watermarkColor: currentWatermarkColor,
    metode: (metodeEl ? metodeEl.value : '') || 'Transfer Bank',
    pembayar: rawPembayar || '................................................',
    nominal: nominal,
    nominalFormatted: formatRupiahNumber(nominal),
    terbilang: `# ${angkaKeTerbilang(nominal)} Rupiah #`,
    keterangan: (keteranganEl ? keteranganEl.value.trim() : '') || 'Pembayaran transaksi',
    signerName: (signerNameEl ? signerNameEl.value.trim() : '') || appSettings.penandatangan || 'Admin',
    signerTitle: (signerTitleEl ? signerTitleEl.value.trim() : '') || appSettings.jabatan || ''
  };
}

function getWatermarkColors(colorKey, statusText) {
  const upper = (statusText || '').toUpperCase();
  let resolved = colorKey;
  if (!resolved) {
    if (upper.includes('BELUM') || upper.includes('BATAL') || upper.includes('VOID')) resolved = 'rose';
    else if (upper.includes('DP') || upper.includes('CICIL') || upper.includes('TERMIN')) resolved = 'amber';
    else resolved = 'emerald';
  }

  const palette = {
    emerald: { border: 'border-emerald-600', text: 'text-emerald-700' },
    amber: { border: 'border-amber-600', text: 'text-amber-700' },
    rose: { border: 'border-rose-600', text: 'text-rose-700' },
    blue: { border: 'border-blue-600', text: 'text-blue-700' },
    slate: { border: 'border-slate-700', text: 'text-slate-800' }
  };
  return palette[resolved] || palette.emerald;
}

function buildWatermarkHtml(status, colorKey, isPortrait = false) {
  const cleanText = (status || '').trim();
  if (!cleanText) return '';

  const colors = getWatermarkColors(colorKey, cleanText);
  const len = cleanText.length;

  let sizeClass = '';
  if (isPortrait) {
    if (len <= 8) sizeClass = 'text-3xl px-5 py-2 border-4';
    else if (len <= 16) sizeClass = 'text-2xl px-4 py-1.5 border-4';
    else sizeClass = 'text-lg px-3.5 py-1.5 border-[3px]';
  } else {
    if (len <= 8) sizeClass = 'text-5xl px-8 py-2.5';
    else if (len <= 16) sizeClass = 'text-4xl px-6 py-2';
    else if (len <= 26) sizeClass = 'text-2xl px-5 py-2';
    else sizeClass = 'text-xl px-4 py-1.5';
  }

  return `
    <div class="watermark-layer" aria-hidden="true">
      <div class="watermark-stamp ${colors.border} ${colors.text} ${sizeClass}">
        ${escapeHTML(cleanText)}
      </div>
    </div>
  `;
}

function renderPreview() {
  const data = getCurrentFormData();
  const prof = appSettings;
  const container = document.getElementById('receiptCaptureArea');
  if (!container) return;

  const hintEl = document.getElementById('summaryStatusHint');
  if (hintEl) {
    const wmLabel = data.status ? data.status : 'Tanpa Watermark';
    hintEl.textContent = `${wmLabel} • ${data.metode.split(' ')[0]}`;
  }

  const contactLine = [prof.phone ? `Telp/WA: ${prof.phone}` : '', prof.email].filter(Boolean).join(' | ');

  const logoHtml = prof.logoDataUrl
    ? `<img src="${prof.logoDataUrl}" alt="Logo" class="h-12 w-12 object-contain rounded-lg shrink-0" />`
    : `<div class="h-12 w-12 rounded-xl bg-slate-900 text-white flex items-center justify-center font-bold text-lg shrink-0">${escapeHTML((prof.namaUsaha || 'K')[0])}</div>`;

  const sigHtml = prof.signatureDataUrl
    ? `<img src="${prof.signatureDataUrl}" alt="TTD" class="h-14 max-w-[150px] object-contain mx-auto -mb-2" />`
    : `<div class="h-12"></div>`;

  if (currentTemplate === 'klasik') {
    container.style.width = '780px';
    container.innerHTML = `
      <div class="p-6 bg-white border-[3px] border-blue-950 relative">
        ${buildWatermarkHtml(data.status, data.watermarkColor, false)}
        <div class="border border-blue-900/40 p-5 receipt-foreground bg-transparent">
          <div class="flex items-start justify-between border-b-2 border-blue-950 pb-4 gap-4">
            <div class="flex items-center gap-3.5">
              ${logoHtml}
              <div>
                <div class="font-extrabold text-lg text-blue-950 tracking-tight uppercase">${escapeHTML(prof.namaUsaha)}</div>
                <div class="text-[11px] text-slate-600 mt-0.5">${escapeHTML(prof.alamat)}</div>
                <div class="text-[11px] text-slate-500">${escapeHTML(contactLine)}</div>
              </div>
            </div>
            <div class="text-right shrink-0">
              <div class="font-serif text-2xl font-bold tracking-widest text-blue-950 uppercase">KWITANSI</div>
              <div class="mt-1 inline-block bg-blue-950 text-white font-mono text-xs px-2.5 py-1 rounded">
                No: ${escapeHTML(data.nomor)}
              </div>
              <div class="text-[11px] text-slate-500 mt-1">Metode: <strong class="text-slate-700">${escapeHTML(data.metode)}</strong></div>
            </div>
          </div>

          <div class="mt-5 space-y-3.5 text-sm">
            <div class="grid grid-cols-12 items-baseline gap-2">
              <div class="col-span-3 font-semibold text-slate-600">Sudah Terima Dari</div>
              <div class="col-span-9 border-b border-dotted border-slate-400 pb-1 font-bold text-slate-900 text-base">
                ${escapeHTML(data.pembayar)}
              </div>
            </div>

            <div class="grid grid-cols-12 items-center gap-2">
              <div class="col-span-3 font-semibold text-slate-600">Banyaknya Uang</div>
              <div class="col-span-9 bg-blue-50/55 border border-blue-900/30 px-3.5 py-2.5 rounded font-serif italic font-semibold text-blue-950 text-sm">
                ${escapeHTML(data.terbilang)}
              </div>
            </div>

            <div class="grid grid-cols-12 items-start gap-2">
              <div class="col-span-3 font-semibold text-slate-600 pt-1">Untuk Pembayaran</div>
              <div class="col-span-9 border-b border-dotted border-slate-400 pb-2 text-slate-800 leading-relaxed min-h-[48px]">
                ${escapeHTML(data.keterangan)}
              </div>
            </div>
          </div>

          <div class="mt-6 pt-3 flex items-end justify-between gap-4">
            <div class="inline-flex items-center bg-blue-50/65 border-2 border-blue-950 px-5 py-2.5 rounded-sm">
              <span class="font-bold text-blue-950 text-sm mr-2">Terbilang Rp</span>
              <span class="font-mono font-extrabold text-xl text-blue-950">${escapeHTML(data.nominalFormatted)},-</span>
            </div>

            <div class="text-center min-w-[200px]">
              <div class="text-xs text-slate-600">${escapeHTML(prof.kota)}, ${escapeHTML(data.tanggalFormatted)}</div>
              <div class="text-[11px] font-semibold text-slate-500 mt-0.5">Penerima / Kasir,</div>
              <div class="my-1 flex items-center justify-center min-h-[54px]">
                ${sigHtml}
              </div>
              <div class="font-bold text-xs text-slate-900 border-t border-slate-800 pt-1 px-3 inline-block">
                ${escapeHTML(data.signerName)}
              </div>
              <div class="text-[10px] text-slate-500">${escapeHTML(data.signerTitle)}</div>
            </div>
          </div>
        </div>
      </div>
    `;
  } else if (currentTemplate === 'modern') {
    container.style.width = '780px';
    container.innerHTML = `
      <div class="bg-white p-8 relative border border-slate-200">
        ${buildWatermarkHtml(data.status, data.watermarkColor, false)}
        <div class="absolute top-0 inset-x-0 h-2.5 bg-gradient-to-r from-indigo-600 via-blue-600 to-cyan-500 z-20"></div>

        <div class="receipt-foreground bg-transparent">
          <div class="flex items-start justify-between gap-4 pt-2">
            <div class="flex items-center gap-3.5">
              ${logoHtml}
              <div>
                <h3 class="font-extrabold text-lg text-slate-900 tracking-tight">${escapeHTML(prof.namaUsaha)}</h3>
                <p class="text-[11px] text-slate-500 mt-0.5">${escapeHTML(prof.alamat)}</p>
                <p class="text-[11px] text-slate-500">${escapeHTML(contactLine)}</p>
              </div>
            </div>

            <div class="text-right">
              <span class="text-[11px] font-bold uppercase tracking-[0.2em] text-indigo-600 block">Tanda Terima</span>
              <h2 class="text-2xl font-extrabold text-slate-900 tracking-tight">KWITANSI</h2>
              <div class="font-mono text-xs text-slate-500 mt-0.5">#${escapeHTML(data.nomor)}</div>
            </div>
          </div>

          <div class="grid grid-cols-2 gap-4 my-6 p-4 rounded-2xl bg-slate-50/55 border border-slate-200/80">
            <div>
              <div class="text-[10px] font-bold uppercase tracking-wider text-slate-400">Diterima Dari</div>
              <div class="font-bold text-sm text-slate-900 mt-0.5">${escapeHTML(data.pembayar)}</div>
            </div>
            <div class="text-right">
              <div class="text-[10px] font-bold uppercase tracking-wider text-slate-400">Tanggal & Metode</div>
              <div class="font-semibold text-sm text-slate-800 mt-0.5">${escapeHTML(data.tanggalFormatted)}</div>
              <div class="text-[11px] text-slate-500">${escapeHTML(data.metode)}</div>
            </div>
          </div>

          <div class="space-y-4">
            <div>
              <div class="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-1">Untuk Pembayaran</div>
              <div class="p-4 rounded-xl border border-slate-200/85 bg-white/55 text-sm text-slate-800 font-medium leading-relaxed">
                ${escapeHTML(data.keterangan)}
              </div>
            </div>

            <div class="p-3.5 rounded-xl bg-indigo-50/55 border border-indigo-100">
              <div class="text-[10px] font-bold uppercase tracking-wider text-indigo-500">Terbilang</div>
              <div class="text-xs sm:text-sm italic font-semibold text-indigo-950 mt-0.5">${escapeHTML(data.terbilang)}</div>
            </div>
          </div>

          <div class="mt-7 pt-5 border-t border-slate-200 flex items-end justify-between">
            <div class="bg-slate-900 text-white px-6 py-3.5 rounded-2xl">
              <div class="text-[10px] uppercase tracking-widest text-slate-400 font-semibold">Total Diterima</div>
              <div class="font-mono text-2xl font-extrabold text-white mt-0.5">Rp ${escapeHTML(data.nominalFormatted)}</div>
            </div>

            <div class="text-center min-w-[190px]">
              <div class="text-xs text-slate-500">${escapeHTML(prof.kota)}, ${escapeHTML(data.tanggalFormatted)}</div>
              <div class="my-1 flex items-center justify-center min-h-[54px]">
                ${sigHtml}
              </div>
              <div class="font-bold text-xs text-slate-900">${escapeHTML(data.signerName)}</div>
              <div class="text-[10px] text-slate-500">${escapeHTML(data.signerTitle)}</div>
            </div>
          </div>
        </div>
      </div>
    `;
  } else if (currentTemplate === 'voucher') {
    container.style.width = '780px';
    container.innerHTML = `
      <div class="bg-white p-7 border-2 border-emerald-900 relative">
        ${buildWatermarkHtml(data.status, data.watermarkColor, false)}
        <div class="receipt-foreground bg-transparent">
          <div class="flex items-center justify-between border-b-2 border-emerald-800 pb-4">
            <div class="flex items-center gap-3">
              ${logoHtml}
              <div>
                <div class="font-bold text-base text-emerald-950 uppercase">${escapeHTML(prof.namaUsaha)}</div>
                <div class="text-[11px] text-slate-600">${escapeHTML(prof.alamat)}</div>
                <div class="text-[11px] text-slate-500">${escapeHTML(contactLine)}</div>
              </div>
            </div>

            <div class="border-2 border-emerald-800 rounded-lg overflow-hidden text-right">
              <div class="bg-emerald-800 text-white px-4 py-1 text-xs font-bold tracking-widest uppercase">
                VOUCHER KAS MASUK
              </div>
              <div class="px-4 py-1.5 bg-emerald-50/55 text-xs font-mono font-bold text-emerald-950">
                No: ${escapeHTML(data.nomor)}
              </div>
            </div>
          </div>

          <table class="w-full mt-4 text-xs border-collapse border border-slate-300 bg-transparent">
            <tr>
              <td class="border border-slate-300 bg-slate-50/55 px-3 py-2 font-semibold text-slate-600 w-36">Diterima Dari</td>
              <td class="border border-slate-300 bg-white/45 px-3 py-2 font-bold text-slate-900">${escapeHTML(data.pembayar)}</td>
              <td class="border border-slate-300 bg-slate-50/55 px-3 py-2 font-semibold text-slate-600 w-28">Tanggal</td>
              <td class="border border-slate-300 bg-white/45 px-3 py-2 font-medium text-slate-800 w-40">${escapeHTML(data.tanggalFormatted)}</td>
            </tr>
            <tr>
              <td class="border border-slate-300 bg-slate-50/55 px-3 py-2 font-semibold text-slate-600">Metode Bayar</td>
              <td class="border border-slate-300 bg-white/45 px-3 py-2 font-semibold text-emerald-800" colspan="3">${escapeHTML(data.metode)}</td>
            </tr>
          </table>

          <table class="w-full mt-4 text-xs border-collapse border border-slate-300 bg-transparent">
            <thead>
              <tr class="bg-emerald-900 text-white">
                <th class="border border-emerald-800 px-3 py-2 text-left w-12">No</th>
                <th class="border border-emerald-800 px-3 py-2 text-left">Uraian / Keterangan Pembayaran</th>
                <th class="border border-emerald-800 px-3 py-2 text-right w-44">Jumlah (IDR)</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td class="border border-slate-300 bg-white/40 px-3 py-4 text-center align-top font-mono">1</td>
                <td class="border border-slate-300 bg-white/40 px-3 py-4 align-top leading-relaxed text-slate-800 font-medium">
                  ${escapeHTML(data.keterangan)}
                </td>
                <td class="border border-slate-300 bg-white/40 px-3 py-4 text-right align-top font-mono font-bold text-sm text-slate-900">
                  Rp ${escapeHTML(data.nominalFormatted)}
                </td>
              </tr>
              <tr class="bg-emerald-50/55">
                <td colspan="2" class="border border-slate-300 px-3 py-2.5 text-right font-bold text-emerald-950 uppercase">
                  Total Diterima
                </td>
                <td class="border border-slate-300 px-3 py-2.5 text-right font-mono font-extrabold text-base text-emerald-900">
                  Rp ${escapeHTML(data.nominalFormatted)}
                </td>
              </tr>
            </tbody>
          </table>

          <div class="mt-3 p-2.5 bg-slate-50/55 border border-slate-300 text-xs">
            <span class="font-bold text-slate-600 uppercase mr-2">Terbilang:</span>
            <span class="italic font-semibold text-slate-900">${escapeHTML(data.terbilang)}</span>
          </div>

          <div class="grid grid-cols-2 gap-6 mt-6 pt-2 text-center text-xs">
            <div class="border border-slate-200 rounded-lg p-3 bg-white/45">
              <div class="text-slate-500 font-medium">Penyetor / Pembayar,</div>
              <div class="h-14"></div>
              <div class="font-bold text-slate-800 border-t border-slate-400 pt-1 inline-block px-6">
                ${escapeHTML(data.pembayar)}
              </div>
            </div>

            <div class="border border-slate-200 rounded-lg p-3 bg-slate-50/45">
              <div class="text-slate-600">${escapeHTML(prof.kota)}, ${escapeHTML(data.tanggalFormatted)}</div>
              <div class="text-slate-500 font-medium">Penerima,</div>
              <div class="flex items-center justify-center min-h-[52px]">
                ${sigHtml}
              </div>
              <div class="font-bold text-slate-900 border-t border-slate-600 pt-1 inline-block px-6">
                ${escapeHTML(data.signerName)}
              </div>
              <div class="text-[10px] text-slate-500">${escapeHTML(data.signerTitle)}</div>
            </div>
          </div>
        </div>
      </div>
    `;
  } else if (currentTemplate === 'portrait') {
    container.style.width = '440px';
    container.innerHTML = `
      <div class="bg-white p-6 border border-slate-200 relative">
        ${buildWatermarkHtml(data.status, data.watermarkColor, true)}
        <div class="receipt-foreground bg-transparent">
          <div class="text-center border-b border-dashed border-slate-300 pb-4">
            <div class="flex justify-center mb-2">${logoHtml}</div>
            <div class="font-extrabold text-base text-slate-900 uppercase tracking-tight">${escapeHTML(prof.namaUsaha)}</div>
            <div class="text-[11px] text-slate-500 mt-0.5">${escapeHTML(prof.alamat)}</div>
            <div class="text-[11px] text-slate-500">${escapeHTML(contactLine)}</div>
          </div>

          <div class="py-3 border-b border-dashed border-slate-300 flex items-center justify-between">
            <div>
              <div class="text-[10px] font-bold uppercase tracking-wider text-slate-400">Kwitansi Digital</div>
              <div class="font-mono text-xs font-bold text-slate-800">${escapeHTML(data.nomor)}</div>
            </div>
            <div class="text-right">
              <div class="text-[10px] font-bold uppercase tracking-wider text-slate-400">Metode</div>
              <div class="text-xs font-semibold text-slate-800">${escapeHTML(data.metode)}</div>
            </div>
          </div>

          <div class="py-4 space-y-3 text-xs">
            <div class="flex justify-between gap-2">
              <span class="text-slate-500">Tanggal</span>
              <span class="font-semibold text-slate-800 text-right">${escapeHTML(data.tanggalFormatted)}</span>
            </div>
            <div class="flex justify-between gap-2">
              <span class="text-slate-500">Terima Dari</span>
              <span class="font-bold text-slate-900 text-right">${escapeHTML(data.pembayar)}</span>
            </div>

            <div class="pt-2 border-t border-slate-100">
              <div class="text-slate-500 mb-1">Untuk Pembayaran:</div>
              <div class="p-3 rounded-xl bg-slate-50/55 border border-slate-200/80 text-slate-800 font-medium leading-relaxed">
                ${escapeHTML(data.keterangan)}
              </div>
            </div>

            <div class="p-4 rounded-2xl bg-slate-900/95 text-white text-center space-y-1">
              <div class="text-[10px] uppercase tracking-widest text-slate-400">Nominal Pembayaran</div>
              <div class="font-mono text-2xl font-extrabold">Rp ${escapeHTML(data.nominalFormatted)}</div>
              <div class="text-[11px] italic text-slate-300 pt-1 border-t border-slate-700/80">
                ${escapeHTML(data.terbilang)}
              </div>
            </div>
          </div>

          <div class="pt-3 border-t border-dashed border-slate-300 text-center">
            <div class="text-[11px] text-slate-500">${escapeHTML(prof.kota)}, ${escapeHTML(data.tanggalFormatted)}</div>
            <div class="my-1 flex items-center justify-center min-h-[50px]">
              ${sigHtml}
            </div>
            <div class="font-bold text-xs text-slate-900">${escapeHTML(data.signerName)}</div>
            <div class="text-[10px] text-slate-400">${escapeHTML(data.signerTitle)}</div>
          </div>
        </div>
      </div>
    `;
  }

  adjustPreviewScale();
}

function adjustPreviewScale() {
  const stage = document.getElementById('previewStage');
  const scaler = document.getElementById('receiptScaler');
  const receipt = document.getElementById('receiptCaptureArea');
  if (!stage || !scaler || !receipt) return;

  const availableWidth = stage.clientWidth;
  if (availableWidth <= 0) return;
  const receiptWidth = receipt.offsetWidth || 780;
  const scale = Math.min(1, availableWidth / receiptWidth);

  scaler.style.transform = `scale(${scale})`;
  requestAnimationFrame(() => {
    const scaledHeight = receipt.offsetHeight * scale;
    stage.style.height = `${scaledHeight}px`;
  });
}

// ==================== EKSPOR PNG, PDF, SHARE & CETAK NATIVE APK ====================
function isCapacitorAndroid() {
  return Boolean(
    window.Capacitor &&
    window.Capacitor.isNativePlatform &&
    window.Capacitor.isNativePlatform()
  );
}

async function shareFileNativeAndroid(base64Data, fileName, dialogTitle, shareText = '') {
  const { Filesystem, Share } = window.Capacitor.Plugins;
  const pureBase64 = base64Data.includes(',') ? base64Data.split(',')[1] : base64Data;

  const savedFile = await Filesystem.writeFile({
    path: fileName,
    data: pureBase64,
    directory: 'CACHE'
  });

  await Share.share({
    title: dialogTitle,
    text: shareText,
    url: savedFile.uri,
    dialogTitle: dialogTitle
  });
}

async function generateReceiptCanvas() {
  const receiptEl = document.getElementById('receiptCaptureArea');
  const scaler = document.getElementById('receiptScaler');
  if (!receiptEl || !scaler || typeof window.html2canvas !== 'function') {
    throw new Error('Library html2canvas belum tersedia di www/libs/');
  }
  const prevTransform = scaler.style.transform;
  scaler.style.transform = 'scale(1)';

  try {
    return await html2canvas(receiptEl, {
      scale: 2.2,
      useCORS: true,
      backgroundColor: '#ffffff',
      logging: false
    });
  } finally {
    scaler.style.transform = prevTransform;
  }
}

async function exportAsPNG() {
  showToast('Menyiapkan PNG...', 'info');
  try {
    const canvas = await generateReceiptCanvas();
    const dataUrl = canvas.toDataURL('image/png');
    const data = getCurrentFormData();
    const safeName = data.nomor.replace(/[^a-zA-Z0-9_-]/g, '_');

    if (isCapacitorAndroid() && window.Capacitor.Plugins.Filesystem) {
      const { Filesystem } = window.Capacitor.Plugins;
      const pureBase64 = dataUrl.split(',')[1];
      await Filesystem.writeFile({
        path: `Kwitansi_${safeName}.png`,
        data: pureBase64,
        directory: 'DOCUMENTS'
      });
      showToast(`Tersimpan di Documents/Kwitansi_${safeName}.png`, 'success');
      return;
    }

    const link = document.createElement('a');
    link.download = `Kwitansi_${safeName}.png`;
    link.href = dataUrl;
    link.click();
    showToast('PNG berhasil diunduh', 'success');
  } catch (err) {
    showToast('Gagal membuat PNG: ' + err.message, 'error');
  }
}

async function exportAsPDF() {
  showToast('Membuat PDF...', 'info');
  try {
    const canvas = await generateReceiptCanvas();
    const imgData = canvas.toDataURL('image/png');
    if (!window.jspdf || !window.jspdf.jsPDF) {
      window.print();
      return;
    }
    const { jsPDF } = window.jspdf;

    const isPortrait = currentTemplate === 'portrait';
    const pdf = new jsPDF({
      orientation: isPortrait ? 'portrait' : 'landscape',
      unit: 'mm',
      format: isPortrait ? [120, 195] : 'a5'
    });

    const pageWidth = pdf.internal.pageSize.getWidth();
    const pageHeight = pdf.internal.pageSize.getHeight();
    const margin = 6;
    const ratio = Math.min((pageWidth - margin * 2) / canvas.width, (pageHeight - margin * 2) / canvas.height);
    const renderW = canvas.width * ratio;
    const renderH = canvas.height * ratio;

    pdf.addImage(imgData, 'PNG', (pageWidth - renderW) / 2, (pageHeight - renderH) / 2, renderW, renderH);

    const data = getCurrentFormData();
    const safeName = data.nomor.replace(/[^a-zA-Z0-9_-]/g, '_');

    if (isCapacitorAndroid() && window.Capacitor.Plugins.Filesystem) {
      const pdfDataUri = pdf.output('datauristring');
      await shareFileNativeAndroid(pdfDataUri, `Kwitansi_${safeName}.pdf`, 'Simpan / Buka PDF Kwitansi');
      return;
    }

    pdf.save(`Kwitansi_${safeName}.pdf`);
    showToast('PDF berhasil diunduh', 'success');
  } catch (err) {
    window.print();
  }
}

async function shareReceiptImage() {
  showToast('Menyiapkan kwitansi...', 'info');
  try {
    const data = getCurrentFormData();
    const safeName = data.nomor.replace(/[^a-zA-Z0-9_-]/g, '_');
    const shareText = `Kwitansi ${data.nomor}\nDari: ${data.pembayar}\nNominal: Rp ${data.nominalFormatted}\nKeterangan: ${data.keterangan}`;

    const canvas = await generateReceiptCanvas();
    const dataUrl = canvas.toDataURL('image/png');

    if (isCapacitorAndroid() && window.Capacitor.Plugins.Filesystem && window.Capacitor.Plugins.Share) {
      await shareFileNativeAndroid(dataUrl, `Kwitansi_${safeName}.png`, 'Kirim Kwitansi ke WhatsApp', shareText);
      return;
    }

    canvas.toBlob(async (blob) => {
      if (!blob) return;
      const file = new File([blob], `Kwitansi_${safeName}.png`, { type: 'image/png' });
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({ title: `Kwitansi ${data.nomor}`, text: shareText, files: [file] });
      } else {
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `Kwitansi_${safeName}.png`;
        a.click();
        URL.revokeObjectURL(url);
        showToast('PNG diunduh, siap dikirim ke WA', 'success');
      }
    }, 'image/png');
  } catch (err) {
    if (err && err.name !== 'AbortError') {
      const data = getCurrentFormData();
      window.open(`https://wa.me/?text=${encodeURIComponent(`Kwitansi ${data.nomor} - Rp ${data.nominalFormatted} (${data.pembayar})`)}`, '_blank');
    }
  }
}

async function printReceiptSmart() {
  if (isCapacitorAndroid() && window.Capacitor.Plugins.Filesystem && window.Capacitor.Plugins.Share) {
    showToast('Menyiapkan dokumen cetak...', 'info');
    try {
      const canvas = await generateReceiptCanvas();
      const dataUrl = canvas.toDataURL('image/png');
      const data = getCurrentFormData();
      const safeName = data.nomor.replace(/[^a-zA-Z0-9_-]/g, '_');

      await shareFileNativeAndroid(
        dataUrl,
        `Cetak_${safeName}.png`,
        'Pilih Aplikasi Printer Bluetooth / Print Service'
      );
    } catch (err) {
      showToast('Gagal menyiapkan cetak: ' + err.message, 'error');
    }
  } else {
    window.print();
  }
}

// ==================== RIWAYAT KWITANSI (LOCALSTORAGE) ====================
function loadHistoryFromStorage() {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.HISTORY);
    receiptHistory = raw ? JSON.parse(raw) : [];
  } catch (e) {
    receiptHistory = [];
  }
}

function saveHistoryToStorage() {
  try {
    localStorage.setItem(STORAGE_KEYS.HISTORY, JSON.stringify(receiptHistory));
  } catch (e) {}
  updateHistoryBadges();
}

function saveReceiptToHistory() {
  const data = getCurrentFormData();
  const pembayarEl = document.getElementById('inPembayar');
  const nominalEl = document.getElementById('inNominal');

  if (!pembayarEl || !pembayarEl.value.trim()) {
    showToast('Isi nama pembayar dulu', 'error');
    setMobileSubView('form');
    if (pembayarEl) pembayarEl.focus();
    return;
  }
  if (data.nominal <= 0) {
    showToast('Masukkan nominal pembayaran', 'error');
    setMobileSubView('form');
    if (nominalEl) nominalEl.focus();
    return;
  }

  const item = {
    id: 'kwt_' + Date.now(),
    createdAt: new Date().toISOString(),
    template: currentTemplate,
    ...data
  };

  const existingIdx = receiptHistory.findIndex(r => r.nomor === item.nomor);
  if (existingIdx >= 0) {
    receiptHistory[existingIdx] = item;
    showToast(`${item.nomor} diperbarui`, 'success');
  } else {
    receiptHistory.unshift(item);
    const match = item.nomor.match(/(\d+)$/);
    if (match) {
      localStorage.setItem(STORAGE_KEYS.COUNTER, String(parseInt(match[1], 10) + 1));
    }
    showToast(`${item.nomor} tersimpan`, 'success');
  }

  saveHistoryToStorage();
}

function updateHistoryBadges() {
  const count = receiptHistory.length;
  const deskBadge = document.getElementById('badgeCountDesk');
  const mobBadge = document.getElementById('badgeCountMob');
  if (deskBadge) deskBadge.textContent = count;
  if (mobBadge) mobBadge.textContent = count;
}

function renderHistoryList() {
  const container = document.getElementById('historyListContainer');
  const searchEl = document.getElementById('searchHistory');
  const countEl = document.getElementById('statTotalCount');
  const amountEl = document.getElementById('statTotalAmount');
  if (!container) return;

  const query = (searchEl ? searchEl.value : '').toLowerCase();

  const filtered = receiptHistory.filter(item =>
    (item.nomor || '').toLowerCase().includes(query) ||
    (item.pembayar || '').toLowerCase().includes(query) ||
    (item.keterangan || '').toLowerCase().includes(query)
  );

  if (countEl) countEl.textContent = receiptHistory.length;
  const sum = receiptHistory.reduce((acc, cur) => acc + (Number(cur.nominal) || 0), 0);
  if (amountEl) amountEl.textContent = 'Rp ' + formatRupiahNumber(sum);

  if (filtered.length === 0) {
    container.innerHTML = `
      <div class="text-center py-10 px-4 rounded-xl bg-slate-50 border border-dashed border-slate-300">
        <div class="font-semibold text-slate-600 text-xs">Belum ada riwayat tersimpan</div>
      </div>
    `;
    return;
  }

  container.innerHTML = filtered.map(item => `
    <div class="p-3.5 rounded-xl border border-slate-200 bg-white flex items-center justify-between gap-3">
      <div class="min-w-0">
        <div class="flex items-center gap-2">
          <span class="font-mono text-[11px] font-bold text-blue-700">${escapeHTML(item.nomor)}</span>
          <span class="text-[11px] text-slate-400">• ${escapeHTML(item.tanggalFormatted)}</span>
        </div>
        <div class="font-bold text-sm text-slate-900 truncate mt-0.5">${escapeHTML(item.pembayar)}</div>
        <div class="font-mono font-bold text-xs text-emerald-700 mt-0.5">Rp ${escapeHTML(item.nominalFormatted)}</div>
      </div>

      <div class="flex items-center gap-1.5 shrink-0">
        <button type="button" onclick="loadReceiptFromHistory('${item.id}')" class="px-3 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-semibold">
          Buka
        </button>
        <button type="button" onclick="askDeleteReceipt('${item.id}')" class="p-1.5 rounded-lg bg-rose-50 text-rose-600" title="Hapus">
          <i data-lucide="trash-2" class="w-4 h-4"></i>
        </button>
      </div>
    </div>
  `).join('');
  safeRenderIcons();
}

function loadReceiptFromHistory(id) {
  const item = receiptHistory.find(r => r.id === id);
  if (!item) return;

  const setVal = (elId, val) => {
    const el = document.getElementById(elId);
    if (el) el.value = val;
  };

  setVal('inNomor', item.nomor);
  setVal('inTanggal', item.tanggal);
  setVal('inStatus', item.status !== undefined ? item.status : 'LUNAS');
  setWatermarkColor(item.watermarkColor || 'emerald', false);
  setVal('inMetode', item.metode || 'Transfer Bank');
  setVal('inPembayar', item.pembayar);
  setNominal(item.nominal);
  setVal('inKeterangan', item.keterangan);
  setVal('inSignerName', item.signerName || appSettings.penandatangan);
  setVal('inSignerTitle', item.signerTitle || appSettings.jabatan);

  if (item.template) selectTemplate(item.template, false);

  switchTab('buat');
  setMobileSubView('preview');
  renderPreview();
  showToast(`${item.nomor} dimuat`, 'info');
}

function askDeleteReceipt(id) {
  pendingDeleteId = id;
  const modal = document.getElementById('confirmModal');
  const delBtn = document.getElementById('confirmDeleteBtn');
  if (!modal || !delBtn) return;

  modal.classList.remove('hidden');
  modal.classList.add('flex');
  delBtn.onclick = () => {
    receiptHistory = receiptHistory.filter(r => r.id !== pendingDeleteId);
    saveHistoryToStorage();
    renderHistoryList();
    closeConfirmModal();
    showToast('Dihapus', 'info');
  };
}

function closeConfirmModal() {
  const modal = document.getElementById('confirmModal');
  if (!modal) return;
  modal.classList.add('hidden');
  modal.classList.remove('flex');
  pendingDeleteId = null;
}

function exportBackupJSON() {
  const payload = { app: appSettings.appName, exportedAt: new Date().toISOString(), settings: appSettings, history: receiptHistory };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `Backup_Kwitansi_${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  URL.revokeObjectURL(url);
  showToast('Backup JSON diunduh', 'success');
}

function importBackupJSON(event) {
  const file = event.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = (e) => {
    try {
      const parsed = JSON.parse(e.target.result);
      if (Array.isArray(parsed.history)) {
        receiptHistory = parsed.history;
        saveHistoryToStorage();
      }
      if (parsed.settings) {
        appSettings = { ...appSettings, ...parsed.settings };
        localStorage.setItem(STORAGE_KEYS.SETTINGS, JSON.stringify(appSettings));
        populateSettingsForm();
        applyHeaderBranding();
      }
      renderHistoryList();
      renderPreview();
      showToast('Data dipulihkan', 'success');
    } catch (err) {
      showToast('File tidak valid', 'error');
    }
  };
  reader.readAsText(file);
}

// ==================== PROFIL, COPYRIGHT & CANVAS TANDA TANGAN ====================
function loadSettingsFromStorage() {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.SETTINGS);
    if (raw) appSettings = { ...appSettings, ...JSON.parse(raw) };
  } catch (e) {}
  populateSettingsForm();
}

function populateSettingsForm() {
  const setVal = (id, val) => {
    const el = document.getElementById(id);
    if (el) el.value = val || '';
  };

  setVal('setAppName', appSettings.appName);
  setVal('setAppCopyright', appSettings.appCopyright);
  setVal('profNamaUsaha', appSettings.namaUsaha);
  setVal('profAlamat', appSettings.alamat);
  setVal('profPhone', appSettings.phone);
  setVal('profEmail', appSettings.email);
  setVal('profKota', appSettings.kota);
  setVal('profPenandatangan', appSettings.penandatangan);
  setVal('profJabatan', appSettings.jabatan);

  const logoImg = document.getElementById('profLogoPreview');
  const logoPh = document.getElementById('profLogoPlaceholder');
  if (logoImg && logoPh) {
    if (appSettings.logoDataUrl) {
      logoImg.src = appSettings.logoDataUrl;
      logoImg.classList.remove('hidden');
      logoPh.classList.add('hidden');
    } else {
      logoImg.classList.add('hidden');
      logoPh.classList.remove('hidden');
    }
  }
}

function handleLogoUpload(event) {
  const file = event.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = (e) => {
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      const maxDim = 240;
      const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
      canvas.width = img.width * scale;
      canvas.height = img.height * scale;
      canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
      appSettings.logoDataUrl = canvas.toDataURL('image/png');
      populateSettingsForm();
      renderPreview();
      showToast('Logo diperbarui', 'success');
    };
    img.src = e.target.result;
  };
  reader.readAsDataURL(file);
}

function removeLogo() {
  appSettings.logoDataUrl = '';
  populateSettingsForm();
  renderPreview();
  showToast('Logo dihapus', 'info');
}

let sigCanvas, sigCtx, isDrawingSig = false, hasDrawnSig = false;

function initSignatureCanvas() {
  sigCanvas = document.getElementById('sigCanvas');
  if (!sigCanvas) return;
  sigCtx = sigCanvas.getContext('2d');
  sigCtx.lineWidth = 2.6;
  sigCtx.lineCap = 'round';
  sigCtx.lineJoin = 'round';
  sigCtx.strokeStyle = '#0f172a';

  if (appSettings.signatureDataUrl) {
    const img = new Image();
    img.onload = () => {
      sigCtx.drawImage(img, 0, 0, sigCanvas.width, sigCanvas.height);
      hasDrawnSig = true;
    };
    img.src = appSettings.signatureDataUrl;
  }

  const getPos = (e) => {
    const rect = sigCanvas.getBoundingClientRect();
    const clientX = e.touches ? e.touches[0].clientX : e.clientX;
    const clientY = e.touches ? e.touches[0].clientY : e.clientY;
    return {
      x: (clientX - rect.left) * (sigCanvas.width / rect.width),
      y: (clientY - rect.top) * (sigCanvas.height / rect.height)
    };
  };

  const startDraw = (e) => {
    isDrawingSig = true;
    hasDrawnSig = true;
    const pos = getPos(e);
    sigCtx.beginPath();
    sigCtx.moveTo(pos.x, pos.y);
  };

  const moveDraw = (e) => {
    if (!isDrawingSig) return;
    e.preventDefault();
    const pos = getPos(e);
    sigCtx.lineTo(pos.x, pos.y);
    sigCtx.stroke();
  };

  const endDraw = () => {
    if (!isDrawingSig) return;
    isDrawingSig = false;
    appSettings.signatureDataUrl = sigCanvas.toDataURL('image/png');
  };

  sigCanvas.addEventListener('mousedown', startDraw);
  sigCanvas.addEventListener('mousemove', moveDraw);
  window.addEventListener('mouseup', endDraw);
  sigCanvas.addEventListener('touchstart', startDraw, { passive: false });
  sigCanvas.addEventListener('touchmove', moveDraw, { passive: false });
  sigCanvas.addEventListener('touchend', endDraw);
}

function clearSignaturePad() {
  if (!sigCanvas || !sigCtx) return;
  sigCtx.clearRect(0, 0, sigCanvas.width, sigCanvas.height);
  hasDrawnSig = false;
  appSettings.signatureDataUrl = '';
  renderPreview();
  showToast('TTD dihapus', 'info');
}

function handleSigUpload(event) {
  const file = event.target.files[0];
  if (!file || !sigCanvas || !sigCtx) return;
  const reader = new FileReader();
  reader.onload = (e) => {
    const img = new Image();
    img.onload = () => {
      sigCtx.clearRect(0, 0, sigCanvas.width, sigCanvas.height);
      const ratio = Math.min(sigCanvas.width / img.width, sigCanvas.height / img.height);
      const w = img.width * ratio;
      const h = img.height * ratio;
      sigCtx.drawImage(img, (sigCanvas.width - w) / 2, (sigCanvas.height - h) / 2, w, h);
      hasDrawnSig = true;
      appSettings.signatureDataUrl = sigCanvas.toDataURL('image/png');
      renderPreview();
      showToast('TTD dimuat', 'success');
    };
    img.src = e.target.result;
  };
  reader.readAsDataURL(file);
}

function saveProfileSettings() {
  const getVal = (id) => {
    const el = document.getElementById(id);
    return el ? el.value.trim() : '';
  };

  appSettings.appName = getVal('setAppName') || defaultSettings.appName;
  appSettings.appCopyright = getVal('setAppCopyright') || defaultSettings.appCopyright;
  appSettings.namaUsaha = getVal('profNamaUsaha') || 'NAMA USAHA ANDA';
  appSettings.alamat = getVal('profAlamat');
  appSettings.phone = getVal('profPhone');
  appSettings.email = getVal('profEmail');
  appSettings.kota = getVal('profKota') || 'Jakarta';
  appSettings.penandatangan = getVal('profPenandatangan') || 'Admin';
  appSettings.jabatan = getVal('profJabatan');

  if (hasDrawnSig && sigCanvas) appSettings.signatureDataUrl = sigCanvas.toDataURL('image/png');

  const signerNameEl = document.getElementById('inSignerName');
  const signerTitleEl = document.getElementById('inSignerTitle');
  if (signerNameEl) signerNameEl.value = appSettings.penandatangan;
  if (signerTitleEl) signerTitleEl.value = appSettings.jabatan;

  try {
    localStorage.setItem(STORAGE_KEYS.SETTINGS, JSON.stringify(appSettings));
  } catch (e) {}
  applyHeaderBranding();
  renderPreview();
  switchTab('buat');
  showToast('Pengaturan disimpan', 'success');
}

// ==================== TOAST HELPER ====================
function showToast(message, type = 'info') {
  const container = document.getElementById('toastContainer');
  if (!container) return;
  const colors = {
    success: 'bg-emerald-800 text-white border-emerald-600',
    error: 'bg-rose-700 text-white border-rose-500',
    info: 'bg-slate-900 text-white border-slate-700'
  };

  container.innerHTML = `
    <div class="toast-enter px-4 py-2 rounded-full shadow-lg border ${colors[type] || colors.info} text-xs font-semibold whitespace-nowrap">
      ${escapeHTML(message)}
    </div>
  `;

  clearTimeout(window._toastTimer);
  window._toastTimer = setTimeout(() => {
    if (container) container.innerHTML = '';
  }, 2400);
}