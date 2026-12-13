(function() {
  let isPrivacyMode = localStorage.getItem('finai_privacy_mode') === 'true';

  window.openFinaiModules = function() {
    const launcher = document.getElementById('finai-mod-launcher');
    if (launcher) {
      launcher.style.display = 'block';
      if (typeof window.refreshModuleLauncher === 'function') {
        window.refreshModuleLauncher();
      }
    } else {
      const legacyBtn = document.getElementById('finai-mod-btn');
      if (legacyBtn) legacyBtn.click();
    }
  };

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

      /* Sembunyikan tombol mengambang lama agar tidak menutupi chat/chips */
      #finai-mod-btn {
        display: none !important;
      }

      /* Hero Wallet Card Dinamis */
      #finai-hero-card {
        background: linear-gradient(135deg, rgba(6, 78, 59, 0.72), rgba(15, 23, 42, 0.94), rgba(6, 95, 70, 0.48)) !important;
        background-size: 200% 200% !important;
        animation: finaiAuroraShift 9s ease infinite;
        border: 1px solid rgba(52, 211, 153, 0.28) !important;
        box-shadow: 0 18px 40px -12px rgba(16, 185, 129, 0.22), inset 0 1px 0 rgba(255, 255, 255, 0.12) !important;
        transition: border-color 0.4s ease, box-shadow 0.4s ease !important;
      }
      #finai-hero-card::before {
        content: "";
        position: absolute;
        top: -40%;
        right: -12%;
        width: 180px;
        height: 180px;
        background: radial-gradient(circle, rgba(52, 211, 153, 0.22), transparent 70%);
        pointer-events: none;
      }
      #finai-hero-card.finai-theme-warning {
        background: linear-gradient(135deg, rgba(120, 53, 15, 0.62), rgba(15, 23, 42, 0.95), rgba(146, 64, 14, 0.45)) !important;
        border-color: rgba(251, 191, 36, 0.35) !important;
        box-shadow: 0 18px 40px -12px rgba(245, 158, 11, 0.22) !important;
      }
      #finai-hero-card.finai-theme-critical {
        background: linear-gradient(135deg, rgba(136, 19, 55, 0.65), rgba(15, 23, 42, 0.95), rgba(159, 18, 57, 0.45)) !important;
        border-color: rgba(251, 113, 133, 0.38) !important;
        box-shadow: 0 18px 40px -12px rgba(244, 63, 94, 0.24) !important;
      }

      #stat-balance {
        background: linear-gradient(95deg, #ffffff 15%, #a7f3d0 70%, #34d399 100%);
        -webkit-background-clip: text;
        -webkit-text-fill-color: transparent;
      }

      /* Tombol Edit Saldo & Privasi Sejajar di Kanan Nominal */
      #btn-edit-balance, .finai-eye-btn {
        margin-top: 0 !important;
        background: rgba(15, 23, 42, 0.72) !important;
        backdrop-filter: blur(8px);
        border: 1px solid rgba(52, 211, 153, 0.32) !important;
        color: #a7f3d0 !important;
        padding: 5px 10px !important;
        border-radius: 999px !important;
        font-size: 10px !important;
        font-weight: 700 !important;
        display: inline-flex !important;
        align-items: center;
        gap: 4px;
        cursor: pointer;
        white-space: nowrap;
      }
      .finai-eye-btn {
        border-color: rgba(148, 163, 184, 0.28) !important;
        color: #cbd5e1 !important;
      }

      /* Bar Kesehatan Arus Kas */
      #finai-health-wrap {
        position: relative;
        background: rgba(5, 8, 17, 0.72);
        border-radius: 999px;
        height: 6px;
        width: 100%;
        overflow: hidden;
        border: 1px solid rgba(255, 255, 255, 0.08);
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
        background: linear-gradient(90deg, transparent, rgba(255, 255, 255, 0.4), transparent);
        animation: finaiShimmer 2.4s infinite;
      }

      /* Bento Sub-Card Pemasukan & Pengeluaran */
      .finai-metric-card {
        background: rgba(9, 14, 26, 0.62) !important;
        border: 1px solid rgba(255, 255, 255, 0.07) !important;
        border-radius: 16px !important;
        padding: 9px 11px !important;
      }

      /* Filter Periode Segmented */
      [id^="period-btn-"] {
        border-radius: 999px !important;
        padding: 3px 9px !important;
        font-size: 9.5px !important;
        border: 1px solid transparent !important;
      }
      [id^="period-btn-"][class*="emerald"] {
        background: rgba(16, 185, 129, 0.25) !important;
        border-color: rgba(52, 211, 153, 0.45) !important;
        color: #6ee7b7 !important;
      }

      /* Bottom Navigation Dock Styling (Tahan terhadap reset className js/app.js) */
      #finai-bottom-dock [id^="tab-btn-"] {
        display: flex !important;
        flex-direction: column !important;
        align-items: center !important;
        justify-content: center !important;
        gap: 3px !important;
        padding: 6px 2px !important;
        border-radius: 12px !important;
        font-size: 10px !important;
        background: transparent !important;
        border: 1px solid transparent !important;
      }
      #finai-bottom-dock [id^="tab-btn-"] i {
        font-size: 13px !important;
      }
      #finai-bottom-dock [id^="tab-btn-"][class*="emerald"] {
        background: rgba(16, 185, 129, 0.16) !important;
        border-color: rgba(52, 211, 153, 0.35) !important;
        color: #34d399 !important;
      }

      .finai-tab-enter {
        animation: finaiTabEnter 0.26s cubic-bezier(0.22, 1, 0.36, 1) both;
      }

      /* Quick Chips Bar */
      .finai-chip {
        flex-shrink: 0;
        background: rgba(15, 23, 42, 0.9);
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

      #chat-box > div {
        animation: finaiMsgPop 0.24s cubic-bezier(0.22, 1, 0.36, 1) both;
      }

      button {
        transition: transform 0.14s cubic-bezier(0.4, 0, 0.2, 1), background-color 0.2s ease, border-color 0.2s ease !important;
      }
      button:active {
        transform: scale(0.95) !important;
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
        background: rgba(15, 23, 42, 0.95);
        backdrop-filter: blur(12px);
        border: 1px solid rgba(52, 211, 153, 0.45);
        color: #ecfdf5;
        padding: 7px 14px;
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
    box._timer = setTimeout(() => box.classList.remove('show'), 2100);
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

    const duration = 400;
    const startTime = performance.now();
    function tick(now) {
      const progress = Math.min(1, (now - startTime) / duration);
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

  function syncBalanceActions() {
    const actionsBox = document.getElementById('finai-balance-actions');
    const editBtn = document.getElementById('btn-edit-balance');
    if (actionsBox && editBtn && editBtn.parentElement !== actionsBox) {
      editBtn.innerHTML = '✏️ Edit Saldo';
      actionsBox.prepend(editBtn);
    }

    if (actionsBox && !document.getElementById('finai-eye-toggle')) {
      const eyeBtn = document.createElement('button');
      eyeBtn.id = 'finai-eye-toggle';
      eyeBtn.type = 'button';
      eyeBtn.className = 'finai-eye-btn';
      eyeBtn.innerHTML = isPrivacyMode ? '🙈' : '👁️';
      eyeBtn.title = 'Sensor Saldo';
      eyeBtn.onclick = () => {
        isPrivacyMode = !isPrivacyMode;
        localStorage.setItem('finai_privacy_mode', isPrivacyMode);
        document.body.classList.toggle('finai-privacy-active', isPrivacyMode);
        eyeBtn.innerHTML = isPrivacyMode ? '🙈' : '👁️';
        window.finaiToast(isPrivacyMode ? '🔒 Mode Privasi Aktif' : '👁️ Nominal Ditampilkan');
      };
      actionsBox.appendChild(eyeBtn);
    }

    if (isPrivacyMode) document.body.classList.add('finai-privacy-active');
  }

  function renderQuickChips() {
    const chipsWrap = document.getElementById('finai-quick-chips');
    if (!chipsWrap || chipsWrap.children.length > 0) return;
    const presets = [
      { label: '🍜 Makan', fill: 'makan ' },
      { label: '⛽ Bensin', fill: 'bensin ' },
      { label: '☕ Kopi', fill: 'kopi ' },
      { label: '🛒 Belanja', fill: 'belanja ' },
      { label: '💵 Pemasukan', fill: 'pemasukan ' },
      { label: '📊 Cek Audit', action: 'audit' }
    ];
    chipsWrap.innerHTML = presets.map((p, idx) =>
      `<button type="button" class="finai-chip" data-chip-idx="${idx}">${p.label}</button>`
    ).join('');
    chipsWrap.querySelectorAll('button').forEach((btn, idx) => {
      btn.onclick = () => {
        const item = presets[idx];
        if (item.action === 'audit') {
          if (typeof window.switchTab === 'function') window.switchTab('charts');
          if (typeof window.requestAiAudit === 'function') window.requestAiAudit();
          return;
        }
        const inp = document.getElementById('chat-input');
        if (inp) {
          inp.value = item.fill;
          inp.focus();
        }
      };
    });
  }

  function updateDynamicState() {
    syncBalanceActions();
    renderQuickChips();

    const balEl = document.getElementById('stat-balance');
    const incEl = document.getElementById('stat-income');
    const expEl = document.getElementById('stat-expense');

    if (balEl) animateNumber(balEl, parseRupiahDisplay(balEl.textContent));
    if (incEl) animateNumber(incEl, parseRupiahDisplay(incEl.textContent));
    if (expEl) animateNumber(expEl, parseRupiahDisplay(expEl.textContent));

    const bar = document.getElementById('finai-health-bar');
    const pctEl = document.getElementById('finai-health-pct');
    const countEl = document.getElementById('finai-trx-count');
    const heroCard = document.getElementById('finai-hero-card');

    const list = typeof window.getFilteredTransactions === 'function'
      ? window.getFilteredTransactions()
      : (window.transactions || []);

    if (countEl) {
      countEl.textContent = `${list.length} transaksi tercatat`;
    }

    if (!bar || !pctEl) return;

    let inc = 0, exp = 0;
    list.forEach(t => {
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
        window.finaiToast('📅 Periode: ' + (labels[period] || period));
      };
      wrappedPeriod.__finaiDyn = true;
      window.setPeriod = wrappedPeriod;
    }
  }

  document.addEventListener('DOMContentLoaded', () => {
    injectDynamicDashboardStyles();
    hookCoreLifecycle();
    updateDynamicState();
    setTimeout(updateDynamicState, 300);
  });
})();
