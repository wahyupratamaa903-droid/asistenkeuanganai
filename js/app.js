window.chartInstance = null;
window.recognition = null;
window.currentPeriod = 'all';
window.transactions = window.transactions || [];
window.goals = JSON.parse(localStorage.getItem('finai_goals_v1') || '[]');

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js?v=' + Date.now()).catch(() => {});
  });
}

document.addEventListener('DOMContentLoaded', () => {
  initSpeechRecognition();
  injectManualBalanceUI();
  if (window.currentAuthUser && typeof loadCloudData === 'function') {
    loadCloudData(window.currentAuthUser.uid);
  } else {
    renderAll();
  }
});

function notifyUser(msg) {
  if (typeof window.finaiToast === 'function') {
    window.finaiToast(msg);
  } else {
    alert(msg);
  }
}

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function formatChatHtml(text) {
  if (String(text).includes('<span class="animate-pulse">')) return text;
  return escapeHtml(text).replace(/\*\*(.*?)\*\*/g, '<b>$1</b>');
}

// ================= FITUR INPUT SALDO CASH MANUAL =================
function injectManualBalanceUI() {
  const balEl = document.getElementById('stat-balance');
  if (balEl && !document.getElementById('btn-edit-balance')) {
    const btn = document.createElement('button');
    btn.id = 'btn-edit-balance';
    btn.type = 'button';
    btn.onclick = () => openManualBalanceModal();
    btn.style.cssText = 'margin-top:8px; background:rgba(16,185,129,0.2); border:1px solid #10b981; color:#34d399; padding:5px 12px; border-radius:8px; font-size:11px; font-weight:700; display:inline-flex; align-items:center; gap:5px; cursor:pointer;';
    btn.innerHTML = '✏️ Edit Saldo';
    const targetBox = document.getElementById('finai-balance-actions') || balEl.parentElement;
    targetBox.appendChild(btn);
  }

  if (!document.getElementById('manual-balance-modal')) {
    const modal = document.createElement('div');
    modal.id = 'manual-balance-modal';
    modal.style.cssText = 'display:none; position:fixed; inset:0; z-index:100005; background:rgba(9,13,24,0.88); backdrop-filter:blur(6px); align-items:center; justify-content:center; padding:16px; font-family:system-ui,sans-serif;';
    modal.innerHTML = `
      <div style="background:#131b2e; border:1px solid #10b981; border-radius:22px; max-width:400px; width:100%; padding:20px; color:#f8fafc; box-shadow:0 20px 40px rgba(0,0,0,0.7);">
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:10px;">
          <h3 style="margin:0; font-size:15px; color:#10b981; font-weight:800;">💰 Atur Saldo Cash Saat Ini</h3>
          <button type="button" onclick="closeManualBalanceModal()" style="background:none; border:none; color:#94a3b8; font-size:18px; cursor:pointer;">✕</button>
        </div>
        <p style="font-size:12px; color:#94a3b8; margin:0 0 14px 0; line-height:1.5;">
          Masukkan uang cash yang Anda pegang saat ini. Setiap mencatat pengeluaran, saldo ini otomatis berkurang.
        </p>
        <input type="number" id="manual-balance-input" placeholder="Contoh: 1000000" style="width:100%; box-sizing:border-box; background:#0f172a; border:1px solid #334155; color:#fff; padding:12px; border-radius:12px; font-size:16px; font-weight:700; margin-bottom:10px;">
        <div style="display:grid; grid-template-columns:repeat(3,1fr); gap:6px; margin-bottom:14px;">
          <button type="button" onclick="document.getElementById('manual-balance-input').value=500000" style="background:#1e293b; border:1px solid #334155; color:#cbd5e1; padding:7px; border-radius:10px; font-size:11px; cursor:pointer;">Rp 500rb</button>
          <button type="button" onclick="document.getElementById('manual-balance-input').value=1000000" style="background:#1e293b; border:1px solid #334155; color:#cbd5e1; padding:7px; border-radius:10px; font-size:11px; cursor:pointer;">Rp 1 Juta</button>
          <button type="button" onclick="document.getElementById('manual-balance-input').value=2000000" style="background:#1e293b; border:1px solid #334155; color:#cbd5e1; padding:7px; border-radius:10px; font-size:11px; cursor:pointer;">Rp 2 Juta</button>
        </div>
        <button type="button" onclick="saveManualBalance()" style="width:100%; background:#10b981; color:#052e16; border:none; padding:12px; border-radius:12px; font-weight:800; font-size:13px; cursor:pointer;">
          ✅ Simpan Saldo Sekarang
        </button>
      </div>
    `;
    document.body.appendChild(modal);
  }
}

function openManualBalanceModal() {
  injectManualBalanceUI();
  const modal = document.getElementById('manual-balance-modal');
  const input = document.getElementById('manual-balance-input');
  const cur = getCurrentTotalBalance();
  if (input) input.value = cur > 0 ? cur : '';
  if (modal) modal.style.display = 'flex';
}

function closeManualBalanceModal() {
  const modal = document.getElementById('manual-balance-modal');
  if (modal) modal.style.display = 'none';
}

function checkInitialBalancePrompt() {
  injectManualBalanceUI();
}

function setExactCashBalance(targetNominal) {
  const target = Math.round(parseFloat(targetNominal) || 0);
  window.transactions = (window.transactions || []).filter(t => {
    const d = String(t.description || '').toLowerCase();
    return !(/(saldo\s+awal|saldo\s+cash|uang\s+cash\s+sekarang|penyesuaian\s+saldo)/i.test(d));
  });
  let existingInc = 0, existingExp = 0;
  window.transactions.forEach(t => {
    if (t.type === 'income') existingInc += t.nominal;
    else existingExp += t.nominal;
  });
  const neededIncome = target + existingExp - existingInc;
  const now = Date.now();
  if (neededIncome > 0) {
    window.transactions.push({
      id: now,
      timestamp: now,
      date: new Date(now).toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' }),
      description: 'Saldo Awal Cash',
      type: 'income',
      category: 'Gaji & Pendapatan',
      nominal: neededIncome
    });
  } else if (neededIncome < 0) {
    window.transactions.unshift({
      id: now,
      timestamp: now,
      date: new Date(now).toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' }),
      description: 'Penyesuaian Saldo Cash',
      type: 'expense',
      category: 'Lainnya',
      nominal: Math.abs(neededIncome)
    });
  }
  if (typeof saveCloudData === 'function') saveCloudData();
  renderAll();
}

function saveManualBalance() {
  const input = document.getElementById('manual-balance-input');
  const rawVal = input ? parseFloat(input.value) : 0;
  if (isNaN(rawVal) || rawVal < 0) {
    return notifyUser('⚠️ Masukkan nominal saldo yang valid');
  }
  const val = (rawVal > 0 && rawVal < 1000) ? rawVal * 1000 : rawVal;
  setExactCashBalance(val);
  closeManualBalanceModal();
  appendChatMessage('assistant', `✅ **Saldo Cash Berhasil Diatur!**\n• **Saldo Cash Saat Ini:** Rp ${val.toLocaleString('id-ID')}\n\nSetiap pengeluaran yang dicatat akan otomatis memotong saldo ini.`);
}

// 1. Kompresi Gambar Otomatis via Canvas
function compressImage(file, maxDimension = 1024, quality = 0.8) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = (event) => {
      const img = new Image();
      img.src = event.target.result;
      img.onload = () => {
        let width = img.width;
        let height = img.height;
        if (width > height && width > maxDimension) {
          height = Math.round((height * maxDimension) / width);
          width = maxDimension;
        } else if (height >= width && height > maxDimension) {
          width = Math.round((width * maxDimension) / height);
          height = maxDimension;
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.onerror = (err) => reject(err);
    };
    reader.onerror = (err) => reject(err);
  });
}

// 2. Pembersih Angka Nominal
function cleanNominal(val) {
  if (typeof val === 'number') return val;
  if (!val) return 0;
  let str = String(val).replace(/[^0-9.,]/g, '').trim();
  if (str.includes('.') && !str.includes(',')) {
    const parts = str.split('.');
    if (parts.length > 2 || (parts.length === 2 && parts[1].length === 3)) {
      str = str.replace(/\./g, '');
    }
  } else if (str.includes(',') && !str.includes('.')) {
    const parts = str.split(',');
    if (parts.length > 2 || (parts.length === 2 && parts[1].length === 3)) {
      str = str.replace(/,/g, '');
    } else {
      str = str.replace(',', '.');
    }
  } else if (str.includes('.') && str.includes(',')) {
    if (str.lastIndexOf(',') > str.lastIndexOf('.')) {
      str = str.replace(/\./g, '').replace(',', '.');
    } else {
      str = str.replace(/,/g, '');
    }
  }
  let num = parseFloat(str) || 0;
  if (num > 0 && num < 1000) num *= 1000;
  return num;
}

// 3. Multi-Provider AI
async function callMultiProviderAI(messages, isVision = false) {
  const K = window.FINAI_KEYS || {};
  const orHeaders = {
    'Content-Type': 'application/json',
    'HTTP-Referer': window.location.origin,
    'X-Title': 'FinAI'
  };
  const routes = isVision ? [
    { url: 'https://openrouter.ai/api/v1/chat/completions', key: K.OPENROUTER_1, model: 'google/gemini-2.5-flash', headers: orHeaders },
    { url: 'https://openrouter.ai/api/v1/chat/completions', key: K.OPENROUTER_2, model: 'google/gemini-2.5-flash', headers: orHeaders },
    { url: 'https://api.groq.com/openai/v1/chat/completions', key: K.GROQ, model: 'meta-llama/llama-4-scout-17b-16e-instruct', headers: { 'Content-Type': 'application/json' } },
    { url: 'https://openrouter.ai/api/v1/chat/completions', key: K.OPENROUTER_1, model: 'qwen/qwen-2.5-vl-72b-instruct', headers: orHeaders },
    { url: 'https://openrouter.ai/api/v1/chat/completions', key: K.OPENROUTER_1, model: 'openrouter/auto', headers: orHeaders }
  ] : [
    { url: 'https://api.groq.com/openai/v1/chat/completions', key: K.GROQ, model: 'llama-3.3-70b-versatile', headers: { 'Content-Type': 'application/json' } },
    { url: 'https://api.cerebras.ai/v1/chat/completions', key: K.CEREBRAS, model: 'llama-3.3-70b', headers: { 'Content-Type': 'application/json' } },
    { url: 'https://openrouter.ai/api/v1/chat/completions', key: K.OPENROUTER_1, model: 'google/gemini-2.5-flash', headers: orHeaders },
    { url: 'https://openrouter.ai/api/v1/chat/completions', key: K.OPENROUTER_2, model: 'openrouter/auto', headers: orHeaders }
  ];

  let lastError = null;
  for (const route of routes) {
    if (!route.key) continue;
    try {
      const headers = Object.assign({ 'Authorization': `Bearer ${route.key.trim()}` }, route.headers);
      const res = await fetch(route.url, {
        method: 'POST',
        headers: headers,
        body: JSON.stringify({
          model: route.model,
          messages: messages,
          max_tokens: 600,
          temperature: isVision ? 0.1 : 0.6
        })
      });
      const data = await res.json();
      if (data?.choices?.[0]?.message?.content) {
        return data.choices[0].message.content;
      }
      if (data?.error) lastError = data.error.message || JSON.stringify(data.error);
    } catch (err) {
      lastError = err.message;
    }
  }
  throw new Error(lastError || 'Semua penyedia AI sedang sibuk.');
}

// 4. Filter Periode Waktu
function getFilteredTransactions() {
  const list = window.transactions || [];
  if (window.currentPeriod === 'all') return list;
  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  if (window.currentPeriod === 'today') {
    return list.filter(t => (t.timestamp || t.id) >= startOfToday);
  }
  if (window.currentPeriod === 'week') {
    const dayOfWeek = now.getDay() || 7;
    const startOfWeek = new Date(now.getFullYear(), now.getMonth(), now.getDate() - dayOfWeek + 1).getTime();
    return list.filter(t => (t.timestamp || t.id) >= startOfWeek);
  }
  if (window.currentPeriod === 'month') {
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1).getTime();
    return list.filter(t => (t.timestamp || t.id) >= startOfMonth);
  }
  return list;
}

function setPeriod(period) {
  window.currentPeriod = period;
  const periods = ['today', 'week', 'month', 'all'];
  periods.forEach(p => {
    const btn = document.getElementById(`period-btn-${p}`);
    if (btn) {
      btn.className = (p === period)
        ? 'px-2.5 py-0.5 rounded-full text-emerald-300 bg-emerald-500/25 font-bold transition'
        : 'px-2 py-0.5 rounded-full text-slate-400 hover:text-white transition';
    }
  });
  renderAll();
}

function renderAll() {
  renderSummary();
  renderHistoryTable();
  renderGoals();
  renderSmartInsights();
  if (window.chartInstance) updateChartData();
}

// 5. Normalisasi & Parser Regex Cadangan Offline
function normalizeIndonesianWords(text) {
  let s = String(text || '').toLowerCase()
    .replace(/setengah juta/g, '500000')
    .replace(/sejuta/g, '1000000')
    .replace(/seratus ribu/g, '100000')
    .replace(/sepuluh ribu/g, '10000')
    .replace(/seratus/g, '100')
    .replace(/sepuluh/g, '10')
    .replace(/sebelas/g, '11');
  const unitMap = { 'satu': 1, 'dua': 2, 'tiga': 3, 'empat': 4, 'lima': 5, 'enam': 6, 'tujuh': 7, 'delapan': 8, 'sembilan': 9, 'sepuluh': 10 };
  s = s.replace(/(satu|dua|tiga|empat|lima|enam|tujuh|delapan|sembilan)\s*juta/g, (m, p1) => (unitMap[p1] * 1000000).toString());
  s = s.replace(/(satu|dua|tiga|empat|lima|enam|tujuh|delapan|sembilan)\s*ratus\s*ribu/g, (m, p1) => (unitMap[p1] * 100000).toString());
  s = s.replace(/(satu|dua|tiga|empat|lima|enam|tujuh|delapan|sembilan)\s*puluh\s*ribu/g, (m, p1) => (unitMap[p1] * 10000).toString());
  s = s.replace(/(satu|dua|tiga|empat|lima|enam|tujuh|delapan|sembilan)\s*ribu/g, (m, p1) => (unitMap[p1] * 1000).toString());
  return s;
}

function extractNominalFromText(rawText) {
  const normalized = normalizeIndonesianWords(rawText);
  const lower = normalized.toLowerCase().trim();
  const numMatch = lower.match(/(?:rp\.?\s*)?(\d+(?:[.,]\d+)*)\s*(juta|jt|ribu|rb|k)?/i);
  if (!numMatch) return 0;
  const numStr = numMatch[1];
  const unit = numMatch[2] ? numMatch[2].toLowerCase() : '';
  let nominal = 0;
  if (unit === 'juta' || unit === 'jt') {
    nominal = parseFloat(numStr.replace(',', '.')) * 1000000;
  } else if (unit === 'ribu' || unit === 'rb' || unit === 'k') {
    nominal = parseFloat(numStr.replace(',', '.')) * 1000;
  } else {
    if (numStr.includes('.') || numStr.includes(',')) {
      nominal = parseInt(numStr.replace(/[.,]/g, ''), 10);
    } else {
      nominal = parseFloat(numStr);
      if (nominal > 0 && nominal < 1000) nominal *= 1000;
    }
  }
  return Math.round(nominal || 0);
}

function parseNaturalLanguage(rawText) {
  const normalized = normalizeIndonesianWords(rawText);
  const lower = normalized.toLowerCase().trim();
  const nominal = extractNominalFromText(rawText);
  if (!nominal || nominal <= 0) return null;

  const isBalanceCommand = /(saldo|uang\s*cash|uang\s*tunai|uang\s*sekarang|uangku\s*sekarang|kas\s*sekarang|modal\s*awal)/i.test(lower) && !/\b(beli|bayar|jajan|belanja)\b/i.test(lower);
  if (isBalanceCommand) {
    return { isSetBalance: true, targetBalance: nominal, description: 'Saldo Awal Cash', nominal: nominal, type: 'income', category: 'Gaji & Pendapatan' };
  }

  const expenseVerbs = /\b(beli|bayar|isi|buat|untuk|beliin|jajan|belanja|habis|keluar)\b/i;
  const incomeKeywords = [
    'gaji', 'gajian', 'income', 'masuk', 'cair', 'dapat', 'dikasih', 'bonus', 'profit', 'dividen', 'thr', 'modal', 'punya uang', 'ada uang', 'kiriman', 'dikirimin', 'terima', 'penjualan', 'untung', 'laba', 'refund', 'pemasukan'
  ];
  let type = 'expense', category = 'Lainnya';
  if (incomeKeywords.some(kw => lower.includes(kw)) && !expenseVerbs.test(lower) && !lower.includes('setor')) {
    type = 'income';
    category = 'Gaji & Pendapatan';
  } else {
    if (/setor|orang tua|ortu|ibu|ayah|mama|papa|keluarga|transfer/i.test(lower)) category = 'Keluarga & Transfer';
    else if (/kopi|coffee|makan|minum|air|es|teh|jus|resto|warteg|jajan|sarapan|lunch|dinner|nasi|mie|bakso|ayam|goreng|sate|roti|snack|cemilan/i.test(lower)) category = 'Makanan & Minuman';
    else if (/bensin|pertalite|pertamax|parkir|gojek|grab|ojol|tol|angkot|kereta|servis|service|oli|motor|mobil/i.test(lower)) category = 'Transportasi';
    else if (/listrik|token|pln|pdam|wifi|internet|pulsa|kuota|sewa|kos|kontrakan|bpjs|tagihan|cicilan/i.test(lower)) category = 'Tagihan & Utilitas';
    else if (/belanja|shopee|tokopedia|tiktok|baju|celana|sepatu|skincare|supermarket|indomaret|alfamart|sabun/i.test(lower)) category = 'Belanja Harian';
    else if (/nonton|bioskop|game|topup|steam|netflix|spotify|karaoke|liburan|wisata/i.test(lower)) category = 'Hiburan & Santai';
    else if (/obat|apotek|dokter|vitamin|klinik|rs|rumah sakit|sehat/i.test(lower)) category = 'Kesehatan';
    else if (/tabung|invest|emas|reksadana|sinking/i.test(lower)) category = 'Tabungan & Impian';
  }

  let desc = rawText
    .replace(/(?:rp\.?\s*)?\d+(?:[.,]\d+)*\s*(?:juta|jt|ribu|rb|k)?/gi, '')
    .replace(/^(tadi\s+(?:pagi|siang|sore|malam)\s+)?(beli|bayar|isi|buat|untuk|beliin)\s+/i, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (!desc) desc = category;

  return {
    description: desc.charAt(0).toUpperCase() + desc.slice(1),
    nominal: Math.round(nominal),
    type,
    category
  };
}

function parseMultipleTransactions(rawText) {
  const parts = String(rawText || '')
    .split(/\s+(?:dan|terus|lalu|serta|kemudian)\s+|,\s*/i)
    .map(s => s.trim())
    .filter(Boolean);
  if (parts.length > 1) {
    const results = parts.map(p => parseNaturalLanguage(p)).filter(Boolean);
    if (results.length > 0) return results;
  }
  const single = parseNaturalLanguage(rawText);
  return single ? [single] : [];
}

function recordTransaction(item) {
  const now = Date.now() + Math.floor(Math.random() * 100);
  const trx = {
    id: item.id || now,
    timestamp: item.timestamp || now,
    date: item.date || new Date(now).toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' }),
    description: item.description,
    type: item.type || 'expense',
    category: item.category || 'Lainnya',
    nominal: parseFloat(item.nominal)
  };
  window.transactions.unshift(trx);
  if (typeof saveCloudData === 'function') saveCloudData();
  renderAll();
  return trx;
}

function getCurrentTotalBalance() {
  let inc = 0, exp = 0;
  (window.transactions || []).forEach(t => {
    if (t.type === 'income') inc += t.nominal;
    else exp += t.nominal;
  });
  return inc - exp;
}

async function handleUserInput(e) {
  if (e) e.preventDefault();
  const inputEl = document.getElementById('chat-input');
  const text = inputEl ? inputEl.value.trim() : '';
  if (!text) return;
  appendChatMessage('user', text);
  inputEl.value = '';
  const parsedList = parseMultipleTransactions(text);
  if (parsedList.length > 0) {
    const messages = parsedList.map(item => {
      if (item.isSetBalance) {
        setExactCashBalance(item.targetBalance);
        return `✅ **Saldo Cash Diatur!**\n• **Saldo Cash Saat Ini:** Rp ${item.targetBalance.toLocaleString('id-ID')}`;
      }
      const trx = recordTransaction(item);
      const sisaSaldo = getCurrentTotalBalance();
      const typeLabel = trx.type === 'income' ? 'Pemasukan (+)' : 'Pengeluaran (-)';
      return `✅ **${typeLabel} Dicatat!**\n• **Item:** ${trx.description}\n• **Kategori:** ${trx.category}\n• **Nominal:** Rp ${trx.nominal.toLocaleString('id-ID')}\n• **Sisa Saldo Cash:** Rp ${sisaSaldo.toLocaleString('id-ID')}`;
    });
    appendChatMessage('assistant', messages.join('\n\n'));
  } else {
    await askAiConversation(text);
  }
}

function initSpeechRecognition() {
  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (SpeechRecognition) {
    window.recognition = new SpeechRecognition();
    window.recognition.lang = 'id-ID';
    window.recognition.continuous = false;
    window.recognition.interimResults = false;
    window.recognition.onresult = (e) => {
      document.getElementById('chat-input').value = e.results[0][0].transcript;
      toggleVoiceRecording(false);
      handleUserInput();
    };
    window.recognition.onerror = () => toggleVoiceRecording(false);
    window.recognition.onend = () => toggleVoiceRecording(false);
  }
}

function toggleVoiceRecording(forceState) {
  const btn = document.getElementById('btn-voice');
  if (!window.recognition) return notifyUser('⚠️ Fitur suara tidak didukung browser ini');
  if (forceState === false) {
    btn?.classList.remove('recording-active');
    try { window.recognition.stop(); } catch (e) {}
    return;
  }
  btn?.classList.add('recording-active');
  try { window.recognition.start(); } catch (e) {}
}

function appendChatMessage(role, text, id = null) {
  const box = document.getElementById('chat-box');
  if (!box) return;
  const isUser = role === 'user';
  const div = document.createElement('div');
  if (id) div.id = id;
  div.className = `flex items-start gap-2.5 ${isUser ? 'flex-row-reverse' : ''}`;
  div.innerHTML = `
    <div class="w-7 h-7 rounded-xl ${isUser ? 'bg-emerald-600 text-white' : 'bg-emerald-500/20 text-emerald-400'} flex items-center justify-center text-xs mt-0.5 flex-shrink-0">
      <i class="fas fa-${isUser ? 'user' : 'robot'}"></i>
    </div>
    <div class="${isUser ? 'bg-emerald-600 text-white rounded-tr-none' : 'bg-slate-800/90 border border-slate-700 text-slate-200 rounded-tl-none'} p-3 rounded-2xl text-xs leading-relaxed max-w-[85%] whitespace-pre-wrap shadow-sm">${formatChatHtml(text)}</div>
  `;
  box.appendChild(div);
  box.scrollTop = box.scrollHeight;
}

async function askAiConversation(promptText) {
  const loaderId = 'loading-' + Date.now();
  appendChatMessage('assistant', '<span class="animate-pulse">Sedang mengetik...</span>', loaderId);
  try {
    const reply = await callMultiProviderAI([
      { role: 'system', content: 'Anda adalah FinAI, asisten keuangan pribadi yang ramah, ringkas, dan solutif dalam Bahasa Indonesia.' },
      { role: 'user', content: promptText }
    ], false);
    document.getElementById(loaderId)?.remove();
    appendChatMessage('assistant', reply);
  } catch (err) {
    document.getElementById(loaderId)?.remove();
    appendChatMessage('assistant', `⚠️ Gagal terhubung ke AI: ${err.message}`);
  }
}

// ================= SMART INSIGHTS (50/30/20 BUDGET + DETEKSI ANOMALI) =================
function calculateSmartMetrics(currentList) {
  const expList = currentList.filter(t => t.type === 'expense');
  const incList = currentList.filter(t => t.type === 'income');
  const totalExp = expList.reduce((s, t) => s + t.nominal, 0);
  const totalInc = incList.reduce((s, t) => s + t.nominal, 0);

  const needsCats = ['Makanan & Minuman', 'Transportasi', 'Tagihan & Utilitas', 'Kesehatan', 'Keluarga & Transfer'];
  const savingsCats = ['Tabungan & Impian'];

  let needs = 0, wants = 0, savings = 0;
  const catTotals = {};

  expList.forEach(t => {
    catTotals[t.category] = (catTotals[t.category] || 0) + t.nominal;
    if (savingsCats.includes(t.category)) savings += t.nominal;
    else if (needsCats.includes(t.category)) needs += t.nominal;
    else wants += t.nominal;
  });

  const base = totalInc > 0 ? totalInc : (totalExp > 0 ? totalExp : 1);
  const needsPct = Math.round((needs / base) * 100);
  const wantsPct = Math.round((wants / base) * 100);
  const savingsPct = totalInc > 0
    ? Math.max(0, Math.round(((totalInc - needs - wants) / totalInc) * 100))
    : Math.round((savings / base) * 100);

  let anomaly = null;
  if (expList.length >= 2 && totalExp > 0) {
    const sorted = Object.entries(catTotals).sort((a, b) => b[1] - a[1]);
    const [topCat, topVal] = sorted[0];
    const share = Math.round((topVal / totalExp) * 100);
    if (share >= 45) {
      anomaly = { category: topCat, nominal: topVal, share };
    }
  }

  return { totalInc, totalExp, needs, wants, savings, needsPct, wantsPct, savingsPct, catTotals, anomaly };
}

function renderSmartInsights() {
  const budgetBox = document.getElementById('smart-budget-box');
  const anomalyBox = document.getElementById('smart-anomaly-box');
  if (!budgetBox) return;

  const currentList = getFilteredTransactions();
  if (currentList.length === 0) {
    budgetBox.innerHTML = '<p class="text-slate-500 text-center py-2">Catat pemasukan atau pengeluaran untuk melihat proporsi 50/30/20.</p>';
    if (anomalyBox) anomalyBox.classList.add('hidden');
    return;
  }

  const m = calculateSmartMetrics(currentList);
  const rows = [
    { label: 'Kebutuhan (Target ≤50%)', pct: m.needsPct, val: m.needs, over: m.needsPct > 55, color: 'bg-cyan-400' },
    { label: 'Keinginan (Target ≤30%)', pct: m.wantsPct, val: m.wants, over: m.wantsPct > 35, color: 'bg-purple-400' },
    { label: 'Sisa / Tabungan (Target ≥20%)', pct: m.savingsPct, val: Math.max(0, m.totalInc - m.needs - m.wants), over: false, color: 'bg-emerald-400' }
  ];

  budgetBox.innerHTML = rows.map(r => `
    <div>
      <div class="flex justify-between text-[10.5px] mb-1">
        <span class="text-slate-300 font-semibold">${r.label}</span>
        <span class="font-mono font-bold ${r.over ? 'text-amber-400' : 'text-slate-200'}">${r.pct}% • Rp ${r.val.toLocaleString('id-ID')}</span>
      </div>
      <div class="w-full h-1.5 bg-slate-950 rounded-full overflow-hidden">
        <div class="${r.over ? 'bg-amber-400' : r.color} h-full rounded-full transition-all duration-500" style="width:${Math.min(100, r.pct)}%"></div>
      </div>
    </div>
  `).join('');

  if (anomalyBox) {
    if (m.anomaly) {
      anomalyBox.classList.remove('hidden');
      anomalyBox.innerHTML = `⚠️ <b>Lonjakan Pengeluaran:</b> Kategori <b>${escapeHtml(m.anomaly.category)}</b> menyerap <b>${m.anomaly.share}%</b> (Rp ${m.anomaly.nominal.toLocaleString('id-ID')}) dari total belanja periode ini.`;
    } else {
      anomalyBox.classList.add('hidden');
    }
  }
}

async function requestAiAudit() {
  const currentList = getFilteredTransactions();
  if (currentList.length === 0) return notifyUser('⚠️ Belum ada transaksi di periode ini');
  const box = document.getElementById('ai-insight-box');
  const btn = document.getElementById('btn-audit');
  if (btn) btn.disabled = true;
  if (box) box.textContent = '🧠 Sedang menganalisis arus kas & rasio 50/30/20...';

  const m = calculateSmartMetrics(currentList);
  try {
    const prompt = `Periode: ${window.currentPeriod.toUpperCase()}. Pemasukan: Rp ${m.totalInc}, Pengeluaran: Rp ${m.totalExp}. Rasio 50/30/20 aktual: Kebutuhan ${m.needsPct}%, Keinginan ${m.wantsPct}%, Tabungan ${m.savingsPct}%. Breakdown kategori: ${JSON.stringify(m.catTotals)}. Berikan evaluasi ringkas dalam 3 poin: (1) Status kesehatan kas, (2) Evaluasi pos terboros, (3) 1 langkah penghematan praktis minggu ini.`;
    const reply = await callMultiProviderAI([
      { role: 'system', content: 'Anda konsultan keuangan pribadi profesional. Jawab padat, ramah, dan langsung ke inti.' },
      { role: 'user', content: prompt }
    ], false);
    if (box) box.textContent = reply;
  } catch (err) {
    if (box) box.textContent = `⚠️ Analisis gagal: ${err.message}`;
  } finally {
    if (btn) btn.disabled = false;
  }
}

function renderSummary() {
  const currentList = getFilteredTransactions();
  let inc = 0, exp = 0;
  currentList.forEach(t => {
    if (t.type === 'income') inc += t.nominal;
    else exp += t.nominal;
  });
  const balEl = document.getElementById('stat-balance');
  const incEl = document.getElementById('stat-income');
  const expEl = document.getElementById('stat-expense');
  if (balEl) balEl.textContent = `Rp ${(inc - exp).toLocaleString('id-ID')}`;
  if (incEl) incEl.textContent = `Rp ${inc.toLocaleString('id-ID')}`;
  if (expEl) expEl.textContent = `Rp ${exp.toLocaleString('id-ID')}`;
  injectManualBalanceUI();
}

// ================= TARGET IMPIAN & MODAL SETOR =================
function renderGoals() {
  const container = document.getElementById('goals-container');
  if (!container) return;
  if (!window.goals || window.goals.length === 0) {
    container.innerHTML = `
      <div class="bg-slate-900/80 border border-slate-800 rounded-3xl p-6 text-center text-slate-400">
        Belum ada target impian. Klik <b>"+ Target"</b> di atas untuk menghitung alokasi tabungan harian dan mingguan otomatis.
      </div>
    `;
    return;
  }
  const now = new Date().getTime();
  container.innerHTML = window.goals.map(g => {
    const targetDate = new Date(g.deadline).getTime();
    const diffTime = targetDate - now;
    const diffDays = Math.max(1, Math.ceil(diffTime / (1000 * 60 * 60 * 24)));
    const diffWeeks = Math.max(1, Math.ceil(diffDays / 7));
    const remainingAmount = Math.max(0, g.target - g.current);
    const dailyAllocation = Math.round(remainingAmount / diffDays);
    const weeklyAllocation = Math.round(remainingAmount / diffWeeks);
    const progressPct = Math.min(100, Math.round((g.current / g.target) * 100));
    const isFinished = g.current >= g.target;
    return `
      <div class="bg-slate-900/80 border border-slate-800 rounded-3xl p-4 shadow-xl space-y-3">
        <div class="flex items-center justify-between">
          <div>
            <h4 class="font-bold text-xs text-slate-100 flex items-center gap-1.5">
              <span>${escapeHtml(g.name)}</span>
              ${isFinished ? '<span class="bg-emerald-950 text-emerald-400 border border-emerald-800 text-[8px] px-1.5 py-0.2 rounded font-mono">TERCAPAI</span>' : ''}
            </h4>
            <p class="text-[10px] text-slate-400">Target: ${new Date(g.deadline).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' })} • <b class="text-cyan-400">${diffDays} hari lagi</b></p>
          </div>
          <div class="flex items-center gap-2">
            <span class="text-xs font-mono font-bold text-emerald-400">${progressPct}%</span>
            <button onclick="deleteGoal(${g.id})" class="text-slate-600 hover:text-rose-400 transition p-1"><i class="fas fa-trash"></i></button>
          </div>
        </div>
        <div class="w-full bg-slate-950 rounded-full h-2.5 overflow-hidden border border-slate-800">
          <div class="bg-emerald-500 h-full rounded-full transition-all duration-500" style="width: ${progressPct}%"></div>
        </div>
        <div class="flex justify-between items-center text-[10px] font-mono text-slate-400">
          <span>Terkumpul: <b class="text-slate-200">Rp ${g.current.toLocaleString('id-ID')}</b></span>
          <span>Target: <b class="text-slate-200">Rp ${g.target.toLocaleString('id-ID')}</b></span>
        </div>
        ${!isFinished ? `
          <div class="bg-slate-950/70 border border-slate-800/80 rounded-2xl p-2.5 grid grid-cols-2 gap-2 text-center font-mono">
            <div>
              <span class="text-[9px] text-slate-500 block uppercase">Alokasi Harian</span>
              <span class="text-xs font-bold text-cyan-400">Rp ${dailyAllocation.toLocaleString('id-ID')}/hr</span>
            </div>
            <div>
              <span class="text-[9px] text-slate-500 block uppercase">Alokasi Mingguan</span>
              <span class="text-xs font-bold text-amber-400">Rp ${weeklyAllocation.toLocaleString('id-ID')}/mgg</span>
            </div>
          </div>
        ` : ''}
        <div class="pt-1">
          <button onclick="depositToGoal(${g.id})" class="w-full bg-emerald-950 hover:bg-emerald-900 border border-emerald-800 text-emerald-300 font-bold py-2 rounded-xl text-[10px] flex items-center justify-center gap-1.5 transition">
            <i class="fas fa-plus-circle"></i> Setor Tabungan dari Saldo
          </button>
        </div>
      </div>
    `;
  }).join('');
}

function openGoalModal() {
  document.getElementById('goal-name').value = '';
  document.getElementById('goal-target').value = '';
  document.getElementById('goal-current').value = '0';
  document.getElementById('goal-deadline').value = '';
  document.getElementById('goal-modal').classList.remove('hidden');
  document.getElementById('goal-modal').classList.add('flex');
}

function closeGoalModal() {
  document.getElementById('goal-modal').classList.add('hidden');
  document.getElementById('goal-modal').classList.remove('flex');
}

function handleSaveGoal(e) {
  e.preventDefault();
  const newGoal = {
    id: Date.now(),
    name: document.getElementById('goal-name').value.trim(),
    target: parseFloat(document.getElementById('goal-target').value) || 0,
    current: parseFloat(document.getElementById('goal-current').value) || 0,
    deadline: document.getElementById('goal-deadline').value
  };
  window.goals.push(newGoal);
  localStorage.setItem('finai_goals_v1', JSON.stringify(window.goals));
  if (typeof saveCloudData === 'function') saveCloudData();
  closeGoalModal();
  renderGoals();
  notifyUser('🎯 Target impian ditambahkan');
}

function deleteGoal(id) {
  window.goals = window.goals.filter(g => g.id !== id);
  localStorage.setItem('finai_goals_v1', JSON.stringify(window.goals));
  if (typeof saveCloudData === 'function') saveCloudData();
  renderGoals();
  notifyUser('🗑️ Target impian dihapus');
}

function depositToGoal(id) {
  const goal = window.goals.find(g => g.id === id);
  if (!goal) return;
  const modal = document.getElementById('deposit-goal-modal');
  if (!modal) return;
  document.getElementById('deposit-goal-id').value = String(goal.id);
  document.getElementById('deposit-goal-label').textContent = `Target: ${goal.name} (Kurang Rp ${Math.max(0, goal.target - goal.current).toLocaleString('id-ID')})`;
  document.getElementById('deposit-goal-amount').value = '';
  modal.classList.remove('hidden');
  modal.classList.add('flex');
}

function closeDepositGoalModal() {
  const modal = document.getElementById('deposit-goal-modal');
  if (modal) {
    modal.classList.add('hidden');
    modal.classList.remove('flex');
  }
}

function saveGoalDeposit(e) {
  e.preventDefault();
  const id = parseInt(document.getElementById('deposit-goal-id').value, 10);
  const goal = window.goals.find(g => g.id === id);
  const amount = cleanNominal(document.getElementById('deposit-goal-amount').value);
  if (!goal || !amount || amount <= 0) return notifyUser('⚠️ Nominal setoran tidak valid');
  goal.current += amount;
  localStorage.setItem('finai_goals_v1', JSON.stringify(window.goals));
  recordTransaction({
    description: `Tabungan: ${goal.name}`,
    nominal: amount,
    type: 'expense',
    category: 'Tabungan & Impian'
  });
  closeDepositGoalModal();
  renderGoals();
  notifyUser(`✅ Setor Rp ${amount.toLocaleString('id-ID')} berhasil`);
}

// ================= RIWAYAT & MODAL EDIT TRANSAKSI =================
function renderHistoryTable() {
  const tb = document.getElementById('history-table-body');
  if (!tb) return;
  let currentList = getFilteredTransactions();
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
  if (currentList.length === 0) {
    tb.innerHTML = '<tr><td colspan="4" class="p-6 text-center text-slate-500">Tidak ada transaksi yang cocok</td></tr>';
    return;
  }
  tb.innerHTML = currentList.map(t => `
    <tr class="border-b border-slate-800/60 hover:bg-slate-800/30 transition">
      <td class="p-2.5 text-slate-400 whitespace-nowrap">${escapeHtml(t.date)}</td>
      <td class="p-2.5 font-bold text-slate-200">
        <div>${escapeHtml(t.description)}</div>
        <div class="text-[9px] font-normal text-slate-400">${escapeHtml(t.category)}</div>
      </td>
      <td class="p-2.5 text-right font-bold ${t.type === 'income' ? 'text-emerald-400' : 'text-rose-400'}">${t.type === 'income' ? '+' : '-'}Rp ${t.nominal.toLocaleString('id-ID')}</td>
      <td class="p-2.5 text-center whitespace-nowrap">
        <button onclick="editTransaction(${t.id})" title="Edit" class="text-slate-500 hover:text-emerald-400 transition p-1 mr-1"><i class="fas fa-edit"></i></button>
        <button onclick="deleteTransaction(${t.id})" title="Hapus" class="text-slate-600 hover:text-rose-400 transition p-1"><i class="fas fa-trash"></i></button>
      </td>
    </tr>
  `).join('');
}

function editTransaction(id) {
  const trx = window.transactions.find(t => t.id === id);
  if (!trx) return;
  const modal = document.getElementById('edit-trx-modal');
  if (!modal) return;
  document.getElementById('edit-trx-id').value = String(trx.id);
  document.getElementById('edit-trx-desc').value = trx.description;
  document.getElementById('edit-trx-nominal').value = trx.nominal;
  document.getElementById('edit-trx-type').value = trx.type;
  document.getElementById('edit-trx-category').value = trx.category || 'Lainnya';
  modal.classList.remove('hidden');
  modal.classList.add('flex');
}

function closeEditTrxModal() {
  const modal = document.getElementById('edit-trx-modal');
  if (modal) {
    modal.classList.add('hidden');
    modal.classList.remove('flex');
  }
}

function saveEditedTransaction(e) {
  e.preventDefault();
  const id = parseInt(document.getElementById('edit-trx-id').value, 10);
  const trx = window.transactions.find(t => t.id === id);
  if (!trx) return;
  const newDesc = document.getElementById('edit-trx-desc').value.trim();
  const newNom = parseFloat(document.getElementById('edit-trx-nominal').value) || 0;
  const newType = document.getElementById('edit-trx-type').value;
  const newCat = document.getElementById('edit-trx-category').value;

  if (newDesc) trx.description = newDesc;
  if (newNom > 0) trx.nominal = Math.round(newNom);
  trx.type = newType === 'income' ? 'income' : 'expense';
  trx.category = newCat || 'Lainnya';

  if (typeof saveCloudData === 'function') saveCloudData();
  closeEditTrxModal();
  renderAll();
  notifyUser('✅ Transaksi diperbarui');
}

function deleteTransaction(id) {
  window.transactions = window.transactions.filter(t => t.id !== id);
  if (typeof saveCloudData === 'function') saveCloudData();
  renderAll();
  notifyUser('🗑️ Transaksi dihapus');
}

// Navigasi 4 Tab Utama
function switchTab(selectedTab) {
  const tabs = ['chat', 'charts', 'goals', 'history'];
  tabs.forEach(t => {
    const section = document.getElementById(`tab-${t}`);
    const btn = document.getElementById(`tab-btn-${t}`);
    if (t === selectedTab) {
      section?.classList.remove('hidden');
      if (btn) btn.className = 'py-2 font-bold rounded-xl text-[11px] text-emerald-400 bg-emerald-950/60 border border-emerald-800/80 transition flex items-center justify-center gap-1';
    } else {
      section?.classList.add('hidden');
      if (btn) btn.className = 'py-2 font-bold rounded-xl text-[11px] text-slate-400 bg-slate-950 border border-slate-800 transition flex items-center justify-center gap-1';
    }
  });
  if (selectedTab === 'charts') {
    renderSmartInsights();
    if (!window.chartInstance) initChart();
    updateChartData();
  } else if (selectedTab === 'goals') {
    renderGoals();
  } else if (selectedTab === 'history') {
    renderHistoryTable();
  }
}

function initChart() {
  const ctx = document.getElementById('categoryChart');
  if (!ctx || typeof Chart === 'undefined') return;
  window.chartInstance = new Chart(ctx.getContext('2d'), {
    type: 'doughnut',
    data: {
      labels: [],
      datasets: [{
        data: [],
        backgroundColor: ['#10b981', '#3b82f6', '#f59e0b', '#ec4899', '#8b5cf6', '#06b6d4', '#f43f5e', '#64748b'],
        borderWidth: 2,
        borderColor: '#0f172a'
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { position: 'right', labels: { color: '#94a3b8', font: { size: 10 }, boxWidth: 12 } }
      }
    }
  });
  updateChartData();
}

function updateChartData() {
  if (!window.chartInstance) return;
  const currentList = getFilteredTransactions();
  const m = {};
  currentList.filter(t => t.type === 'expense').forEach(t => {
    m[t.category] = (m[t.category] || 0) + t.nominal;
  });
  const d = Object.values(m);
  const emptyEl = document.getElementById('chart-empty-msg');
  const chartEl = document.getElementById('categoryChart');
  if (d.length === 0) {
    emptyEl?.classList.remove('hidden');
    chartEl?.classList.add('hidden');
  } else {
    emptyEl?.classList.add('hidden');
    chartEl?.classList.remove('hidden');
    window.chartInstance.data.labels = Object.keys(m);
    window.chartInstance.data.datasets[0].data = d;
    window.chartInstance.update();
  }
}

async function handleReceiptUpload(event, mode = 'physical') {
  const file = event.target.files[0];
  if (!file) return;
  const loaderId = 'loader-' + Date.now();
  appendChatMessage('assistant', '📷 Memindai struk...', loaderId);
  try {
    const base64Img = await compressImage(file, 1024, 0.8);
    const rawContent = await callMultiProviderAI([{
      role: 'user',
      content: [
        { type: 'text', text: 'Ekstrak toko & total nominal belanja ke JSON: {"description":"Toko","nominal":25000,"type":"expense","category":"Belanja Harian"}' },
        { type: 'image_url', image_url: { url: base64Img } }
      ]
    }], true);
    document.getElementById(loaderId)?.remove();
    const jsonMatch = rawContent.match(/\{[\s\S]*?\}/);
    if (jsonMatch) {
      const parsed = JSON.parse(jsonMatch[0]);
      const trx = recordTransaction({
        description: parsed.description || 'Struk Belanja',
        nominal: cleanNominal(parsed.nominal || parsed.total),
        type: parsed.type || 'expense',
        category: parsed.category || 'Belanja Harian'
      });
      appendChatMessage('assistant', `✅ **Struk Dicatat!**\n• **Item:** ${trx.description}\n• **Nominal:** Rp ${trx.nominal.toLocaleString('id-ID')}`);
    }
  } catch (err) {
    document.getElementById(loaderId)?.remove();
    appendChatMessage('assistant', `⚠️ Gagal membaca gambar: ${err.message}`);
  } finally {
    event.target.value = '';
  }
}

function exportToCSV() {
  const currentList = getFilteredTransactions();
  if (!currentList.length) return notifyUser('⚠️ Tidak ada transaksi untuk diunduh');
  let csv = '\uFEFFTanggal,Deskripsi,Tipe,Kategori,Nominal\n';
  currentList.forEach(t => {
    const safeDesc = String(t.description || '').replace(/"/g, '""');
    const safeCat = String(t.category || '').replace(/"/g, '""');
    csv += `"${t.date}","${safeDesc}","${t.type}","${safeCat}","${t.nominal}"\n`;
  });
  const a = document.createElement('a');
  a.href = window.URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8;' }));
  a.download = `laporan_keuangan_${window.currentPeriod}_${Date.now()}.csv`;
  a.click();
  notifyUser('📥 File CSV diunduh');
}

function loadHtml2PdfLibrary() {
  return new Promise((resolve, reject) => {
    if (typeof window.html2pdf !== 'undefined') return resolve();
    const s = document.createElement('script');
    s.src = 'https://cdnjs.cloudflare.com/ajax/libs/html2pdf.js/0.10.1/html2pdf.bundle.min.js';
    s.onload = () => resolve();
    s.onerror = () => reject(new Error('Gagal memuat modul PDF'));
    document.head.appendChild(s);
  });
}

async function exportVisualPDF() {
  const currentList = getFilteredTransactions();
  if (!currentList.length) return notifyUser('⚠️ Tidak ada data transaksi untuk PDF');
  notifyUser('⏳ Menyiapkan rekap PDF...');
  try {
    await loadHtml2PdfLibrary();
  } catch (e) {
    return notifyUser('⚠️ Gagal memuat generator PDF');
  }

  let inc = 0, exp = 0;
  const catTotals = {};
  currentList.forEach(t => {
    if (t.type === 'income') inc += t.nominal;
    else {
      exp += t.nominal;
      catTotals[t.category] = (catTotals[t.category] || 0) + t.nominal;
    }
  });
  const balance = inc - exp;
  const periodLabels = { today: 'Hari Ini', week: 'Minggu Ini', month: 'Bulan Ini', all: 'Semua Waktu' };
  const userName = document.getElementById('user-display-name')?.textContent || 'Pengguna';
  const currentDate = new Date().toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });
  let topExpensesHtml = '';
  Object.entries(catTotals).sort((a, b) => b[1] - a[1]).forEach(([cat, nom]) => {
    const pct = exp > 0 ? Math.round((nom / exp) * 100) : 0;
    topExpensesHtml += `<div style="display:flex; justify-content:space-between; margin-bottom:6px; font-size:11px;"><span><b>${escapeHtml(cat)}</b> (${pct}%)</span><span>Rp ${nom.toLocaleString('id-ID')}</span></div>`;
  });

  const tempContainer = document.createElement('div');
  tempContainer.style.cssText = 'padding:24px; background:#ffffff; color:#0f172a; font-family:Arial,sans-serif;';
  tempContainer.innerHTML = `
    <div style="border-bottom: 2px solid #10b981; padding-bottom: 12px; margin-bottom: 16px; display:flex; justify-content:space-between; align-items:center;">
      <div>
        <h1 style="font-size: 20px; margin: 0; color: #047857; font-weight: bold;">FinAI - Rekap Keuangan</h1>
        <p style="margin: 2px 0 0 0; font-size: 11px; color: #64748b;">Laporan Transaksi Periode: <b>${periodLabels[window.currentPeriod]}</b></p>
      </div>
      <div style="text-align: right; font-size: 10px; color: #64748b;">
        <div>Nama: <b>${escapeHtml(userName)}</b></div>
        <div>Dicetak: ${currentDate}</div>
      </div>
    </div>
    <div style="display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 10px; margin-bottom: 20px;">
      <div style="background: #f0fdf4; border: 1px solid #bbf7d0; padding: 10px; border-radius: 8px;">
        <span style="font-size: 9px; color: #166534; text-transform: uppercase;">Saldo Bersih</span>
        <div style="font-size: 13px; font-weight: bold; color: #15803d; margin-top: 3px;">Rp ${balance.toLocaleString('id-ID')}</div>
      </div>
      <div style="background: #f8fafc; border: 1px solid #e2e8f0; padding: 10px; border-radius: 8px;">
        <span style="font-size: 9px; color: #475569; text-transform: uppercase;">Total Pemasukan</span>
        <div style="font-size: 13px; font-weight: bold; color: #0f172a; margin-top: 3px;">Rp ${inc.toLocaleString('id-ID')}</div>
      </div>
      <div style="background: #fff1f2; border: 1px solid #fecdd3; padding: 10px; border-radius: 8px;">
        <span style="font-size: 9px; color: #9f1239; text-transform: uppercase;">Total Pengeluaran</span>
        <div style="font-size: 13px; font-weight: bold; color: #be123c; margin-top: 3px;">Rp ${exp.toLocaleString('id-ID')}</div>
      </div>
    </div>
    <div style="margin-bottom: 20px;">
      <h3 style="font-size: 12px; margin: 0 0 8px 0; color: #334155; text-transform: uppercase; border-bottom: 1px solid #e2e8f0; padding-bottom: 4px;">Rincian Pengeluaran per Kategori</h3>
      ${topExpensesHtml || '<p style="font-size:11px; color:#94a3b8;">Tidak ada pengeluaran.</p>'}
    </div>
    <div>
      <h3 style="font-size: 12px; margin: 0 0 8px 0; color: #334155; text-transform: uppercase; border-bottom: 1px solid #e2e8f0; padding-bottom: 4px;">Daftar Transaksi (${currentList.length} Entri)</h3>
      <table style="width: 100%; border-collapse: collapse; font-size: 10px;">
        <thead>
          <tr style="background: #f1f5f9; text-align: left;">
            <th style="padding: 6px; border: 1px solid #cbd5e1;">Tanggal</th>
            <th style="padding: 6px; border: 1px solid #cbd5e1;">Deskripsi</th>
            <th style="padding: 6px; border: 1px solid #cbd5e1;">Kategori</th>
            <th style="padding: 6px; border: 1px solid #cbd5e1; text-align: right;">Nominal</th>
          </tr>
        </thead>
        <tbody>
          ${currentList.map(t => `
            <tr>
              <td style="padding: 5px 6px; border: 1px solid #e2e8f0;">${escapeHtml(t.date)}</td>
              <td style="padding: 5px 6px; border: 1px solid #e2e8f0;">${escapeHtml(t.description)}</td>
              <td style="padding: 5px 6px; border: 1px solid #e2e8f0;">${escapeHtml(t.category)}</td>
              <td style="padding: 5px 6px; border: 1px solid #e2e8f0; text-align: right; color: ${t.type==='income'?'#16a34a':'#dc2626'}; font-weight: bold;">Rp ${t.nominal.toLocaleString('id-ID')}</td>
            </tr>
          `).join('')}
        </tbody>
      </table>
    </div>
  `;

  html2pdf().set({
    margin: 8,
    filename: `Rekap_FinAI_${window.currentPeriod}_${Date.now()}.pdf`,
    image: { type: 'jpeg', quality: 0.98 },
    html2canvas: { scale: 2 },
    jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' }
  }).from(tempContainer).save();
}
