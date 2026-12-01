<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;

/** Batasi halaman sesuai peran. Backend tetap memeriksa ulang setiap permintaan. */
class EnsureRole
{
    public function handle(Request $request, Closure $next, string $role = 'ANY')
    {
        if (! session('token')) {
            return redirect()->route('login')->with('error', 'Silakan login terlebih dahulu.');
        }

        abort_if($role !== 'ANY' && session('account.role') !== $role, 403, 'Anda tidak memiliki akses ke halaman ini.');

        return $next($request);
    }
}
