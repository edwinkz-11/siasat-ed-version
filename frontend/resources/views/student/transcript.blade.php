@extends('layouts.app')
@section('title', 'Transkrip Nilai')
@section('content')
    @include('partials.grade-table', ['rows' => $data['rows'], 'totalCredits' => $data['credits'], 'totalPoints' => $data['quality_points'], 'gpa' => $data['gpa'], 'gpaLabel' => 'IPK'])
    <a class="btn btn-primary" href="{{ route('student.transcript.pdf') }}">Cetak Transkrip (PDF)</a>
@endsection
