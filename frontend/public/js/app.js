// Cegah formulir POST terkirim dua kali. Tombol dikunci setelah data terkirim agar name/value tetap ikut.
document.addEventListener('submit', function (event) {
    var form = event.target;
    if (event.defaultPrevented || form.method !== 'post') return;
    if (form.dataset.sent) {
        event.preventDefault();
        return;
    }
    form.dataset.sent = '1';
});
// Kembali lewat tombol "back" peramban tidak boleh meninggalkan formulir terkunci
window.addEventListener('pageshow', function () {
    document.querySelectorAll('form[data-sent]').forEach(function (form) { delete form.dataset.sent; });
});

// Menu hamburger di layar kecil
(function () {
    var button = document.querySelector('.menu-toggle');
    var menu = document.getElementById('menu-utama');
    if (!button || !menu) return;
    function set(open) {
        var bar = document.querySelector('.topbar').getBoundingClientRect();
        menu.style.setProperty('--menu-top', Math.max(bar.bottom + 8, 8) + 'px');
        menu.classList.toggle('open', open);
        button.setAttribute('aria-expanded', String(open));
        button.setAttribute('aria-label', open ? 'Tutup menu' : 'Buka menu');
    }
    button.addEventListener('click', function () { set(!menu.classList.contains('open')); });
    document.addEventListener('keydown', function (event) {
        if (event.key === 'Escape' && menu.classList.contains('open')) { set(false); button.focus(); }
    });
    document.addEventListener('click', function (event) {
        if (menu.classList.contains('open') && !menu.contains(event.target) && !button.contains(event.target)) set(false);
    });
})();

// Pesan kesalahan tepat di bawah input (dari peramban maupun dari API)
(function () {
    function show(input, message) {
        var next = input.nextElementSibling;
        if (!next || !next.classList.contains('field-error')) {
            next = document.createElement('small');
            next.className = 'field-error';
            next.setAttribute('role', 'alert');
            input.insertAdjacentElement('afterend', next);
        }
        next.textContent = message;
        input.setAttribute('aria-invalid', 'true');
    }
    document.addEventListener('invalid', function (event) {
        var input = event.target;
        if (input.closest('table')) return; // di dalam tabel cukup gelembung bawaan peramban
        show(input, input.validity.valueMissing ? 'Kolom ini wajib diisi.' : input.validationMessage);
    }, true);
    document.addEventListener('input', function (event) {
        var input = event.target;
        if (input.getAttribute('aria-invalid') !== 'true') return;
        input.removeAttribute('aria-invalid');
        var next = input.nextElementSibling;
        if (next && next.classList.contains('field-error')) next.remove();
    });
    var source = document.getElementById('field-errors');
    if (!source) return;
    var errors = JSON.parse(source.dataset.errors);
    Object.keys(errors).forEach(function (name) {
        var input = document.querySelector('main [name="' + CSS.escape(name) + '"]:not([type="hidden"]), .auth-card [name="' + CSS.escape(name) + '"]:not([type="hidden"])');
        if (input) show(input, errors[name]);
    });
})();

// Isi bergulir di dalam kotaknya sendiri: fokuskan agar tombol panah dan spasi langsung bekerja
(function () {
    var scroll = document.querySelector('.scroll');
    if (!scroll) return;
    if (document.activeElement === document.body) scroll.focus({ preventScroll: true });
    // menu yang sedang aktif tetap terlihat di sidebar yang panjang
    var menu = document.querySelector('.sidebar');
    var active = menu && menu.querySelector('a.active');
    if (active && active.offsetTop + active.offsetHeight > menu.offsetTop + menu.clientHeight) {
        menu.scrollTop = active.offsetTop - menu.offsetTop - menu.clientHeight / 2;
    }
})();
