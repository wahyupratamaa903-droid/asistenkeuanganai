(function() {
  const VALID_CATEGORIES = [
    'Makanan & Minuman',
    'Transportasi',
    'Tagihan & Utilitas',
    'Belanja Harian',
    'Hiburan & Santai',
    'Kesehatan',
    'Keluarga & Transfer',
    'Gaji & Pendapatan',
    'Tabungan & Impian',
    'Lainnya'
  ];
  const VALID_WALLETS = ['Tunai', 'Bank', 'E-Wallet'];

  window.FinAIModules = window.FinAIModules || {};
  window.runFinaiAgentPrompt = function(promptText) {
    const modal = document.getElementById('finai-mod-launcher');
    if (modal) modal.style.display = 'none';
    const inputEl = document.getElementById('chat-input');
    if (!inputEl) return;
    inputEl.value = promptText;
    if (typeof window.handleUserInput === 'function') {
      window.handleUserInput();
    } else {
      inputEl.focus();
    }
  };

  window.FinAIModules['m11-agent'] = {
    id: 'm11-agent',
    icon: '🤖',
    title: 'Agentic AI',
    renderFn: function(container) {
      const html = `
        <div class="fmod-box">
          <div style="font-weight:800;color:#34d399;font-size:13px;margin-bottom:6px;">🤖 Agentic AI Action Engine</div>
          <div style="color:#cbd5e1;font-size:11px;line-height:1.6;margin-bottom:10px;">
            Ketik perintah bebas di kolom chat utama atau ketuk contoh aksi di bawah untuk langsung mengujinya:
          </div>
          <div style="display:flex;flex-direction:column;gap:6px;">
            <button type="button" class="fmod-card" style="width:100%;justify-content:space-between;" onclick="window.runFinaiAgentPrompt('evaluasi saldo dan pengeluaran saya minggu ini')">
              <span>📊 Evaluasi saldo & pengeluaran</span>
              <span style="color:#34d399;font-size:10px;">Jalankan →</span>
            </button>
            <button type="button" class="fmod-card" style="width:100%;justify-content:space-between;" onclick="window.runFinaiAgentPrompt('kemarin makan siang 35rb pakai DANA')">
              <span>⏪ Catat tanggal mundur (kemarin)</span>
              <span style="color:#34d399;font-size:10px;">Jalankan →</span>
            </button>
            <button type="button" class="fmod-card" style="width:100%;justify-content:space-between;" onclick="window.runFinaiAgentPrompt('ralat transaksi terakhir jadi 25rb')">
              <span>✏️ Ralat nominal transaksi terakhir</span>
              <span style="color:#34d399;font-size:10px;">Jalankan →</span>
            </button>
            <button type="button" class="fmod-card" style="width:100%;justify-content:space-between;" onclick="window.runFinaiAgentPrompt('hapus transaksi terakhir')">
              <span>🗑️ Hapus transaksi terakhir</span>
              <span style="color:#fb7185;font-size:10px;">Jalankan →</span>
            </button>
          </div>
        </div>
      `;
      if (container && typeof container === 'object') {
        container.innerHTML = html;
      }
      return html;
    }
  };

  function normalizeCategory(cat, fallbackType) {
    if (!cat) return fallbackType === 'income' ? 'Gaji & Pendapatan' : 'Lainnya';
    const found = VALID_CATEGORIES.find(c => c.toLowerCase() === String(cat).trim().toLowerCase());
    return found || (fallbackType === 'income' ? 'Gaji & Pendapatan' : 'Lainnya');
  }

  function normalizeWallet(w) {
    if (!w) return null;
    const s = String(w).trim().toLowerCase();
    if (s.includes('wallet') || s.includes('dana') || s.includes('gopay') || s.includes('ovo') || s.includes('qris')) return 'E-Wallet';
    if (s.includes('bank') || s.includes('bca') || s.includes('bri') || s.includes('bni') || s.includes('mandiri')) return 'Bank';
    if (s.includes('tunai') || s.includes('cash')) return 'Tunai';
    return VALID_WALLETS.find(v => v.toLowerCase() === s) || null;
  }

  function isAgenticIntent(text) {
    const s = String(text || '').toLowerCase().trim();
    if (!s) return false;
    // Serahkan perintah saldo dompet & mutasi internal ke m12 agar instan 0ms
    if (typeof window.isFinaiWalletCommand === 'function' && window.isFinaiWalletCommand(s)) return false;
    if (/\b(kemarin|lusa|tadi\s+malam|minggu\s+lalu|bulan\s+lalu|\d+\s*hari\s*lalu|tanggal\s+\d+)\b/.test(s)) return true;
    if (/\b(ralat|koreksi|ubah|ganti|revisi|salah\s+input|salah\s+ketik|hapus|batalkan|cancel)\b/.test(s)) return true;
    if (/\b(sisihkan|alokasikan|tabung\s+ke|setor\s+ke|buat\s+target|target\s+baru)\b/.test(s)) return true;
    if (/\b(berapa|total|sisa|bandingkan|evaluasi|saran|analisa|analisis|cek\s+transaksi)\b/.test(s) || s.includes('?')) return true;
    return false;
  }

  function getRealTransactions() {
    return (window.transactions || []).filter(t => {
      const d = String(t.description || '').toLowerCase();
      return !t.isWalletAdjustment && !/(saldo\s+awal|penyesuaian\s+saldo)/i.test(d);
    });
  }

  function buildAgentPrompt(userText) {
    const now = new Date();
    const todayStr = now.toLocaleDateString('id-ID', { weekday: 'long', day: '2-digit', month: 'short', year: 'numeric' });
    const recentTrx = getRealTransactions().slice(0, 8).map(t => ({
      id: t.id,
      date: t.date,
      description: t.description,
      type: t.type,
      category: t.category,
      wallet: t.wallet || 'Tunai',
      nominal: t.nominal
    }));
    const goalsList = (window.goals || []).map(g => ({
      id: g.id,
      name: g.name,
      current: g.current,
      target: g.target,
      deadline: g.deadline
    }));
    const balance = typeof getCurrentTotalBalance === 'function' ? getCurrentTotalBalance() : 0;
    const wallets = typeof window.getFinaiWalletBalances === 'function'
      ? window.getFinaiWalletBalances()
      : { Tunai: balance, Bank: 0, 'E-Wallet': 0 };

    return [
      {
        role: 'system',
        content: `Anda adalah FinAI Agent, eksekutor keuangan pribadi yang bisa menjalankan aksi langsung pada data pengguna.
Hari ini: ${todayStr}.
Total Saldo Cash: Rp ${balance.toLocaleString('id-ID')}.
Rincian Saldo Dompet: ${JSON.stringify(wallets)}.
8 Transaksi Terakhir (urutan terbaru di indeks 0): ${JSON.stringify(recentTrx)}.
Daftar Target Impian: ${JSON.stringify(goalsList)}.
Kategori Valid: ${JSON.stringify(VALID_CATEGORIES)}.
Dompet Valid: ["Tunai","Bank","E-Wallet"].

ATURAN OUTPUT WAJIB:
Balas HANYA dengan 1 objek JSON valid tanpa markdown/backtick, pilih salah satu "action":
1. Catat transaksi baru ("days_ago": 0=hari ini, 1=kemarin, 2=2 hari lalu, dst):
{"action":"add_transactions","items":[{"description":"Makan Siang","nominal":45000,"type":"expense","category":"Makanan & Minuman","wallet":"Tunai","days_ago":1}],"reply":"Penjelasan singkat"}

2. Ubah/ralat transaksi terakhir (atau isi "target_id" jika spesifik):
{"action":"edit_last","target_id":null,"updates":{"description":"Kopi","nominal":18000,"type":"expense","category":"Makanan & Minuman","wallet":"E-Wallet"},"reply":"Penjelasan singkat"}

3. Hapus transaksi terakhir (atau isi "target_id" jika spesifik):
{"action":"delete_last","target_id":null,"reply":"Penjelasan singkat"}

4. Setor tabungan ke target impian yang sudah ada:
{"action":"deposit_goal","goal_name":"Nama Target","amount":300000,"wallet":"Tunai","reply":"Penjelasan singkat"}

5. Buat target impian baru:
{"action":"create_goal","name":"Nama Target","target":5000000,"deadline_days":90,"reply":"Penjelasan singkat"}

6. Jawab pertanyaan / konsultasi berdasarkan data akun tanpa mengubah data:
{"action":"reply_only","reply":"Jawaban padat dan informatif dalam Bahasa Indonesia"}`
      },
      { role: 'user', content: userText }
    ];
  }

  function executeAgentAction(plan) {
    const action = plan.action || 'reply_only';

    if (action === 'add_transactions' && Array.isArray(plan.items) && plan.items.length > 0) {
      const recorded = [];
      plan.items.forEach(item => {
        const nom = typeof cleanNominal === 'function' ? cleanNominal(item.nominal) : Math.round(Number(item.nominal) || 0);
        if (nom <= 0) return;
        const daysAgo = Math.max(0, parseInt(item.days_ago, 10) || 0);
        const ts = Date.now() - (daysAgo * 86400000);
        const dateStr = new Date(ts).toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' });
        const type = item.type === 'income' ? 'income' : 'expense';
        const wallet = normalizeWallet(item.wallet);
        const payload = {
          id: ts + Math.floor(Math.random() * 99),
          timestamp: ts,
          date: dateStr,
          description: String(item.description || 'Transaksi').trim(),
          type: type,
          category: normalizeCategory(item.category, type),
          nominal: Math.round(nom)
        };
        if (wallet) payload.wallet = wallet;
        const trx = recordTransaction(payload);
        recorded.push(`• **${trx.description}** (${trx.date} • ${trx.wallet || 'Tunai'}): ${trx.type === 'income' ? '+' : '-'}Rp ${trx.nominal.toLocaleString('id-ID')}`);
      });
      if (recorded.length > 0) {
        const sisa = typeof getCurrentTotalBalance === 'function' ? getCurrentTotalBalance() : 0;
        return `🤖 **Aksi Selesai!**\n${recorded.join('\n')}\n• **Sisa Saldo:** Rp ${sisa.toLocaleString('id-ID')}`;
      }
    }

    if (action === 'edit_last') {
      const realList = getRealTransactions();
      if (realList.length === 0) return '⚠️ Belum ada transaksi yang bisa diralat.';
      const target = plan.target_id ? realList.find(t => t.id === plan.target_id) : realList[0];
      if (!target) return '⚠️ Transaksi yang dimaksud tidak ditemukan.';
      const u = plan.updates || {};
      if (u.description) target.description = String(u.description).trim();
      if (u.nominal !== undefined) {
        const nom = typeof cleanNominal === 'function' ? cleanNominal(u.nominal) : Math.round(Number(u.nominal) || 0);
        if (nom > 0) target.nominal = Math.round(nom);
      }
      if (u.type === 'income' || u.type === 'expense') target.type = u.type;
      if (u.category) target.category = normalizeCategory(u.category, target.type);
      const w = normalizeWallet(u.wallet);
      if (w) target.wallet = w;
      if (typeof saveCloudData === 'function') saveCloudData();
      if (typeof renderAll === 'function') renderAll();
      return `✏️ **Transaksi Berhasil Diralat!**\n• **Item:** ${target.description}\n• **Nominal Baru:** Rp ${target.nominal.toLocaleString('id-ID')} (${target.category} • ${target.wallet || 'Tunai'})`;
    }

    if (action === 'delete_last') {
      const realList = getRealTransactions();
      if (realList.length === 0) return '⚠️ Belum ada transaksi yang bisa dihapus.';
      const target = plan.target_id ? realList.find(t => t.id === plan.target_id) : realList[0];
      if (!target) return '⚠️ Transaksi tidak ditemukan.';
      window.transactions = (window.transactions || []).filter(t => t.id !== target.id);
      if (typeof saveCloudData === 'function') saveCloudData();
      if (typeof renderAll === 'function') renderAll();
      return `🗑️ **Transaksi Dihapus:** ${target.description} (Rp ${target.nominal.toLocaleString('id-ID')})`;
    }

    if (action === 'deposit_goal') {
      const goals = window.goals || [];
      if (goals.length === 0) return '⚠️ Anda belum memiliki target impian. Buat target dulu di tab **Impian** atau ketik *"buat target Laptop 6jt"*.';
      const query = String(plan.goal_name || '').toLowerCase();
      const goal = goals.find(g => g.name.toLowerCase().includes(query)) || goals[0];
      const amount = typeof cleanNominal === 'function' ? cleanNominal(plan.amount) : Math.round(Number(plan.amount) || 0);
      if (amount <= 0) return '⚠️ Nominal setoran tidak valid.';
      goal.current += amount;
      localStorage.setItem('finai_goals_v1', JSON.stringify(window.goals));
      const payload = {
        description: `Tabungan: ${goal.name}`,
        nominal: amount,
        type: 'expense',
        category: 'Tabungan & Impian'
      };
      const w = normalizeWallet(plan.wallet);
      if (w) payload.wallet = w;
      recordTransaction(payload);
      const pct = Math.min(100, Math.round((goal.current / goal.target) * 100));
      return `🎯 **Setoran Target Berhasil!**\n• **Target:** ${goal.name}\n• **Disetor:** Rp ${amount.toLocaleString('id-ID')}\n• **Progres:** ${pct}% (Rp ${goal.current.toLocaleString('id-ID')} / Rp ${goal.target.toLocaleString('id-ID')})`;
    }

    if (action === 'create_goal') {
      const name = String(plan.name || 'Target Baru').trim();
      const target = typeof cleanNominal === 'function' ? cleanNominal(plan.target) : Math.round(Number(plan.target) || 0);
      if (target <= 0) return '⚠️ Nominal target impian harus lebih dari 0.';
      const days = Math.max(7, parseInt(plan.deadline_days, 10) || 90);
      const deadlineDate = new Date(Date.now() + days * 86400000).toISOString().split('T')[0];
      window.goals = window.goals || [];
      window.goals.push({
        id: Date.now(),
        name: name,
        target: target,
        current: 0,
        deadline: deadlineDate
      });
      localStorage.setItem('finai_goals_v1', JSON.stringify(window.goals));
      if (typeof saveCloudData === 'function') saveCloudData();
      if (typeof renderGoals === 'function') renderGoals();
      return `🎯 **Target Impian Dibuat!**\n• **Target:** ${name}\n• **Nominal:** Rp ${target.toLocaleString('id-ID')}\n• **Tenggat:** ${deadlineDate}`;
    }

    return plan.reply || 'Siap, ada lagi yang bisa saya bantu?';
  }

  async function processWithAgent(userText) {
    const loaderId = 'agent-loader-' + Date.now();
    appendChatMessage('assistant', '<span class="animate-pulse">🤖 Memproses perintah cerdas...</span>', loaderId);
    try {
      const raw = await callMultiProviderAI(buildAgentPrompt(userText), false);
      document.getElementById(loaderId)?.remove();
      const jsonMatch = raw.match(/\{[\s\S]*\}/);
      if (!jsonMatch) {
        appendChatMessage('assistant', raw);
        return;
      }
      const plan = JSON.parse(jsonMatch[0]);
      const finalMsg = executeAgentAction(plan);
      appendChatMessage('assistant', finalMsg);
    } catch (err) {
      document.getElementById(loaderId)?.remove();
      appendChatMessage('assistant', `⚠️ Agen AI gagal memproses: ${err.message}`);
    }
  }

  window.__finaiM11 = { isAgenticIntent, buildAgentPrompt, executeAgentAction };

  window.addEventListener('DOMContentLoaded', () => {
    if (typeof window.handleUserInput === 'function' && !window.handleUserInput.__m11Hooked) {
      const origHandle = window.handleUserInput;
      const wrappedHandle = async function(e) {
        if (e) e.preventDefault();
        const inputEl = document.getElementById('chat-input');
        const text = inputEl ? inputEl.value.trim() : '';
        if (!text) return;

        if (isAgenticIntent(text)) {
          appendChatMessage('user', text);
          inputEl.value = '';
          await processWithAgent(text);
          return;
        }
        return origHandle.call(this, null);
      };
      wrappedHandle.__m11Hooked = true;
      window.handleUserInput = wrappedHandle;
    }
  });
})();
