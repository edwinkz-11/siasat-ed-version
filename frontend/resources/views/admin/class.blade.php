@extends('layouts.app')
@use('App\Support\Fmt')
@section('title', 'Atur Kelas')
@section('content')
    <p><strong>{{ $class['code'] }} {{ $class['name'] }}</strong> · <a href="{{ route('admin.classes', ['period_id' => $class['academic_period_id']]) }}">Kembali ke daftar</a></p>
    <form method="post" action="{{ route('admin.classes.update', $class['id']) }}" class="toolbar card">
        @csrf
        @method('PUT')
        <label>Kode kelas <input name="class_code" value="{{ $class['class_code'] }}" maxlength="5" required class="short"></label>
        <label>Kuota <input type="number" name="quota" value="{{ $class['quota'] }}" min="1" max="500" required class="short"></label>
        <button class="btn">Simpan</button>
    </form>

    <h2>Dosen pengampu</h2>
    <div class="card">
        @forelse ($class['lecturers'] as $l)
            <div class="split">
                <span>{{ $l['name'] }} <span class="badge muted">{{ Fmt::label($l['role']) }}</span></span>
                <form method="post" action="{{ route('admin.lecturers.remove', $l['id']) }}">
                    @csrf
                    @method('DELETE')
                    <button class="btn btn-small btn-danger">Lepas</button>
                </form>
            </div>
        @empty
            <span class="muted">Belum ada dosen.</span>
        @endforelse
        <form method="post" action="{{ route('admin.classes.lecturers', $class['id']) }}" class="toolbar">
            @csrf
            <label class="grow">Dosen
                <select name="lecturer_id" required>
                    @foreach ($options['lecturers'] as $l)<option value="{{ $l['value'] }}">{{ $l['label'] }}</option>@endforeach
                </select>
            </label>
            <label>Peran
                <select name="role"><option value="COORDINATOR">Koordinator</option><option value="MEMBER">Anggota</option></select>
            </label>
            <button class="btn btn-primary">Tugaskan</button>
        </form>
    </div>

    <h2>Jadwal</h2>
    <div class="card">
        @forelse ($class['schedules'] as $s)
            <div class="split">
                <span>{{ $s['day_name'] }}, {{ $s['start_time'] }}-{{ $s['end_time'] }} di {{ $s['room'] }}</span>
                <form method="post" action="{{ route('admin.schedules.remove', $s['id']) }}">
                    @csrf
                    @method('DELETE')
                    <button class="btn btn-small btn-danger">Hapus</button>
                </form>
            </div>
        @empty
            <span class="muted">Belum ada jadwal.</span>
        @endforelse
        <form method="post" action="{{ route('admin.classes.schedules', $class['id']) }}" class="toolbar">
            @csrf
            <label>Hari
                <select name="day_of_week">
                    @foreach ([1 => 'Senin', 2 => 'Selasa', 3 => 'Rabu', 4 => 'Kamis', 5 => 'Jumat', 6 => 'Sabtu', 7 => 'Minggu'] as $n => $day)
                        <option value="{{ $n }}">{{ $day }}</option>
                    @endforeach
                </select>
            </label>
            <label>Mulai <input type="time" name="start_time" required></label>
            <label>Selesai <input type="time" name="end_time" required></label>
            <label class="grow">Ruang
                <select name="room_id">
                    @foreach ($options['rooms'] as $r)<option value="{{ $r['value'] }}">{{ $r['label'] }}</option>@endforeach
                </select>
            </label>
            <button class="btn btn-primary">Tambah jadwal</button>
        </form>
    </div>

    <form method="post" action="{{ route('admin.classes.destroy', $class['id']) }}" onsubmit="return confirm('Hapus kelas ini')">
        @csrf
        @method('DELETE')
        <button class="btn btn-danger">Hapus kelas</button>
    </form>
@endsection
