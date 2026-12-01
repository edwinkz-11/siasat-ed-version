@extends('layouts.app')
@section('title', 'Daftar Peserta')
@section('content')
    <p><a href="{{ route('student.schedule') }}">Kembali ke jadwal</a></p>
    <p><strong>{{ $data['course']['code'] }} - {{ $data['course']['name'] }}</strong></p>
    @foreach ($data['classes'] as $c)
        <h2>Kelas {{ $c['class_code'] }} ({{ count($c['participants']) }} peserta)</h2>
        <div class="table-wrap">
            <table>
                <thead><tr><th>No</th><th>NIM</th><th>Nama</th></tr></thead>
                <tbody>
                    @forelse ($c['participants'] as $i => $p)
                        <tr @class(['own-row' => $p['nim'] === $data['own_nim']])>
                            <td>{{ $i + 1 }}</td><td>{{ $p['nim'] }}</td><td>{{ $p['name'] }}</td>
                        </tr>
                    @empty
                        <tr><td colspan="3" class="empty">Belum ada peserta dengan KRS disetujui.</td></tr>
                    @endforelse
                </tbody>
            </table>
        </div>
    @endforeach
@endsection
