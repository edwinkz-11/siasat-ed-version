@extends('layouts.app')
@use('App\Support\Fmt')
@section('title', 'Presensi Pertemuan')
@section('content')
    <p><a href="{{ route('lecturer.class', $data['meeting']['class_id']) }}">Kembali ke kelas</a></p>
    <form method="post" action="{{ route('lecturer.meetings.update', $id) }}" class="toolbar card">
        @csrf
        @method('PUT')
        <label>Pertemuan ke <input type="number" name="meeting_number" min="1" max="32" value="{{ $data['meeting']['meeting_number'] }}" required></label>
        <label>Tanggal <input type="date" name="meeting_date" value="{{ $data['meeting']['meeting_date'] }}" required></label>
        <label class="grow">Materi <input name="topic" maxlength="200" value="{{ $data['meeting']['topic'] }}" required></label>
        <label class="grow">Link materi <input type="url" name="material_url" maxlength="500" value="{{ $data['meeting']['material_url'] }}" placeholder="https://"></label>
        <label class="grow">Link meet <input type="url" name="meet_url" maxlength="500" value="{{ $data['meeting']['meet_url'] }}" placeholder="https://"></label>
        <button class="btn">Ubah pertemuan</button>
    </form>
    <form method="post" action="{{ route('lecturer.attendance.save', $id) }}">
        @csrf
        @method('PUT')
        <div class="table-wrap">
            <table>
                <thead><tr><th>NIM</th><th>Nama</th><th>Waktu mengisi</th><th>Status</th><th>Kritik &amp; saran</th></tr></thead>
                <tbody>
                    @forelse ($data['rows'] as $r)
                        <tr>
                            <td>{{ $r['nim'] }}</td><td>{{ $r['name'] }}</td><td>{{ Fmt::dateTime($r['attended_at']) }}</td>
                            <td>
                                <input type="hidden" name="initial[{{ $r['enrollment_id'] }}]" value="{{ $r['status'] }}">
                                <select name="records[{{ $r['enrollment_id'] }}]" aria-label="Status {{ $r['name'] }}">
                                    <option value="">Belum diisi</option>
                                    @foreach (['PRESENT', 'EXCUSED', 'SICK', 'ABSENT'] as $status)
                                        <option value="{{ $status }}" @selected($r['status'] === $status)>{{ Fmt::label($status) }}</option>
                                    @endforeach
                                </select>
                            </td>
                            <td>{{ $r['feedback'] ?? '-' }}</td>
                        </tr>
                    @empty
                        <tr><td colspan="5" class="empty">Belum ada peserta.</td></tr>
                    @endforelse
                </tbody>
            </table>
        </div>
        <button class="btn btn-primary">Simpan kehadiran</button>
    </form>
@endsection
