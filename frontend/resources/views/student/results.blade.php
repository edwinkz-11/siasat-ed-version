@extends('layouts.app')
@section('title', 'Hasil Studi')
@section('content')
    @if (count($data['periods']))
        @include('partials.period-filter', ['periods' => $data['periods'], 'selected' => $data['period_id']])
    @endif
    @include('partials.grade-table', ['rows' => $data['rows'], 'totalCredits' => $data['credits'], 'totalPoints' => $data['quality_points'], 'gpa' => $data['gpa'], 'gpaLabel' => 'IPS'])
    @if (count($data['rows']))
        <a class="btn btn-primary" href="{{ route('student.results.pdf', ['period_id' => $data['period_id']]) }}">Cetak KHS (PDF)</a>
    @endif
@endsection
