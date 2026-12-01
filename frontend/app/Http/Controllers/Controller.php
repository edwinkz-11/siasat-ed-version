<?php

namespace App\Http\Controllers;

use App\Services\Api;

abstract class Controller
{
    public function __construct(protected Api $api) {}

    /** Jalankan aksi lalu kembali ke halaman sebelumnya dengan pesan sukses. */
    protected function done(array $result)
    {
        return back()->with('status', $result['message'] ?? 'Berhasil disimpan.');
    }
}
