<nav class="kkm-tabs" aria-label="Menu KKM">
    <a class="btn {{ request()->routeIs('student.activities') ? 'btn-primary' : '' }}" href="{{ route('student.activities') }}">Transkrip KKM</a>
    <a class="btn {{ request()->routeIs('student.activities.*') ? 'btn-primary' : '' }}" href="{{ route('student.activities.submissions') }}">Pengajuan Poin KKM</a>
</nav>
