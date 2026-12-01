@extends('layouts.app')
@use('App\Support\Fmt')
@section('title', 'Kredit Keaktifan Mahasiswa')
@section('content')
    @include('student.kkm.tabs')
    <div class="table-wrap">
        <table>
            <thead><tr><th>Kategori</th><th>Waktu</th><th>Kegiatan</th><th class="num">Poin</th></tr></thead>
            <tbody>
                @forelse ($data['rows'] as $r)
                    <tr><td>{{ $r['category'] }}</td><td>{{ Fmt::date($r['activity_date']) }}</td><td>{{ $r['activity_name'] }}</td><td class="num">{{ $r['points'] }}</td></tr>
                @empty
                    <tr><td colspan="4" class="empty">Belum ada kegiatan tercatat.</td></tr>
                @endforelse
            </tbody>
            <tfoot><tr><td colspan="3">Total poin</td><td class="num">{{ $data['total_points'] }}</td></tr></tfoot>
        </table>
    </div>
@endsection
