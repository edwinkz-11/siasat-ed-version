@use('App\Support\Fmt')
<div class="table-wrap">
    <table>
        <thead><tr><th>No</th><th>Kode</th><th>Matakuliah</th><th>B/U</th><th>SKS</th><th>Nilai</th><th>AK</th></tr></thead>
        <tbody>
            @forelse ($rows as $i => $r)
                <tr>
                    <td>{{ $i + 1 }}</td>
                    <td>{{ $r['code'] }}</td>
                    <td>{{ $r['name'] }}</td>
                    <td>{{ Fmt::label($r['take_type']) }}</td>
                    <td class="num">{{ $r['credits'] }}</td>
                    <td><strong>{{ $r['letter'] }}</strong></td>
                    <td class="num">{{ number_format($r['credits'] * $r['grade_point'], 2) }}</td>
                </tr>
            @empty
                <tr><td colspan="7" class="empty">Belum ada nilai.</td></tr>
            @endforelse
        </tbody>
        <tfoot>
            <tr><td></td><td colspan="3">Total</td><td class="num">{{ $totalCredits }}</td><td></td><td class="num">{{ number_format($totalPoints, 2) }}</td></tr>
            <tr><td></td><td colspan="3">{{ $gpaLabel }}</td><td class="num">{{ number_format($gpa, 2) }}</td><td colspan="2"></td></tr>
        </tfoot>
    </table>
</div>
