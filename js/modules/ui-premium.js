(function() {
  let isPrivacyMode = localStorage.getItem('finai_privacy_mode') === 'true';

  function injectDynamicDashboardStyles() {
    if (document.getElementById('finai-premium-css')) return;
    const style = document.createElement('style');
    style.id = 'finai-premium-css';
    style.textContent = `
      @keyframes finaiAuroraShift {
        0%, 100% { background-position: 0% 50%; }
        50% { background-position: 100% 50%; }
      }
      @keyframes finaiTabEnter {
        from { opacity: 0; transform: translateY(10px) scale(0.99); }
        to { opacity: 1; transform: translateY(0) scale(1); }
      }
      @keyframes finaiMsgPop {
        from { opacity: 0; transform: translateY(8px) scale(0.97); }
        to { opacity: 1; transform: translateY(0) scale(1); }
      }
      @keyframes finaiShimmer {
        0% { transform: translateX(-100%); }
        100% { transform: translateX(100%); }
      }
      @keyframes finaiPulseRing {
        0% { box-shadow: 0 0 0 0 rgba(16, 185, 129, 0.45); }
        70% { box-shadow: 0 0 0 10px rgba(16, 185, 129, 0); }
        100% { box-shadow: 0 0 0 0 rgba(16, 185, 129, 0); }
      }

      body {
        background:
          radial-gradient(ellipse 80% 45% at 50% -10%, rgba(16, 185, 129, 0.18), transparent 60%),
          radial-gradient(ellipse 60% 40% at 90% 20%, rgba(6, 182, 212, 0.08), transparent 55%),
          #050811 !important;
        letter-spacing: -0.01em;
        font-variant-numeric: tabular-nums;
      }

      /* Container Glassmorphism & Elevation */
      #main-app > header,
      #main-app .bg-slate-900,
      #main-app .bg-slate-900\/70,
      #main-app .bg-slate-900\/80 {
        background: linear-gradient(155deg, rgba(17, 25, 44, 0.88), rgba(9, 14, 26, 0.94)) !important;
        backdrop-filter: blur(18px) saturate(140%) !important;
        -webkit-backdrop-filter: blur(18px) saturate(140%) !important;
        border: 1px solid rgba(148, 163, 184, 0.12) !important;
        box-shadow: 0 16px 38px -12px rgba(0, 0, 0, 0.72), inset 0 1px 0 rgba(255, 255, 255, 0.05) !important;
      }

      /* Hero Wallet Card Dinamis */
      #finai-hero-card {
        position: relative;
        overflow: hidden;
        border-radius: 18px !important;
        padding: 14px 16px !important;
        background: linear-gradient(130deg, rgba(6, 78, 59, 0.65), rgba(15, 23, 42, 0.92), rgba(6, 95, 70, 0.45)) !important;
        background-size: 200% 200% !important;
        animation: finaiAuroraShift 9s ease infinite;
        border: 1px solid rgba(52, 211, 153, 0.28) !important;
        box-shadow: 0 12px 30px -8px rgba(16, 185, 129, 0.22), inset 0 1px 0 rgba(255, 255, 255, 0.12) !important;
        transition: border-color 0.4s ease, box-shadow 0.4s ease, transform 0.2s ease !important;
      }
      #finai-hero-card::before {
        content: "";
        position: absolute;
        top: -45%;
        right: -15%;
        width: 170px;
        height: 170px;
        background: radial-gradient(circle, rgba(52, 211, 153, 0.22), transparent 70%);
        pointer-events: none;
      }
      #finai-hero-card.finai-theme-warning {
        background: linear-gradient(130deg, rgba(120, 53, 15, 0.55), rgba(15, 23, 42, 0.94), rgba(146, 64, 14, 0.4)) !important;
        border-color: rgba(251, 191, 36, 0.32) !important;
        box-shadow: 0 12px 30px -8px rgba(245, 158, 11, 0.2) !important;
      }
      #finai-hero-card.finai-theme-critical {
        background: linear-gradient(130deg, rgba(136, 19, 55, 0.58), rgba(15, 23, 42, 0.94), rgba(159, 18, 57, 0.4)) !important;
        border-color: rgba(251, 113, 133, 0.35) !important;
        box-shadow: 0 12px 30px -8px rgba(244, 63, 94, 0.22) !important;
      }

      #stat-balance {
        display: inline-block;
        font-size: 1.45rem !important;
        line-height: 1.2 !important;
        background: linear-gradient(95deg, #ffffff 10%, #a7f3d0 65%, #34d399 100%);
        -webkit-background-clip: text;
        -webkit-text-fill-color: transparent;
        font-weight: 900 !important;
        letter-spacing: -0.025em;
        font-variant-numeric: tabular-nums;
      }

      /* Tombol Aksi Saldo & Privasi */
      #btn-edit-balance, .finai-eye-btn {
        background: rgba(15, 23, 42, 0.72) !important;
        backdrop-filter: blur(8px);
        border: 1px solid rgba(52, 211, 153, 0.32) !important;
        color: #a7f3d0 !important;
        padding: 5px 11px !important;
        border-radius: 999px !important;
        font-size: 10.5px !important;
        font-weight: 700 !important;
        display: inline-flex !important;
        align-items: center;
        gap: 5px;
        cursor: pointer;
        margin-top: 8px !important;
      }
      .finai-eye-btn {
        margin-left: 6px !important;
        border-color: rgba(148, 163, 184, 0.28) !important;
        color: #cbd5e1 !important;
      }

      /* Bar Kesehatan Arus Kas dengan Shimmer */
      #finai-health-wrap {
        position: relative;
        margin-top: 11px;
        background: rgba(9, 13, 24, 0.75);
        border-radius: 999px;
        height: 7px;
        width: 100%;
        overflow: hidden;
        border: 1px solid rgba(255, 255, 255, 0.07);
      }
      #finai-health-bar {
        position: relative;
        height: 100%;
        width: 100%;
        background: linear-gradient(90deg, #10b981, #34d399, #6ee7b7);
        border-radius: 999px;
        transition: width 0.65s cubic-bezier(0.22, 1, 0.36, 1), background 0.4s ease;
        overflow: hidden;
      }
      #finai-health-bar::after {
        content: "";
        position: absolute;
        inset: 0;
        background: linear-gradient(90deg, transparent, rgba(255, 255, 255, 0.38), transparent);
        animation: finaiShimmer 2.4s infinite;
      }

      /* Filter Periode & Tab Navigasi Dinamis */
      [id^="period-btn-"], [id^="tab-btn-"] {
        transition: all 0.22s cubic-bezier(0.22, 1, 0.36, 1) !important;
        border-radius: 12px !important;
      }
      [id^="period-btn-"][class*="emerald"],
      [id^="tab-btn-"][class*="emerald"] {
        background: linear-gradient(135deg, rgba(16, 185, 129, 0.24), rgba(6, 95, 70, 0.45)) !important;
        border: 1px solid rgba(52, 211, 153, 0.5) !important;
        color: #6ee7b7 !important;
        box-shadow: 0 4px 14px -2px rgba(16, 185, 129, 0.32) !important;
        transform: translateY(-0.5px);
      }
      .finai-tab-enter {
        animation: finaiTabEnter 0.28s cubic-bezier(0.22, 1, 0.36, 1) both;
      }

      /* Kartu Metrik Pemasukan & Pengeluaran */
      .finai-metric-card {
        position: relative;
        overflow: hidden;
        background: linear-gradient(160deg, rgba(15, 23, 42, 0.85), rgba(9, 13, 24, 0.95)) !important;
        border: 1px solid rgba(148, 163, 184, 0.12) !important;
        border-radius: 14px !important;
        padding: 9px 10px !important;
        transition: transform 0.2s ease, border-color 0.25s ease !important;
      }
      .finai-metric-card:hover {
        border-color: rgba(52, 211, 153, 0.28) !important;
      }

      /* Quick Chips Bar */
      .finai-chip {
        flex-shrink: 0;
        background: rgba(15, 23, 42, 0.88);
        border: 1px solid rgba(148, 163, 184, 0.18);
        color: #cbd5e1;
        padding: 5px 10px;
        border-radius: 999px;
        font-size: 10.5px;
        font-weight: 600;
        cursor: pointer;
        display: inline-flex;
        align-items: center;
        gap: 4px;
        white-space: nowrap;
      }
      .finai-chip:hover {
        border-color: rgba(52, 211, 153, 0.45);
        color: #6ee7b7;
        background: rgba(6, 78, 59, 0.35);
      }

      /* Animasi Bubble Chat & Baris Tabel */
      #chat-box > div {
        animation: finaiMsgPop 0.24s cubic-bezier(0.22, 1, 0.36, 1) both;
      }
      #history-table-body tr {
        transition: background-color 0.18s ease, transform 0.18s ease;
      }
      #history-table-body tr:hover {
        background-color: rgba(16, 185, 129, 0.06) !important;
      }

      /* Efek Tekan Taktil Universal */
      button {
        transition: transform 0.14s cubic-bezier(0.4, 0, 0.2, 1), box-shadow 0.2s ease, background-color 0.2s ease !important;
      }
      button:active {
        transform: scale(0.95) !important;
      }

      /* Tombol Launcher Modul AI Melayang */
      #finai-mod-btn {
        background: linear-gradient(135deg, #10b981, #059669) !important;
        border: 1px solid rgba(167, 243, 208, 0.55) !important;
        animation: finaiPulseRing 3s infinite;
      }

      /* Mode Privasi Blur */
      body.finai-privacy-active #stat-balance,
      body.finai-privacy-active #stat-income,
      body.finai-privacy-active #stat-expense,
      body.finai-privacy-active #history-table-body td:nth-child(3) {
        filter: blur(8px);
        user-select: none;
        transition: filter 0.25s ease;
      }

      /* Toast Notification */
      #finai-toast-box {
        position: fixed;
        top: 14px;
        left: 50%;
        transform: translateX(-50%) translateY(-24px);
        z-index: 100020;
        background: rgba(15, 23, 42, 0.94);
        backdrop-filter: blur(12px);
        border: 1px solid rgba(52, 211, 153, 0.45);
        color: #ecfdf5;
        padding: 8px 14px;
        border-radius: 999px;
        font-size: 11px;
        font-weight: 700;
        box-shadow: 0 12px 28px rgba(0, 0, 0, 0.65);
        opacity: 0;
        pointer-events: none;
        transition: opacity 0.25s ease, transform 0.28s cubic-bezier(0.22, 1, 0.36, 1);
      }
      #finai-toast-box.show {
        opacity: 1;
        transform: translateX(-50%) translateY(0);
      }
    `;
    document.head.appendChild(style);
  }

  window.finaiToast = function(msg) {
    let box = document.getElementById('finai-toast-box');
    if (!box) {
      box = document.createElement('div');
      box.id = 'finai-toast-box';
      document.body.appendChild(box);
    }
    box.textContent = msg;
    box.classList.add('show');
    clearTimeout(box._timer);
    box._timer = setTimeout(() => box.classList.remove('show'), 2200);
  };

  function parseRupiahDisplay(text) {
    const str = String(text || '');
    const isNeg = str.includes('-');
    const digits = parseInt(str.replace(/[^0-9]/g, ''), 10) || 0;
    return isNeg ? -digits : digits;
  }

  function animateNumber(el, targetVal) {
    if (!el) return;
    const prevVal = el.dataset.numVal !== undefined ? parseInt(el.dataset.numVal, 10) : targetVal;
    el.dataset.numVal = String(targetVal);

    if (prevVal === targetVal || isNaN(prevVal)) {
      el.textContent = (targetVal < 0 ? '-Rp ' : 'Rp ') + Math.abs(targetVal).toLocaleString('id-ID');
      return;
    }

    const duration = 420;
    const startTime = performance.now();
    function tick(now) {
      const elapsed = now - startTime;
      const progress = Math.min(1, elapsed / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      const current = Math.round(prevVal + (targetVal - prevVal) * eased);
      el.textContent = (current < 0 ? '-Rp ' : 'Rp ') + Math.abs(current).toLocaleString('id-ID');
      if (progress < 1) {
        requestAnimationFrame(tick);
      } else {
        el.textContent = (targetVal < 0 ? '-Rp ' : 'Rp ') + Math.abs(targetVal).toLocaleString('id-ID');
      }
    }
    requestAnimationFrame(tick);
  }

  function upgradeLayoutStructure() {
    const balEl = document.getElementById('stat-balance');
    if (balEl) {
      const card = balEl.closest('.rounded-xl');
      if (card && !card.id) {
        card.id = 'finai-hero-card';
      }
    }

    // Upgrade Kartu Pemasukan & Pengeluaran
    const incEl = document.getElementById('stat-income');
    const expEl = document.getElementById('stat-expense');
    if (incEl && incEl.parentElement && !incEl.parentElement.classList.contains('finai-metric-card')) {
      incEl.parentElement.classList.add('finai-metric-card');
      const lbl = incEl.parentElement.querySelector('span:first-child');
      if (lbl) lbl.innerHTML = '<i class="fas fa-arrow-trend-up text-emerald-400 mr-1"></i> Pemasukan';
    }
    if (expEl && expEl.parentElement && !expEl.parentElement.classList.contains('finai-metric-card')) {
      expEl.parentElement.classList.add('finai-metric-card');
      const lbl = expEl.parentElement.querySelector('span:first-child');
      if (lbl) lbl.innerHTML = '<i class="fas fa-arrow-trend-down text-rose-400 mr-1"></i> Pengeluaran';
    }

    // Badge Status Dinamis di Header
    const nameEl = document.getElementById('user-display-name');
    if (nameEl && !document.getElementById('finai-live-badge')) {
      const badge = document.createElement('span');
      badge.id = 'finai-live-badge';
      badge.style.cssText = 'margin-left:6px;font-size:9px;font-weight:700;padding:2px 7px;border-radius:999px;background:rgba(16,185,129,0.16);border:1px solid rgba(52,211,153,0.35);color:#34d399;vertical-align:middle;';
      badge.textContent = '● LIVE';
      nameEl.appendChild(badge);
    }

    // Quick-Action Chips di atas form input chat
    const chatForm = document.querySelector('#tab-chat form');
    if (chatForm && !document.getElementById('finai-quick-chips')) {
      const chipsWrap = document.createElement('div');
      chipsWrap.id = 'finai-quick-chips';
      chipsWrap.className = 'flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1';
      const presets = [
        { label: '🍜 Makan', fill: 'makan ' },
        { label: '⛽ Bensin', fill: 'bensin ' },
        { label: '☕ Kopi', fill: 'kopi ' },
        { label: '🛒 Belanja', fill: 'belanja ' },
        { label: '💵 Masuk', fill: 'pemasukan ' },
        { label: '🧩 Modul AI', action: 'modules' }
      ];
      chipsWrap.innerHTML = presets.map((p, idx) =>
        `<button type="button" class="finai-chip" data-chip-idx="${idx}">${p.label}</button>`
      ).join('');
      chipsWrap.querySelectorAll('button').forEach((btn, idx) => {
        btn.onclick = () => {
          const item = presets[idx];
          if (item.action === 'modules') {
            const modBtn = document.getElementById('finai-mod-btn');
            if (modBtn) modBtn.click();
            return;
          }
          const inp = document.getElementById('chat-input');
          if (inp) {
            inp.value = item.fill;
            inp.focus();
          }
        };
      });
      chatForm.parentElement.insertBefore(chipsWrap, chatForm);
    }
  }

  function enhanceBalanceCard() {
    const balEl = document.getElementById('stat-balance');
    if (!balEl || document.getElementById('finai-eye-toggle')) return;

    const eyeBtn = document.createElement('button');
    eyeBtn.id = 'finai-eye-toggle';
    eyeBtn.type = 'button';
    eyeBtn.className = 'finai-eye-btn';
    eyeBtn.innerHTML = isPrivacyMode ? '🙈 Tampilkan' : '👁️ Privasi';
    eyeBtn.onclick = () => {
      isPrivacyMode = !isPrivacyMode;
      localStorage.setItem('finai_privacy_mode', isPrivacyMode);
      document.body.classList.toggle('finai-privacy-active', isPrivacyMode);
      eyeBtn.innerHTML = isPrivacyMode ? '🙈 Tampilkan' : '👁️ Privasi';
      window.finaiToast(isPrivacyMode ? '🔒 Mode Privasi Aktif' : '👁️ Nominal Ditampilkan');
    };

    const editBtn = document.getElementById('btn-edit-balance');
    if (editBtn) {
      editBtn.insertAdjacentElement('afterend', eyeBtn);
    } else {
      balEl.parentElement.appendChild(eyeBtn);
    }

    const healthContainer = document.createElement('div');
    healthContainer.innerHTML = `
      <div id="finai-health-wrap"><div id="finai-health-bar"></div></div>
      <div id="finai-health-label" style="font-size:10px;color:#94a3b8;margin-top:5px;display:flex;justify-content:space-between;align-items:center;">
        <span>Kesehatan Arus Kas</span>
        <span id="finai-health-pct" style="color:#34d399;font-weight:700;">100% Aman</span>
      </div>
    `;
    balEl.parentElement.appendChild(healthContainer);

    if (isPrivacyMode) document.body.classList.add('finai-privacy-active');
  }

  function updateDynamicState() {
    upgradeLayoutStructure();
    enhanceBalanceCard();

    const balEl = document.getElementById('stat-balance');
    const incEl = document.getElementById('stat-income');
    const expEl = document.getElementById('stat-expense');

    if (balEl) animateNumber(balEl, parseRupiahDisplay(balEl.textContent));
    if (incEl) animateNumber(incEl, parseRupiahDisplay(incEl.textContent));
    if (expEl) animateNumber(expEl, parseRupiahDisplay(expEl.textContent));

    const bar = document.getElementById('finai-health-bar');
    const pctEl = document.getElementById('finai-health-pct');
    const heroCard = document.getElementById('finai-hero-card');
    if (!bar || !pctEl) return;

    let inc = 0, exp = 0;
    (window.transactions || []).forEach(t => {
      if (t.type === 'income') inc += t.nominal;
      else exp += t.nominal;
    });

    const ratio = inc > 0 ? Math.max(0, Math.min(100, Math.round(((inc - exp) / inc) * 100))) : 100;
    bar.style.width = ratio + '%';

    if (heroCard) {
      heroCard.classList.remove('finai-theme-warning', 'finai-theme-critical');
    }

    if (ratio >= 50) {
      bar.style.background = 'linear-gradient(90deg, #10b981, #34d399, #6ee7b7)';
      pctEl.style.color = '#34d399';
      pctEl.textContent = `Sisa Kas ${ratio}% • Sehat`;
    } else if (ratio >= 20) {
      bar.style.background = 'linear-gradient(90deg, #f59e0b, #fbbf24)';
      pctEl.style.color = '#fbbf24';
      pctEl.textContent = `Sisa Kas ${ratio}% • Waspada`;
      if (heroCard) heroCard.classList.add('finai-theme-warning');
    } else {
      bar.style.background = 'linear-gradient(90deg, #ef4444, #f43f5e)';
      pctEl.style.color = '#f43f5e';
      pctEl.textContent = `Sisa Kas ${ratio}% • Kritis`;
      if (heroCard) heroCard.classList.add('finai-theme-critical');
    }
  }

  function hookCoreLifecycle() {
    if (typeof window.renderSummary === 'function' && !window.renderSummary.__finaiDyn) {
      const origRender = window.renderSummary;
      const wrappedRender = function() {
        origRender.apply(this, arguments);
        updateDynamicState();
      };
      wrappedRender.__finaiDyn = true;
      window.renderSummary = wrappedRender;
    }

    if (typeof window.switchTab === 'function' && !window.switchTab.__finaiDyn) {
      const origSwitch = window.switchTab;
      const wrappedSwitch = function(tabName) {
        origSwitch.apply(this, arguments);
        const sec = document.getElementById('tab-' + tabName);
        if (sec) {
          sec.classList.remove('finai-tab-enter');
          void sec.offsetWidth;
          sec.classList.add('finai-tab-enter');
        }
      };
      wrappedSwitch.__finaiDyn = true;
      window.switchTab = wrappedSwitch;
    }

    if (typeof window.setPeriod === 'function' && !window.setPeriod.__finaiDyn) {
      const origPeriod = window.setPeriod;
      const wrappedPeriod = function(period) {
        origPeriod.apply(this, arguments);
        const labels = { today: 'Hari Ini', week: 'Minggu Ini', month: 'Bulan Ini', all: 'Semua Waktu' };
        window.finaiToast('📅 Filter: ' + (labels[period] || period));
      };
      wrappedPeriod.__finaiDyn = true;
      window.setPeriod = wrappedPeriod;
    }
  }

  document.addEventListener('DOMContentLoaded', () => {
    injectDynamicDashboardStyles();
    hookCoreLifecycle();
    updateDynamicState();
    setTimeout(updateDynamicState, 350);
  });
})();
