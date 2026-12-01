@extends('layouts.app')
@use('App\Support\Fmt')
@section('title', 'Persetujuan KRS')
@section('content')
    <div class="table-wrap">
        <table>
            <thead><tr><th>NIM</th><th>Nama</th><th>Status</th><th>Menunggu</th><th>Disetujui</th><th>Aksi</th></tr></thead>
            <tbody>
                @forelse ($students as $s)
                    <tr>
                        <td>{{ $s['nim'] }}</td><td>{{ $s['name'] }}</td>
                        <td><span class="badge {{ Fmt::tone($s['academic_status']) }}">{{ Fmt::label($s['academic_status']) }}</span></td>
                        <td class="num">@if ($s['pending'])<span class="badge warn">{{ $s['pending'] }}</span>@else 0 @endif</td>
                        <td class="num">{{ $s['approved'] }}</td>
                        <td><a class="btn btn-small btn-primary" href="{{ route('lecturer.advisee', $s['id']) }}">Periksa</a></td>
                    </tr>
                @empty
                    <tr><td colspan="6" class="empty">Belum ada mahasiswa bimbingan.</td></tr>
                @endforelse
            </tbody>
        </table>
    </div>
@endsection
