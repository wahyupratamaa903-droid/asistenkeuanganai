const firebaseConfig = window.FIREBASE_CONFIG || {
  apiKey: "AIzaSyAToXxxnn6LlmFwX7XjxFRgnZlH2PxvfaI",
  authDomain: "asisten-keuangan-ai-45072.firebaseapp.com",
  projectId: "asisten-keuangan-ai-45072",
  storageBucket: "asisten-keuangan-ai-45072.firebasestorage.app",
  messagingSenderId: "875015441409",
  appId: "1:875015441409:web:5bd1c40d70221729e94400"
};

if (!firebase.apps.length) firebase.initializeApp(firebaseConfig);
const auth = firebase.auth();
const db = (typeof firebase.firestore === 'function') ? firebase.firestore() : null;

window.transactions = [];
window.monthlyBudget = 2000000;
window.currentAuthUser = null;

function getSavedSessionUser() {
  if (localStorage.getItem('finai_logged_out') === 'true') return null;
  try {
    const raw = localStorage.getItem('finai_saved_user');
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && parsed.uid) return parsed;
    }
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && k.startsWith('cloud_') && k !== 'cloud_undefined' && k !== 'cloud_offline') {
        const uid = k.replace('cloud_', '');
        return { uid: uid, displayName: 'Pengguna FinAI', email: '' };
      }
    }
  } catch (e) {}
  return null;
}

// Jalankan seketika saat refresh agar tetap di dalam menu utama jika belum logout
(function keepUserInsideOnRefresh() {
  if (localStorage.getItem('finai_logged_out') === 'true') {
    document.addEventListener('DOMContentLoaded', () => {
      document.getElementById('login-screen')?.classList.remove('hidden');
      document.getElementById('main-app')?.classList.add('hidden');
    });
    return;
  }
  const savedUser = getSavedSessionUser();
  if (savedUser) {
    window.currentAuthUser = savedUser;
    document.addEventListener('DOMContentLoaded', () => {
      updateUserUI(savedUser);
      loadCloudData(savedUser.uid);
    });
  } else if (localStorage.getItem('finai_offline') === 'true') {
    const offlineUser = { uid: 'offline', displayName: 'Mode Lokal', email: 'Offline' };
    window.currentAuthUser = offlineUser;
    document.addEventListener('DOMContentLoaded', () => {
      updateUserUI(offlineUser);
      loadCloudData('offline');
    });
  }
})();

auth.setPersistence(firebase.auth.Auth.Persistence.LOCAL).catch(() => {});

auth.onAuthStateChanged((user) => {
  if (user) {
    localStorage.removeItem('finai_logged_out');
    const cleanUser = {
      uid: user.uid,
      displayName: user.displayName || 'Pengguna',
      email: user.email || ''
    };
    window.currentAuthUser = cleanUser;
    localStorage.setItem('finai_saved_user', JSON.stringify(cleanUser));
    updateUserUI(cleanUser);
    loadCloudData(cleanUser.uid);
  } else {
    const savedUser = getSavedSessionUser();
    if (savedUser) {
      window.currentAuthUser = savedUser;
      updateUserUI(savedUser);
      loadCloudData(savedUser.uid);
      return;
    }
    if (localStorage.getItem('finai_logged_out') !== 'true' && localStorage.getItem('finai_offline') === 'true') {
      const offlineUser = { uid: 'offline', displayName: 'Mode Lokal', email: 'Offline' };
      window.currentAuthUser = offlineUser;
      updateUserUI(offlineUser);
      loadCloudData('offline');
      return;
    }
    document.getElementById('login-screen')?.classList.remove('hidden');
    document.getElementById('main-app')?.classList.add('hidden');
  }
});

function loginWithGoogle() {
  localStorage.removeItem('finai_logged_out');
  const overlay = document.getElementById('login-overlay');
  if (overlay) {
    overlay.classList.remove('hidden');
    overlay.classList.add('flex');
  }
  const provider = new firebase.auth.GoogleAuthProvider();
  auth.signInWithPopup(provider).then((res) => {
    if (res && res.user) {
      const cleanUser = {
        uid: res.user.uid,
        displayName: res.user.displayName || 'Pengguna',
        email: res.user.email || ''
      };
      localStorage.setItem('finai_saved_user', JSON.stringify(cleanUser));
      window.currentAuthUser = cleanUser;
      updateUserUI(cleanUser);
      loadCloudData(cleanUser.uid);
    }
  }).catch(err => {
    if (overlay) {
      overlay.classList.add('hidden');
      overlay.classList.remove('flex');
    }
    if (err.code === 'auth/popup-blocked') auth.signInWithRedirect(provider);
    else if (err.code !== 'auth/popup-closed-by-user') alert(err.message);
  });
}

function continueOffline() {
  localStorage.removeItem('finai_logged_out');
  localStorage.setItem('finai_offline', 'true');
  const offlineUser = { uid: 'offline', displayName: 'Mode Lokal', email: 'Offline' };
  localStorage.setItem('finai_saved_user', JSON.stringify(offlineUser));
  window.currentAuthUser = offlineUser;
  updateUserUI(offlineUser);
  loadCloudData('offline');
}

function logoutGoogle() {
  if (confirm('Yakin ingin keluar dari akun?')) {
    localStorage.setItem('finai_logged_out', 'true');
    localStorage.removeItem('finai_offline');
    localStorage.removeItem('finai_saved_user');
    window.currentAuthUser = null;
    auth.signOut().finally(() => window.location.reload());
  }
}

function updateUserUI(user) {
  if (!user) return;
  localStorage.setItem('finai_saved_user', JSON.stringify({
    uid: user.uid,
    displayName: user.displayName || 'Pengguna',
    email: user.email || ''
  }));
  const overlay = document.getElementById('login-overlay');
  if (overlay) {
    overlay.classList.add('hidden');
    overlay.classList.remove('flex');
  }
  document.getElementById('login-screen')?.classList.add('hidden');
  document.getElementById('main-app')?.classList.remove('hidden');
  const nameEl = document.getElementById('user-display-name');
  const emailEl = document.getElementById('user-display-email');
  const initEl = document.getElementById('user-initial');
  if (nameEl) nameEl.textContent = user.displayName || 'Pengguna';
  if (emailEl) emailEl.textContent = user.email || (user.uid === 'offline' ? 'Mode Lokal' : 'Akun Terhubung');
  if (initEl && user.displayName) initEl.textContent = user.displayName.trim().charAt(0).toUpperCase();
}

// Perbaiki otomatis semua transaksi "Saldo cash..." yang tadinya minus (expense) menjadi positif (income)
function fixNegativeBalanceBug(list) {
  if (!Array.isArray(list)) return { list: [], fixed: false };
  let fixed = false;
  const cleaned = list.map(t => {
    const d = String(t.description || '').toLowerCase();
    if (t.type === 'expense' && /(saldo|uang\s+cash|uang\s+tunai|modal\s+awal|kas\s+awal)/i.test(d)) {
      fixed = true;
      return Object.assign({}, t, {
        description: 'Saldo Awal Cash',
        type: 'income',
        category: 'Saldo Awal & Kas'
      });
    }
    return t;
  });
  return { list: cleaned, fixed };
}

let __activeSyncUnsub = null;
let __lastSyncedTimestamp = 0;

function notifySyncIssue(err) {
  const code = err && err.code ? err.code : '';
  const msg = code === 'permission-denied'
    ? '⚠️ Firestore terkunci (permission-denied). Buka Rules di Firebase Console.'
    : `⚠️ Gagal sinkron cloud: ${err && err.message ? err.message : 'cek koneksi'}`;
  console.warn('[FinAI Sync]', err);
  if (typeof window.finaiToast === 'function') {
    window.finaiToast(msg);
  }
}

function applyCloudPayloadToLocal(uid, data) {
  const res = fixNegativeBalanceBug(data.transactions || []);
  window.transactions = res.list;
  window.monthlyBudget = data.monthlyBudget || window.monthlyBudget || 2000000;
  if (Array.isArray(data.goals)) {
    window.goals = data.goals;
    localStorage.setItem('finai_goals_v1', JSON.stringify(data.goals));
  }
  if (Array.isArray(data.portfolio)) {
    localStorage.setItem('finai_portfolio_v1', JSON.stringify(data.portfolio));
  }
  if (data.activeWallet) {
    localStorage.setItem('finai_active_wallet', data.activeWallet);
  }
  if (data.paydayDate) {
    localStorage.setItem('finai_payday_date', String(data.paydayDate));
  }
  const ts = Number(data.updatedAt) || Date.now();
  __lastSyncedTimestamp = Math.max(__lastSyncedTimestamp, ts);
  localStorage.setItem(`cloud_${uid}`, JSON.stringify(Object.assign({}, data, {
    transactions: res.list,
    updatedAt: ts
  })));
  if (typeof renderAll === 'function') renderAll();
}

function attachRealtimeCloudSync(uid) {
  if (!db || !uid || uid === 'offline') return;
  if (typeof __activeSyncUnsub === 'function') {
    __activeSyncUnsub();
    __activeSyncUnsub = null;
  }
  __activeSyncUnsub = db.collection('users').doc(uid).onSnapshot((doc) => {
    if (!doc.exists || doc.metadata.hasPendingWrites) return;
    const data = doc.data() || {};
    const cloudTs = Number(data.updatedAt) || 0;
    if (cloudTs > __lastSyncedTimestamp && Array.isArray(data.transactions)) {
      applyCloudPayloadToLocal(uid, data);
      if (typeof window.finaiToast === 'function') {
        window.finaiToast('☁️ Data terbaru disinkronkan dari Cloud');
      }
    }
  }, (err) => notifySyncIssue(err));
}

async function loadCloudData(uid) {
  let localUpdatedAt = 0;
  const saved = localStorage.getItem(`cloud_${uid}`);
  if (saved) {
    try {
      const p = JSON.parse(saved);
      localUpdatedAt = Number(p.updatedAt) || 0;
      __lastSyncedTimestamp = Math.max(__lastSyncedTimestamp, localUpdatedAt);
      const res = fixNegativeBalanceBug(p.transactions || []);
      window.transactions = res.list;
      window.monthlyBudget = p.monthlyBudget || 2000000;
      if (Array.isArray(p.goals)) {
        window.goals = p.goals;
        localStorage.setItem('finai_goals_v1', JSON.stringify(p.goals));
      }
      if (Array.isArray(p.portfolio)) {
        localStorage.setItem('finai_portfolio_v1', JSON.stringify(p.portfolio));
      }
      if (p.activeWallet) {
        localStorage.setItem('finai_active_wallet', p.activeWallet);
      }
      if (p.paydayDate) {
        localStorage.setItem('finai_payday_date', String(p.paydayDate));
      }
      if (res.fixed) saveCloudData();
    } catch (e) {}
  }

  // Migrasi otomatis jika sebelumnya user mencatat di mode offline sebelum login Google
  if (uid !== 'offline' && (!window.transactions || window.transactions.length === 0)) {
    try {
      const offlineRaw = localStorage.getItem('cloud_offline');
      if (offlineRaw) {
        const offData = JSON.parse(offlineRaw);
        if (Array.isArray(offData.transactions) && offData.transactions.length > 0) {
          const res = fixNegativeBalanceBug(offData.transactions);
          window.transactions = res.list;
          localUpdatedAt = Math.max(localUpdatedAt, Number(offData.updatedAt) || Date.now());
        }
      }
    } catch (e) {}
  }

  if (typeof renderAll === 'function') renderAll();
  if (typeof initChart === 'function') initChart();
  if (typeof checkInitialBalancePrompt === 'function') checkInitialBalancePrompt();

  if (db && uid !== 'offline') {
    try {
      const doc = await db.collection('users').doc(uid).get();
      if (doc.exists) {
        const data = doc.data() || {};
        const cloudUpdatedAt = Number(data.updatedAt) || 0;
        const cloudHasTransactions = Array.isArray(data.transactions) && data.transactions.length > 0;
        const isLocalEmpty = !window.transactions || window.transactions.length === 0;
        const isCloudNewer = cloudUpdatedAt > localUpdatedAt && cloudHasTransactions;

        if ((isLocalEmpty && cloudHasTransactions) || isCloudNewer) {
          applyCloudPayloadToLocal(uid, data);
        } else if (!isLocalEmpty && (localUpdatedAt > cloudUpdatedAt || !cloudHasTransactions)) {
          saveCloudData();
        }
      } else if (window.transactions && window.transactions.length > 0) {
        // Dokumen cloud belum ada -> unggah catatan lokal HP ini ke Firestore
        saveCloudData();
      }
      attachRealtimeCloudSync(uid);
    } catch (err) {
      notifySyncIssue(err);
    }
  }
}

function saveCloudData() {
  if (!window.currentAuthUser) return;
  const uid = window.currentAuthUser.uid;
  let portfolioList = [];
  try {
    portfolioList = JSON.parse(localStorage.getItem('finai_portfolio_v1') || '[]');
  } catch (e) {}

  const nowTs = Date.now();
  __lastSyncedTimestamp = Math.max(__lastSyncedTimestamp, nowTs);

  const payload = {
    transactions: window.transactions || [],
    monthlyBudget: window.monthlyBudget || 2000000,
    goals: window.goals || [],
    portfolio: Array.isArray(portfolioList) ? portfolioList : [],
    activeWallet: localStorage.getItem('finai_active_wallet') || 'Tunai',
    paydayDate: parseInt(localStorage.getItem('finai_payday_date') || '1', 10) || 1,
    updatedAt: nowTs
  };
  localStorage.setItem(`cloud_${uid}`, JSON.stringify(payload));
  if (db && uid !== 'offline') {
    db.collection('users').doc(uid).set(payload, { merge: true }).catch((err) => notifySyncIssue(err));
  }
}
