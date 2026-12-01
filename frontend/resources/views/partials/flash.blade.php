@if (session('status'))
    <div class="alert alert-ok" role="status">{{ session('status') }}</div>
@endif
@if (session('error'))
    <div class="alert alert-bad" role="alert">{{ session('error') }}</div>
@endif
@if (session('field_errors'))
    <div hidden id="field-errors" data-errors="{{ json_encode(session('field_errors')) }}"></div>
@endif
