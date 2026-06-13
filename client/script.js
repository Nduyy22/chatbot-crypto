// Inisialisasi ikon Lucide
lucide.createIcons();

// --- Logika UI (Navbar & Ticker) ---

// Toggle Menu Mobile
const menuToggle = document.getElementById('menu-toggle');
const mobileMenu = document.getElementById('mobile-menu');
const menuIcon = document.getElementById('menu-icon');

if (menuToggle && mobileMenu) {
  menuToggle.addEventListener('click', () => {
    mobileMenu.classList.toggle('hidden');
    if (mobileMenu.classList.contains('hidden')) {
      menuIcon.setAttribute('data-lucide', 'menu');
    } else {
      menuIcon.setAttribute('data-lucide', 'x');
    }
    lucide.createIcons(); // render ulang ikon setelah diubah
  });
}

// Data Simulasi Market Ticker
let marketData = [
  { symbol: 'BTC', price: 64230.50, change: 2.4 },
  { symbol: 'ETH', price: 3450.20, change: -1.2 },
  { symbol: 'SOL', price: 145.80, change: 5.6 },
  { symbol: 'BNB', price: 590.10, change: 0.8 },
  { symbol: 'DOT', price: 8.45, change: -0.5 },
];
const tickerContainer = document.getElementById('market-ticker');

function renderTicker() {
  if (!tickerContainer) return;
  tickerContainer.innerHTML = marketData.map(coin => `
    <div class="flex items-center space-x-3 bg-white/5 px-4 py-2 rounded-lg backdrop-blur-sm">
      <span class="font-semibold text-slate-200">${coin.symbol}</span>
      <span class="text-slate-400">$${coin.price.toLocaleString(undefined, {minimumFractionDigits: 2, maximumFractionDigits: 2})}</span>
      <span class="text-sm font-medium ${coin.change >= 0 ? 'text-green-400' : 'text-red-400'}">${coin.change >= 0 ? '+' : ''}${coin.change.toFixed(2)}%</span>
    </div>
  `).join('');
}

renderTicker();
setInterval(() => {
  marketData = marketData.map(coin => ({ ...coin, price: coin.price * (1 + (Math.random() - 0.5) * 0.002) }));
  renderTicker();
}, 3000);


// --- Logika Chatbot ---
const form = document.getElementById('chat-form');
const input = document.getElementById('user-input');
const chatBox = document.getElementById('chat-box');

let conversation = [];

form.addEventListener('submit', async function (e) {
  e.preventDefault();

  const userMessage = input.value.trim();
  if (!userMessage) return;

  appendMessage('user', userMessage);
  input.value = '';

  // Tambahkan pesan user ke riwayat
  conversation.push({ role: 'user', text: userMessage });

  // Tampilkan indikator mengetik
  showTypingIndicator();

  try {
    const API_BASE = window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1'
      ? 'http://localhost:3005'
      : '';
    const response = await fetch(`${API_BASE}/api/chat`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ conversation })
    });

    // Sembunyikan indikator mengetik setelah mendapat respons
    hideTypingIndicator();

    const data = await response.json();

    if (response.ok) {
      appendMessage('bot', data.result);
      // Simpan balasan bot ke riwayat percakapan agar model memiliki konteks
      conversation.push({ role: 'model', text: data.result });
    } else {
      appendMessage('bot', `Error: ${data.message}`);
    }
  } catch (error) {
    appendMessage('bot', 'Failed to connect to the server.');
    // Pastikan indikator disembunyikan jika terjadi error
    hideTypingIndicator();
    console.error(error);
  }
});

function appendMessage(sender, text) {
  const msg = document.createElement('div');
  msg.classList.add('message', sender);

  // Bungkus teks dalam elemen <p> untuk styling yang lebih baik
  const p = document.createElement('p');
  p.textContent = text;
  msg.appendChild(p);

  chatBox.appendChild(msg);
  chatBox.scrollTop = chatBox.scrollHeight;
}

function showTypingIndicator() {
  // Cek jika indikator sudah ada, jangan tambahkan lagi
  if (document.getElementById('typing-indicator')) return;

  const typingDiv = document.createElement('div');
  typingDiv.id = 'typing-indicator';
  typingDiv.classList.add('message', 'bot');
  typingDiv.innerHTML = `<p>Bot is typing...</p>`;
  chatBox.appendChild(typingDiv);
  chatBox.scrollTop = chatBox.scrollHeight;
}

function hideTypingIndicator() {
  const typingIndicator = document.getElementById('typing-indicator');
  if (typingIndicator) {
    typingIndicator.remove();
  }
}

// Efek fokus saat tombol CTA "Try it now" diklik
const startChatBtn = document.getElementById('start-chat-btn');
if (startChatBtn) {
  startChatBtn.addEventListener('click', () => {
    input.focus();
    document.getElementById('chat-container').style.transform = 'scale(1.02)';
    setTimeout(() => {
      document.getElementById('chat-container').style.transform = 'scale(1)';
    }, 200);
  });
}
