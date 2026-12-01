<?php

namespace App\Services;

use App\Exceptions\ApiException;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Support\Facades\Http;

/** Satu pintu komunikasi ke REST API Node.js. */
class Api
{
    private function client()
    {
        // IP asli pengguna diteruskan agar rate limit backend tidak menghitung semua orang sebagai satu
        $client = Http::baseUrl(config('siasat.api_url'))->acceptJson()->timeout(20)
            ->withHeaders(['X-Forwarded-For' => (string) request()->ip()]);

        return session('token') ? $client->withToken(session('token')) : $client;
    }

    private function handle(callable $send)
    {
        try {
            $response = $send($this->client());
        } catch (ConnectionException $e) {
            throw new ApiException(503, 'Backend tidak bisa dihubungi. Pastikan server Node.js sudah berjalan.');
        }

        if ($response->failed()) {
            throw new ApiException($response->status(), $response->json('message') ?? 'Permintaan gagal diproses.', (array) $response->json('errors'));
        }

        return $response;
    }

    public function get(string $url, array $query = []): array
    {
        return $this->handle(fn ($c) => $c->get($url, $query ?: null))->json() ?? [];
    }

    /** Daftar berhalaman: [baris, total]. total null bila backend tidak memotong datanya. */
    public function page(string $url, array $query): array
    {
        $response = $this->handle(fn ($c) => $c->get($url, $query));
        $total = $response->header('X-Total-Count');

        return [$response->json() ?? [], $total === '' || $total === null ? null : (int) $total];
    }

    public function post(string $url, array $data = []): array
    {
        return $this->handle(fn ($c) => $c->post($url, $data))->json() ?? [];
    }

    public function put(string $url, array $data = []): array
    {
        return $this->handle(fn ($c) => $c->put($url, $data))->json() ?? [];
    }

    public function delete(string $url): array
    {
        return $this->handle(fn ($c) => $c->delete($url))->json() ?? [];
    }

    public function upload(string $url, string $field, string $path, string $name, array $data = []): array
    {
        return $this->handle(fn ($c) => $c->attach($field, file_get_contents($path), $name)->post($url, $data))->json() ?? [];
    }

    /** Teruskan berkas atau PDF dari backend ke peramban. */
    public function download(string $url, array $query = [])
    {
        $file = $this->handle(fn ($c) => $c->get($url, $query ?: null));

        return response($file->body(), 200, [
            'Content-Type' => $file->header('Content-Type') ?: 'application/octet-stream',
            'Content-Disposition' => $file->header('Content-Disposition') ?: 'attachment',
        ]);
    }
}
