@use('App\Support\Fmt')
<p class="grade-hint">Geser tabel ke samping untuk melihat kolom lainnya.</p>
<div class="table-wrap">
    <table class="grade-table">
        <thead>
            <tr>
                <th class="mid">No</th><th>Kode</th><th class="grow">Matakuliah</th><th class="mid">B/U</th>
                <th class="mid">SKS</th><th class="mid">Nilai</th><th class="mid">Bobot</th><th class="num">AK</th>
            </tr>
        </thead>
        <tbody>
            @forelse ($rows as $i => $r)
                <tr>
                    <td class="mid">{{ $i + 1 }}</td>
                    <td>{{ $r['code'] }}</td>
                    <td class="grow">{{ $r['name'] }}</td>
                    <td class="mid">{{ Fmt::label($r['take_type']) }}</td>
                    <td class="mid">{{ $r['credits'] }}</td>
                    <td class="mid"><span class="grade-chip">{{ $r['letter'] }}</span></td>
                    <td class="mid">{{ number_format($r['grade_point'], 2) }}</td>
                    <td class="num">{{ number_format($r['credits'] * $r['grade_point'], 2) }}</td>
                </tr>
            @empty
                <tr><td colspan="8" class="empty">Belum ada nilai.</td></tr>
            @endforelse
        </tbody>
        <tfoot>
            <tr>
                <td colspan="4">Total</td><td class="mid">{{ $totalCredits }}</td>
                <td colspan="2"></td><td class="num">{{ number_format($totalPoints, 2) }}</td>
            </tr>
            <tr class="gpa-row">
                <td colspan="4">{{ $gpaLabel }} (total AK / total SKS)</td>
                <td colspan="4" class="num">{{ number_format($gpa, 2) }}</td>
            </tr>
        </tfoot>
    </table>
</div>
