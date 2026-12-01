@extends('layouts.app')
@use('App\Support\Fmt')
@section('title', 'Kelola Kelas')
@section('content')
    <p><strong>{{ $data['class']['code'] }} {{ $data['class']['name'] }}</strong> kelas {{ $data['class']['class_code'] }} · {{ $data['class']['period'] }}</p>

    <h2>Pertemuan dan presensi</h2>
    <div class="table-wrap">
        <table>
            <thead><tr><th>Ke</th><th>Tanggal</th><th>Materi</th><th>Hadir</th><th>Presensi</th><th>Aksi</th></tr></thead>
            <tbody>
                @forelse ($data['meetings'] as $m)
                    <tr>
                        <td class="num">{{ $m['meeting_number'] }}</td>
                        <td>{{ Fmt::date($m['meeting_date']) }}</td>
                        <td>{{ $m['topic'] }}</td>
                        <td class="num">{{ $m['present_count'] }} / {{ count($data['participants']) }}</td>
                        <td><span class="badge {{ $m['is_open'] ? 'ok' : 'muted' }}">{{ $m['is_open'] ? 'Dibuka' : 'Tertutup' }}</span></td>
                        <td class="row-actions">
                            <form method="post" action="{{ route($m['is_open'] ? 'lecturer.meetings.close' : 'lecturer.meetings.open', $m['id']) }}">
                                @csrf
                                <button class="btn btn-small">{{ $m['is_open'] ? 'Tutup' : 'Buka' }}</button>
                            </form>
                            <a class="btn btn-small" href="{{ route('lecturer.attendance', $m['id']) }}">Koreksi / ubah</a>
                        </td>
                    </tr>
                @empty
                    <tr><td colspan="6" class="empty">Belum ada pertemuan.</td></tr>
                @endforelse
            </tbody>
        </table>
    </div>
    <form method="post" action="{{ route('lecturer.meetings.store', $id) }}" class="toolbar card">
        @csrf
        <label>Pertemuan ke <input type="number" name="meeting_number" min="1" max="32" value="{{ old('meeting_number', count($data['meetings']) + 1) }}" required></label>
        <label>Tanggal <input type="date" name="meeting_date" value="{{ old('meeting_date') }}" required></label>
        <label class="grow">Materi <input name="topic" maxlength="200" value="{{ old('topic') }}" required></label>
        <label class="grow">Link materi <input type="url" name="material_url" maxlength="500" value="{{ old('material_url') }}" placeholder="https://"></label>
        <label class="grow">Link meet <input type="url" name="meet_url" maxlength="500" value="{{ old('meet_url') }}" placeholder="https://"></label>
        <button class="btn btn-primary">Tambah pertemuan</button>
    </form>

    <h2>Nilai</h2>
    <form method="post" action="{{ route('lecturer.grades.save', $id) }}">
        @csrf
        @method('PUT')
        <div class="table-wrap">
            <table>
                <thead><tr><th>NIM</th><th>Nama</th><th>Kehadiran</th><th>Nilai angka (0-100)</th><th>Huruf</th><th>Diubah</th></tr></thead>
                <tbody>
                    @forelse ($data['participants'] as $p)
                        <tr>
                            <td>{{ $p['nim'] }}</td><td>{{ $p['name'] }}</td>
                            <td class="num">{{ $p['present_count'] }}/{{ $data['held_meetings'] }}</td>
                            <td><input type="number" name="grades[{{ $p['enrollment_id'] }}]" min="0" max="100" step="0.01" value="{{ $p['score'] }}" class="short"></td>
                            <td><strong>{{ $p['letter'] ?? '-' }}</strong></td>
                            <td>{{ Fmt::dateTime($p['updated_at']) }}</td>
                        </tr>
                    @empty
                        <tr><td colspan="6" class="empty">Belum ada peserta dengan KRS disetujui.</td></tr>
                    @endforelse
                </tbody>
            </table>
        </div>
        @if (count($data['participants']))<button class="btn btn-primary">Simpan nilai</button>@endif
    </form>

    <h2>Berkas materi</h2>
    <div class="card">
        @forelse ($data['files'] as $f)
            <div class="split">
                <a href="{{ route('lecturer.file', $f['id']) }}">{{ $f['file_name'] }}</a>
                @if ($f['is_rps'])<span class="badge ok">RPS</span>@endif
                <form method="post" action="{{ route('lecturer.files.destroy', $f['id']) }}" onsubmit="return confirm('Hapus berkas ini')">
                    @csrf
                    @method('DELETE')
                    <button class="btn btn-small btn-danger">Hapus</button>
                </form>
            </div>
        @empty
            <span class="muted">Belum ada berkas.</span>
        @endforelse
        <form method="post" action="{{ route('lecturer.files.store', $id) }}" enctype="multipart/form-data" class="toolbar">
            @csrf
            <label class="grow">Berkas (PDF, Office, ZIP, gambar, TXT) <input type="file" name="file" required></label>
            <label><input type="checkbox" name="is_rps" value="1"> Ini file RPS</label>
            <button class="btn btn-primary">Unggah</button>
        </form>
    </div>
@endsection
