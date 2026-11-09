<!DOCTYPE html>
<html lang="es">
    <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1">
        <meta name="csrf-token" content="{{ csrf_token() }}">
        <meta name="app-base" content="{{ rtrim(url('/'), '/') }}">
        <meta name="app-base-path" content="{{ request()->getBasePath() }}">
        <title>{{ config('app.name', 'GSO') }}</title>
        <link rel="shortcut icon" href="{{ asset('assets/media/logos/ico.ico') }}">
        <link rel="stylesheet" href="https://fonts.googleapis.com/css?family=Inter:300,400,500,600,700">
        <link href="{{ asset('assets/plugins/global/plugins.bundle.css') }}" rel="stylesheet" type="text/css">
        <link href="{{ asset('assets/css/style.bundle.css') }}" rel="stylesheet" type="text/css">
        <script>
            var defaultThemeMode = "light";
            var themeMode;
            if (document.documentElement) {
                if (document.documentElement.hasAttribute("data-bs-theme-mode")) {
                    themeMode = document.documentElement.getAttribute("data-bs-theme-mode");
                } else if (localStorage.getItem("data-bs-theme") !== null) {
                    themeMode = localStorage.getItem("data-bs-theme");
                } else {
                    themeMode = defaultThemeMode;
                }
                if (themeMode === "system") {
                    themeMode = "light";
                    try { localStorage.setItem("data-bs-theme", "light"); } catch (e) {}
                }
                document.documentElement.setAttribute("data-bs-theme", themeMode);
            }
        </script>
    </head>
    <body>
        <div id="root"></div>
        <script>
            var hostUrl = @json(rtrim(asset('assets'), '/') . '/');
        </script>
        {{-- Keen debe existir antes del SPA: KTToggle / KTDrawer / KTThemeMode --}}
        <script src="{{ asset('assets/plugins/global/plugins.bundle.js') }}"></script>
        <script src="{{ asset('assets/js/scripts.bundle.js') }}"></script>
        @if (file_exists(public_path('build/manifest.json')) || file_exists(public_path('hot')))
            @viteReactRefresh
            @vite(['resources/js/main.tsx'])
        @endif
    </body>
</html>
