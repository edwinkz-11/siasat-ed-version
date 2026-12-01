@extends('layouts.app')
@use('App\Support\Fmt')
@section('title', ($id ? 'Ubah ' : 'Tambah ').$config['title'])
@section('content')
    <form method="post" action="{{ $id ? route('admin.res.'.$name.'.update', $id) : route('admin.res.'.$name.'.store') }}" class="form-grid card">
        @csrf
        @if ($id)
            @method('PUT')
        @endif
        @foreach ($fields as $key => $field)
            @php
                $value = old($key, $row[$key] ?? '');
                if ($field['type'] === 'datetime-local' && ! old($key)) {
                    $value = Fmt::inputDateTime($value);
                }
                $choices = isset($field['source']) ? array_column($options[$field['source']], 'label', 'value') : ($field['options'] ?? []);
            @endphp
            <label for="{{ $key }}">{{ $field['label'] }}</label>
            @if ($field['type'] === 'select')
                <select id="{{ $key }}" name="{{ $key }}" @required($field['required'] ?? false)>
                    <option value="">Pilih</option>
                    @foreach ($choices as $optionValue => $optionLabel)
                        <option value="{{ $optionValue }}" @selected((string) $optionValue === (string) $value)>{{ $optionLabel }}</option>
                    @endforeach
                </select>
            @elseif ($field['type'] === 'checkbox')
                <input id="{{ $key }}" type="checkbox" name="{{ $key }}" value="1" @checked($value)>
            @else
                <input id="{{ $key }}" type="{{ $field['type'] }}" name="{{ $key }}" value="{{ $field['type'] === 'password' ? '' : $value }}"
                    @if ($field['type'] === 'number') step="any" @endif
                    @required($field['required'] ?? false)>
            @endif
        @endforeach
        <div class="actions">
            <button class="btn btn-primary">Simpan</button>
            <a class="btn" href="{{ route('admin.res.'.$name) }}">Kembali</a>
        </div>
    </form>
@endsection
