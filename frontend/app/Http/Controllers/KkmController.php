<?php

namespace App\Http\Controllers;

use App\Exceptions\ApiException;
use Illuminate\Http\Request;

/** Pengajuan poin KKM oleh mahasiswa. */
class KkmController extends Controller
{
    private function show(string $view, array $data)
    {
        return view($view, $data + ['context' => $this->api->get('student/context')]);
    }

    public function index()
    {
        return $this->show('student.kkm.index', ['data' => $this->api->get('student/activity-submissions')]);
    }

    public function create()
    {
        return $this->show('student.kkm.create', ['options' => $this->api->get('student/activity-submissions/options')]);
    }

    public function store(Request $request)
    {
        $file = $request->file('file');
        if (! $file || ! $file->isValid()) {
            throw new ApiException(422, 'Pilih file bukti yang valid. Ukuran file mengikuti batas upload_max_filesize di PHP.');
        }

        $data = $request->only(['activity_type', 'activity_group', 'position', 'activity_name', 'activity_time', 'level']);
        $result = $this->api->upload('student/activity-submissions', 'file', $file->getRealPath(), $file->getClientOriginalName(), array_filter($data));

        return redirect()->route('student.activities.submissions')->with('status', $result['message'] ?? 'Berhasil disimpan.');
    }

    public function file(Request $request, $id)
    {
        return $this->api->download("student/activity-submissions/$id/file", array_filter(['inline' => $request->query('inline')]));
    }
}
