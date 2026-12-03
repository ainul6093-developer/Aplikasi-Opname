/* =========================================================
   GLOBAL APP CONTROLLER
   Fokus/input, pemulihan halaman, dan pemulihan tampilan.
   Script ini aman dimuat di semua halaman aplikasi.
========================================================= */

(function () {
    "use strict";

    const LAST_PAGE_KEY = "opnameGlobalLastPage";
    const PAGE_STATE_PREFIX = "opnameGlobalPageState:";
    const VALID_PAGES = new Set([
        "index.html",
        "croscheck.html",
        "mode-kalkulasi.html"
    ]);

    const TEXT_FIELD_SELECTOR = [
        [
            "input:not([type='checkbox'])",
            ":not([type='radio'])",
            ":not([type='button'])",
            ":not([type='submit'])",
            ":not([type='reset'])",
            ":not([type='file'])",
            ":not([type='hidden'])",
            ":not([type='range'])",
            ":not([type='color'])"
        ].join(""),
        "textarea"
    ].join(", ");

    const CARET_HIDDEN_CLASS = "global-input-caret-hidden";
    const selectionTimers = new WeakMap();
    let saveStateTimer = null;

    function getCurrentPage() {
        const pathname = window.location.pathname;
        const filename = pathname.split("/").filter(Boolean).pop() || "index.html";

        return VALID_PAGES.has(filename) ? filename : "index.html";
    }

    function getNavigationType() {
        const entry = performance.getEntriesByType("navigation")[0];
        return entry ? entry.type : "navigate";
    }

    function readLastPage() {
        try {
            const savedPage = localStorage.getItem(LAST_PAGE_KEY);
            return VALID_PAGES.has(savedPage) ? savedPage : "index.html";
        } catch (error) {
            return "index.html";
        }
    }

    function writeLastPage(page) {
        if (!VALID_PAGES.has(page)) return;

        try {
            localStorage.setItem(LAST_PAGE_KEY, page);
        } catch (error) {
            // Navigasi tetap berjalan meskipun storage tidak tersedia.
        }
    }

    const currentPage = getCurrentPage();
    const savedPage = readLastPage();
    const navigationType = getNavigationType();

    // Jika shortcut membuka index lagi, kembalikan halaman terakhir yang dipakai.
    // Navigasi Back/Forward tetap mengikuti riwayat browser.
    if (
        currentPage === "index.html" &&
        savedPage !== "index.html" &&
        navigationType !== "back_forward" &&
        navigationType !== "reload"
    ) {
        const target = new URL(savedPage, window.location.href);
        window.location.replace(target.href);
        return;
    }

    writeLastPage(currentPage);

    function normalisasiInputAngka(field) {
        if (
            !(field instanceof HTMLInputElement) ||
            field.type !== "number"
        ) {
            return;
        }

        // Input teks + keypad numerik memungkinkan seleksi otomatis di HP.
        field.type = "text";
        field.inputMode = "numeric";
        field.dataset.globalNumericInput = "true";
    }

    function isTextField(element) {
        if (!(element instanceof HTMLElement)) return false;

        normalisasiInputAngka(element);

        if (!element.matches(TEXT_FIELD_SELECTOR)) return false;
        if (element.disabled || element.readOnly) return false;

        return true;
    }

    function cancelSelectionTimer(field) {
        const timer = selectionTimers.get(field);
        if (timer) {
            clearTimeout(timer);
            selectionTimers.delete(field);
        }
    }

    function selectAllText(field) {
        if (!field || !field.isConnected) return;

        try {
            if (typeof field.select === "function") {
                field.select();
                return;
            }

            if (typeof field.setSelectionRange === "function") {
                field.setSelectionRange(0, String(field.value || "").length);
            }
        } catch (error) {
            // Beberapa tipe input, terutama number, membatasi API seleksi teks.
        }
    }

    // Ketukan pertama memfokuskan kolom, memilih seluruh isi, dan menyembunyikan caret.
    document.addEventListener("focusin", function (event) {
        const field = event.target;
        if (!isTextField(field)) return;

        cancelSelectionTimer(field);
        field.classList.add(CARET_HIDDEN_CLASS);

        requestAnimationFrame(function () {
            if (document.activeElement === field) {
                selectAllText(field);
            }
        });
    }, true);

    // Ketukan berikutnya pada kolom yang sudah aktif menampilkan caret normal.
    document.addEventListener("pointerdown", function (event) {
        const field = event.target.closest
            ? event.target.closest(TEXT_FIELD_SELECTOR)
            : null;

        if (!isTextField(field)) return;

        if (document.activeElement === field) {
            cancelSelectionTimer(field);
            field.classList.remove(CARET_HIDDEN_CLASS);
        }
    }, true);

    // Setelah berhenti mengetik selama 3 detik, pilih seluruh teks otomatis.
    document.addEventListener("input", function (event) {
        const field = event.target;
        if (!isTextField(field)) return;

        field.classList.remove(CARET_HIDDEN_CLASS);
        cancelSelectionTimer(field);

        const timer = setTimeout(function () {
            if (
                document.activeElement !== field ||
                !String(field.value || "").length
            ) {
                return;
            }

            selectAllText(field);
            field.classList.add(CARET_HIDDEN_CLASS);
        }, 3000);

        selectionTimers.set(field, timer);
    }, true);

    document.addEventListener("focusout", function (event) {
        const field = event.target;
        if (!isTextField(field)) return;

        cancelSelectionTimer(field);
        field.classList.remove(CARET_HIDDEN_CLASS);
    }, true);

    // Catat tujuan sebelum handler navigasi halaman menjalankan location.href.
    document.addEventListener("click", function (event) {
        const target = event.target;
        if (!(target instanceof Element)) return;

        if (target.closest("#menuCroscheck")) {
            writeLastPage("croscheck.html");
            return;
        }

        if (target.closest("#menuModeKalkulasi")) {
            writeLastPage("mode-kalkulasi.html");
            return;
        }

        if (target.closest("#btnBack")) {
            writeLastPage("index.html");
        }
    }, true);

    function getPageStateKey() {
        return PAGE_STATE_PREFIX + currentPage;
    }

    function collectPageState() {
        const fields = {};

        document.querySelectorAll("input, textarea").forEach(function (field) {
            if (!field.id || field.dataset.globalPersist === "false") return;

            const type = String(field.type || "text").toLowerCase();
            const excludedTypes = [
                "checkbox", "radio", "button", "submit", "reset",
                "file", "hidden", "password", "image", "color", "range"
            ];

            if (excludedTypes.includes(type)) return;
            fields[field.id] = String(field.value ?? "");
        });

        const scrollContainers = {};
        document.querySelectorAll("[id]").forEach(function (element) {
            if (element.clientHeight <= 0 || element.scrollHeight <= element.clientHeight + 2) {
                return;
            }

            const overflowY = getComputedStyle(element).overflowY;
            if (overflowY !== "auto" && overflowY !== "scroll") return;

            scrollContainers[element.id] = element.scrollTop;
        });

        return {
            savedAt: Date.now(),
            scrollX: window.scrollX,
            scrollY: window.scrollY,
            fields: fields,
            scrollContainers: scrollContainers
        };
    }

    function savePageState() {
        try {
            localStorage.setItem(
                getPageStateKey(),
                JSON.stringify(collectPageState())
            );
        } catch (error) {
            // Simpanan tampilan bersifat tambahan; aplikasi tetap berjalan.
        }
    }

    function scheduleSavePageState() {
        clearTimeout(saveStateTimer);
        saveStateTimer = setTimeout(savePageState, 250);
    }

    function restorePageState() {
        let state = null;

        try {
            state = JSON.parse(localStorage.getItem(getPageStateKey()) || "null");
        } catch (error) {
            state = null;
        }

        if (!state || typeof state !== "object") return;

        Object.entries(state.fields || {}).forEach(function ([id, value]) {
            const field = document.getElementById(id);
            if (!field || !("value" in field) || field.type === "file") return;

            const nextValue = String(value ?? "");
            if (field.value === nextValue) return;

            field.value = nextValue;
            field.dispatchEvent(new Event("input", { bubbles: true }));
            field.dispatchEvent(new Event("change", { bubbles: true }));
        });

        setTimeout(function () {
            Object.entries(state.scrollContainers || {}).forEach(function ([id, top]) {
                const element = document.getElementById(id);
                if (element) element.scrollTop = Number(top) || 0;
            });

            window.scrollTo({
                left: Number(state.scrollX) || 0,
                top: Number(state.scrollY) || 0,
                behavior: "auto"
            });
        }, 250);
    }

    document.addEventListener("input", scheduleSavePageState, true);
    document.addEventListener("change", scheduleSavePageState, true);
    document.addEventListener("scroll", scheduleSavePageState, true);
    window.addEventListener("scroll", scheduleSavePageState, { passive: true });
    document.addEventListener("click", scheduleSavePageState, true);

    document.addEventListener("visibilitychange", function () {
        if (document.visibilityState === "hidden") {
            savePageState();
        }
    });

    window.addEventListener("pagehide", savePageState);

    window.addEventListener("pageshow", function (event) {
        if (event.persisted) {
            writeLastPage(getCurrentPage());
        }
    });

    function initializeGlobalPage() {
        // Normalisasi awal juga mencakup input angka yang sudah ada di halaman.
        document.querySelectorAll("input[type='number']").forEach(normalisasiInputAngka);
        restorePageState();
    }

    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", initializeGlobalPage, { once: true });
    } else {
        initializeGlobalPage();
    }
})();
