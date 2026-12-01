@extends('layouts.app')
@use('App\Support\Fmt')
@section('title', 'Data '.$config['title'])
@section('content')
    @if (! empty($config['note']))<p class="muted">{{ $config['note'] }}</p>@endif
    <div class="toolbar">
        <a class="btn btn-primary" href="{{ route('admin.res.'.$name.'.create') }}">Tambah {{ $name === 'accounts' ? 'Akun Admin' : $config['title'] }}</a>
        @if (! empty($config['search']))
            <form method="get" class="inline">
                <input name="q" aria-label="Kata kunci pencarian" value="{{ $q }}" placeholder="Cari data">
                <button class="btn">Cari</button>
            </form>
        @endif
    </div>
    <div class="table-wrap">
        <table>
            <thead>
                <tr>
                    @foreach ($config['columns'] as $label)<th>{{ $label }}</th>@endforeach
                    <th>Aksi</th>
                </tr>
            </thead>
            <tbody>
                @forelse ($rows as $row)
                    <tr>
                        @foreach ($config['columns'] as $key => $label)
                            @php
                                $raw = $row[$key] ?? null;
                                $value = $raw;
                                $source = $config['fields'][$key]['source'] ?? null;
                                if ($source) {
                                    $value = array_column($options[$source], 'label', 'value')[$value] ?? $value;
                                } elseif (str_ends_with($key, '_at')) {
                                    $value = Fmt::dateTime($value);
                                } elseif ($key === 'fee_per_credit') {
                                    $value = Fmt::rupiah($value);
                                } elseif (in_array($key, ['semester_type', 'academic_status', 'role'])) {
                                    $value = Fmt::label($value);
                                }
                            @endphp
                            <td>
                                @if ($key === 'is_active')
                                    <span class="badge {{ $raw ? 'ok' : 'bad' }}">{{ $raw ? 'Aktif' : 'Nonaktif' }}</span>
                                @elseif ($key === 'academic_status')
                                    <span class="badge {{ Fmt::tone($raw) }}">{{ $value }}</span>
                                @else
                                    {{ $value }}
                                @endif
                            </td>
                        @endforeach
                        <td class="row-actions">
                            <a class="btn btn-small" href="{{ route('admin.res.'.$name.'.edit', $row['id']) }}">Ubah</a>
                            @if ($name === 'students')
                                <a class="btn btn-small" href="{{ route('admin.administration', $row['id']) }}">Administrasi</a>
                            @endif
                            @if ($name === 'periods' && ! $row['is_active'])
                                <form method="post" action="{{ route('admin.periods.activate', $row['id']) }}">
                                    @csrf
                                    <button class="btn btn-small">Aktifkan</button>
                                </form>
                            @endif
                            @if ($config['delete'])
                                <form method="post" action="{{ route('admin.res.'.$name.'.destroy', $row['id']) }}" onsubmit="return confirm('Hapus data ini')">
                                    @csrf
                                    @method('DELETE')
                                    <button class="btn btn-small btn-danger">Hapus</button>
                                </form>
                            @endif
                        </td>
                    </tr>
                @empty
                    <tr><td colspan="{{ count($config['columns']) + 1 }}" class="empty">Belum ada data.</td></tr>
                @endforelse
            </tbody>
        </table>
    </div>
    @include('partials.pager')
@endsection
