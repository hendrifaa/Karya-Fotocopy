const $ = (selector, root = document) => root.querySelector(selector);
const rp = (angka) => 'Rp' + Math.round(angka).toLocaleString('id-ID');
const DB = {
  get: () => JSON.parse(localStorage.getItem('orders') || '[]'),
  set: (data) => localStorage.setItem('orders', JSON.stringify(data)),
};

const STATUS = ['Diterima', 'Diproses', 'Selesai', 'Siap Diambil'];
const HARGA = {
  fotocopy:   { bw: 300,  color: 1500 },
  print:      { bw: 500,  color: 2000 },
  scan:       { bw: 2000, color: 2000 },
  laminating: { bw: 3000, color: 3000 },
};

const UKURAN = { A4: 1, F4: 1.2, A3: 2 };

const JILID = {
  tanpa:     0,
  lakban:    3000,
  spiral:    7000,
  hardcover: 25000,
};

$('#nav').innerHTML = `
  <nav>
    <div class="wrap">
      <a class="logo" href="index.html"><i></i>Karya Fotocopy</a>

      <a href="index.html">Beranda</a>
      <a href="index.html#harga">Harga</a>
      <a href="lacak.html">Lacak Pesanan</a>
      <a href="admin.html">Mitra</a>

      <a class="btn sm" href="pesan.html">Buat pesanan</a>
    </div>
  </nav>
`;

$('#foot').innerHTML = `
  <footer>
    <div class="wrap">
      <b>Karya Fotocopy</b><br>
      Jl. Karya No.110 Karang Berombak, Medan<br>
      Buka setiap hari 07.30 - 22.00 WIB. Pembayaran tunai dan QRIS.
    </div>
  </footer>
`;

if ($('#hargaBody')) {
  $('#hargaBody').innerHTML = Object.entries(HARGA)
    .map(([nama, harga]) => `
      <tr>
        <td>${nama[0].toUpperCase() + nama.slice(1)}</td>
        <td>${rp(harga.bw)}</td>
        <td>${rp(harga.color)}</td>
      </tr>
    `)
    .join('');
}

const formPesan = $('#orderForm');

if (formPesan) {

  const hitung = () => {
    const data = Object.fromEntries(new FormData(formPesan));

    const lembar      = (+data.halaman || 0) * (+data.salinan || 0);
    const diskon      = data.duplex ? 0.9 : 1;
    const hargaSatuan = HARGA[data.layanan][data.warna] * UKURAN[data.ukuran];

    const subtotal = lembar * HARGA[data.layanan][data.warna] * UKURAN[data.ukuran] * diskon;
    const total    = subtotal + JILID[data.jilid];

    $('#sumRinci').innerHTML = `
      ${lembar} lembar × ${rp(hargaSatuan)}<br>
      Jilid: ${rp(JILID[data.jilid])}
    `;
    $('#total').textContent = rp(total);

    return total;
  };

  formPesan.addEventListener('input', hitung);
  hitung();

  formPesan.addEventListener('submit', (e) => {
    e.preventDefault();

    const data = Object.fromEntries(new FormData(formPesan));
    const file = formPesan.file.files[0];

    if (!file) {
      return alert('Unggah dokumen terlebih dahulu.');
    }

    const kode  = 'KF-' + Date.now().toString().slice(-6);
    const warna = data.warna === 'bw' ? 'Hitam putih' : 'Warna';

    const pesananBaru = {
      kode,
      nama:    data.nama,
      hp:      data.hp,
      layanan: data.layanan,
      detail:  `${data.ukuran}, ${warna}, ${data.salinan}x, jilid ${data.jilid}`,
      file:    file.name,
      bayar:   data.bayar,
      total:   hitung(),
      status:  0,
      waktu:   new Date().toISOString(),
    };

    DB.set([...DB.get(), pesananBaru]);

    $('#hasil').innerHTML = `
      <div class="card">
        <h3>Pesanan terkirim</h3>
        <p>Kode pesanan Anda:</p>
        <p class="total">${kode}</p>
        <p>Simpan kode ini untuk <a href="lacak.html?kode=${kode}">melacak pesanan</a>.</p>
      </div>
    `;

    formPesan.reset();
    hitung();
  });
}

const formLacak = $('#lacakForm');

if (formLacak) {

  const cari = (kode) => {
    const pesanan = DB.get().find(
      (x) => x.kode.toLowerCase() === kode.trim().toLowerCase()
    );

    if (!pesanan) {
      $('#lacakHasil').innerHTML =
        '<p>Kode tidak ditemukan. Periksa kembali kode pesanan Anda.</p>';
      return;
    }

    const langkah = STATUS
      .map((s, i) => `<div class="${i <= pesanan.status ? 'on' : ''}">${s}</div>`)
      .join('');

    $('#lacakHasil').innerHTML = `
      <div class="card">
        <h3>${pesanan.kode} · ${pesanan.nama}</h3>
        <p>${pesanan.layanan} — ${pesanan.detail}</p>

        <div class="steps">${langkah}</div>

        <p>Total ${rp(pesanan.total)} (${pesanan.bayar})</p>
      </div>
    `;
  };

  formLacak.addEventListener('submit', (e) => {
    e.preventDefault();
    cari(formLacak.kode.value);
  });

  const kodeDariUrl = new URLSearchParams(location.search).get('kode');

  if (kodeDariUrl) {
    formLacak.kode.value = kodeDariUrl;
    cari(kodeDariUrl);
  }
}

if ($('#adminBody')) {

  const render = () => {
    const kataKunci    = $('#cari').value.toLowerCase();
    const filterStatus = $('#fStatus').value;
    const semua        = DB.get();

    const baris = semua.filter(
      (o) =>
        (!filterStatus || STATUS[o.status] === filterStatus) &&
        (o.kode + o.nama).toLowerCase().includes(kataKunci)
    );

    $('#adminBody').innerHTML =
      baris
        .map((o) => `
          <tr>
            <td>${o.kode}</td>
            <td>${o.nama}</td>
            <td>${o.layanan}<br><small>${o.detail}</small></td>
            <td>${o.file}</td>
            <td>${rp(o.total)}<br><small>${o.bayar}</small></td>
            <td>
              <select data-k="${o.kode}">
                ${STATUS
                  .map((s, i) => `<option value="${i}" ${i == o.status ? 'selected' : ''}>${s}</option>`)
                  .join('')}
              </select>
            </td>
          </tr>
        `)
        .join('') || '<tr><td colspan="6">Belum ada pesanan.</td></tr>';

    const tanggalHariIni = new Date().toISOString().slice(0, 10);
    const hariIni = semua.filter((o) => o.waktu.slice(0, 10) === tanggalHariIni);

    const totalKas = (metode) =>
      hariIni
        .filter((o) => o.bayar === metode)
        .reduce((jumlah, o) => jumlah + o.total, 0);

    $('#sPesanan').textContent = hariIni.length;
    $('#sTunai').textContent   = rp(totalKas('Tunai'));
    $('#sQris').textContent    = rp(totalKas('QRIS'));
    $('#sProses').textContent  = semua.filter((o) => o.status < 2).length;
  };

  $('#adminBody').addEventListener('change', (e) => {
    const semua   = DB.get();
    const pesanan = semua.find((o) => o.kode === e.target.dataset.k);

    pesanan.status = +e.target.value;

    DB.set(semua);
    render();
  });

  $('#cari').oninput = render;
  $('#fStatus').onchange = render;

  render();
}

document.body.insertAdjacentHTML('beforeend', `
  <button id="chatBtn" aria-label="Buka chat">
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor"
         stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
      <path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z" />
    </svg>
  </button>

  <div id="chatBox">
    <div class="top">Asisten Karya Fotocopy</div>

    <div id="chatLog">
      <div class="m bot">Halo! Saya asisten Karya Fotocopy. Ada yang bisa dibantu?</div>
    </div>

    <div class="qr">
      <button>Cek harga</button>
      <button>Jam buka</button>
      <button>Cara pesan</button>
      <button>Status pesanan</button>
    </div>

    <form id="chatForm" style="display:flex;gap:6px;padding:8px">
      <input id="chatIn" placeholder="Tulis pertanyaan...">
      <button class="btn sm">Kirim</button>
    </form>
  </div>
`);

const jawab = (pertanyaan) => {
  const t = pertanyaan.toLowerCase();

  if (/harga|biaya/.test(t)) {
    return (
      'Fotocopy hitam putih ' + rp(HARGA.fotocopy.bw) +
      '/lembar, warna ' + rp(HARGA.fotocopy.color) +
      '. Lihat tabel lengkap di Beranda.'
    );
  }

  if (/jam|buka/.test(t)) {
    return 'Kami buka setiap hari pukul 07.30 - 22.00 WIB.';
  }

  if (/cara|pesan/.test(t)) {
    return 'Pilih layanan, unggah dokumen, pilih pembayaran (Tunai/QRIS), lalu simpan kode pesanan.';
  }

  if (/status|lacak/.test(t)) {
    return 'Buka halaman Lacak Pesanan dan masukkan kode pesanan Anda.';
  }

  return 'Maaf, saya belum paham. Coba tanya soal harga, jam buka, cara pesan, atau status pesanan.';
};

const kirim = (teks) => {
  const log = $('#chatLog');

  log.insertAdjacentHTML('beforeend', '<div class="m me"></div><div class="m bot"></div>');

  log.children[log.children.length - 2].textContent = teks;
  log.lastChild.textContent = jawab(teks);

  log.scrollTop = log.scrollHeight;
};

$('#chatBtn').onclick = () => $('#chatBox').classList.toggle('open');

$('.qr').onclick = (e) => {
  if (e.target.tagName === 'BUTTON') {
    kirim(e.target.textContent);
  }
};

$('#chatForm').onsubmit = (e) => {
  e.preventDefault();

  if ($('#chatIn').value.trim()) {
    kirim($('#chatIn').value);
  }

  $('#chatIn').value = '';
};