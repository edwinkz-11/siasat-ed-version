<?php

namespace App\Exceptions;

use Exception;
use Illuminate\Http\Request;

/** Kesalahan dari backend, diubah menjadi pesan yang bisa dibaca pengguna. */
class ApiException extends Exception
{
    public function __construct(public int $status, string $message, public array $errors = [])
    {
        parent::__construct($message);
    }

    public function report(): bool
    {
        return $this->status < 500; // kesalahan pengguna tidak perlu masuk log
    }

    public function render(Request $request)
    {
        if ($this->status === 401 && session()->has('token')) {
            session()->forget(['token', 'account']);

            return redirect()->route('login')->with('error', $this->getMessage());
        }

        if ($request->isMethod('get')) {
            return response()->view('error', ['status' => $this->status, 'message' => $this->getMessage()], $this->status);
        }

        return back()
            ->withInput($request->except(['password', 'password_confirmation', 'current_password', '_token']))
            ->with('error', $this->getMessage())
            ->with('field_errors', $this->errors);
    }
}
