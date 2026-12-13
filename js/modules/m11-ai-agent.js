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

  function normalizeCategory(cat, fallbackType) {
    if (!cat) return fallbackType === 'income' ? 'Gaji & Pendapatan' : 'Lainnya';
    const found = VALID_CATEGORIES.find(c => c.toLowerCase() === String(cat).trim().toLowerCase());
    return found || (fallbackType === 'income' ? 'Gaji & Pendapatan' : 'Lainnya');
  }

  function isAgenticIntent(text) {
    const s = String(text || '').toLowerCase().trim();
    // Tanggal mundur / waktu lampau
    if (/\b(kemarin|lusa|tadi\s+malam|minggu\s+lalu|bulan\s+lalu|\d+\s*hari\s*lalu|tanggal\s+\d+)\b/.test(s)) return true;
    // Koreksi, ralat, atau penghapusan transaksi
    if (/\b(ralat|koreksi|ubah|ganti|revisi|salah\s+input|salah\s+ketik|hapus|batalkan|cancel)\b/.test(s)) return true;
    // Aksi target impian / sinking fund
    if (/\b(sisihkan|alokasikan|tabung\s+ke|setor\s+ke|buat\s+target|target\s+baru)\b/.test(s)) return true;
    // Pertanyaan analitis / konsultasi
    if (/\b(berapa|total|sisa|bandingkan|evaluasi|saran|analisa|analisis|cek\s+transaksi)\b/.test(s) || s.includes('?')) return true;
    return false;
  }

  function buildAgentPrompt(userText) {
    const now = new Date();
    const todayStr = now.toLocaleDateString('id-ID', { weekday: 'long', day: '2-digit', month: 'short', year: 'numeric' });
    const recentTrx = (window.transactions || []).slice(0, 8).map(t => ({
      id: t.id,
      date: t.date,
      description: t.description,
      type: t.type,
      category: t.category,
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

    return [
      {
        role: 'system',
        content: `Anda adalah FinAI Agent, eksekutor keuangan pribadi yang bisa menjalankan aksi langsung pada data pengguna.
Hari ini: ${todayStr}.
Saldo Cash Saat Ini: Rp ${balance.toLocaleString('id-ID')}.
8 Transaksi Terakhir (urutan terbaru di indeks 0): ${JSON.stringify(recentTrx)}.
Daftar Target Impian: ${JSON.stringify(goalsList)}.
Kategori Valid: ${JSON.stringify(VALID_CATEGORIES)}.

ATURAN OUTPUT WAJIB:
Balas HANYA dengan 1 objek JSON valid tanpa markdown/backtick, pilih salah satu "action":
1. Catat transaksi baru (mendukung tanggal mundur via "days_ago": 0=hari ini, 1=kemarin, 2=2 hari lalu, dst):
{"action":"add_transactions","items":[{"description":"Makan Siang","nominal":45000,"type":"expense","category":"Makanan & Minuman","days_ago":1}],"reply":"Penjelasan singkat"}

2. Ubah/ralat transaksi terakhir (atau isi "target_id" jika spesifik):
{"action":"edit_last","target_id":null,"updates":{"description":"Kopi","nominal":18000,"type":"expense","category":"Makanan & Minuman"},"reply":"Penjelasan singkat"}

3. Hapus transaksi terakhir (atau isi "target_id" jika spesifik):
{"action":"delete_last","target_id":null,"reply":"Penjelasan singkat"}

4. Setor tabungan ke target impian yang sudah ada:
{"action":"deposit_goal","goal_name":"Nama Target","amount":300000,"reply":"Penjelasan singkat"}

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
        const trx = recordTransaction({
          id: ts + Math.floor(Math.random() * 99),
          timestamp: ts,
          date: dateStr,
          description: String(item.description || 'Transaksi').trim(),
          type: type,
          category: normalizeCategory(item.category, type),
          nominal: Math.round(nom)
        });
        recorded.push(`• **${trx.description}** (${trx.date}): ${trx.type === 'income' ? '+' : '-'}Rp ${trx.nominal.toLocaleString('id-ID')}`);
      });
      if (recorded.length > 0) {
        const sisa = typeof getCurrentTotalBalance === 'function' ? getCurrentTotalBalance() : 0;
        return `🤖 **Aksi Selesai!**\n${recorded.join('\n')}\n• **Sisa Saldo:** Rp ${sisa.toLocaleString('id-ID')}`;
      }
    }

    if (action === 'edit_last') {
      const list = window.transactions || [];
      if (list.length === 0) return '⚠️ Belum ada transaksi yang bisa diralat.';
      const target = plan.target_id ? list.find(t => t.id === plan.target_id) : list[0];
      if (!target) return '⚠️ Transaksi yang dimaksud tidak ditemukan.';
      const u = plan.updates || {};
      if (u.description) target.description = String(u.description).trim();
      if (u.nominal !== undefined) {
        const nom = typeof cleanNominal === 'function' ? cleanNominal(u.nominal) : Math.round(Number(u.nominal) || 0);
        if (nom > 0) target.nominal = Math.round(nom);
      }
      if (u.type === 'income' || u.type === 'expense') target.type = u.type;
      if (u.category) target.category = normalizeCategory(u.category, target.type);
      if (typeof saveCloudData === 'function') saveCloudData();
      if (typeof renderAll === 'function') renderAll();
      return `✏️ **Transaksi Berhasil Diralat!**\n• **Item:** ${target.description}\n• **Nominal Baru:** Rp ${target.nominal.toLocaleString('id-ID')} (${target.category})`;
    }

    if (action === 'delete_last') {
      const list = window.transactions || [];
      if (list.length === 0) return '⚠️ Belum ada transaksi yang bisa dihapus.';
      const target = plan.target_id ? list.find(t => t.id === plan.target_id) : list[0];
      if (!target) return '⚠️ Transaksi tidak ditemukan.';
      window.transactions = list.filter(t => t.id !== target.id);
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
      recordTransaction({
        description: `Tabungan: ${goal.name}`,
        nominal: amount,
        type: 'expense',
        category: 'Tabungan & Impian'
      });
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

  // Kaitkan secara non-destruktif tanpa mengubah js/app.js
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

    // Daftarkan info modul di launcher Alat AI
    window.FinAIModules = window.FinAIModules || {};
    window.FinAIModules['m11-agent'] = {
      id: 'm11-agent',
      icon: '🤖',
      title: 'Agentic AI',
      render: function() {
        return `
          <div class="fmod-box">
            <div style="font-weight:800;color:#34d399;margin-bottom:6px;">🤖 Perintah Cerdas Otomatis Aktif</div>
            <div style="color:#cbd5e1;font-size:11px;line-height:1.6;">
              Ketik langsung di kolom chat utama tanpa perlu membuka menu ini:<br>
              • <b>Catat Tanggal Mundur:</b> <i>"kemarin makan malam 35rb"</i><br>
              • <b>Ralat Transaksi:</b> <i>"ralat transaksi terakhir jadi 20rb"</i><br>
              • <b>Hapus Salah Input:</b> <i>"hapus transaksi terakhir"</i><br>
              • <b>Setor Impian:</b> <i>"sisihkan 250rb ke target Laptop"</i><br>
              • <b>Tanya Data:</b> <i>"berapa total pengeluaran minggu ini?"</i>
            </div>
          </div>
        `;
      }
    };
  });
})();
