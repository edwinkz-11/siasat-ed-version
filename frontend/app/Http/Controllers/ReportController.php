<?php

namespace App\Http\Controllers;

use Illuminate\Http\Request;

/** Jadwal dan rekap pembayaran. Hak akses ditentukan backend dari token, bukan dari tampilan. */
class ReportController extends Controller
{
    private const SCHEDULE_FILTERS = ['period_id', 'class_id', 'semester', 'student_id'];

    private const PAYMENT_FILTERS = ['nim', 'period_id', 'month', 'from', 'to', 'status'];

    private function page(string $view, array $data)
    {
        $context = match (session('account.role')) {
            'STUDENT' => $this->api->get('student/context'),
            'LECTURER' => $this->api->get('lecturer/context'),
            default => [],
        };

        return view($view, $data + ['context' => $context]);
    }

    /** Hanya filter yang dikenal dan terisi yang diteruskan. */
    private function filters(Request $request, array $keys): array
    {
        return array_filter($request->only($keys), fn ($value) => $value !== null && $value !== '');
    }

    public function schedule(Request $request)
    {
        $filters = $this->filters($request, self::SCHEDULE_FILTERS);

        return $this->page('reports.schedule', [
            'filters' => $filters,
            'data' => $this->api->get('reports/schedule', $filters),
        ]);
    }

    public function schedulePdf(Request $request)
    {
        return $this->api->download('reports/schedule/pdf', $this->filters($request, self::SCHEDULE_FILTERS));
    }

    public function payments(Request $request)
    {
        $filters = $this->filters($request, self::PAYMENT_FILTERS);

        return $this->page('reports.payments', [
            'filters' => $filters,
            'data' => $this->api->get('reports/payments', $filters),
        ]);
    }

    public function paymentsPdf(Request $request)
    {
        return $this->api->download('reports/payments/pdf', $this->filters($request, self::PAYMENT_FILTERS));
    }
}
