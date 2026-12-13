(function() {
  function getPaydayDate() {
    const val = parseInt(localStorage.getItem('finai_payday_date') || '1', 10);
    return (val >= 1 && val <= 31) ? val : 1;
  }

  function setPaydayDate(day) {
    const d = Math.max(1, Math.min(31, parseInt(day, 10) || 1));
    localStorage.setItem('finai_payday_date', String(d));
    if (typeof saveCloudData === 'function') saveCloudData();
    renderSafeRunwayWidget();
    if (typeof window.refreshModuleLauncher === 'function') {
      const activeBox = document.getElementById('m13-detail-panel');
      if (activeBox) window.refreshModuleLauncher('m13-runway');
    }
    if (typeof window.finaiToast === 'function') {
      window.finaiToast(`📅 Tanggal gajian diatur: tgl ${d}`);
    }
  }
  window.setFinaiPayday = setPaydayDate;

  function getDaysUntilPayday() {
    const payday = getPaydayDate();
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());

    let targetYear = today.getFullYear();
    let targetMonth = today.getMonth();
    if (today.getDate() >= payday) {
      targetMonth += 1;
    }
    const maxDaysInTargetMonth = new Date(targetYear, targetMonth + 1, 0).getDate();
    const clampedDay = Math.min(payday, maxDaysInTargetMonth);
    const targetDate = new Date(targetYear, targetMonth, clampedDay);

    const diff = Math.ceil((targetDate.getTime() - today.getTime()) / 86400000);
    return Math.max(1, diff);
  }

  function computeRunwayMetrics() {
    const totalBalance = typeof window.getCurrentTotalBalance === 'function'
      ? window.getCurrentTotalBalance()
      : 0;

    const txs = window.transactions || [];
    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    const fourteenDaysAgo = startOfToday - (13 * 86400000);

    let spentToday = 0;
    let exp14d = 0;
    let oldest14dTs = startOfToday;
    let has14dExp = false;

    txs.forEach(t => {
      if (t.type !== 'expense') return;
      const desc = String(t.description || '').toLowerCase();
      if (t.isWalletAdjustment || /(penyesuaian\s+saldo)/i.test(desc)) return;
      const tsItem = Number(t.timestamp || t.id) || 0;
      const nom = Number(t.nominal) || 0;

      if (tsItem >= startOfToday) spentToday += nom;
      if (tsItem >= fourteenDaysAgo) {
        exp14d += nom;
        if (tsItem > 0 && tsItem < oldest14dTs) oldest14dTs = tsItem;
        has14dExp = true;
      }
    });

    const activeSpanDays = has14dExp
      ? Math.max(1, Math.min(14, Math.ceil((Date.now() - oldest14dTs) / 86400000)))
      : 1;
    const avgDailyBurn = has14dExp ? Math.round(exp14d / activeSpanDays) : 0;
    const runwayDays = avgDailyBurn > 0
      ? Math.max(0, Math.floor(Math.max(0, totalBalance) / avgDailyBurn))
      : null;

    const daysToPayday = getDaysUntilPayday();

    let rawGoalReserve = 0;
    (window.goals || []).forEach(g => {
      const remGoal = Math.max(0, (Number(g.target) || 0) - (Number(g.current) || 0));
      if (remGoal <= 0) return;
      const deadlineTs = new Date(g.deadline).getTime();
      const daysLeftGoal = Math.max(1, Math.ceil((deadlineTs - Date.now()) / 86400000));
      const dailyGoalNeed = remGoal / daysLeftGoal;
      rawGoalReserve += dailyGoalNeed * Math.min(daysToPayday, daysLeftGoal);
    });

    const cappedGoalReserve = totalBalance > 0
      ? Math.min(Math.round(rawGoalReserve), Math.round(totalBalance * 0.45))
      : 0;

    const spendablePool = Math.max(0, totalBalance - cappedGoalReserve);
    const baselineDailySafe = Math.floor((spendablePool + spentToday) / daysToPayday);
    const remainingSafeToday = baselineDailySafe - spentToday;

    return {
      totalBalance,
      spentToday,
      avgDailyBurn,
      runwayDays,
      daysToPayday,
      cappedGoalReserve,
      baselineDailySafe,
      remainingSafeToday
    };
  }

  window.__finaiM13 = { computeRunwayMetrics, getDaysUntilPayday };

  window.FinAIModules = window.FinAIModules || {};
  window.FinAIModules['m13-runway'] = {
    id: 'm13-runway',
    icon: '🛡️',
    title: 'Safe Runway',
    renderFn: function(container) {
      const m = computeRunwayMetrics();
      const payday = getPaydayDate();
      const html = `
        <div id="m13-detail-panel" class="fmod-box">
          <div style="font-weight:800;color:#34d399;font-size:13px;margin-bottom:8px;">🛡️ Kalkulator Aman Jajan & Cash Runway</div>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:10px;">
            <div style="background:#090d16;border:1px solid #1e293b;border-radius:10px;padding:8px;">
              <div style="font-size:9.5px;color:#94a3b8;">Batas Harian Awal</div>
              <div style="font-size:12px;font-weight:800;color:#f8fafc;">Rp ${m.baselineDailySafe.toLocaleString('id-ID')}</div>
            </div>
            <div style="background:#090d16;border:1px solid #1e293b;border-radius:10px;padding:8px;">
              <div style="font-size:9.5px;color:#94a3b8;">Terpakai Hari Ini</div>
              <div style="font-size:12px;font-weight:800;color:#fb7185;">Rp ${m.spentToday.toLocaleString('id-ID')}</div>
            </div>
            <div style="background:#090d16;border:1px solid #1e293b;border-radius:10px;padding:8px;">
              <div style="font-size:9.5px;color:#94a3b8;">Burn Rate (14 Hari)</div>
              <div style="font-size:12px;font-weight:800;color:#fbbf24;">Rp ${m.avgDailyBurn.toLocaleString('id-ID')}/hr</div>
            </div>
            <div style="background:#090d16;border:1px solid #1e293b;border-radius:10px;padding:8px;">
              <div style="font-size:9.5px;color:#94a3b8;">Kunci Target Impian</div>
              <div style="font-size:12px;font-weight:800;color:#38bdf8;">Rp ${m.cappedGoalReserve.toLocaleString('id-ID')}</div>
            </div>
          </div>
          <div style="border-top:1px solid #1e293b;padding-top:10px;">
            <label style="display:block;font-size:10.5px;color:#cbd5e1;margin-bottom:6px;font-weight:700;">
              📅 Atur Tanggal Gajian / Reset Siklus Bulanan (1 - 31):
            </label>
            <div style="display:flex;gap:6px;">
              <input type="number" id="m13-payday-input" min="1" max="31" value="${payday}" class="fmod-input" style="margin-bottom:0;flex:1;">
              <button type="button" onclick="window.setFinaiPayday(document.getElementById('m13-payday-input').value)" class="fmod-btn" style="margin-top:0;width:auto;padding:0 14px;">
                Simpan
              </button>
            </div>
          </div>
        </div>
      `;
      if (container && typeof container === 'object') {
        container.innerHTML = html;
      }
      return html;
    }
  };

  function injectRunwayStyles() {
    if (document.getElementById('finai-m13-css')) return;
    const style = document.createElement('style');
    style.id = 'finai-m13-css';
    style.textContent = `
      #finai-runway-bar {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        background: rgba(5, 8, 17, 0.55);
        border: 1px solid rgba(52, 211, 153, 0.18);
        border-radius: 14px;
        padding: 8px 11px;
        cursor: pointer;
        transition: border-color 0.2s ease, background-color 0.2s ease;
      }
      #finai-runway-bar:hover {
        border-color: rgba(52, 211, 153, 0.42);
        background: rgba(6, 78, 59, 0.22);
      }
      body.finai-privacy-active .finai-safe-val {
        filter: blur(6px);
        user-select: none;
      }
    `;
    document.head.appendChild(style);
  }

  function renderSafeRunwayWidget() {
    const heroCard = document.getElementById('finai-hero-card');
    if (!heroCard) return;

    let bar = document.getElementById('finai-runway-bar');
    if (!bar) {
      bar = document.createElement('div');
      bar.id = 'finai-runway-bar';
      bar.title = 'Ketuk untuk rincian Safe-to-Spend & atur tanggal gajian';
      bar.onclick = () => {
        const launcher = document.getElementById('finai-mod-launcher');
        if (launcher) {
          launcher.style.display = 'block';
          if (typeof window.refreshModuleLauncher === 'function') {
            window.refreshModuleLauncher('m13-runway');
          }
        } else if (typeof window.openFinaiModules === 'function') {
          window.openFinaiModules();
        }
      };
      const metricGrid = heroCard.querySelector('.grid.grid-cols-2');
      if (metricGrid) {
        heroCard.insertBefore(bar, metricGrid);
      } else {
        heroCard.appendChild(bar);
      }
    }

    const m = computeRunwayMetrics();
    const isOverDaily = m.remainingSafeToday < 0;
    const safeColor = isOverDaily ? '#fb7185' : '#34d399';
    const safeText = isOverDaily
      ? `Over -Rp ${Math.abs(m.remainingSafeToday).toLocaleString('id-ID')}`
      : `Rp ${m.remainingSafeToday.toLocaleString('id-ID')}`;

    const runwayText = m.runwayDays === null
      ? 'Stabil'
      : (m.runwayDays >= 365 ? '> 1 Tahun' : `${m.runwayDays} Hari`);
    const runwayColor = (m.runwayDays !== null && m.runwayDays < 14) ? '#fbbf24' : '#38bdf8';

    bar.innerHTML = `
      <div style="min-width:0;">
        <div style="font-size:9px;color:#94a3b8;font-weight:700;text-transform:uppercase;letter-spacing:0.03em;">
          🛡️ Aman Jajan Hari Ini <span style="color:#64748b;font-weight:600;">(${m.daysToPayday} hr ke gajian)</span>
        </div>
        <div class="finai-safe-val" style="font-size:12px;font-weight:900;color:${safeColor};margin-top:1px;">
          ${safeText}
        </div>
      </div>
      <div style="text-align:right;flex-shrink:0;border-left:1px solid rgba(255,255,255,0.08);padding-left:10px;">
        <div style="font-size:9px;color:#94a3b8;font-weight:700;text-transform:uppercase;">⏳ Runway</div>
        <div style="font-size:11.5px;font-weight:800;color:${runwayColor};margin-top:1px;">${runwayText}</div>
      </div>
    `;
  }

  window.addEventListener('DOMContentLoaded', () => {
    injectRunwayStyles();

    if (typeof window.renderSummary === 'function' && !window.renderSummary.__m13) {
      const origRender = window.renderSummary;
      const wrappedRender = function() {
        origRender.apply(this, arguments);
        renderSafeRunwayWidget();
      };
      wrappedRender.__m13 = true;
      window.renderSummary = wrappedRender;
    }

    renderSafeRunwayWidget();
  });
})();
