// ================================
// SISTEM NOTIFIKASI GLOBAL
// ================================

function notif(pesan) {

    const notifikasi = document.createElement("div");

    notifikasi.innerText = pesan;

    notifikasi.style.cssText = `
        position:fixed !important;
        top:50vh !important;
        left:50vw !important;
        transform:translate(-50%, -50%) !important;
        
        background:white;
        color:#000000;
        padding:14px 22px;
        border-radius:10px;
        font-size:16px;
        font-weight:bold;
        white-space:nowrap;
        z-index:9999;
        box-shadow:0 3px 10px rgba(0,0,0,0.2);

        pointer-events:none;

        opacity:0;
        transition:opacity 0.25s ease;
    `;

    document.body.appendChild(notifikasi);

    // Muncul perlahan
    setTimeout(function () {
        notifikasi.style.opacity = "1";
    }, 50);

    // Mulai menghilang
    setTimeout(function () {
        notifikasi.style.opacity = "0";
    }, 1750);

    // Hapus setelah selesai
    setTimeout(function () {
        notifikasi.remove();
    }, 2000);
}


// Semua alert() otomatis menggunakan notif global
window.alert = function(pesan) {
    notif(pesan);
};


// ================================
// SISTEM KONFIRMASI GLOBAL
// ================================

function konfirmasi(judul, pesan) {

    return new Promise(function(resolve) {

        const overlay = document.createElement("div");

        overlay.style.cssText = `
            position:fixed;
            inset:0;
            background:rgba(0,0,0,0.35);
            display:flex;
            align-items:center;
            justify-content:center;
            z-index:10000;
        `;

        const popup = document.createElement("div");

        popup.style.cssText = `
            background:white;
            width:calc(100% - 40px);
            max-width:360px;
            padding:22px;
            border-radius:16px;
            box-shadow:0 8px 30px rgba(0,0,0,0.2);
            text-align:center;
            font-family:inherit;
            transform:scale(0.95);
            opacity:0;
            transition:opacity 0.2s ease, transform 0.2s ease;
        `;

        popup.innerHTML = `
            <div style="
                font-size:30px;
                margin-bottom:10px;
            ">⚠️</div>

            <div style="
                font-size:19px;
                font-weight:bold;
                margin-bottom:8px;
            ">
                ${judul}
            </div>

            <div style="
                font-size:14px;
                color:#666;
                line-height:1.5;
                margin-bottom:20px;
            ">
                ${pesan}
            </div>

            <div style="
                display:flex;
                gap:10px;
            ">
                <button id="btnBatalReset" style="
                    flex:1;
                    padding:11px;
                    border:none;
                    border-radius:9px;
                    background:#eeeeee;
                    font-size:15px;
                    font-weight:bold;
                ">
                    Batal
                </button>

                <button id="btnKonfirmasiReset" style="
                    flex:1;
                    padding:11px;
                    border:none;
                    border-radius:9px;
                    background:#d32f2f;
                    color:white;
                    font-size:15px;
                    font-weight:bold;
                ">
                    Reset
                </button>
            </div>
        `;

        overlay.appendChild(popup);
        document.body.appendChild(overlay);

        // Animasi muncul
        setTimeout(function() {
            popup.style.opacity = "1";
            popup.style.transform = "scale(1)";
        }, 30);

        document.getElementById("btnBatalReset")
            .addEventListener("click", function() {
                tutup(false);
            });

        document.getElementById("btnKonfirmasiReset")
            .addEventListener("click", function() {
                tutup(true);
            });

        function tutup(hasil) {

            popup.style.opacity = "0";
            popup.style.transform = "scale(0.95)";

            setTimeout(function() {
                overlay.remove();
                resolve(hasil);
            }, 200);
        }

    });
}

const input = document.getElementById("excelFile");
const inputMasterProduk = document.getElementById("masterProdukFile");
const MASTER_STORAGE_KEY = "opnameMasterProdukData";

let dataProduk = [];
let dataHargaMaster = {};
let jumlahMasterProduk = 0;
let statusMasterImportTersimpan = "📂 Belum ada file dipilih";

let barcodeSekarang = "";

let autoSalinAktif = false;


// ================================
// PENCARIAN PRODUK CEPAT
// ================================

const inputCariProduk =
    document.getElementById("inputCariProduk");

const hasilPencarianProduk =
    document.getElementById("hasilPencarianProduk");

let searchTimer = null;

inputCariProduk.addEventListener("input", function () {

    const kata = this.value.trim().toLowerCase();

    clearTimeout(searchTimer);

    hasilPencarianProduk.innerHTML = "";

    if (kata === "") {
        return;
    }

    if (dataProduk.length === 0) {

        hasilPencarianProduk.innerHTML =
            '<div class="tidak-ditemukan">' +
            'Import file Excel terlebih dahulu.' +
            '</div>';

        return;
    }

    searchTimer = setTimeout(function () {

        const hasil = [];

        // Maksimal 50 hasil yang ditampilkan
        for (let i = 0; i < dataProduk.length; i++) {

            const item = dataProduk[i];

            const kode =
                String(item.KODE || "").toLowerCase();

            const nama =
                String(item.NAMA || "").toLowerCase();

            if (
                kode.includes(kata) ||
                nama.includes(kata)
            ) {

                hasil.push(item);

                if (hasil.length >= 50) {
                    break;
                }

            }

        }

        if (hasil.length === 0) {

            hasilPencarianProduk.innerHTML =
                '<div class="tidak-ditemukan">' +
                '❌ Produk tidak ditemukan' +
                '</div>';

            return;
        }

        let html = "";

        hasil.forEach(function (item, index) {

            html +=
                '<div class="hasil-produk" data-index="' +
                index +
                '">' +

                '<span class="hasil-produk-kode">' +
                item.KODE +
                '</span> : ' +

                '<span class="hasil-produk-nama">' +
                item.NAMA +
                ' (' + item.STOK + ')' +
                '</span>' +

                '</div>';

        });

        hasilPencarianProduk.innerHTML = html;

        const hasilElements =
            hasilPencarianProduk.querySelectorAll(
                ".hasil-produk"
            );

        hasilElements.forEach(function (element, index) {

            element.addEventListener(
                "click",
                function () {

                    pilihProdukDariPencarian(
                        hasil[index]
                    );

                }
            );

        });

    }, 100);

});

let dataTersimpan = {};

let kulkasAktif = false;

let stokSistemSekarang = 0;

let namaSekarang = "";

let rakSekarang = "";

let statusImportTersimpan = "📂 Belum ada file dipilih";


// ================================
// MEMUAT DATA TERAKHIR
// ================================

try {

    const dataAplikasi =
        JSON.parse(localStorage.getItem("opnameTokoData"));

    if (dataAplikasi) {

        dataProduk = dataAplikasi.dataProduk || [];

        dataTersimpan = dataAplikasi.dataTersimpan || {};

        barcodeSekarang =
            dataAplikasi.barcodeSekarang || "";

        kulkasAktif =
            dataAplikasi.kulkasAktif || false;

        stokSistemSekarang =
            dataAplikasi.stokSistemSekarang || 0;

        namaSekarang =
            dataAplikasi.namaSekarang || "";

        rakSekarang =
            dataAplikasi.rakSekarang || "";

        statusImportTersimpan =
            dataAplikasi.statusImportTersimpan ||
            "📂 Belum ada file dipilih";

    }

} catch (e) {

    console.log("Data tersimpan tidak dapat dibaca.");

}

// ================================
// MEMUAT DATA HARGA MASTER PRODUK
// Hanya barcode dan Harga 1 yang disimpan agar data tetap ringan.
// ================================

try {
    const dataMasterTersimpan = JSON.parse(
        localStorage.getItem(MASTER_STORAGE_KEY) || "null"
    );

    if (
        dataMasterTersimpan &&
        dataMasterTersimpan.versi === 2 &&
        dataMasterTersimpan.hargaByKode &&
        typeof dataMasterTersimpan.hargaByKode === "object"
    ) {
        dataHargaMaster = Object.keys(dataMasterTersimpan.hargaByKode).length
            ? dataMasterTersimpan.hargaByKode
            : (dataMasterTersimpan.hargaByNama || {});
        jumlahMasterProduk = Number(
            dataMasterTersimpan.jumlahProduk ||
            Object.keys(dataHargaMaster).length
        );
        statusMasterImportTersimpan =
            dataMasterTersimpan.statusImport ||
            "✅ " + jumlahMasterProduk.toLocaleString("id-ID") +
            " produk berhasil dimuat";
    } else if (dataMasterTersimpan) {
        statusMasterImportTersimpan =
            "⚠️ Data Master lama. Silakan upload ulang file Master Produk.";
    }
} catch (error) {
    console.warn("Data master produk tidak dapat dibaca:", error);
}

// ================================
// SIMPAN KONDISI APLIKASI
// ================================

function simpanKondisiAplikasi() {

    const kondisi = {

        dataProduk: dataProduk,

        dataTersimpan: dataTersimpan,

        barcodeSekarang: barcodeSekarang,

        kulkasAktif: kulkasAktif,

        stokSistemSekarang: stokSistemSekarang,

        namaSekarang: namaSekarang,

        rakSekarang: rakSekarang,

        statusImportTersimpan: statusImportTersimpan,

        stokKulkas:
            document.getElementById("stokKulkas").value,

        stokFisik:
            document.getElementById("stokFisik").value

    };

    localStorage.setItem(
        "opnameTokoData",
        JSON.stringify(kondisi)
    );

}

function tampilkanStatusFile(elemen, status) {
    if (!elemen) return;

    const teksStatus = String(status || "").replace(/<br\s*\/?\s*>/gi, "\n");
    elemen.textContent = teksStatus;
    elemen.classList.toggle("is-error", teksStatus.trim().startsWith("❌"));
}

function perbaruiRingkasanUpload() {
    const jumlahFileSiap =
        (dataProduk.length > 0 ? 1 : 0) +
        (Object.keys(dataHargaMaster).length > 0 ? 1 : 0);

    document.getElementById("uploadStatus").textContent =
        "📂 Upload File Excel (" + jumlahFileSiap + "/2 file siap)" +
        (jumlahFileSiap === 2 ? " ✅" : "");
}

function normalisasiHeaderExcel(value) {
    return String(value ?? "")
        .normalize("NFKC")
        .replace(/[\u200B-\u200D\uFEFF]/g, "")
        .trim()
        .toLocaleUpperCase("id-ID")
        .replace(/[^A-Z0-9]/g, "");
}

function normalisasiKodeMaster(value) {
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

function normalisasiNamaMaster(value) {
    return String(value ?? "")
        .normalize("NFKD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLocaleLowerCase("id-ID")
        .replace(/[^a-z0-9]+/g, " ")
        .trim()
        .replace(/\s+/g, " ");
}

function normalisasiKodeNumerikMaster(value) {
    const kode = normalisasiKodeMaster(value);
    return /^\d+$/.test(kode)
        ? kode.replace(/^0+(?=\d)/, "")
        : "";
}

function simpanHargaMasterUnik(target, bentrok, kode, harga) {
    if (!kode || bentrok.has(kode)) return;

    if (!Object.prototype.hasOwnProperty.call(target, kode)) {
        target[kode] = harga;
        return;
    }

    if (Number(target[kode]) !== Number(harga)) {
        delete target[kode];
        bentrok.add(kode);
    }
}

function konversiHargaMaster(value) {
    if (typeof value === "number") {
        return Number.isFinite(value) ? value : null;
    }

    let teks = String(value ?? "")
        .replace(/rp/gi, "")
        .replace(/[\s\u00A0]/g, "")
        .replace(/[^0-9,.-]/g, "");

    if (!teks || !/\d/.test(teks)) return null;

    const posisiKoma = teks.lastIndexOf(",");
    const posisiTitik = teks.lastIndexOf(".");

    if (posisiKoma >= 0 && posisiTitik >= 0) {
        if (posisiKoma > posisiTitik) {
            teks = teks.replace(/\./g, "").replace(",", ".");
        } else {
            teks = teks.replace(/,/g, "");
        }
    } else if (posisiKoma >= 0 || posisiTitik >= 0) {
        const pemisah = posisiKoma >= 0 ? "," : ".";
        const bagian = teks.split(pemisah);
        const angkaAkhir = bagian[bagian.length - 1];
        const pemisahRibuan = angkaAkhir.length === 3 &&
            bagian[0].replace(/^-/, "").length <= 3;

        if (pemisahRibuan) {
            teks = teks.replace(new RegExp("\\" + pemisah, "g"), "");
        } else if (pemisah === ",") {
            teks = teks.replace(",", ".");
        }
    }

    const harga = Number(teks);
    return Number.isFinite(harga) ? harga : null;
}

input.addEventListener("change", function (e) {

    const file = e.target.files[0];

    if (!file) return;

    tampilkanStatusFile(
        document.getElementById("statusImport"),
        "📂 Memuat file : " + file.name
    );

    const reader = new FileReader();

    reader.onload = function (evt) {
        try {
            const data = new Uint8Array(evt.target.result);
            const workbook = XLSX.read(data, { type: "array" });
            const sheet = workbook.SheetNames[0];
            const worksheet = workbook.Sheets[sheet];
            const hasilImport = XLSX.utils.sheet_to_json(worksheet);

            if (!hasilImport.length) {
                throw new Error("File tidak berisi data produk.");
            }

            const dataProdukSebelumnya = dataProduk;
            const statusImportSebelumnya = statusImportTersimpan;
            dataProduk = hasilImport;
            statusImportTersimpan =
                "📂 " + file.name + "\n✅ Produk berhasil dimuat : " +
                dataProduk.length.toLocaleString("id-ID");

            tampilkanStatusFile(
                document.getElementById("statusImport"),
                statusImportTersimpan
            );

            try {
                simpanKondisiAplikasi();
            } catch (error) {
                dataProduk = dataProdukSebelumnya;
                statusImportTersimpan = statusImportSebelumnya;
                throw new Error(
                    "Penyimpanan browser penuh. Data stok sebelumnya tetap digunakan."
                );
            }

            perbaruiRingkasanUpload();

            alert(
                "✅ Produk berhasil dimuat : " +
                dataProduk.length.toLocaleString("id-ID")
            );
            console.log("Kolom file stok toko:", Object.keys(dataProduk[0]));
        } catch (error) {
            console.error("File stok toko gagal dibaca:", error);
            tampilkanStatusFile(
                document.getElementById("statusImport"),
                "❌ " + error.message
            );
            alert("❌ File stok toko gagal dimuat. " + error.message);
        }
    };

    reader.onerror = function () {
        tampilkanStatusFile(
            document.getElementById("statusImport"),
            "❌ File gagal dibaca. Silakan coba lagi."
        );
        alert("❌ File stok toko gagal dibaca.");
    };

    reader.readAsArrayBuffer(file);

});

// ================================
// UPLOAD FILE MASTER PRODUK
// Ambil barcode dan kolom Hrg 1 saja.
// ================================

inputMasterProduk.addEventListener("change", function (e) {
    const file = e.target.files[0];
    if (!file) return;

    tampilkanStatusFile(
        document.getElementById("statusImportMaster"),
        "📂 Memuat file : " + file.name
    );

    const reader = new FileReader();

    reader.onload = function (evt) {
        try {
            const data = new Uint8Array(evt.target.result);
            const workbook = XLSX.read(data, { type: "array" });
            const sheet = workbook.SheetNames[0];
            const worksheet = workbook.Sheets[sheet];
            const barisMaster = XLSX.utils.sheet_to_json(worksheet, {
                defval: ""
            });

            if (!barisMaster.length) {
                throw new Error("File master produk tidak berisi data.");
            }

            const kolom = Object.keys(barisMaster[0]);
            const aliasKode = new Set([
                "KODE", "KODEPRODUK", "KODEBARANG", "KODEBARCODE",
                "KODEITEM", "KODEBRG", "BARCODE", "BARCODEPRODUK",
                "NOBARCODE", "EAN", "EAN8", "EAN13", "UPC", "PLU",
                "SKU", "ITEMCODE", "ITEMID", "PRODUCTCODE", "PRODUCTID",
                "IDPRODUK", "IDBARANG"
            ]);
            const aliasNama = new Set([
                "NAMA", "NAMABARANG", "NAMAPRODUK", "NAMAITEM",
                "ITEMNAME", "PRODUCTNAME", "DESKRIPSI"
            ]);

            const kolomKode = kolom.filter(function (nama) {
                return aliasKode.has(normalisasiHeaderExcel(nama));
            });
            const kolomNama = kolom.find(function (nama) {
                return aliasNama.has(normalisasiHeaderExcel(nama));
            });
            const kolomHarga1 = kolom.find(function (nama) {
                return ["HRG1", "HARGA1", "HARGAJUAL1", "PRICE1"].includes(
                    normalisasiHeaderExcel(nama)
                );
            });

            if (!kolomHarga1) {
                throw new Error("Kolom Hrg 1 tidak ditemukan.");
            }

            if (!kolomKode.length && !kolomNama) {
                throw new Error(
                    "Kolom kode/barcode dan nama produk tidak ditemukan."
                );
            }

            const hargaByKode = Object.create(null);
            const hargaByKodeNumerik = Object.create(null);
            const hargaByNama = Object.create(null);
            const kodeBentrok = new Set();
            const kodeNumerikBentrok = new Set();
            const namaBentrok = new Set();
            const produkUnik = new Set();

            barisMaster.forEach(function (item) {
                const harga = konversiHargaMaster(item[kolomHarga1]);
                if (harga === null) return;

                const daftarKode = Array.from(new Set(
                    kolomKode
                        .map(function (namaKolom) {
                            return normalisasiKodeMaster(item[namaKolom]);
                        })
                        .filter(Boolean)
                ));
                const namaProduk = kolomNama
                    ? normalisasiNamaMaster(item[kolomNama])
                    : "";

                if (!daftarKode.length && !namaProduk) return;

                const identitas = daftarKode[0] || "nama:" + namaProduk;
                produkUnik.add(identitas);

                daftarKode.forEach(function (kode) {
                    simpanHargaMasterUnik(
                        hargaByKode,
                        kodeBentrok,
                        kode,
                        harga
                    );

                    const kodeNumerik = normalisasiKodeNumerikMaster(kode);
                    if (kodeNumerik && kodeNumerik !== kode) {
                        simpanHargaMasterUnik(
                            hargaByKodeNumerik,
                            kodeNumerikBentrok,
                            kodeNumerik,
                            harga
                        );
                    }
                });

                if (namaProduk) {
                    simpanHargaMasterUnik(
                        hargaByNama,
                        namaBentrok,
                        namaProduk,
                        harga
                    );
                }
            });

            const jumlahProduk = produkUnik.size;
            if (
                !jumlahProduk ||
                (!Object.keys(hargaByKode).length &&
                    !Object.keys(hargaByNama).length)
            ) {
                throw new Error(
                    "Tidak ada kode/barcode dengan nilai Hrg 1 yang valid."
                );
            }

            const statusBaru =
                "📂 " + file.name + "\n✅ Produk berhasil dimuat : " +
                jumlahProduk.toLocaleString("id-ID");
            const dataMasterBaru = {
                versi: 2,
                hargaByKode: hargaByKode,
                hargaByKodeNumerik: hargaByKodeNumerik,
                hargaByNama: hargaByNama,
                jumlahProduk: jumlahProduk,
                statusImport: statusBaru
            };

            // Simpan data indeks ringkas; file Excel mentah tidak disimpan.
            localStorage.setItem(
                MASTER_STORAGE_KEY,
                JSON.stringify(dataMasterBaru)
            );

            dataHargaMaster = Object.keys(hargaByKode).length
                ? hargaByKode
                : hargaByNama;
            jumlahMasterProduk = jumlahProduk;
            statusMasterImportTersimpan = statusBaru;

            tampilkanStatusFile(
                document.getElementById("statusImportMaster"),
                statusMasterImportTersimpan
            );
            perbaruiRingkasanUpload();

            alert(
                "✅ Produk berhasil dimuat : " +
                jumlahProduk.toLocaleString("id-ID")
            );
            console.log("Kolom kode Master Produk:", kolomKode);
            console.log("Kolom nama Master Produk:", kolomNama);
            console.log("Kolom harga Master Produk:", kolomHarga1);
            console.log("Jumlah kode cocok tersimpan:",
                Object.keys(hargaByKode).length);
        } catch (error) {
            console.error("File master produk gagal diproses:", error);
            tampilkanStatusFile(
                document.getElementById("statusImportMaster"),
                "❌ " + error.message
            );
            alert("❌ Master produk gagal dimuat. " + error.message);
        }
    };

    reader.onerror = function () {
        tampilkanStatusFile(
            document.getElementById("statusImportMaster"),
            "❌ File gagal dibaca. Silakan coba lagi."
        );
        alert("❌ File master produk gagal dibaca.");
    };

    reader.readAsArrayBuffer(file);
});

const btnScan = document.querySelector(".scan-button");

let scannerAktif = false;
let html5QrCode;
let torchNyala = false;

// ================================
// PILIH PRODUK DARI PENCARIAN
// ================================

function pilihProdukDariPencarian(hasil) {

const dataLama = dataTersimpan[String(hasil.KODE).trim()];

if (dataLama) {

    kulkasAktif = dataLama.kulkasAktif || false;

    document.getElementById("stokKulkas").value =
        dataLama.kulkas ?? "";

    document.getElementById("stokFisik").value =
        dataLama.fisik ?? "";
  
    } else {

        document.getElementById("stokKulkas").value = "";

        document.getElementById("stokFisik").value = "";

    }

    aturTampilanKulkas();

    hitungTotalFisik();

    barcodeSekarang = hasil.KODE;

    stokSistemSekarang = Number(hasil.STOK);

    namaSekarang = hasil.NAMA;

    rakSekarang = hasil.RAK;

    simpanKondisiAplikasi();

    document.getElementById("kodeProduk").innerHTML =
        hasil.KODE;

    document.getElementById("namaProduk").innerHTML =
        hasil.NAMA;

    document.getElementById("rakProduk").innerHTML =
        hasil.RAK;

    document.getElementById("stokProduk").innerHTML =
        hasil.STOK;

  // AUTO SALIN SETELAH PILIH PRODUK DARI PENCARIAN
if (autoSalinAktif) {

    setTimeout(function () {

        document.getElementById("copyKode").click();

    }, 500);

}

    // Kosongkan hasil pencarian
    inputCariProduk.value = "";

    hasilPencarianProduk.innerHTML = "";
}


// ================================
// TOGGLE AUTO SALIN
// ================================

document.getElementById("toggleAutoSalin").addEventListener(
    "change",
    function () {

        autoSalinAktif = this.checked;

        const switchBg =
            document.getElementById("autoSalinSwitch");

        const knob =
            document.getElementById("autoSalinKnob");

        if (autoSalinAktif) {

            switchBg.style.background = "#2196F3";
            knob.style.left = "25px";

        } else {

            switchBg.style.background = "#bdbdbd";
            knob.style.left = "3px";

        }

    }
);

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
    } catch (e) {
        console.log("Beep tidak tersedia:", e);
    }
}
const scannerArea = document.getElementById("scannerArea");
const btnTorch = document.getElementById("btnTorch");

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
        // Tunggu proses membuka kamera selesai agar stream tidak tertinggal aktif.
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
            // Reader bisa saja belum selesai dibuat ketika kamera ditutup.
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

    const hasil = dataProduk.find(function(item) {
        return String(item.KODE).trim() === String(barcode).trim();
    });

    if (!hasil) {
        document.getElementById("kodeProduk").innerHTML = "-";
        document.getElementById("namaProduk").innerHTML = "Belum ada produk";
        document.getElementById("rakProduk").innerHTML = "-";
        document.getElementById("stokProduk").innerHTML = "-";

        document.getElementById("stokKulkas").value = "";
        document.getElementById("stokFisik").value = "";
        document.getElementById("totalFisik").innerText = "0";

        barcodeSekarang = "";
        stokSistemSekarang = 0;
        namaSekarang = "";
        rakSekarang = "";

        document.getElementById("stokKulkas").disabled = true;

        alert("❌ Produk tidak ditemukan");
        return;
    }

    const dataLama = dataTersimpan[String(hasil.KODE).trim()];

    if (dataLama) {
        kulkasAktif = dataLama.kulkasAktif || false;

        document.getElementById("stokKulkas").value =
            dataLama.kulkas ?? "";

        document.getElementById("stokFisik").value =
            dataLama.fisik ?? "";
    } else {
        kulkasAktif = false;

        document.getElementById("stokKulkas").value = "";
        document.getElementById("stokFisik").value = "";
    }

    aturTampilanKulkas();
    hitungTotalFisik();

    barcodeSekarang = hasil.KODE;
    stokSistemSekarang = Number(hasil.STOK);
    namaSekarang = hasil.NAMA;
    rakSekarang = hasil.RAK;

    simpanKondisiAplikasi();

    document.getElementById("kodeProduk").innerHTML = hasil.KODE;
    document.getElementById("namaProduk").innerHTML = hasil.NAMA;
    document.getElementById("rakProduk").innerHTML = hasil.RAK;
    document.getElementById("stokProduk").innerHTML = hasil.STOK;

    // AUTO SALIN SETELAH SCAN
    if (autoSalinAktif) {
        setTimeout(function() {
            document.getElementById("copyKode").click();
        }, 200);
    }
}

async function mulaiScanner() {
    if (dataProduk.length === 0) {
        alert("Import file Excel terlebih dahulu ‼️");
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
        function() {}
    );

    try {
        await scannerStartPromise;
    } catch (error) {
        const overlayMasihTerbuka = !scannerArea.hidden;
        await tutupScanner();

        if (overlayMasihTerbuka) {
            console.error("Gagal membuka kamera:", error);
            alert("Kamera tidak dapat dibuka. Periksa izin kamera pada browser.");
        }
    }
}

btnScan.addEventListener("click", mulaiScanner);

// Ketukan pada area gelap di luar panel akan langsung menutup kamera.
scannerArea.addEventListener("click", function(event) {
    if (event.target === scannerArea) {
        tutupScanner();
    }
});

document.addEventListener("keydown", function(event) {
    if (event.key === "Escape" && !scannerArea.hidden) {
        tutupScanner();
    }
});

btnTorch.addEventListener("click", async function() {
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
        alert("HP atau browser tidak mendukung senter.");
    }
});
document.getElementById("btnSimpan").addEventListener(
    "click",
    function () {

        if (barcodeSekarang == "") {

            alert("Scan produk terlebih dahulu ‼️");

            return;

        }

      const inputStokKulkas =
        document.getElementById("stokKulkas");

      const inputStokFisik =
        document.getElementById("stokFisik");

if (
    inputStokKulkas.value.trim() === "" &&
    inputStokFisik.value.trim() === ""
) {
    alert("Isi stok kulkas atau stok fisik terlebih dahulu ‼️");
    return;
}

        const kulkas = kulkasAktif
            ? Number(document.getElementById("stokKulkas").value) || 0
            : 0;

        const fisik =
            Number(document.getElementById("stokFisik").value) || 0;

        const total = kulkas + fisik;

      delete dataTersimpan[barcodeSekarang];

        dataTersimpan[barcodeSekarang] = {

            barcode: barcodeSekarang,

            nama: namaSekarang,

            rak: rakSekarang,

            sistem: stokSistemSekarang,

            kulkas: kulkas,

            fisik: fisik,

            total: total,

            kulkasAktif: kulkasAktif

        };

        tampilkanDataTersimpan();

        simpanKondisiAplikasi();

        notif("✅ Data berhasil disimpan");


// KEMBALIKAN KE KONDISI AWAL
barcodeSekarang = "";
stokSistemSekarang = 0;
namaSekarang = "";
rakSekarang = "";

document.getElementById("kodeProduk").innerHTML = "-";
document.getElementById("namaProduk").innerHTML = "Belum ada produk";
document.getElementById("rakProduk").innerHTML = "-";
document.getElementById("stokProduk").innerHTML = "-";

document.getElementById("stokKulkas").value = "";
document.getElementById("stokFisik").value = "";
document.getElementById("totalFisik").innerText = "0";

kulkasAktif = false;

const toggleKulkas =
    document.getElementById("toggleKulkas");

toggleKulkas.checked = false;

aturTampilanKulkas();

      
    }
);


document.getElementById("copyKode").addEventListener("click", async function () {

    const kodeElement = document.getElementById("kodeProduk");
    const barisKode = document.getElementById("barisKode");
    const kode = kodeElement.innerText;
    const produkElement = document.getElementById("namaProduk");

    if (kode == "-") {

        alert("❌ Belum ada kode");

        return;
    }

    await navigator.clipboard.writeText(kode);

    // EFEK BERKEDIP MERAH 2x
  
    barisKode.classList.remove("kode-tersalin");
    produkElement.classList.remove("kode-tersalin");

    // Memaksa animasi bisa berjalan lagi setiap kali tombol ditekan
    void barisKode.offsetWidth;
    void produkElement.offsetWidth;

    barisKode.classList.add("kode-tersalin");
    produkElement.classList.add("kode-tersalin");

});

function hitungTotalFisik() {

    const kulkas = kulkasAktif
        ? Number(document.getElementById("stokKulkas").value) || 0
        : 0;

    const fisik =
        Number(document.getElementById("stokFisik").value) || 0;

    const total = kulkas + fisik;

    document.getElementById("totalFisik").innerText = total;
}


document.getElementById("stokKulkas").addEventListener(
    "input",
    function () {

        hitungTotalFisik();

        simpanKondisiAplikasi();

    }
);

document.getElementById("stokFisik").addEventListener(
    "input",
    function () {

        hitungTotalFisik();

        simpanKondisiAplikasi();

    }
);

function aturTampilanKulkas() {

    const area = document.getElementById("stokKulkasArea");
    const switchBg = document.getElementById("kulkasSwitch");
    const knob = document.getElementById("kulkasKnob");

    if (kulkasAktif) {

        area.style.display = "block";

        switchBg.style.background = "#2196F3";

        knob.style.left = "25px";

        document.getElementById("stokKulkas").disabled = false;

    } else {

        area.style.display = "none";

        switchBg.style.background = "#bdbdbd";

        knob.style.left = "3px";

        document.getElementById("stokKulkas").disabled = true;

    }

    hitungTotalFisik();
}

document.getElementById("toggleKulkas").addEventListener(
    "change",
    function () {

        kulkasAktif = this.checked;

        simpanKondisiAplikasi();

        aturTampilanKulkas();

    }
);

aturTampilanKulkas();

function tampilkanDataTersimpan() {

    const container =
        document.getElementById("dataTersimpan");

    container.innerHTML = "";

    Object.values(dataTersimpan).reverse().forEach(function (data) {

        const item = document.createElement("div");

        const selisih = data.total - data.sistem;

item.style.cssText = `
    background:${selisih === 0 ? "#f5f5f5" : "#ffe5e5"};
    border-radius:10px;
    padding:15px;
    margin-bottom:10px;
`;

        item.innerHTML = `

            <div style="
            font-weight:bold;
            font-size:18px;">
                ${data.barcode}
            </div>

            <div style="margin-top:5px;">
                ${data.nama}
            </div>

            <div style="margin-top:5px;">
                Rak : ${data.rak}
            </div>

                  ${data.kulkasAktif ? `
            <div style="margin-top:5px;">
                Kulkas : ${data.kulkas}
            </div>
                      ` : ""}

            <div>
                Fisik : ${data.fisik}
            </div>

            <div style="
            font-weight:bold;
            margin-top:5px;">
                Total : ${data.total}
            </div>

            <div>
                Stok Sistem : ${data.sistem}
            </div>
            
<div style="
font-weight:bold;
margin-top:5px;
color:${selisih === 0 ? "#333" : "#d32f2f"};">

    Selisih : ${selisih > 0 ? "+" : ""}${selisih}

</div>
        `;

        container.appendChild(item);

    });
}


// ================================
// KEMBALIKAN TAMPILAN TERAKHIR
// ================================

function pulihkanTampilanTerakhir() {

    if (dataProduk.length > 0 && barcodeSekarang !== "") {

        const hasil = dataProduk.find(function(item) {

            return String(item.KODE).trim() ===
                   String(barcodeSekarang).trim();

        });

        if (hasil) {

            document.getElementById("namaProduk").innerHTML =
                hasil.NAMA;

            document.getElementById("rakProduk").innerHTML =
                hasil.RAK;

            document.getElementById("stokProduk").innerHTML =
                hasil.STOK;

            document.getElementById("kodeProduk").innerHTML =
                hasil.KODE;

        }

    }

    const dataAplikasi =
        JSON.parse(
            localStorage.getItem("opnameTokoData")
        );

    if (dataAplikasi) {
        tampilkanStatusFile(
            document.getElementById("statusImport"),
            dataAplikasi.statusImportTersimpan || "📂 Belum ada file dipilih"
        );

        document.getElementById("stokKulkas").value =
            dataAplikasi.stokKulkas || "";

        document.getElementById("stokFisik").value =
            dataAplikasi.stokFisik || "";

    }

    tampilkanStatusFile(
        document.getElementById("statusImportMaster"),
        statusMasterImportTersimpan
    );
    perbaruiRingkasanUpload();

    const toggle =
        document.getElementById("toggleKulkas");

    if (toggle) {

        toggle.checked = kulkasAktif;

        aturTampilanKulkas();

    }

    hitungTotalFisik();

    tampilkanDataTersimpan();

}

pulihkanTampilanTerakhir();



// ================================
// TOMBOL RESET TOTAL
// ================================

document.getElementById("btnReset").addEventListener(
    "click",
    async function () {

        const yakin = await konfirmasi(
    "Reset aplikasi?",
    "Semua data opname serta file Stok Toko dan Master Produk akan dihapus."
);

if (!yakin) {
    return;
}

        localStorage.removeItem("opnameTokoData");
        localStorage.removeItem(MASTER_STORAGE_KEY);
        localStorage.removeItem("opnameGlobalPageState:index.html");
        localStorage.setItem("opnameGlobalLastPage", "index.html");

        dataProduk = [];
        dataHargaMaster = {};
        jumlahMasterProduk = 0;
        dataTersimpan = {};

        barcodeSekarang = "";
        stokSistemSekarang = 0;
        namaSekarang = "";
        rakSekarang = "";
        kulkasAktif = false;

        document.getElementById("kodeProduk").innerHTML = "-";

        document.getElementById("namaProduk").innerHTML =
            "Belum ada produk";

        document.getElementById("rakProduk").innerHTML = "-";

        document.getElementById("stokProduk").innerHTML = "-";

        document.getElementById("stokKulkas").value = "";

        document.getElementById("stokFisik").value = "";

        document.getElementById("totalFisik").innerText = "0";

        const toggle =
            document.getElementById("toggleKulkas");

        if (toggle) {
            toggle.checked = false;
        }

        document.getElementById("dataTersimpan").innerHTML = "";

        statusImportTersimpan =
            "📂 Belum ada file dipilih";
        statusMasterImportTersimpan = "📂 Belum ada file dipilih";

        tampilkanStatusFile(
            document.getElementById("statusImport"),
            statusImportTersimpan
        );
        tampilkanStatusFile(
            document.getElementById("statusImportMaster"),
            statusMasterImportTersimpan
        );
        perbaruiRingkasanUpload();

        document.getElementById("excelFile").value = "";
        document.getElementById("masterProdukFile").value = "";

        alert("✅ Aplikasi berhasil direset");

    }
);


// ================================
// SIDEBAR MENU
// ================================

const btnMenu =
    document.getElementById("btnMenu");

const sidebarMenu =
    document.getElementById("sidebarMenu");

const sidebarOverlay =
    document.getElementById("sidebarOverlay");

const closeSidebar =
    document.getElementById("closeSidebar");


function bukaSidebar() {

    sidebarMenu.classList.add("show");

    sidebarOverlay.classList.add("show");

}


function tutupSidebar() {

    sidebarMenu.classList.remove("show");

    sidebarOverlay.classList.remove("show");

}


btnMenu.addEventListener(
    "click",
    bukaSidebar
);


closeSidebar.addEventListener(
    "click",
    tutupSidebar
);


sidebarOverlay.addEventListener(
    "click",
    tutupSidebar
);

document.getElementById("menuCroscheck").addEventListener(
    "click",
    function () {
        window.location.href = "croscheck.html";
    }
);


document.getElementById("menuModeKalkulasi").addEventListener(
    "click",
    function () {
        window.location.href = "mode-kalkulasi.html";
    }
);


// ================================
// DROPDOWN UPLOAD EXCEL
// ================================

const toggleUploadExcel =
    document.getElementById("toggleUploadExcel");

const uploadExcelArea =
    document.getElementById("uploadExcelArea");

const uploadArrow =
    document.getElementById("uploadArrow");

// Pulihkan posisi dropdown dari penyimpanan yang bertahan antar-pemulihan halaman.
const KUNCI_UPLOAD_DROPDOWN = "opnameUploadDropdownTertutup";

function aturDropdownUpload(tertutup) {
    uploadExcelArea.classList.toggle("hidden", tertutup);
    uploadArrow.textContent = tertutup ? "▼" : "▲";
}

let posisiUploadTersimpan = null;

try {
    posisiUploadTersimpan = localStorage.getItem(KUNCI_UPLOAD_DROPDOWN);
} catch (error) {
    posisiUploadTersimpan = null;
}

aturDropdownUpload(
    posisiUploadTersimpan === null
        ? uploadExcelArea.classList.contains("hidden")
        : posisiUploadTersimpan === "true"
);

// Simpan posisi terakhir saat pengguna membuka atau menutup dropdown.
toggleUploadExcel.addEventListener("click", function () {
    const tertutup = uploadExcelArea.classList.toggle("hidden");
    uploadArrow.textContent = tertutup ? "▼" : "▲";

    try {
        localStorage.setItem(KUNCI_UPLOAD_DROPDOWN, String(tertutup));
    } catch (error) {
        // Dropdown tetap berfungsi jika penyimpanan tidak tersedia.
    }
});
