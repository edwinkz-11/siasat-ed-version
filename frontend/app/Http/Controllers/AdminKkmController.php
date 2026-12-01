<?php

namespace App\Http\Controllers;

use Illuminate\Http\Request;

/** Verifikasi pengajuan poin KKM oleh admin. */
class AdminKkmController extends Controller
{
    public function index(Request $request)
    {
        $status = $request->query('status') ?? 'SUBMITTED';

        return view('admin.kkm', [
            'status' => $status,
            'data' => $this->api->get('admin/activity-submissions', ['status' => $status]),
        ]);
    }

    public function review(Request $request, $id)
    {
        $data = array_filter($request->only(['decision', 'points', 'activity_date', 'note']));

        return $this->done($this->api->post("admin/activity-submissions/$id/review", $data));
    }

    public function file(Request $request, $id)
    {
        return $this->api->download("admin/activity-submissions/$id/file", array_filter(['inline' => $request->query('inline')]));
    }
}
