@extends('layouts.app')
@use('App\Support\Fmt')
@section('title', 'Kredit Keaktifan Mahasiswa')
@section('content')
    @include('student.kkm.tabs')
    @php
        $groups = [];
        foreach ($data['rumpun'] as $name) {
            $groups[$name] = [];
        }
        foreach ($data['rows'] as $r) {
            $groups[$r['category']][] = $r;
        }
        $number = 0;
        $roman = 0;
    @endphp
    <div class="table-wrap">
        <table>
            <thead><tr><th>No</th><th>Kegiatan</th><th>Posisi dan tingkat</th><th>Waktu</th><th class="num">Poin</th></tr></thead>
            <tbody>
                @foreach ($groups as $name => $items)
                    @php
                        $roman++;
                        $subtotal = 0;
                        foreach ($items as $i) { $subtotal += $i['points']; }
                    @endphp
                    <tr class="kkm-rumpun">
                        <td>{{ sprintf('%02d', $roman) }}</td>
                        <td colspan="3">{{ $name }}</td>
                        <td class="num">{{ $subtotal }} POIN</td>
                    </tr>
                    @foreach ($items as $r)
                        @php
                            $number++;
                            $parts = explode(' - ', (string) $r['note']);
                            $level = count($parts) > 1 ? end($parts) : '';
                            $letter = $data['level_codes'][$level] ?? '';
                        @endphp
                        <tr>
                            <td class="num">{{ $number }}</td>
                            <td>{{ $r['activity_name'] }}</td>
                            <td>{{ $r['note'] }}</td>
                            <td>{{ Fmt::date($r['activity_date']) }}{{ $letter ? ' ('.$letter.')' : '' }}</td>
                            <td class="num">{{ $r['points'] }}</td>
                        </tr>
                    @endforeach
                    @if (! count($items))
                        <tr><td></td><td colspan="4" class="empty">Belum ada kegiatan pada rumpun ini.</td></tr>
                    @endif
                @endforeach
            </tbody>
            <tfoot><tr><td colspan="4">TOTAL POIN</td><td class="num">{{ $data['total_points'] }}</td></tr></tfoot>
        </table>
    </div>
    <p class="kkm-note">Huruf di samping tanggal menunjukkan tingkat kegiatan: F fakultas, K kampus, U universitas, L lokal, R regional, N nasional, I internasional.</p>
@endsection
