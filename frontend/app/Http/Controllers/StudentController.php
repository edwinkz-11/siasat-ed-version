<?php

namespace App\Http\Controllers;

use Illuminate\Http\Request;

class StudentController extends Controller
{
    /** Semua halaman mahasiswa memuat identitas di bagian atas. */
    private function page(string $view, array $data = [])
    {
        return view($view, $data + ['context' => $this->api->get('student/context')]);
    }

    public function home()
    {
        return $this->page('student.home', ['home' => $this->api->get('student/home')]);
    }

    public function saveAdministration(Request $request)
    {
        return $this->done($this->api->put('student/administration', $request->except(['_token', '_method'])));
    }

    public function guide()
    {
        return $this->page('student.guide');
    }

    public function reregistration()
    {
        return $this->page('student.reregistration', ['data' => $this->api->get('student/reregistration')]);
    }

    public function register()
    {
        return $this->done($this->api->post('student/reregistration'));
    }

    public function courses()
    {
        return $this->page('student.courses', ['data' => $this->api->get('student/course-registration')]);
    }

    public function enroll(Request $request)
    {
        return $this->done($this->api->post('student/enrollments', $request->only(['class_id'])));
    }

    public function cancel($id)
    {
        return $this->done($this->api->delete("student/enrollments/$id"));
    }

    public function studyCard(Request $request)
    {
        return $this->page('student.card', [
            'periods' => $this->api->get('student/periods'),
            'data' => $this->api->get('student/study-card', $request->only(['period_id'])),
        ]);
    }

    public function studyResults(Request $request)
    {
        return $this->page('student.results', ['data' => $this->api->get('student/study-results', $request->only(['period_id']))]);
    }

    public function schedule(Request $request)
    {
        return $this->page('student.schedule', [
            'periods' => $this->api->get('student/periods'),
            'data' => $this->api->get('student/schedule', $request->only(['period_id'])),
        ]);
    }

    public function classDetail($id)
    {
        return $this->page('student.class', ['data' => $this->api->get("student/classes/$id")]);
    }

    public function participants($id)
    {
        return $this->page('student.participants', ['data' => $this->api->get("student/classes/$id/participants")]);
    }

    public function feedback(Request $request, $id)
    {
        return $this->done($this->api->put("student/meetings/$id/feedback", ['content' => (string) $request->input('content')]));
    }

    public function attend($id)
    {
        return $this->done($this->api->post("student/meetings/$id/attend"));
    }

    public function transcript()
    {
        return $this->page('student.transcript', ['data' => $this->api->get('student/transcript')]);
    }

    public function invoices()
    {
        return $this->page('student.invoices', ['data' => $this->api->get('student/invoices')]);
    }

    public function requestVa(Request $request, $id)
    {
        return $this->done($this->api->post("student/invoices/$id/virtual-account", ['bank' => $request->input('bank')]));
    }

    public function simulate($id)
    {
        return $this->done($this->api->post("student/virtual-accounts/$id/simulate-payment"));
    }

    public function activities()
    {
        return $this->page('student.activities', ['data' => $this->api->get('student/activities')]);
    }

    public function cardPdf(Request $request)
    {
        return $this->api->download('student/study-card/pdf', $request->only(['period_id']));
    }

    public function resultsPdf(Request $request)
    {
        return $this->api->download('student/study-results/pdf', $request->only(['period_id']));
    }

    public function transcriptPdf()
    {
        return $this->api->download('student/transcript/pdf');
    }

    public function invoicePdf($id)
    {
        return $this->api->download("student/invoices/$id/pdf");
    }

    public function file($id)
    {
        return $this->api->download("student/files/$id/download");
    }
}
