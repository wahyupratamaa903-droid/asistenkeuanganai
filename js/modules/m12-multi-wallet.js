(function() {
  const WALLETS = [
    { id: 'Tunai', icon: '💵', label: 'Tunai' },
    { id: 'Bank', icon: '🏦', label: 'Bank' },
    { id: 'E-Wallet', icon: '📱', label: 'E-Wallet' }
  ];

  const ID_BANKS = [
    'BCA', 'BRI', 'BNI', 'Mandiri', 'BSI', 'Bank Jago', 'SeaBank',
    'blu by BCA Digital', 'CIMB Niaga', 'Permata Bank', 'Bank Danamon',
    'BTN', 'OCBC Indonesia', 'Allo Bank', 'Bank Neo Commerce',
    'Bank Mega', 'Panin Bank', 'Jenius (BTPN)', 'Bank Lainnya'
  ];

  const ID_EWALLETS = [
    'DANA', 'GoPay', 'OVO', 'ShopeePay', 'LinkAja',
    'AstraPay', 'i.saku', 'Sakuku', 'DOKU', 'E-Wallet Lainnya'
  ];

  let activeWallet = localStorage.getItem('finai_active_wallet') || 'Tunai';
  let selectedBank = localStorage.getItem('finai_selected_bank') || 'BCA';
  let selectedEwallet = localStorage.getItem('finai_selected_ewallet') || 'DANA';

  function detectWalletFromText(text, fallback) {
    const s = String(text || '').toLowerCase();
    if (/(?:^|[^a-z])(?:di|ke|dari|pakai|via)?\s*(dana|gopay|ovo|shopeepay|linkaja|astrapay|isaku|i\.saku|sakuku|doku|qris|e-wallet|ewallet)(?:[^a-z]|$)/.test(s)) return 'E-Wallet';
    if (/(?:^|[^a-z])(?:di|ke|dari|pakai|via)?\s*(bank|bca|bri|bni|mandiri|bsi|jago|seabank|blu|cimb|niaga|permata|danamon|btn|ocbc|allo|neo|bnc|mega|panin|jenius|btpn|debit|rekening|atm|m-banking|mbanking|va)(?:[^a-z]|$)/.test(s)) return 'Bank';
    if (/(?:^|[^a-z])(?:di|ke|dari|pakai|via)?\s*(tunai|cash|dompet)(?:[^a-z]|$)/.test(s)) return 'Tunai';
    return fallback;
  }

  function parseWalletBalanceCommand(rawText) {
    const lower = String(rawText || '').toLowerCase().trim();
    if (!/\b(saldo|uang|kas|modal)\b/.test(lower)) return null;
    if (/\b(beli|bayar|jajan|belanja|keluar|tarik|top\s*up|topup|isi|transfer|kirim|masuk|dapat|terima|gaji|bonus|hasil|untung|profit|pendapatan|pemasukan)\b/.test(lower)) return null;

    const targetWallet = detectWalletFromText(lower, null);
    if (!targetWallet) return null;

    const hasZero = /\b(0|nol|kosong)\b/.test(lower);
    const nom = typeof extractNominalFromText === 'function' ? extractNominalFromText(rawText) : 0;
    if (!hasZero && (!nom || nom <= 0)) return null;

    return {
      wallet: targetWallet,
      targetBalance: hasZero && nom <= 0 ? 0 : Math.round(nom)
    };
  }

  function parseInternalTransfer(rawText) {
    const lower = String(rawText || '').toLowerCase().trim();
    const nom = typeof extractNominalFromText === 'function' ? extractNominalFromText(rawText) : 0;
    if (!nom || nom <= 0) return null;

    if (/\b(tarik\s*tunai|ambil\s*tunai|tarik\s*atm|ambil\s*uang\s*(?:di\s*)?atm)\b/.test(lower)) {
      return { isTransfer: true, fromWallet: 'Bank', toWallet: 'Tunai', nominal: nom, description: 'Tarik Tunai ATM' };
    }
    if (/\b(setor\s*tunai|nabung\s*ke\s*bank|setor\s*ke\s*rekening|masuk\s*ke\s*bank)\b/.test(lower)) {
      return { isTransfer: true, fromWallet: 'Tunai', toWallet: 'Bank', nominal: nom, description: 'Setor Tunai ke Bank' };
    }
    if (/\b(top\s*up|topup|isi(?:\s*saldo)?)\b/.test(lower) && /(?:dana|gopay|ovo|shopeepay|linkaja|astrapay|isaku|e-wallet|ewallet)/.test(lower)) {
      const fromW = /\b(tunai|cash)\b/.test(lower) ? 'Tunai' : 'Bank';
      const ewMatch = lower.match(/(dana|gopay|ovo|shopeepay|linkaja|astrapay|isaku)/i);
      const ewName = ewMatch ? ewMatch[1].toUpperCase() : selectedEwallet;
      return { isTransfer: true, fromWallet: fromW, toWallet: 'E-Wallet', nominal: nom, description: `Top Up ${ewName}` };
    }

    const moveMatch = lower.match(/\b(?:pindah|transfer\s*antar|geser)\b.*?\bdari\s+([a-z0-9.-]+)\s+ke\s+([a-z0-9.-]+)\b/);
    if (moveMatch) {
      const fromW = detectWalletFromText(moveMatch[1], 'Bank');
      const toW = detectWalletFromText(moveMatch[2], 'Tunai');
      if (fromW !== toW) {
        return { isTransfer: true, fromWallet: fromW, toWallet: toW, nominal: nom, description: `Mutasi ${fromW} → ${toW}` };
      }
    }
    return null;
  }

  function isFinaiWalletCommand(text) {
    return Boolean(parseWalletBalanceCommand(text) || parseInternalTransfer(text));
  }

  function computeWalletBalances() {
    const balances = { Tunai: 0, Bank: 0, 'E-Wallet': 0 };
    (window.transactions || []).forEach(t => {
      const nom = Number(t.nominal) || 0;
      if (t.type === 'transfer') {
        const fromW = t.fromWallet || 'Bank';
        const toW = t.toWallet || 'Tunai';
        balances[fromW] = (balances[fromW] || 0) - nom;
        balances[toW] = (balances[toW] || 0) + nom;
      } else if (t.type === 'income') {
        const w = t.wallet || 'Tunai';
        balances[w] = (balances[w] || 0) + nom;
      } else {
        const w = t.wallet || 'Tunai';
        balances[w] = (balances[w] || 0) - nom;
      }
    });
    return balances;
  }

  function setSingleWalletExactBalance(walletName, targetNominal) {
    const target = Math.max(0, Math.round(parseFloat(targetNominal) || 0));
    const wName = walletName || activeWallet || 'Tunai';

    window.transactions = (window.transactions || []).filter(t => {
      const d = String(t.description || '').toLowerCase();
      const tWallet = t.wallet || 'Tunai';
      const isAdj = t.isWalletAdjustment || /(saldo\s+awal|penyesuaian\s+saldo)/i.test(d);
      if (isAdj && tWallet === wName) return false;
      return true;
    });

    const currentBal = computeWalletBalances()[wName] || 0;
    const diff = target - currentBal;
    const now = Date.now();
    const dateStr = new Date(now).toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' });
    const providerTag = wName === 'Bank' ? ` (${selectedBank})` : (wName === 'E-Wallet' ? ` (${selectedEwallet})` : '');

    if (diff > 0) {
      window.transactions.push({
        id: now,
        timestamp: now,
        date: dateStr,
        description: `Saldo Awal ${wName}${providerTag}`,
        type: 'income',
        category: 'Gaji & Pendapatan',
        nominal: diff,
        wallet: wName,
        isWalletAdjustment: true
      });
    } else if (diff < 0) {
      window.transactions.unshift({
        id: now,
        timestamp: now,
        date: dateStr,
        description: `Penyesuaian Saldo ${wName}${providerTag}`,
        type: 'expense',
        category: 'Penyesuaian Saldo',
        nominal: Math.abs(diff),
        wallet: wName,
        isWalletAdjustment: true
      });
    }

    if (typeof saveCloudData === 'function') saveCloudData();
    if (typeof renderAll === 'function') renderAll();
  }

  function buildModuleHtml() {
    const b = computeWalletBalances();
    const initNominal = b[activeWallet] || 0;
    const bankOpts = ID_BANKS.map(bank =>
      `<option value="${bank}" ${bank === selectedBank ? 'selected' : ''}>${bank}</option>`
    ).join('');
    const ewOpts = ID_EWALLETS.map(ew =>
      `<option value="${ew}" ${ew === selectedEwallet ? 'selected' : ''}>${ew}</option>`
    ).join('');

    return `
      <div class="fmod-box">
        <div style="font-weight:800;color:#34d399;font-size:13px;margin-bottom:8px;">💳 Multi-Dompet & Bank / E-Wallet Indonesia</div>

        <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:6px;margin-bottom:10px;">
          <div style="background:#090d16;border:1px solid #1e293b;border-radius:10px;padding:7px;">
            <div style="font-size:9.5px;color:#94a3b8;">💵 Tunai</div>
            <div style="font-size:11px;font-weight:800;color:#f8fafc;">Rp ${(b.Tunai || 0).toLocaleString('id-ID')}</div>
          </div>
          <div style="background:#090d16;border:1px solid #1e293b;border-radius:10px;padding:7px;">
            <div style="font-size:9.5px;color:#94a3b8;">🏦 ${selectedBank}</div>
            <div style="font-size:11px;font-weight:800;color:#38bdf8;">Rp ${(b.Bank || 0).toLocaleString('id-ID')}</div>
          </div>
          <div style="background:#090d16;border:1px solid #1e293b;border-radius:10px;padding:7px;">
            <div style="font-size:9.5px;color:#94a3b8;">📱 ${selectedEwallet}</div>
            <div style="font-size:11px;font-weight:800;color:#34d399;">Rp ${(b['E-Wallet'] || 0).toLocaleString('id-ID')}</div>
          </div>
        </div>

        <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:10px;">
          <div>
            <label style="display:block;font-size:10px;color:#94a3b8;margin-bottom:4px;font-weight:700;">🏦 Bank Utama (ID)</label>
            <select class="fmod-input" style="margin-bottom:0;" onchange="window.setFinaiBankProvider(this.value)">
              ${bankOpts}
            </select>
          </div>
          <div>
            <label style="display:block;font-size:10px;color:#94a3b8;margin-bottom:4px;font-weight:700;">📱 E-Wallet Utama (ID)</label>
            <select class="fmod-input" style="margin-bottom:0;" onchange="window.setFinaiEwalletProvider(this.value)">
              ${ewOpts}
            </select>
          </div>
        </div>

        <div style="border-top:1px solid #1e293b;padding-top:10px;">
          <div style="font-size:11px;font-weight:800;color:#e2e8f0;margin-bottom:6px;">✏️ Atur Saldo Manual Per Kantong</div>
          <div style="display:grid;grid-template-columns:1fr 1.4fr;gap:6px;margin-bottom:6px;">
            <select id="m12-manual-wallet" class="fmod-input" style="margin-bottom:0;" onchange="window.onFinaiManualWalletTypeChange(this.value)">
              <option value="Tunai" ${activeWallet === 'Tunai' ? 'selected' : ''}>💵 Tunai</option>
              <option value="Bank" ${activeWallet === 'Bank' ? 'selected' : ''}>🏦 Bank (${selectedBank})</option>
              <option value="E-Wallet" ${activeWallet === 'E-Wallet' ? 'selected' : ''}>📱 E-Wallet (${selectedEwallet})</option>
            </select>
            <input type="number" id="m12-manual-nominal" class="fmod-input" style="margin-bottom:0;" placeholder="Nominal saldo (Rp)" value="${initNominal}">
          </div>
          <button type="button" class="fmod-btn" style="margin-top:4px;" onclick="window.applyFinaiManualWalletBalance()">
            Simpan Saldo Manual
          </button>
        </div>
      </div>
    `;
  }

  window.setFinaiBankProvider = function(bankName) {
    selectedBank = String(bankName || 'BCA');
    localStorage.setItem('finai_selected_bank', selectedBank);
    if (typeof saveCloudData === 'function') saveCloudData();
    renderWalletStrip();
    const box = document.getElementById('fmod-content');
    if (box && box.querySelector('#m12-manual-wallet')) box.innerHTML = buildModuleHtml();
    if (typeof window.finaiToast === 'function') window.finaiToast(`🏦 Bank utama: ${selectedBank}`);
  };

  window.setFinaiEwalletProvider = function(ewName) {
    selectedEwallet = String(ewName || 'DANA');
    localStorage.setItem('finai_selected_ewallet', selectedEwallet);
    renderWalletStrip();
    const box = document.getElementById('fmod-body') || document.getElementById('fmod-content');
    if (box && box.querySelector('#m12-manual-wallet')) box.innerHTML = buildModuleHtml();
    if (typeof window.finaiToast === 'function') window.finaiToast(`📱 E-Wallet utama: ${selectedEwallet}`);
  };

  window.onFinaiManualWalletTypeChange = function(walletType) {
    activeWallet = walletType || 'Tunai';
    localStorage.setItem('finai_active_wallet', activeWallet);
    renderWalletStrip();
    const b = computeWalletBalances();
    const inp = document.getElementById('m12-manual-nominal');
    if (inp) inp.value = b[activeWallet] || 0;
  };

  window.applyFinaiManualWalletBalance = function() {
    const sel = document.getElementById('m12-manual-wallet');
    const inp = document.getElementById('m12-manual-nominal');
    if (!sel || !inp) return;
    const wType = sel.value || 'Tunai';
    const val = Math.max(0, Math.round(parseFloat(inp.value) || 0));
    activeWallet = wType;
    localStorage.setItem('finai_active_wallet', activeWallet);
    setSingleWalletExactBalance(wType, val);
    const parent = sel.closest('.fmod-box')?.parentElement;
    if (parent) parent.innerHTML = buildModuleHtml();
    if (typeof window.finaiToast === 'function') {
      window.finaiToast(`✅ Saldo ${wType} diatur ke Rp ${val.toLocaleString('id-ID')}`);
    }
  };

  window.getFinaiWalletBalances = computeWalletBalances;
  window.isFinaiWalletCommand = isFinaiWalletCommand;

  window.FinAIModules = window.FinAIModules || {};
  window.FinAIModules['m12-wallet'] = {
    id: 'm12-wallet',
    icon: '💳',
    title: 'Multi-Dompet',
    renderFn: function(container) {
      const html = buildModuleHtml();
      if (container && typeof container === 'object') {
        container.innerHTML = html;
      }
      return html;
    }
  };

  function injectWalletStyles() {
    if (document.getElementById('finai-m12-css')) return;
    const style = document.createElement('style');
    style.id = 'finai-m12-css';
    style.textContent = `
      #finai-wallet-strip {
        display: grid;
        grid-template-columns: repeat(3, 1fr);
        gap: 6px;
        margin-top: 2px;
      }
      .finai-wallet-pill {
        background: rgba(9, 14, 26, 0.58);
        border: 1px solid rgba(255, 255, 255, 0.08);
        border-radius: 13px;
        padding: 7px 8px;
        text-align: left;
        cursor: pointer;
        transition: all 0.2s ease;
      }
      .finai-wallet-pill.active {
        background: rgba(16, 185, 129, 0.16);
        border-color: rgba(52, 211, 153, 0.45);
        box-shadow: 0 4px 12px rgba(16, 185, 129, 0.15);
      }
      .finai-wallet-tag {
        display: inline-block;
        font-size: 9px;
        padding: 1px 6px;
        border-radius: 999px;
        background: rgba(30, 41, 59, 0.9);
        border: 1px solid rgba(148, 163, 184, 0.2);
        color: #94a3b8;
        margin-left: 4px;
        vertical-align: middle;
      }
      body.finai-privacy-active .finai-wallet-bal {
        filter: blur(6px);
        user-select: none;
      }
    `;
    document.head.appendChild(style);
  }

  function renderWalletStrip() {
    const heroCard = document.getElementById('finai-hero-card');
    if (!heroCard) return;

    const storedActive = localStorage.getItem('finai_active_wallet');
    if (storedActive) activeWallet = storedActive;

    let strip = document.getElementById('finai-wallet-strip');
    if (!strip) {
      strip = document.createElement('div');
      strip.id = 'finai-wallet-strip';
      const metricGrid = heroCard.querySelector('.grid.grid-cols-2');
      if (metricGrid) {
        heroCard.insertBefore(strip, metricGrid);
      } else {
        heroCard.appendChild(strip);
      }
    }

    const balances = computeWalletBalances();
    strip.innerHTML = WALLETS.map(w => {
      const val = balances[w.id] || 0;
      const isAct = activeWallet === w.id;
      const valStr = (val < 0 ? '-Rp ' : 'Rp ') + Math.abs(val).toLocaleString('id-ID');
      const subLabel = w.id === 'Bank' ? selectedBank : (w.id === 'E-Wallet' ? selectedEwallet : w.label);
      return `
        <button type="button" class="finai-wallet-pill ${isAct ? 'active' : ''}" data-wallet-id="${w.id}" title="Ketuk untuk aktifkan ${w.label}">
          <div style="display:flex;align-items:center;justify-content:space-between;font-size:9.5px;color:#94a3b8;font-weight:700;gap:2px;">
            <span style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${w.icon} ${subLabel}</span>
            ${isAct ? '<span style="color:#34d399;font-size:8px;flex-shrink:0;">●</span>' : ''}
          </div>
          <div class="finai-wallet-bal" style="font-size:11px;font-weight:800;color:${val < 0 ? '#fb7185' : '#f1f5f9'};margin-top:2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">
            ${valStr}
          </div>
        </button>
      `;
    }).join('');

    strip.querySelectorAll('.finai-wallet-pill').forEach(btn => {
      btn.onclick = () => {
        activeWallet = btn.getAttribute('data-wallet-id');
        localStorage.setItem('finai_active_wallet', activeWallet);
        if (typeof saveCloudData === 'function') saveCloudData();
        renderWalletStrip();
        if (typeof window.finaiToast === 'function') {
          window.finaiToast(`💳 Dompet aktif: ${activeWallet} (klik Edit Saldo untuk ubah nominal)`);
        }
      };
    });
  }

  function enhanceEditBalanceModal() {
    const modal = document.getElementById('edit-balance-modal');
    if (!modal || modal.dataset.m12Enhanced) return;
    const inp = modal.querySelector('input');
    if (!inp || !inp.parentElement) return;
    modal.dataset.m12Enhanced = '1';

    const wrap = document.createElement('div');
    wrap.style.marginBottom = '10px';
    wrap.innerHTML = `
      <label style="display:block;font-size:11px;color:#94a3b8;margin-bottom:4px;font-weight:700;">Pilih Kantong Dompet:</label>
      <select id="m12-top-modal-wallet" style="width:100%;background:#0b1120;border:1px solid #334155;color:#f8fafc;border-radius:10px;padding:8px 10px;font-size:12px;">
        <option value="Tunai">💵 Tunai</option>
        <option value="Bank">🏦 Bank (${selectedBank})</option>
        <option value="E-Wallet">📱 E-Wallet (${selectedEwallet})</option>
      </select>
    `;
    inp.parentElement.insertBefore(wrap, inp);

    const sel = wrap.querySelector('#m12-top-modal-wallet');
    sel.onchange = () => {
      activeWallet = sel.value;
      localStorage.setItem('finai_active_wallet', activeWallet);
      renderWalletStrip();
      const b = computeWalletBalances();
      inp.value = b[activeWallet] || 0;
    };

    const obs = new MutationObserver(() => {
      if (!modal.classList.contains('hidden')) {
        sel.options[1].text = `🏦 Bank (${selectedBank})`;
        sel.options[2].text = `📱 E-Wallet (${selectedEwallet})`;
        sel.value = activeWallet;
        const b = computeWalletBalances();
        inp.value = b[activeWallet] || 0;
      }
    });
    obs.observe(modal, { attributes: true, attributeFilter: ['class'] });
  }

  function patchHistoryRowsWithWallets() {
    const tb = document.getElementById('history-table-body');
    if (!tb) return;
    let currentList = typeof window.getFilteredTransactions === 'function'
      ? window.getFilteredTransactions()
      : (window.transactions || []);

    const searchInput = document.getElementById('history-search-input');
    const keyword = searchInput ? searchInput.value.toLowerCase().trim() : '';
    const catFilter = document.getElementById('history-category-filter');
    const selectedCat = catFilter ? catFilter.value : 'ALL';

    if (keyword) {
      currentList = currentList.filter(t =>
        t.description.toLowerCase().includes(keyword) || t.category.toLowerCase().includes(keyword)
      );
    }
    if (selectedCat !== 'ALL') {
      currentList = currentList.filter(t => t.category === selectedCat);
    }

    const rows = tb.querySelectorAll('tr');
    if (rows.length !== currentList.length) return;

    rows.forEach((tr, idx) => {
      const t = currentList[idx];
      if (!t) return;
      const descCell = tr.children[1];
      const nomCell = tr.children[2];
      if (!descCell || !nomCell) return;

      const subDiv = descCell.querySelector('div:nth-child(2)');
      if (subDiv && !subDiv.dataset.walletTagged) {
        subDiv.dataset.walletTagged = '1';
        if (t.type === 'transfer') {
          subDiv.innerHTML += `<span class="finai-wallet-tag" style="color:#38bdf8;border-color:rgba(56,189,248,0.35);">⇄ ${t.fromWallet || 'Bank'} → ${t.toWallet || 'Tunai'}</span>`;
        } else {
          const w = t.wallet || 'Tunai';
          const icon = w === 'Bank' ? '🏦' : (w === 'E-Wallet' ? '📱' : '💵');
          const label = w === 'Bank' ? `Bank (${selectedBank})` : (w === 'E-Wallet' ? `E-Wallet (${selectedEwallet})` : 'Tunai');
          subDiv.innerHTML += `<span class="finai-wallet-tag">${icon} ${label}</span>`;
        }
      }

      if (t.type === 'transfer') {
        nomCell.className = 'p-2.5 text-right font-bold text-cyan-400';
        nomCell.textContent = `⇄ Rp ${Number(t.nominal).toLocaleString('id-ID')}`;
      }
    });
  }

  window.__finaiM12 = {
    detectWalletFromText,
    parseWalletBalanceCommand,
    parseInternalTransfer,
    computeWalletBalances,
    setSingleWalletExactBalance
  };

  window.addEventListener('DOMContentLoaded', () => {
    injectWalletStyles();
    enhanceEditBalanceModal();

    if (typeof window.setExactCashBalance === 'function' && !window.setExactCashBalance.__m12) {
      const wrappedSetBalance = function(targetNominal) {
        setSingleWalletExactBalance(activeWallet, targetNominal);
      };
      wrappedSetBalance.__m12 = true;
      window.setExactCashBalance = wrappedSetBalance;
    }

    if (typeof window.getCurrentTotalBalance === 'function' && !window.getCurrentTotalBalance.__m12) {
      const wrappedTotal = function() {
        let inc = 0, exp = 0;
        (window.transactions || []).forEach(t => {
          if (t.type === 'transfer') return;
          if (t.type === 'income') inc += t.nominal;
          else exp += t.nominal;
        });
        return inc - exp;
      };
      wrappedTotal.__m12 = true;
      window.getCurrentTotalBalance = wrappedTotal;
    }

    if (typeof window.recordTransaction === 'function' && !window.recordTransaction.__m12) {
      const origRecord = window.recordTransaction;
      const wrappedRecord = function(item) {
        if (item && item.type !== 'transfer' && !item.wallet) {
          item.wallet = detectWalletFromText(item.description, activeWallet);
        }
        return origRecord.call(this, item);
      };
      wrappedRecord.__m12 = true;
      window.recordTransaction = wrappedRecord;
    }

    if (typeof window.handleUserInput === 'function' && !window.handleUserInput.__m12) {
      const origInput = window.handleUserInput;
      const wrappedInput = async function(e) {
        if (e) e.preventDefault();
        const inputEl = document.getElementById('chat-input');
        const text = inputEl ? inputEl.value.trim() : '';
        if (!text) return;

        const walletBalCmd = parseWalletBalanceCommand(text);
        if (walletBalCmd) {
          appendChatMessage('user', text);
          inputEl.value = '';
          activeWallet = walletBalCmd.wallet;
          localStorage.setItem('finai_active_wallet', activeWallet);
          setSingleWalletExactBalance(walletBalCmd.wallet, walletBalCmd.targetBalance);
          const totalAll = typeof getCurrentTotalBalance === 'function' ? getCurrentTotalBalance() : walletBalCmd.targetBalance;
          appendChatMessage('assistant',
            `✅ **Saldo ${walletBalCmd.wallet} Diatur!**\n` +
            `• **Saldo ${walletBalCmd.wallet}:** Rp ${walletBalCmd.targetBalance.toLocaleString('id-ID')}\n` +
            `• **Total Semua Dompet:** Rp ${totalAll.toLocaleString('id-ID')}`
          );
          return;
        }

        const transfer = parseInternalTransfer(text);
        if (transfer) {
          appendChatMessage('user', text);
          inputEl.value = '';
          const trx = recordTransaction({
            description: transfer.description,
            nominal: Math.round(transfer.nominal),
            type: 'transfer',
            category: 'Mutasi Internal',
            fromWallet: transfer.fromWallet,
            toWallet: transfer.toWallet
          });
          const bals = computeWalletBalances();
          appendChatMessage('assistant',
            `⇄ **Mutasi Internal Dicatat!** *(Tidak dihitung sebagai pengeluaran)*\n` +
            `• **Aktivitas:** ${trx.description}\n` +
            `• **Nominal:** Rp ${trx.nominal.toLocaleString('id-ID')}\n` +
            `• **Saldo ${transfer.fromWallet}:** Rp ${(bals[transfer.fromWallet] || 0).toLocaleString('id-ID')}\n` +
            `• **Saldo ${transfer.toWallet}:** Rp ${(bals[transfer.toWallet] || 0).toLocaleString('id-ID')}`
          );
          return;
        }

        const prevActive = activeWallet;
        const detectedFromSentence = detectWalletFromText(text, null);
        if (detectedFromSentence) activeWallet = detectedFromSentence;
        try {
          await origInput.call(this, null);
        } finally {
          activeWallet = prevActive;
        }
      };
      wrappedInput.__m12 = true;
      window.handleUserInput = wrappedInput;
    }

    if (typeof window.renderSummary === 'function' && !window.renderSummary.__m12) {
      const origRenderSummary = window.renderSummary;
      const wrappedSummary = function() {
        origRenderSummary.apply(this, arguments);
        const currentList = typeof window.getFilteredTransactions === 'function'
          ? window.getFilteredTransactions()
          : (window.transactions || []);
        let inc = 0, exp = 0, realExp = 0;
        currentList.forEach(t => {
          if (t.type === 'transfer') return;
          if (t.type === 'income') {
            inc += t.nominal;
          } else {
            exp += t.nominal;
            if (!t.isWalletAdjustment && t.category !== 'Penyesuaian Saldo') {
              realExp += t.nominal;
            }
          }
        });
        const netBal = inc - exp;
        const balEl = document.getElementById('stat-balance');
        const incEl = document.getElementById('stat-income');
        const expEl = document.getElementById('stat-expense');
        if (balEl) {
          balEl.dataset.numVal = String(netBal);
          balEl.textContent = (netBal < 0 ? '-Rp ' : 'Rp ') + Math.abs(netBal).toLocaleString('id-ID');
        }
        if (incEl) {
          incEl.dataset.numVal = String(inc);
          incEl.textContent = 'Rp ' + inc.toLocaleString('id-ID');
        }
        if (expEl) {
          expEl.dataset.numVal = String(realExp);
          expEl.textContent = 'Rp ' + realExp.toLocaleString('id-ID');
        }
        const healthFill = document.getElementById('health-bar-fill') || document.getElementById('cash-health-bar');
        const healthTxt = document.getElementById('health-status-text') || document.getElementById('cash-health-text');
        if (healthFill && inc > 0) {
          const pct = Math.max(0, Math.min(100, Math.round(((inc - realExp) / inc) * 100)));
          healthFill.style.width = pct + '%';
          if (healthTxt) {
            healthTxt.textContent = `Sisa Kas ${pct}% • ${pct >= 50 ? 'Sehat' : (pct >= 20 ? 'Waspada' : 'Kritis')}`;
          }
        }
        renderWalletStrip();
      };
      wrappedSummary.__m12 = true;
      window.renderSummary = wrappedSummary;
    }

    if (typeof window.renderHistoryTable === 'function' && !window.renderHistoryTable.__m12) {
      const origHistory = window.renderHistoryTable;
      const wrappedHistory = function() {
        origHistory.apply(this, arguments);
        patchHistoryRowsWithWallets();
      };
      wrappedHistory.__m12 = true;
      window.renderHistoryTable = wrappedHistory;
    }

    renderWalletStrip();
    patchHistoryRowsWithWallets();
  });
})();
