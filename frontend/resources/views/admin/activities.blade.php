@extends('layouts.app')
@use('App\Support\Fmt')
@section('title', 'Kelola Keaktifan')
@section('content')
    <form method="post" action="{{ route('admin.activities.store') }}" class="form-grid card">
        @csrf
        <label for="student_id">Mahasiswa</label>
        <select id="student_id" name="student_id" required>
            <option value="">Pilih</option>
            @foreach ($options['students'] as $s)<option value="{{ $s['value'] }}" @selected(old('student_id') == $s['value'])>{{ $s['label'] }}</option>@endforeach
        </select>
        <label for="category_id">Kategori</label>
        <select id="category_id" name="category_id" required>
            @foreach ($options['activity_categories'] as $c)<option value="{{ $c['value'] }}">{{ $c['label'] }}</option>@endforeach
        </select>
        <label for="activity_name">Nama kegiatan</label>
        <input id="activity_name" name="activity_name" maxlength="150" value="{{ old('activity_name') }}" required>
        <label for="activity_date">Tanggal</label>
        <input id="activity_date" type="date" name="activity_date" value="{{ old('activity_date') }}" required>
        <label for="points">Poin</label>
        <input id="points" type="number" name="points" min="1" max="1000" value="{{ old('points') }}" required>
        <label for="note">Keterangan</label>
        <input id="note" name="note" maxlength="255" value="{{ old('note') }}">
        <div class="actions"><button class="btn btn-primary">Catat kegiatan</button></div>
    </form>

    <form method="get" class="toolbar">
        <input name="q" aria-label="Kata kunci pencarian" value="{{ $q }}" placeholder="Cari NIM, nama, kegiatan">
        <button class="btn">Cari</button>
    </form>
    <div class="table-wrap">
        <table>
            <thead><tr><th>Mahasiswa</th><th>Kategori</th><th>Kegiatan</th><th>Tanggal</th><th class="num">Poin</th><th>Aksi</th></tr></thead>
            <tbody>
                @forelse ($rows as $r)
                    <tr>
                        <td>{{ $r['nim'] }}<br>{{ $r['student_name'] }}</td><td>{{ $r['category'] }}</td><td>{{ $r['activity_name'] }}</td>
                        <td>{{ Fmt::date($r['activity_date']) }}</td><td class="num">{{ $r['points'] }}</td>
                        <td>
                            <form method="post" action="{{ route('admin.activities.destroy', $r['id']) }}" onsubmit="return confirm('Hapus kegiatan ini')">
                                @csrf
                                @method('DELETE')
                                <button class="btn btn-small btn-danger">Hapus</button>
                            </form>
                        </td>
                    </tr>
                @empty
                    <tr><td colspan="6" class="empty">Belum ada data.</td></tr>
                @endforelse
            </tbody>
        </table>
    </div>
    @include('partials.pager')
@endsection
