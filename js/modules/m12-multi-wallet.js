(function() {
  const WALLETS = [
    { id: 'Tunai', icon: '💵', label: 'Tunai' },
    { id: 'Bank', icon: '🏦', label: 'Bank' },
    { id: 'E-Wallet', icon: '📱', label: 'E-Wallet' }
  ];

  let activeWallet = localStorage.getItem('finai_active_wallet') || 'Tunai';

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

  function detectWalletFromText(text, fallback) {
    const s = String(text || '').toLowerCase();
    if (/(?:^|[^a-z])(?:di\s*)?(dana|gopay|ovo|shopeepay|linkaja|qris|e-wallet|ewallet)(?:[^a-z]|$)/.test(s)) return 'E-Wallet';
    if (/(?:^|[^a-z])(?:di\s*)?(bank|bca|bri|bni|mandiri|bsi|jago|seabank|blu|debit|rekening|atm|m-banking|mbanking|va)(?:[^a-z]|$)/.test(s)) return 'Bank';
    if (/(?:^|[^a-z])(?:di\s*)?(tunai|cash|dompet)(?:[^a-z]|$)/.test(s)) return 'Tunai';
    return fallback;
  }

  function parseWalletBalanceCommand(rawText) {
    const lower = String(rawText || '').toLowerCase().trim();
    if (!/\b(saldo|uang|kas|modal)\b/.test(lower)) return null;
    if (/\b(beli|bayar|jajan|belanja|keluar|tarik|top\s*up|topup|transfer|kirim)\b/.test(lower)) return null;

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

  function setSingleWalletExactBalance(walletName, targetNominal) {
    const target = Math.max(0, Math.round(parseFloat(targetNominal) || 0));
    const wName = walletName || activeWallet || 'Tunai';

    // Hapus catatan penyesuaian saldo sebelumnya khusus untuk dompet ini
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

    if (diff > 0) {
      window.transactions.push({
        id: now,
        timestamp: now,
        date: dateStr,
        description: `Saldo Awal ${wName}`,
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
        description: `Penyesuaian Saldo ${wName}`,
        type: 'expense',
        category: 'Lainnya',
        nominal: Math.abs(diff),
        wallet: wName,
        isWalletAdjustment: true
      });
    }

    if (typeof saveCloudData === 'function') saveCloudData();
    if (typeof renderAll === 'function') renderAll();
  }

  function parseInternalTransfer(rawText) {
    const lower = String(rawText || '').toLowerCase().trim();
    const nom = typeof extractNominalFromText === 'function' ? extractNominalFromText(rawText) : 0;
    if (!nom || nom <= 0) return null;

    if (/\b(tarik\s*tunai|ambil\s*tunai|tarik\s*atm|ambil\s*uang\s*di\s*atm)\b/.test(lower)) {
      return { isTransfer: true, fromWallet: 'Bank', toWallet: 'Tunai', nominal: nom, description: 'Tarik Tunai ATM' };
    }
    if (/\b(setor\s*tunai|nabung\s*ke\s*bank|setor\s*ke\s*rekening)\b/.test(lower)) {
      return { isTransfer: true, fromWallet: 'Tunai', toWallet: 'Bank', nominal: nom, description: 'Setor Tunai ke Bank' };
    }
    if (/\b(top\s*up|topup|isi\s*saldo)\b/.test(lower) && /(?:dana|gopay|ovo|shopeepay|linkaja|e-wallet|ewallet)/.test(lower)) {
      const fromW = /\b(tunai|cash)\b/.test(lower) ? 'Tunai' : 'Bank';
      const ewMatch = lower.match(/(dana|gopay|ovo|shopeepay|linkaja)/i);
      const ewName = ewMatch ? ewMatch[1].toUpperCase() : 'E-Wallet';
      return { isTransfer: true, fromWallet: fromW, toWallet: 'E-Wallet', nominal: nom, description: `Top Up ${ewName}` };
    }

    const moveMatch = lower.match(/\b(?:pindah|transfer\s*antar|geser)\b.*?\bdari\s+(tunai|cash|bank|e-wallet|ewallet|dana|gopay|ovo)\s+ke\s+(tunai|cash|bank|e-wallet|ewallet|dana|gopay|ovo)\b/);
    if (moveMatch) {
      const fromW = detectWalletFromText(moveMatch[1], 'Bank');
      const toW = detectWalletFromText(moveMatch[2], 'Tunai');
      if (fromW !== toW) {
        return { isTransfer: true, fromWallet: fromW, toWallet: toW, nominal: nom, description: `Mutasi ${fromW} → ${toW}` };
      }
    }
    return null;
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

  function renderWalletStrip() {
    const heroCard = document.getElementById('finai-hero-card');
    if (!heroCard) return;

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
      return `
        <button type="button" class="finai-wallet-pill ${isAct ? 'active' : ''}" data-wallet-id="${w.id}" title="Klik untuk jadikan dompet default">
          <div style="display:flex;align-items:center;justify-content:space-between;font-size:9.5px;color:#94a3b8;font-weight:700;">
            <span>${w.icon} ${w.label}</span>
            ${isAct ? '<span style="color:#34d399;font-size:8px;">●</span>' : ''}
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
        renderWalletStrip();
        if (typeof window.finaiToast === 'function') {
          window.finaiToast(`💳 Dompet aktif: ${activeWallet}`);
        }
      };
    });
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
          subDiv.innerHTML += `<span class="finai-wallet-tag">${icon} ${w}</span>`;
        }
      }

      if (t.type === 'transfer') {
        nomCell.className = 'p-2.5 text-right font-bold text-cyan-400';
        nomCell.textContent = `⇄ Rp ${Number(t.nominal).toLocaleString('id-ID')}`;
      }
    });
  }

  window.addEventListener('DOMContentLoaded', () => {
    injectWalletStyles();

    // Kaitkan Edit Saldo manual agar mengatur saldo dompet yang sedang aktif (●)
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

        // 1. Cek perintah atur saldo spesifik per dompet (misal: "uang dibank 7 juta", "saldo dana 500rb")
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

        // 2. Cek perintah mutasi / transfer antar-dompet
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
        let inc = 0, exp = 0;
        currentList.forEach(t => {
          if (t.type === 'transfer') return;
          if (t.type === 'income') inc += t.nominal;
          else exp += t.nominal;
        });
        const balEl = document.getElementById('stat-balance');
        const incEl = document.getElementById('stat-income');
        const expEl = document.getElementById('stat-expense');
        if (balEl) {
          balEl.dataset.numVal = String(inc - exp);
          balEl.textContent = ((inc - exp) < 0 ? '-Rp ' : 'Rp ') + Math.abs(inc - exp).toLocaleString('id-ID');
        }
        if (incEl) {
          incEl.dataset.numVal = String(inc);
          incEl.textContent = 'Rp ' + inc.toLocaleString('id-ID');
        }
        if (expEl) {
          expEl.dataset.numVal = String(exp);
          expEl.textContent = 'Rp ' + exp.toLocaleString('id-ID');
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

    window.FinAIModules = window.FinAIModules || {};
    window.FinAIModules['m12-wallet'] = {
      id: 'm12-wallet',
      icon: '💳',
      title: 'Multi-Dompet',
      render: function() {
        const b = computeWalletBalances();
        return `
          <div class="fmod-box">
            <div style="font-weight:800;color:#34d399;margin-bottom:6px;">💳 Ringkasan Kantong Dana</div>
            <div style="font-size:11px;color:#e2e8f0;line-height:1.7;">
              • 💵 <b>Tunai:</b> Rp ${(b.Tunai || 0).toLocaleString('id-ID')}<br>
              • 🏦 <b>Bank:</b> Rp ${(b.Bank || 0).toLocaleString('id-ID')}<br>
              • 📱 <b>E-Wallet:</b> Rp ${(b['E-Wallet'] || 0).toLocaleString('id-ID')}
            </div>
            <div style="margin-top:8px;padding-top:8px;border-top:1px solid #1e293b;font-size:10.5px;color:#94a3b8;">
              Tip: Ketik <i>"uang dibank 7 juta"</i>, <i>"saldo dana 500rb"</i>, atau <i>"tarik tunai 300rb"</i>.
            </div>
          </div>
        `;
      }
    };

    renderWalletStrip();
    patchHistoryRowsWithWallets();
  });
})();
