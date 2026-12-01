<?php

namespace App\Http\Controllers;

use App\Exceptions\ApiException;
use Illuminate\Http\Request;

class LecturerController extends Controller
{
    private function page(string $view, array $data = [])
    {
        return view($view, $data + ['context' => $this->api->get('lecturer/context')]);
    }

    public function classes(Request $request)
    {
        return $this->page('lecturer.classes', [
            'periods' => $this->api->get('lecturer/periods'),
            'data' => $this->api->get('lecturer/classes', $request->only(['period_id'])),
        ]);
    }

    public function classDetail($id)
    {
        return $this->page('lecturer.class', ['id' => $id, 'data' => $this->api->get("lecturer/classes/$id")]);
    }

    public function storeMeeting(Request $request, $id)
    {
        return $this->done($this->api->post("lecturer/classes/$id/meetings", $request->only(['meeting_number', 'meeting_date', 'topic', 'material_url', 'meet_url'])));
    }

    public function updateMeeting(Request $request, $id)
    {
        return $this->done($this->api->put("lecturer/meetings/$id", $request->only(['meeting_number', 'meeting_date', 'topic', 'material_url', 'meet_url'])));
    }

    public function openAttendance($id)
    {
        return $this->done($this->api->post("lecturer/meetings/$id/open"));
    }

    public function closeAttendance($id)
    {
        return $this->done($this->api->post("lecturer/meetings/$id/close"));
    }

    public function attendance($id)
    {
        return $this->page('lecturer.attendance', ['id' => $id, 'data' => $this->api->get("lecturer/meetings/$id/attendance")]);
    }

    public function saveAttendance(Request $request, $id)
    {
        // Kirim hanya yang diubah dosen, agar presensi mandiri mahasiswa yang masuk belakangan tidak tertimpa
        $initial = $request->input('initial', []);
        $changed = array_filter(
            $request->input('records', []),
            fn ($status, $key) => (string) $status !== (string) ($initial[$key] ?? ''),
            ARRAY_FILTER_USE_BOTH
        );
        if (! $changed) {
            return back()->with('status', 'Tidak ada perubahan kehadiran.');
        }

        return $this->done($this->api->put("lecturer/meetings/$id/attendance", ['records' => (object) $changed]));
    }

    public function upload(Request $request, $id)
    {
        $file = $request->file('file');
        if (! $file || ! $file->isValid()) {
            throw new ApiException(422, 'Pilih berkas yang valid. Periksa juga batas upload_max_filesize di PHP.');
        }

        return $this->done($this->api->upload("lecturer/classes/$id/files", 'file', $file->getRealPath(), $file->getClientOriginalName(), ['is_rps' => $request->boolean('is_rps') ? '1' : '0']));
    }

    public function file($id)
    {
        return $this->api->download("lecturer/files/$id/download");
    }

    public function adviseeKkmFile(Request $request, $id, $submission)
    {
        return $this->api->download("lecturer/advisees/$id/kkm/$submission/file", array_filter(['inline' => $request->query('inline')]));
    }

    public function deleteFile($id)
    {
        return $this->done($this->api->delete("lecturer/files/$id"));
    }

    public function saveGrades(Request $request, $id)
    {
        return $this->done($this->api->put("lecturer/classes/$id/grades", ['grades' => (object) $request->input('grades', [])]));
    }

    public function advisees()
    {
        return $this->page('lecturer.advisees', ['students' => $this->api->get('lecturer/advisees')]);
    }

    public function advisee($id)
    {
        return $this->page('lecturer.advisee', ['id' => $id, 'data' => $this->api->get("lecturer/advisees/$id")]);
    }

    public function decide(Request $request, $id)
    {
        return $this->done($this->api->post("lecturer/advisees/$id/decisions", [
            'enrollment_ids' => array_values($request->input('enrollment_ids', [])),
            'decision' => $request->input('decision'),
            'note' => $request->input('note'),
        ]));
    }
}
