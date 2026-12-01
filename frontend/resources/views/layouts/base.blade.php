<!DOCTYPE html>
<html lang="id">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="theme-color" content="#14246B">
    <title>@yield('title', 'Masuk') | SIASAT UKSW</title>
    <link rel="icon" href="{{ asset('favicon.ico') }}" sizes="any">
    <link rel="icon" type="image/png" href="{{ asset('images/logo-uksw.png') }}">
    <link rel="stylesheet" href="{{ asset('css/app.css') }}">
    <script>document.documentElement.className = 'js';</script>
</head>
<body class="@yield('body_class')">
    @yield('body')
    <script src="{{ asset('js/app.js') }}" defer></script>
</body>
</html>
