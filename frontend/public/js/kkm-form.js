// Pilihan Kegiatan dan Posisi pada form Pengajuan KKM mengikuti Jenis Kegiatan yang dipilih
document.addEventListener('DOMContentLoaded', function () {
    var form = document.querySelector('form[data-kkm-tree]');
    if (!form) return;
    var tree = JSON.parse(form.dataset.kkmTree);
    var type = document.getElementById('activity_type');
    var group = document.getElementById('activity_group');
    var position = document.getElementById('position');

    function fill(select, items) {
        var old = select.dataset.old;
        select.length = 0;
        select.add(new Option('Pilih', ''));
        items.forEach(function (item) { select.add(new Option(item, item, false, item === old)); });
    }
    function fillGroups() { fill(group, Object.keys(tree[type.value] || {})); fillPositions(); }
    function fillPositions() { fill(position, (tree[type.value] || {})[group.value] || []); }

    fill(type, Object.keys(tree));
    fillGroups();
    type.addEventListener('change', fillGroups);
    group.addEventListener('change', fillPositions);
});
