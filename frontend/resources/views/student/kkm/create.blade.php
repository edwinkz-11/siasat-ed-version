@extends('layouts.app')
@section('title', 'Input Pengajuan Poin Keaktifan Mahasiswa')
@section('content')
    @include('student.kkm.tabs')
    <form method="post" action="{{ route('student.activities.store') }}" enctype="multipart/form-data" class="card form-grid" id="kkm-form">
        @csrf
        <label for="activity_type">Jenis Kegiatan</label>
        <select id="activity_type" name="activity_type" data-old="{{ old('activity_type') }}" required></select>

        <label for="activity_group">Kegiatan</label>
        <select id="activity_group" name="activity_group" data-old="{{ old('activity_group') }}" required></select>

        <label for="position">Posisi</label>
        <select id="position" name="position" data-old="{{ old('position') }}" required></select>

        <label for="activity_name">Nama Kegiatan</label>
        <textarea id="activity_name" name="activity_name" rows="4" maxlength="250" required>{{ old('activity_name') }}</textarea>

        <label for="activity_time">Waktu Kegiatan</label>
        <input id="activity_time" name="activity_time" maxlength="100" value="{{ old('activity_time') }}" required>

        <span class="kkm-label">Kategori</span>
        <div class="kkm-levels" role="radiogroup" aria-label="Kategori">
            @foreach ($options['levels'] as $level)
                <label><input type="radio" name="level" value="{{ $level }}" @checked(old('level') === $level) required> {{ $level }}</label>
            @endforeach
        </div>

        <label for="file">File Bukti</label>
        <input id="file" type="file" name="file" accept=".pdf,.jpg,.jpeg,.png" required>
        <p class="hint">Format PDF, JPG, atau PNG.</p>

        <div class="actions">
            <button class="btn btn-primary">Simpan</button>
            <a class="btn" href="{{ route('student.activities.submissions') }}">Batal</a>
        </div>
    </form>

    <script>
        (function () {
            var tree = {!! json_encode($options['tree'], JSON_HEX_TAG | JSON_HEX_AMP) !!};
            var type = document.getElementById('activity_type');
            var group = document.getElementById('activity_group');
            var position = document.getElementById('position');

            function fill(select, items) {
                var old = select.dataset.old;
                select.length = 0;
                select.add(new Option('--- Silakan pilih ---', ''));
                items.forEach(function (item) { select.add(new Option(item, item, false, item === old)); });
            }
            function groups() { fill(group, Object.keys(tree[type.value] || {})); positions(); }
            function positions() { fill(position, (tree[type.value] || {})[group.value] || []); }

            fill(type, Object.keys(tree));
            groups();
            type.addEventListener('change', groups);
            group.addEventListener('change', positions);
        })();
    </script>
@endsection
