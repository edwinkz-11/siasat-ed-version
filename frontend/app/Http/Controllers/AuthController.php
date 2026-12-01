<?php

namespace App\Http\Controllers;

use App\Exceptions\ApiException;
use Illuminate\Http\Request;

class AuthController extends Controller
{
    private function homeRoute(): string
    {
        return match (session('account.role')) {
            'STUDENT' => 'student.home',
            'LECTURER' => 'lecturer.classes',
            'ADMIN' => 'admin.dashboard',
            default => 'login',
        };
    }

    public function root()
    {
        return redirect()->route($this->homeRoute());
    }

    public function showLogin()
    {
        return session('token') ? redirect()->route($this->homeRoute()) : view('auth.login');
    }

    public function login(Request $request)
    {
        $result = $this->api->post('auth/login', $request->only(['identifier', 'password']));
        $request->session()->regenerate();
        session(['token' => $result['token'], 'account' => $result['account']]);

        return redirect()->route($this->homeRoute());
    }

    public function logout(Request $request)
    {
        try {
            $this->api->post('auth/logout');
        } catch (ApiException $e) {
            // API mati atau token sudah habis: sesi di web tetap harus berakhir
        } finally {
            $request->session()->invalidate();
            $request->session()->regenerateToken();
        }

        return redirect()->route('login')->with('status', 'Anda sudah keluar.');
    }

    public function showForgot()
    {
        return view('auth.forgot');
    }

    public function forgot(Request $request)
    {
        return $this->done($this->api->post('auth/forgot-password', $request->only(['email'])));
    }

    public function showReset(Request $request)
    {
        return view('auth.reset', ['token' => $request->query('token'), 'email' => $request->query('email')]);
    }

    public function reset(Request $request)
    {
        $result = $this->api->post('auth/reset-password', $request->only(['email', 'token', 'password', 'password_confirmation']));

        return redirect()->route('login')->with('status', $result['message']);
    }

    public function editPassword()
    {
        $role = session('account.role');
        $context = $role === 'ADMIN' ? [] : $this->api->get(strtolower($role).'/context');

        return view('auth.password', ['context' => $context]);
    }

    public function changePassword(Request $request)
    {
        $result = $this->api->post('auth/change-password', $request->only(['current_password', 'password', 'password_confirmation']));
        $request->session()->invalidate();
        $request->session()->regenerateToken();

        return redirect()->route('login')->with('status', $result['message']);
    }
}
