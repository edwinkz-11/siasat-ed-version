@extends('layouts.app')
@use('App\Support\Fmt')
@section('title', 'Kelas dan Jadwal')
@section('content')
    <form method="get" class="toolbar">
        <label>Periode
            <select name="period_id" onchange="this.form.submit()">
                @foreach ($options['periods'] as $p)
                    <option value="{{ $p['value'] }}" @selected($p['value'] == $data['period_id'])>{{ $p['label'] }}</option>
                @endforeach
            </select>
        </label>
    </form>
    <form method="post" action="{{ route('admin.classes.store') }}" class="toolbar card">
        @csrf
        <input type="hidden" name="academic_period_id" value="{{ $data['period_id'] }}">
        <label class="grow">Mata kuliah
            <select name="course_id" required>
                <option value="">Pilih</option>
                @foreach ($options['courses'] as $c)<option value="{{ $c['value'] }}">{{ $c['label'] }}</option>@endforeach
            </select>
        </label>
        <label>Kode kelas <input name="class_code" maxlength="5" required class="short"></label>
        <label>Kuota <input type="number" name="quota" min="1" max="500" value="30" required class="short"></label>
        <button class="btn btn-primary">Buka kelas</button>
    </form>
    <div class="table-wrap">
        <table>
            <thead><tr><th>Kode</th><th>Matakuliah</th><th>Kelas</th><th>Kuota</th><th>Dosen</th><th>Jadwal</th><th>Aksi</th></tr></thead>
            <tbody>
                @forelse ($data['rows'] as $c)
                    <tr>
                        <td>{{ $c['code'] }}</td><td>{{ $c['name'] }}</td><td>{{ $c['class_code'] }}</td><td class="num">{{ $c['quota'] }}</td>
                        <td>{{ Fmt::lecturers($c['lecturers']) }}</td><td>{{ Fmt::schedules($c['schedules']) }}</td>
                        <td><a class="btn btn-small" href="{{ route('admin.classes.show', $c['id']) }}">Atur</a></td>
                    </tr>
                @empty
                    <tr><td colspan="7" class="empty">Belum ada kelas.</td></tr>
                @endforelse
            </tbody>
        </table>
    </div>
@endsection
