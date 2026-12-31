// =========================================
// MODE KALKULASI
// Sumber data: Excel Stok Toko dan Master Produk di halaman utama.
// =========================================

const STORAGE_KEY = "opnameTokoData";
const MASTER_STORAGE_KEY = "opnameMasterProdukData";
const SAVED_KEY = "modeKalkulasiDataTersimpan";
const COPIED_CODES_KEY = "modeKalkulasiKodeTersalin";
const BATAS_HASIL_SEARCH = 50;
const BATAS_DAFTAR_RAK = 30;
const JEDA_SEARCH = 100;
const DURASI_TAHAN_KARTU = 650;

let dataProduk = [];
let indeksProduk = [];
let daftarRak = [];
let produkPerRak = new Map();
let produkByKode = new Map();
let hargaMasterByKode = new Map();
let hargaMasterByKodeNumerik = new Map();
let hargaMasterByNama = new Map();
let rakTerpilih = "";
let timerSearch = null;
let dataKalkulasiTersimpan = bacaDataKalkulasiTersimpan();
let kodeProdukTersalin = bacaKodeProdukTersalin();
let produkSedangDihitung = null;
let toastTimer = null;
let undoTimer = null;
let pendingDeletion = null;
let pointerGeserKartu = null;
let ketukanKartuTerakhir = null;

const btnBack = document.getElementById("btnBack");
const inputRak = document.getElementById("inputKode");
const rakField = document.getElementById("mkRakField");
const rakList = document.getElementById("mkRakList");
const inputSearch = document.getElementById("inputSearch");
const itemInfo = document.getElementById("mkItemInfo");
const searchResults = document.getElementById("mkSearchResults");
const productResults = document.getElementById("mkProductResults");
const savedSection = document.getElementById("mkSavedSection");
const savedResults = document.getElementById("mkSavedResults");
const savedCount = document.getElementById("mkSavedCount");
const toggleHiddenCopy = document.getElementById("toggleHiddenCopy");
const calcModal = document.getElementById("mkCalcModal");
const calcProductInfo = document.getElementById("mkCalcProductInfo");
const calcInputIsi = document.getElementById("mkInputIsi");
const calcInputKarton = document.getElementById("mkInputKarton");
const calcInputPcs = document.getElementById("mkInputPcs");
const calcOutputTotal = document.getElementById("mkOutputTotal");
const calcOutputSelisih = document.getElementById("mkOutputSelisih");
const calcSelisihField = document.getElementById("mkSelisihField");
const confirmModal = document.getElementById("mkConfirmModal");
const toast = document.getElementById("mkToast");
const undoToast = document.getElementById("mkUndoToast");
const undoMessage = document.getElementById("mkUndoMessage");
const undoAction = document.getElementById("mkUndoAction");

// =========================================
// NAVIGASI KEMBALI
// =========================================

btnBack.addEventListener("click", function () {
    window.location.href = "index.html";
});

// =========================================
// NORMALISASI DAN FORMAT
// =========================================

function normalisasi(value) {
    return String(value ?? "").trim().toLocaleLowerCase("id-ID");
}

function normalisasiKodeProduk(value) {
    let kode = String(value ?? "")
        .normalize("NFKC")
        .replace(/[\u200B-\u200D\uFEFF\u00A0]/g, "")
        .trim()
        .toLocaleLowerCase("id-ID")
        .replace(/\s+/g, "");

    if (!kode) return "";

    kode = kode.replace(/^([+-]?\d+)[,.]0+$/, "$1");

    if (/^[+-]?\d+(?:\.\d+)?e[+-]?\d+$/i.test(kode)) {
        const angka = Number(kode);
        if (Number.isSafeInteger(angka)) kode = String(angka);
    }

    return kode.replace(/[^a-z0-9]/g, "");
}

function normalisasiNamaProduk(value) {
    return String(value ?? "")
        .normalize("NFKD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLocaleLowerCase("id-ID")
        .replace(/[^a-z0-9]+/g, " ")
        .trim()
        .replace(/\s+/g, " ");
}

function normalisasiKodeNumerik(value) {
    const kode = normalisasiKodeProduk(value);
    return /^\d+$/.test(kode)
        ? kode.replace(/^0+(?=\d)/, "")
        : "";
}

function formatJumlah(value) {
    const angka = Number(value);

    if (value === "" || value === null || value === undefined) {
        return "-";
    }

    return Number.isFinite(angka)
        ? angka.toLocaleString("id-ID")
        : String(value);
}

function formatJumlahItem(value) {
    return Number(value || 0).toLocaleString("id-ID");
}

function bacaDataMasterProduk() {
    hargaMasterByKode = new Map();
    hargaMasterByKodeNumerik = new Map();
    hargaMasterByNama = new Map();

    try {
        const dataMaster = JSON.parse(
            localStorage.getItem(MASTER_STORAGE_KEY) || "null"
        );

        if (
            !dataMaster ||
            typeof dataMaster !== "object" ||
            dataMaster.versi !== 2
        ) return;

        const sumberKode = dataMaster.hargaByKode;
        const sumberKodeNumerik = dataMaster.hargaByKodeNumerik;
        const sumberNama = dataMaster.hargaByNama;

        if (sumberKode && typeof sumberKode === "object") {
            Object.entries(sumberKode).forEach(function ([kode, harga]) {
                const kodeNormal = normalisasiKodeProduk(kode);
                if (kodeNormal && harga !== null && harga !== "") {
                    hargaMasterByKode.set(kodeNormal, harga);
                }
            });
        }

        if (sumberKodeNumerik && typeof sumberKodeNumerik === "object") {
            Object.entries(sumberKodeNumerik).forEach(function ([kode, harga]) {
                const kodeNormal = normalisasiKodeNumerik(kode);
                if (kodeNormal && harga !== null && harga !== "") {
                    hargaMasterByKodeNumerik.set(kodeNormal, harga);
                }
            });
        }

        if (sumberNama && typeof sumberNama === "object") {
            Object.entries(sumberNama).forEach(function ([nama, harga]) {
                const namaNormal = normalisasiNamaProduk(nama);
                if (namaNormal && harga !== null && harga !== "") {
                    hargaMasterByNama.set(namaNormal, harga);
                }
            });
        }
    } catch (error) {
        console.warn("Data harga master produk tidak dapat dibaca:", error);
    }
}

function buatLabelHarga1(kode, nama) {
    if (
        hargaMasterByKode.size === 0 &&
        hargaMasterByKodeNumerik.size === 0 &&
        hargaMasterByNama.size === 0
    ) return null;

    const kodeNormal = normalisasiKodeProduk(kode);
    let harga = hargaMasterByKode.get(kodeNormal);

    if (harga === undefined) {
        const kodeNumerik = normalisasiKodeNumerik(kodeNormal);
        if (kodeNumerik) {
            harga = hargaMasterByKodeNumerik.get(kodeNumerik);
        }
    }

    if (harga === undefined) {
        const namaNormal = normalisasiNamaProduk(nama);
        if (namaNormal) harga = hargaMasterByNama.get(namaNormal);
    }

    const label = document.createElement("span");
    label.className = "mk-product-price";

    if (harga === undefined || harga === null || harga === "") {
        label.textContent = "(Rp -)";
        return label;
    }

    const angka = Number(harga);
    label.textContent = Number.isFinite(angka)
        ? "(Rp " + angka.toLocaleString("id-ID", {
            maximumFractionDigits: 2
        }) + ")"
        : "(Rp -)";

    return label;
}

// =========================================
// MEMUAT DATA EXCEL SATU KALI KE MEMORI
// =========================================

function bacaDataExcel() {
    let dataTersimpan = null;

    try {
        dataTersimpan = JSON.parse(
            localStorage.getItem(STORAGE_KEY) || "null"
        );
    } catch (error) {
        console.warn("Data Opname tidak dapat dibaca:", error);
    }

    dataProduk = Array.isArray(dataTersimpan?.dataProduk)
        ? dataTersimpan.dataProduk
        : [];

    indeksProduk = [];
    daftarRak = [];
    produkPerRak = new Map();
    produkByKode = new Map();

    const rakUnik = new Set();

    dataProduk.forEach(function (item) {
        const rakAsli = String(item.RAK ?? "").trim();
        const rakNormal = normalisasi(rakAsli);

        const produk = {
            item: item,
            kode: normalisasi(item.KODE),
            nama: normalisasi(item.NAMA),
            rak: rakNormal,
            rakAsli: rakAsli
        };

        indeksProduk.push(produk);

        const kodeAsli = String(item.KODE ?? "").trim();
        if (kodeAsli && !produkByKode.has(kodeAsli)) {
            produkByKode.set(kodeAsli, produk);
        }

        if (!rakAsli) return;

        rakUnik.add(rakAsli);

        if (!produkPerRak.has(rakNormal)) {
            produkPerRak.set(rakNormal, []);
        }

        produkPerRak.get(rakNormal).push(produk);
    });

    daftarRak = Array.from(rakUnik).sort(function (a, b) {
        return a.localeCompare(b, "id", {
            numeric: true,
            sensitivity: "base"
        });
    });

    updateInfoJumlah(0, dataProduk.length);

    if (inputRak === document.activeElement) {
        renderDaftarRak(inputRak.value);
    }

    if (inputSearch.value.trim()) {
        jalankanPencarian();
    } else {
        searchResults.replaceChildren();
        productResults.replaceChildren();
    }
}

// =========================================
// DROPDOWN PILIH RAK
// =========================================

function bukaDaftarRak() {
    rakList.hidden = false;
    inputRak.setAttribute("aria-expanded", "true");
}

function tutupDaftarRak() {
    rakList.hidden = true;
    inputRak.setAttribute("aria-expanded", "false");
}

function renderDaftarRak(kataKunci) {
    const kata = normalisasi(kataKunci);
    const hasil = [];

    for (let i = 0; i < daftarRak.length; i++) {
        const rak = daftarRak[i];

        if (!kata || normalisasi(rak).includes(kata)) {
            hasil.push(rak);
        }

        if (hasil.length >= BATAS_DAFTAR_RAK) {
            break;
        }
    }

    rakList.replaceChildren();

    if (hasil.length === 0) {
        const kosong = document.createElement("div");
        kosong.className = "mk-rak-empty";
        kosong.textContent = dataProduk.length
            ? "Rak tidak ditemukan."
            : "Data Excel belum tersedia.";

        rakList.appendChild(kosong);
        bukaDaftarRak();
        return;
    }

    hasil.forEach(function (rak) {
        const tombol = document.createElement("button");

        tombol.type = "button";
        tombol.className = "mk-rak-option";
        tombol.textContent = rak;
        tombol.dataset.rak = rak;
        tombol.setAttribute("role", "option");

        rakList.appendChild(tombol);
    });

    bukaDaftarRak();
}

inputRak.addEventListener("focus", function () {
    renderDaftarRak(this.value);
});

inputRak.addEventListener("input", function () {
    // Filter baru aktif setelah pengguna memilih satu rak dari dropdown.
    rakTerpilih = "";

    renderDaftarRak(this.value);
    jadwalkanPencarian();
});

rakList.addEventListener("click", function (event) {
    const tombol = event.target.closest(".mk-rak-option");

    if (!tombol) return;

    const rak = tombol.dataset.rak;
    if (!rak) return;

    rakTerpilih = rak;
    inputRak.value = rak;
    tutupDaftarRak();

    jadwalkanPencarian();
});

inputRak.addEventListener("keydown", function (event) {
    if (event.key === "Escape") {
        tutupDaftarRak();
        return;
    }

    if (event.key === "Enter" && !rakList.hidden) {
        const pilihanPertama = rakList.querySelector(".mk-rak-option");

        if (pilihanPertama) {
            event.preventDefault();
            pilihanPertama.click();
        }
    }
});

document.addEventListener("click", function (event) {
    if (!rakField.contains(event.target)) {
        tutupDaftarRak();
    }
});

// =========================================
// PENCARIAN PRODUK
// Mengikuti pola pencarian di halaman utama.
// =========================================

function jadwalkanPencarian() {
    clearTimeout(timerSearch);

    timerSearch = setTimeout(function () {
        jalankanPencarian();
    }, JEDA_SEARCH);
}

inputSearch.addEventListener("input", jadwalkanPencarian);

function sumberProdukAktif() {
    if (!rakTerpilih) {
        return indeksProduk;
    }

    return produkPerRak.get(normalisasi(rakTerpilih)) || [];
}

function updateInfoJumlah(jumlahDitampilkan, jumlahTotal) {
    itemInfo.textContent =
        "Showing " +
        formatJumlahItem(jumlahDitampilkan) +
        " of " +
        formatJumlahItem(jumlahTotal) +
        " item";
}

function jalankanPencarian() {
    const kata = normalisasi(inputSearch.value);
    const sumber = sumberProdukAktif();

    if (!kata) {
        updateInfoJumlah(0, sumber.length);
        searchResults.replaceChildren();
        productResults.replaceChildren();
        return;
    }

    if (dataProduk.length === 0) {
        updateInfoJumlah(0, 0);
        tampilkanPesanSearch("Upload file Excel terlebih dahulu.");
        productResults.replaceChildren();
        return;
    }

    const hasil = [];
    let jumlahCocok = 0;

    for (let i = 0; i < sumber.length; i++) {
        const produk = sumber[i];

        if (
            produk.kode.includes(kata) ||
            produk.nama.includes(kata)
        ) {
            jumlahCocok++;

            if (hasil.length < BATAS_HASIL_SEARCH) {
                hasil.push(produk);
            }
        }
    }

    updateInfoJumlah(hasil.length, jumlahCocok);

    productResults.replaceChildren();

    if (jumlahCocok === 0) {
        tampilkanPesanSearch("❌ Produk tidak ditemukan.");
        return;
    }

    renderSaranProduk(hasil);
}

function tampilkanPesanSearch(pesan) {
    searchResults.replaceChildren();

    const pesanKosong = document.createElement("div");
    pesanKosong.className = "mk-search-empty";
    pesanKosong.textContent = pesan;

    searchResults.appendChild(pesanKosong);
}

function renderSaranProduk(hasil) {
    const fragment = document.createDocumentFragment();

    hasil.forEach(function (produk) {
        const tombol = document.createElement("button");
        tombol.type = "button";
        tombol.className = "mk-search-result";
        tombol.dataset.kode = String(produk.item.KODE ?? "").trim();

        const kode = document.createElement("strong");
        kode.className = "mk-search-result-code";
        kode.textContent = String(produk.item.KODE ?? "-");

        const nama = document.createElement("span");
        nama.className = "mk-search-result-name";
        nama.textContent =
            String(produk.item.NAMA ?? "-") +
            " (" + formatJumlah(produk.item.STOK) + ")";

        tombol.append(kode, document.createTextNode(" : "), nama);
        fragment.appendChild(tombol);
    });

    searchResults.replaceChildren(fragment);
}

function pilihProdukDariPencarian(produk) {
    if (!produk) return;

    inputSearch.value = "";
    searchResults.replaceChildren();
    updateInfoJumlah(1, 1);
    renderHasilProduk([produk]);
}

searchResults.addEventListener("click", function (event) {
    const tombol = event.target.closest(".mk-search-result");

    if (!tombol) return;

    const produk = produkByKode.get(tombol.dataset.kode);
    pilihProdukDariPencarian(produk);
});

function tampilkanPesanHasil(pesan) {
    searchResults.replaceChildren();
    productResults.replaceChildren();

    const pesanKosong = document.createElement("div");
    pesanKosong.className = "mk-empty-result";
    pesanKosong.textContent = pesan;

    productResults.appendChild(pesanKosong);
}

// =========================================
// TAMPILAN HASIL PENCARIAN DAN SCAN
// =========================================

function bacaDataKalkulasiTersimpan() {
    try {
        const data = JSON.parse(localStorage.getItem(SAVED_KEY) || "[]");
        return Array.isArray(data) ? data : [];
    } catch (error) {
        console.warn("Data kalkulasi tersimpan tidak dapat dibaca:", error);
        return [];
    }
}

function simpanDataKalkulasi() {
    try {
        localStorage.setItem(
            SAVED_KEY,
            JSON.stringify(dataKalkulasiTersimpan)
        );

        return true;
    } catch (error) {
        console.error("Data kalkulasi gagal disimpan:", error);
        tampilkanToast("Penyimpanan gagal. Ruang browser mungkin penuh.");
        return false;
    }
}

function bacaKodeProdukTersalin() {
    try {
        const data = JSON.parse(localStorage.getItem(COPIED_CODES_KEY) || "[]");
        return new Set(Array.isArray(data) ? data.map(String) : []);
    } catch (error) {
        console.warn("Status Hidden Copy tidak dapat dibaca:", error);
        return new Set();
    }
}

function simpanKodeProdukTersalin() {
    try {
        localStorage.setItem(
            COPIED_CODES_KEY,
            JSON.stringify(Array.from(kodeProdukTersalin))
        );
        return true;
    } catch (error) {
        console.warn("Status Hidden Copy tidak dapat disimpan:", error);
        return false;
    }
}

async function salinTeksKeClipboard(teks) {
    if (navigator.clipboard && window.isSecureContext) {
        try {
            await navigator.clipboard.writeText(teks);
            return true;
        } catch (error) {
            // Lanjut ke fallback untuk browser yang menolak Clipboard API.
        }
    }

    const textarea = document.createElement("textarea");
    textarea.value = teks;
    textarea.setAttribute("readonly", "");
    textarea.style.position = "fixed";
    textarea.style.opacity = "0";
    textarea.style.pointerEvents = "none";
    document.body.appendChild(textarea);
    textarea.select();

    let berhasil = false;
    try {
        berhasil = document.execCommand("copy");
    } catch (error) {
        berhasil = false;
    }

    textarea.remove();
    return berhasil;
}

async function salinKodeProduk(tombol) {
    const kode = String(tombol.dataset.kode || "").trim();
    if (!kode) return;

    const berhasil = await salinTeksKeClipboard(kode);
    if (!berhasil || !toggleHiddenCopy.checked) return;

    kodeProdukTersalin.add(kode);
    simpanKodeProdukTersalin();

    const kartu = tombol.closest(".mk-saved-product-card");
    if (kartu) kartu.classList.add("is-copied");
}

function buatTombolSalinKode(kode) {
    const tombol = document.createElement("button");
    tombol.type = "button";
    tombol.className = "mk-copy-code-button";
    tombol.dataset.action = "copy-code";
    tombol.dataset.kode = String(kode ?? "");
    tombol.setAttribute("aria-label", "Salin barcode " + String(kode ?? ""));
    tombol.title = "Salin barcode";

    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("aria-hidden", "true");
    svg.setAttribute("focusable", "false");

    const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
    path.setAttribute(
        "d",
        "M19 5H8a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2Z M16 1H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h1"
    );
    svg.appendChild(path);
    tombol.appendChild(svg);

    return tombol;
}

function tampilkanToast(pesan) {
    clearTimeout(toastTimer);

    toast.textContent = pesan;
    toast.hidden = false;
    toast.classList.add("is-visible");

    toastTimer = setTimeout(function () {
        toast.classList.remove("is-visible");
        toast.hidden = true;
    }, 2200);
}

function cariDataTersimpan(kode) {
    return dataKalkulasiTersimpan.find(function (data) {
        return String(data.barcode) === String(kode);
    }) || null;
}

function buatDataProdukDariSimpan(data) {
    const produkSaatIni = produkByKode.get(String(data.barcode));

    if (produkSaatIni) {
        return produkSaatIni;
    }

    const item = {
        KODE: data.barcode,
        NAMA: data.nama,
        RAK: data.rak,
        STOK: data.stokSistem
    };

    return {
        item: item,
        kode: normalisasi(item.KODE),
        nama: normalisasi(item.NAMA),
        rak: normalisasi(item.RAK),
        rakAsli: String(item.RAK ?? "")
    };
}

function buatKartuProduk(produk, dataTersimpan) {
    const item = produk.item;
    const kodeProduk = String(item.KODE ?? "").trim();
    const kartu = document.createElement("article");

    kartu.className = "mk-product-result mk-lookup-product-card";
    kartu.dataset.kode = kodeProduk;
    kartu.dataset.stokSistem = String(item.STOK ?? "");

    const barisAtas = document.createElement("div");
    barisAtas.className = "mk-product-top";

    const kode = document.createElement("strong");
    kode.className = "mk-product-code";
    kode.textContent = String(item.KODE ?? "-");

    const grupKode = document.createElement("div");
    grupKode.className = "mk-product-code-group";
    grupKode.appendChild(kode);

    const labelHarga = buatLabelHarga1(kodeProduk, item.NAMA);
    if (labelHarga) {
        grupKode.classList.add("has-master-price");
        grupKode.appendChild(labelHarga);
    }

    const rak = document.createElement("span");
    rak.className = "mk-product-rack";
    rak.textContent = produk.rakAsli || "-";

    barisAtas.append(grupKode, rak);

    const garis = document.createElement("div");
    garis.className = "mk-product-divider";

    const barisBawah = document.createElement("div");
    barisBawah.className = "mk-product-bottom";

    const nama = document.createElement("span");
    nama.className = "mk-product-name";
    nama.textContent = String(item.NAMA ?? "-");

    const stok = document.createElement("strong");
    stok.className = "mk-product-stock";
    stok.textContent = "Stok : " + formatJumlah(item.STOK);

    barisBawah.append(nama, stok);

    const aksi = document.createElement("div");
    aksi.className = "mk-product-actions";

    const tombolHitung = document.createElement("button");
    tombolHitung.type = "button";
    tombolHitung.className = "mk-calculate-link";
    tombolHitung.dataset.action = "calculate";
    tombolHitung.dataset.kode = kodeProduk;
    tombolHitung.textContent = "Hitung";

    if (dataTersimpan) {
        tombolHitung.setAttribute(
            "aria-label",
            "Edit perhitungan " + String(item.NAMA ?? "produk")
        );
    }

    aksi.appendChild(tombolHitung);
    kartu.append(barisAtas, garis, barisBawah, aksi);

    return kartu;
}

function renderHasilProduk(hasil) {
    const fragment = document.createDocumentFragment();

    hasil.forEach(function (produk) {
        fragment.appendChild(
            buatKartuProduk(produk, cariDataTersimpan(produk.item.KODE))
        );
    });

    productResults.replaceChildren(fragment);
}

function bukaFormPerhitungan(produk) {
    if (!produk) return;

    produkSedangDihitung = produk;

    const item = produk.item;
    const kode = String(item.KODE ?? "").trim();
    const dataLama = cariDataTersimpan(kode);

    const barisAtas = document.createElement("div");
    barisAtas.className = "mk-modal-product-top";

    const kodeProduk = document.createElement("strong");
    kodeProduk.className = "mk-modal-product-code";
    kodeProduk.textContent = String(item.KODE ?? "-");

    const rakProduk = document.createElement("span");
    rakProduk.className = "mk-modal-product-rack";
    rakProduk.textContent = String(item.RAK ?? produk.rakAsli ?? "-");

    barisAtas.append(kodeProduk, rakProduk);

    const garisProduk = document.createElement("div");
    garisProduk.className = "mk-modal-product-divider";

    const barisBawah = document.createElement("div");
    barisBawah.className = "mk-modal-product-bottom";

    const namaProduk = document.createElement("span");
    namaProduk.className = "mk-modal-product-name";
    namaProduk.textContent = String(item.NAMA ?? "-");

    const stokProduk = document.createElement("strong");
    stokProduk.className = "mk-modal-product-stock";
    stokProduk.textContent = "Stok : " + formatJumlah(item.STOK);

    barisBawah.append(namaProduk, stokProduk);
    calcProductInfo.replaceChildren(barisAtas, garisProduk, barisBawah);

    calcInputIsi.value = dataLama ? String(dataLama.isi) : "";
    calcInputKarton.value = dataLama ? String(dataLama.karton) : "";
    calcInputPcs.value = dataLama ? String(dataLama.pcs) : "";

    hitungFormPerhitungan();

    calcModal.hidden = false;
    calcModal.setAttribute("aria-hidden", "false");
    document.body.classList.add("mk-modal-open");

    setTimeout(function () {
        calcInputIsi.focus();
    }, 50);
}

function tutupFormPerhitungan() {
    calcModal.hidden = true;
    calcModal.setAttribute("aria-hidden", "true");
    produkSedangDihitung = null;

    if (confirmModal.hidden) {
        document.body.classList.remove("mk-modal-open");
    }
}

function nilaiFormPerhitungan() {
    // Kolom yang kosong dianggap bernilai nol.
    const isi = calcInputIsi.value.trim() === ""
        ? 0
        : Number(calcInputIsi.value);
    const karton = calcInputKarton.value.trim() === ""
        ? 0
        : Number(calcInputKarton.value);
    const pcs = calcInputPcs.value.trim() === ""
        ? 0
        : Number(calcInputPcs.value);

    if (
        !Number.isFinite(isi) ||
        !Number.isFinite(karton) ||
        !Number.isFinite(pcs) ||
        isi < 0 ||
        karton < 0 ||
        pcs < 0 ||
        !Number.isInteger(isi) ||
        !Number.isInteger(karton) ||
        !Number.isInteger(pcs)
    ) {
        return null;
    }

    const totalFisik = (isi * karton) + pcs;
    const stokSistemRaw = produkSedangDihitung?.item?.STOK;
    const stokSistem = stokSistemRaw === "" || stokSistemRaw === null || stokSistemRaw === undefined
        ? NaN
        : Number(stokSistemRaw);
    const selisih = Number.isFinite(stokSistem)
        ? totalFisik - stokSistem
        : null;

    return {
        isi: isi,
        karton: karton,
        pcs: pcs,
        totalFisik: totalFisik,
        stokSistem: Number.isFinite(stokSistem) ? stokSistem : null,
        selisih: selisih
    };
}

function hitungFormPerhitungan() {
    const hasil = nilaiFormPerhitungan();

    calcSelisihField.classList.remove(
        "is-match",
        "is-minus",
        "is-plus"
    );

    if (!hasil) {
        calcOutputTotal.textContent = "—";
        calcOutputSelisih.textContent = "—";
        return;
    }

    calcOutputTotal.textContent = formatJumlah(hasil.totalFisik);

    if (hasil.selisih === null) {
        calcOutputSelisih.textContent = "—";
        return;
    }

    calcOutputSelisih.textContent =
        (hasil.selisih > 0 ? "+" : "") + formatJumlah(hasil.selisih);

    if (hasil.selisih === 0) {
        calcSelisihField.classList.add("is-match");
    } else if (hasil.selisih < 0) {
        calcSelisihField.classList.add("is-minus");
    } else {
        calcSelisihField.classList.add("is-plus");
    }
}

function simpanPerhitunganAktif() {
    if (!produkSedangDihitung) return;

    const hasil = nilaiFormPerhitungan();

    if (!hasil) {
        window.alert(
            "Gunakan angka bulat nol atau lebih pada kolom yang diisi."
        );
        return;
    }

    const item = produkSedangDihitung.item;
    const kode = String(item.KODE ?? "").trim();

    if (!kode) {
        window.alert("Barcode produk tidak ditemukan.");
        return;
    }

    if (pendingDeletion && !selesaikanPenghapusanTertunda()) return;

    const dataBaru = {
        barcode: kode,
        nama: String(item.NAMA ?? "-"),
        rak: String(item.RAK ?? produkSedangDihitung.rakAsli ?? "-"),
        stokSistem: hasil.stokSistem,
        isi: hasil.isi,
        karton: hasil.karton,
        pcs: hasil.pcs,
        totalFisik: hasil.totalFisik,
        selisih: hasil.selisih,
        waktuSimpan: Date.now()
    };

    const dataSebelumnya = dataKalkulasiTersimpan;

    dataKalkulasiTersimpan = dataKalkulasiTersimpan.filter(function (data) {
        return String(data.barcode) !== kode;
    });

    dataKalkulasiTersimpan.unshift(dataBaru);

    if (!simpanDataKalkulasi()) {
        dataKalkulasiTersimpan = dataSebelumnya;
        return;
    }

    renderDataKalkulasiTersimpan();
    productResults.replaceChildren();
    updateInfoJumlah(0, sumberProdukAktif().length);
    tutupFormPerhitungan();
    tampilkanToast("Perhitungan berhasil disimpan.");
}

function kelasSelisih(selisih) {
    if (selisih === null || selisih === undefined || !Number.isFinite(Number(selisih))) {
        return "";
    }

    if (Number(selisih) < 0) return "is-minus";
    if (Number(selisih) > 0) return "is-plus";
    return "is-match";
}

function buatKartuTersimpan(data) {
    const kartu = document.createElement("article");
    kartu.className = "mk-product-result mk-saved-product-card";
    kartu.dataset.kode = String(data.barcode);
    kartu.dataset.selisih = data.selisih === null ? "" : String(data.selisih);

    const kelas = kelasSelisih(data.selisih);
    if (kelas && kelas !== "is-match") {
        kartu.classList.add(kelas);
    }

    if (kodeProdukTersalin.has(String(data.barcode))) {
        kartu.classList.add("is-copied");
    }

    const barisAtas = document.createElement("div");
    barisAtas.className = "mk-product-top";

    const grupKode = document.createElement("div");
    grupKode.className = "mk-product-code-group";

    const kode = document.createElement("strong");
    kode.className = "mk-product-code";
    kode.textContent = String(data.barcode ?? "-");

    grupKode.appendChild(kode);

    const labelHarga = buatLabelHarga1(data.barcode, data.nama);
    if (labelHarga) {
        grupKode.classList.add("has-master-price");
        grupKode.appendChild(labelHarga);
    }

    grupKode.appendChild(buatTombolSalinKode(data.barcode));

    const rak = document.createElement("span");
    rak.className = "mk-product-rack";
    rak.textContent = String(data.rak ?? "-");

    barisAtas.append(grupKode, rak);

    const garis = document.createElement("div");
    garis.className = "mk-product-divider";

    const barisBawah = document.createElement("div");
    barisBawah.className = "mk-product-bottom";

    const nama = document.createElement("span");
    nama.className = "mk-product-name";
    nama.textContent = String(data.nama ?? "-");

    const stok = document.createElement("strong");
    stok.className = "mk-product-stock";
    stok.textContent = "Stok : " + formatJumlah(data.stokSistem);

    barisBawah.append(nama, stok);

    const aksi = document.createElement("div");
    aksi.className = "mk-product-actions";

    const tombolHitung = document.createElement("button");
    tombolHitung.type = "button";
    tombolHitung.className = "mk-calculate-link";
    tombolHitung.dataset.action = "calculate-saved";
    tombolHitung.dataset.kode = String(data.barcode);
    tombolHitung.textContent = "Hitung";
    tombolHitung.setAttribute(
        "aria-label",
        "Buka atau edit perhitungan " + String(data.nama ?? "produk")
    );

    const teksTotalFisik = document.createElement("span");
    teksTotalFisik.className = "mk-saved-total";
    teksTotalFisik.textContent =
        "Total Fisik : " + formatJumlah(data.totalFisik);

    const nilaiSelisih =
        data.selisih === null || data.selisih === undefined || data.selisih === ""
            ? NaN
            : Number(data.selisih);
    const teksSelisih = document.createElement("span");
    teksSelisih.className = "mk-saved-difference";

    if (Number.isFinite(nilaiSelisih)) {
        teksSelisih.textContent = nilaiSelisih === 0
            ? "Selisih : 0"
            : "Selisih : " +
                (nilaiSelisih > 0 ? "+ " : "- ") +
                formatJumlah(Math.abs(nilaiSelisih));

        const kelasSelisihTersimpan = kelasSelisih(nilaiSelisih);
        if (kelasSelisihTersimpan) {
            teksSelisih.classList.add(kelasSelisihTersimpan);
        }
    } else {
        teksSelisih.textContent = "Selisih: —";
    }

    aksi.append(tombolHitung, teksSelisih, teksTotalFisik);
    kartu.append(barisAtas, garis, barisBawah, aksi);

    return kartu;
}

function renderDataKalkulasiTersimpan() {
    const dataUrut = dataKalkulasiTersimpan.slice().sort(function (a, b) {
        return Number(b.waktuSimpan || 0) - Number(a.waktuSimpan || 0);
    });

    savedCount.textContent = formatJumlahItem(dataUrut.length);
    savedSection.hidden = dataUrut.length === 0;

    const fragment = document.createDocumentFragment();

    dataUrut.forEach(function (data) {
        fragment.appendChild(buatKartuTersimpan(data));
    });

    savedResults.replaceChildren(fragment);
}

function bukaKonfirmasiHapusSemua() {
    if (dataKalkulasiTersimpan.length === 0) return;

    confirmModal.hidden = false;
    confirmModal.setAttribute("aria-hidden", "false");
    document.body.classList.add("mk-modal-open");
}

function tutupKonfirmasiHapusSemua() {
    confirmModal.hidden = true;
    confirmModal.setAttribute("aria-hidden", "true");

    if (calcModal.hidden) {
        document.body.classList.remove("mk-modal-open");
    }
}

function sembunyikanUndoToast() {
    clearTimeout(undoTimer);
    undoTimer = null;
    undoToast.hidden = true;
}

function tampilkanUndoToast(pesan) {
    undoMessage.textContent = pesan;
    undoToast.hidden = false;
}

function mulaiPenghapusanTertunda(dataTerhapus, pesan) {
    if (!Array.isArray(dataTerhapus) || dataTerhapus.length === 0) {
        return;
    }

    if (!pendingDeletion) {
        pendingDeletion = {
            dataSebelum: dataKalkulasiTersimpan.slice(),
            kodeTersalinSebelum: new Set(kodeProdukTersalin),
            kodeTerhapus: new Set()
        };
    }

    dataTerhapus.forEach(function (data) {
        pendingDeletion.kodeTerhapus.add(String(data.barcode));
    });

    clearTimeout(undoTimer);
    tampilkanUndoToast(pesan);

    undoTimer = setTimeout(function () {
        selesaikanPenghapusanTertunda();
    }, 3000);
}

function urungkanPenghapusan() {
    if (!pendingDeletion) return;

    clearTimeout(undoTimer);

    dataKalkulasiTersimpan = pendingDeletion.dataSebelum;
    kodeProdukTersalin = pendingDeletion.kodeTersalinSebelum;
    pendingDeletion = null;

    sembunyikanUndoToast();
    renderDataKalkulasiTersimpan();
}

function selesaikanPenghapusanTertunda() {
    if (!pendingDeletion) return true;

    const penghapusan = pendingDeletion;
    pendingDeletion = null;
    sembunyikanUndoToast();

    if (!simpanDataKalkulasi()) {
        dataKalkulasiTersimpan = penghapusan.dataSebelum;
        kodeProdukTersalin = penghapusan.kodeTersalinSebelum;
        renderDataKalkulasiTersimpan();
        return false;
    }

    penghapusan.kodeTerhapus.forEach(function (kode) {
        kodeProdukTersalin.delete(kode);
    });

    simpanKodeProdukTersalin();
    renderDataKalkulasiTersimpan();
    return true;
}

function hapusSemuaDataTersimpan() {
    const dataTerhapus = dataKalkulasiTersimpan.slice();
    if (dataTerhapus.length === 0) return;

    mulaiPenghapusanTertunda(
        dataTerhapus,
        "Semua data dihapus."
    );

    dataKalkulasiTersimpan = [];
    renderDataKalkulasiTersimpan();
    tutupKonfirmasiHapusSemua();
}

function hapusSatuDataTersimpan(kode, kartu) {
    const dataTerhapus = cariDataTersimpan(kode);
    if (!dataTerhapus) return;

    mulaiPenghapusanTertunda(
        [dataTerhapus],
        "1 produk dihapus."
    );

    dataKalkulasiTersimpan = dataKalkulasiTersimpan.filter(function (data) {
        return String(data.barcode) !== String(kode);
    });

    kartu.classList.add("is-removing");

    setTimeout(function () {
        renderDataKalkulasiTersimpan();
    }, 180);
}

productResults.addEventListener("click", function (event) {
    const tombol = event.target.closest('[data-action="calculate"]');
    if (!tombol) return;

    const produk = produkByKode.get(tombol.dataset.kode);
    if (produk) bukaFormPerhitungan(produk);
});

savedResults.addEventListener("click", function (event) {
    const tombolSalin = event.target.closest('[data-action="copy-code"]');

    if (tombolSalin) {
        event.preventDefault();
        event.stopPropagation();
        salinKodeProduk(tombolSalin);
        return;
    }

    const tombolHitung = event.target.closest('[data-action="calculate-saved"]');
    if (!tombolHitung) return;

    const data = cariDataTersimpan(tombolHitung.dataset.kode);
    if (data) {
        bukaFormPerhitungan(buatDataProdukDariSimpan(data));
    }
});

savedResults.addEventListener("pointerdown", function (event) {
    const kartu = event.target.closest(".mk-saved-product-card");

    if (!kartu || event.target.closest("button")) return;
    if (event.pointerType === "mouse" && event.button !== 0) return;
    if (pointerGeserKartu) return;

    const gesture = {
        kode: kartu.dataset.kode,
        kartu: kartu,
        x: event.clientX,
        y: event.clientY,
        longPress: false,
        timer: null
    };

    pointerGeserKartu = gesture;
    gesture.timer = setTimeout(function () {
        if (pointerGeserKartu !== gesture) return;

        gesture.longPress = true;
        bukaKonfirmasiHapusSemua();
    }, DURASI_TAHAN_KARTU);
});

document.addEventListener("pointermove", function (event) {
    if (!pointerGeserKartu || pointerGeserKartu.longPress) return;

    const deltaX = event.clientX - pointerGeserKartu.x;
    const deltaY = event.clientY - pointerGeserKartu.y;

    if (Math.abs(deltaX) > 12 || Math.abs(deltaY) > 12) {
        clearTimeout(pointerGeserKartu.timer);
        pointerGeserKartu.timer = null;
    }
});

document.addEventListener("pointerup", function (event) {
    if (!pointerGeserKartu) return;

    const gesture = pointerGeserKartu;
    pointerGeserKartu = null;
    clearTimeout(gesture.timer);

    // Long press sudah membuka konfirmasi; jangan diproses sebagai swipe.
    if (gesture.longPress) return;

    const deltaX = event.clientX - gesture.x;
    const deltaY = event.clientY - gesture.y;

    if (deltaX < -65 && Math.abs(deltaX) > Math.abs(deltaY) * 1.25) {
        ketukanKartuTerakhir = null;
        event.preventDefault();
        hapusSatuDataTersimpan(gesture.kode, gesture.kartu);
        return;
    }

    if (Math.abs(deltaX) > 12 || Math.abs(deltaY) > 12) {
        ketukanKartuTerakhir = null;
        return;
    }

    const sekarang = Date.now();
    const ketukanSama = ketukanKartuTerakhir &&
        ketukanKartuTerakhir.kode === gesture.kode &&
        sekarang - ketukanKartuTerakhir.waktu <= 420 &&
        Math.hypot(event.clientX - ketukanKartuTerakhir.x,
            event.clientY - ketukanKartuTerakhir.y) <= 36;

    if (ketukanSama) {
        const sudahDitandai = kodeProdukTersalin.has(gesture.kode);

        if (sudahDitandai) {
            kodeProdukTersalin.delete(gesture.kode);
            gesture.kartu.classList.remove("is-copied");
        } else {
            kodeProdukTersalin.add(gesture.kode);
            gesture.kartu.classList.add("is-copied");
        }

        simpanKodeProdukTersalin();
        ketukanKartuTerakhir = null;
        return;
    }

    ketukanKartuTerakhir = {
        kode: gesture.kode,
        waktu: sekarang,
        x: event.clientX,
        y: event.clientY
    };
});

document.addEventListener("pointercancel", function () {
    if (pointerGeserKartu?.timer) {
        clearTimeout(pointerGeserKartu.timer);
    }

    pointerGeserKartu = null;
});

savedResults.addEventListener("contextmenu", function (event) {
    if (event.target.closest(".mk-saved-product-card")) {
        event.preventDefault();
    }
});

// Perhitungan tetap ditangani oleh halaman ini; fokus dan seleksi teks
// dikelola satu kali oleh controller global di js/app.js.
[calcInputIsi, calcInputKarton, calcInputPcs].forEach(function (input) {
    input.addEventListener("input", hitungFormPerhitungan);
});

document.getElementById("mkCloseCalc").addEventListener(
    "click",
    tutupFormPerhitungan
);

document.getElementById("mkSaveCalculation").addEventListener(
    "click",
    simpanPerhitunganAktif
);

calcModal.addEventListener("click", function (event) {
    if (event.target === calcModal) {
        tutupFormPerhitungan();
    }
});

document.getElementById("mkCancelClear").addEventListener(
    "click",
    tutupKonfirmasiHapusSemua
);

document.getElementById("mkConfirmClear").addEventListener(
    "click",
    hapusSemuaDataTersimpan
);

undoAction.addEventListener("click", urungkanPenghapusan);

confirmModal.addEventListener("click", function (event) {
    if (event.target === confirmModal) {
        tutupKonfirmasiHapusSemua();
    }
});

document.addEventListener("keydown", function (event) {
    if (event.key !== "Escape") return;

    if (!confirmModal.hidden) {
        tutupKonfirmasiHapusSemua();
    } else if (!calcModal.hidden) {
        tutupFormPerhitungan();
    }
});

function tampilkanHasilScan(produk) {
    inputSearch.value = "";
    searchResults.replaceChildren();

    if (!produk) {
        tampilkanPesanHasil("❌ Produk tidak ditemukan.");
        updateInfoJumlah(0, 0);
        return;
    }

    updateInfoJumlah(1, 1);
    renderHasilProduk([produk]);
}

// =========================================
// BUNYI BEEP
// Mengikuti mekanisme scan di halaman utama.
// =========================================

function bunyiBeep() {
    try {
        const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
        const oscillator = audioCtx.createOscillator();
        const gain = audioCtx.createGain();

        oscillator.frequency.value = 1000;
        oscillator.type = "sine";
        gain.gain.value = 0.15;

        oscillator.connect(gain);
        gain.connect(audioCtx.destination);

        oscillator.start();
        oscillator.stop(audioCtx.currentTime + 0.15);
    } catch (error) {
        console.log("Beep tidak tersedia:", error);
    }
}

// =========================================
// PEMINDAI BARCODE
// Menggunakan library, ukuran scan, beep, dan senter
// yang sama dengan halaman utama Opname Toko.
// =========================================

const btnScan = document.getElementById("btnScan");
const scannerArea = document.getElementById("scannerArea");
const btnTorch = document.getElementById("btnTorch");

let scannerAktif = false;
let html5QrCode = null;
let torchNyala = false;
let scannerStartPromise = null;
let barcodeSedangDiproses = false;
let scannerSedangMenutup = false;

function resetStatusSenter() {
    torchNyala = false;
    btnTorch.classList.remove("is-active");
    btnTorch.setAttribute("aria-label", "Aktifkan senter");
}

async function tutupScanner() {
    if (scannerSedangMenutup) return;

    scannerSedangMenutup = true;
    const scanner = html5QrCode;

    scannerAktif = false;
    scannerArea.hidden = true;
    scannerArea.setAttribute("aria-hidden", "true");
    resetStatusSenter();

    if (!scanner) {
        scannerSedangMenutup = false;
        return;
    }

    try {
        if (scannerStartPromise) {
            try {
                await scannerStartPromise;
            } catch (error) {
                // Kegagalan start ditangani oleh fungsi mulaiScanner.
            }
        }

        try {
            if (scanner.isScanning) {
                await scanner.stop();
            }
        } catch (error) {
            console.warn("Kamera tidak dapat dihentikan dengan normal:", error);
        }

        try {
            await scanner.clear();
        } catch (error) {
            // Reader mungkin belum selesai dibuat ketika kamera ditutup.
        }

        if (html5QrCode === scanner) {
            html5QrCode = null;
            scannerStartPromise = null;
        }
    } finally {
        scannerSedangMenutup = false;
    }
}

async function prosesBarcodeHasilScan(barcode) {
    if (!scannerAktif || barcodeSedangDiproses) return;

    barcodeSedangDiproses = true;

    await tutupScanner();
    bunyiBeep();

    const kodeScan = String(barcode).trim();
    const hasil = produkByKode.get(kodeScan);

    if (!hasil) {
        inputSearch.value = "";
        tampilkanPesanHasil("❌ Produk tidak ditemukan: " + kodeScan);
        updateInfoJumlah(0, 0);
        window.alert("❌ Produk tidak ditemukan");
        return;
    }

    tampilkanHasilScan(hasil);
}

async function mulaiScanner() {
    if (dataProduk.length === 0) {
        window.alert("Import file Excel terlebih dahulu ‼️");
        return;
    }

    if (typeof window.Html5Qrcode !== "function") {
        window.alert("Fitur scan tidak dapat dimuat. Periksa koneksi internet.");
        return;
    }

    if (scannerAktif || scannerSedangMenutup) return;

    scannerAktif = true;
    barcodeSedangDiproses = false;
    resetStatusSenter();

    scannerArea.hidden = false;
    scannerArea.setAttribute("aria-hidden", "false");

    html5QrCode = new Html5Qrcode("reader");
    const scanner = html5QrCode;

    scannerStartPromise = scanner.start(
        {
            facingMode: "environment"
        },
        {
            fps: 10,
            qrbox: 250
        },
        prosesBarcodeHasilScan,
        function () {}
    );

    try {
        await scannerStartPromise;
    } catch (error) {
        const overlayMasihTerbuka = !scannerArea.hidden;
        await tutupScanner();

        if (overlayMasihTerbuka) {
            console.error("Gagal membuka kamera:", error);
            window.alert("Kamera tidak dapat dibuka. Periksa izin kamera pada browser.");
        }
    }
}

btnScan.addEventListener("click", mulaiScanner);

scannerArea.addEventListener("click", function (event) {
    if (event.target === scannerArea) {
        tutupScanner();
    }
});

document.addEventListener("keydown", function (event) {
    if (event.key === "Escape" && !scannerArea.hidden) {
        tutupScanner();
    }
});

btnTorch.addEventListener("click", async function () {
    if (!html5QrCode || !scannerAktif) return;

    try {
        const statusBaru = !torchNyala;

        await html5QrCode.applyVideoConstraints({
            torch: statusBaru,
            advanced: [{
                torch: statusBaru
            }]
        });

        torchNyala = statusBaru;
        this.classList.toggle("is-active", torchNyala);
        this.setAttribute(
            "aria-label",
            torchNyala ? "Matikan senter" : "Aktifkan senter"
        );
    } catch (error) {
        window.alert("HP atau browser tidak mendukung senter.");
    }
});

// =========================================
// SINKRONISASI DATA DARI TAB HALAMAN UTAMA
// =========================================

window.addEventListener("storage", function (event) {
    if (event.key === STORAGE_KEY) {
        bacaDataExcel();
    }

    if (event.key === MASTER_STORAGE_KEY) {
        bacaDataMasterProduk();

        if (inputSearch.value.trim()) {
            jalankanPencarian();
        } else {
            const kodeHasilTampil = Array.from(
                productResults.querySelectorAll(".mk-lookup-product-card")
            ).map(function (kartu) {
                return kartu.dataset.kode;
            });
            const produkHasilTampil = kodeHasilTampil
                .map(function (kode) {
                    return produkByKode.get(kode);
                })
                .filter(Boolean);

            if (produkHasilTampil.length) {
                renderHasilProduk(produkHasilTampil);
            }
        }

        renderDataKalkulasiTersimpan();
    }

    if (event.key === SAVED_KEY) {
        dataKalkulasiTersimpan = bacaDataKalkulasiTersimpan();
        renderDataKalkulasiTersimpan();
    }
});

// Baca data sekali saat halaman dibuka.
bacaDataExcel();
bacaDataMasterProduk();
renderDataKalkulasiTersimpan();
