@if ($pager['last'] > 1)
    <nav class="toolbar" aria-label="Halaman">
        @if ($pager['page'] > 1)
            <a class="btn btn-small" href="?{{ http_build_query($pager['query'] + ['page' => $pager['page'] - 1]) }}">Sebelumnya</a>
        @endif
        <span class="muted">Halaman {{ $pager['page'] }} dari {{ $pager['last'] }} ({{ $pager['total'] }} data)</span>
        @if ($pager['page'] < $pager['last'])
            <a class="btn btn-small" href="?{{ http_build_query($pager['query'] + ['page' => $pager['page'] + 1]) }}">Berikutnya</a>
        @endif
    </nav>
@endif
