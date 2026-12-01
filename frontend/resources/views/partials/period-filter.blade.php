<form method="get" class="toolbar">
    <label>Periode
        <select name="period_id" onchange="this.form.submit()">
            @foreach ($periods as $p)
                <option value="{{ $p['id'] }}" @selected($p['id'] == $selected)>{{ $p['label'] }}</option>
            @endforeach
        </select>
    </label>
    <noscript><button class="btn">Tampilkan</button></noscript>
</form>
