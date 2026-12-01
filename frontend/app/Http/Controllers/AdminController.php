<?php

namespace App\Http\Controllers;

use Illuminate\Http\Request;

class AdminController extends Controller
{
    public function dashboard()
    {
        return view('admin.dashboard', ['data' => $this->api->get('admin/dashboard')]);
    }

    /** Ambil satu halaman daftar beserta info untuk tombol sebelumnya dan berikutnya. */
    private function listing(Request $request, string $url, array $filters): array
    {
        $page = max((int) $request->query('page', 1), 1);
        $filters = array_filter($filters, fn ($v) => $v !== null && $v !== '');
        [$rows, $total] = $this->api->page($url, $filters + ['page' => $page]);

        return [$rows, ['page' => $page, 'last' => $total === null ? 1 : max((int) ceil($total / 50), 1), 'total' => $total, 'query' => $filters]];
    }

    // ===== CRUD seragam, diatur lewat config/siasat.php =====

    private function resource(Request $request): array
    {
        $name = $request->route()->defaults['resource'];

        return [$name, config('siasat.resources')[$name]];
    }

    /** Ambil id dari URL (parameter "resource" ikut terbawa sehingga tidak dibaca lewat argumen). */
    private function id(Request $request): int
    {
        return (int) $request->route('id');
    }

    private function fields(array $config, bool $editing): array
    {
        return $config['fields'] + ($config[$editing ? 'edit_only' : 'create_only'] ?? []);
    }

    private function payload(Request $request, array $fields): array
    {
        $data = [];
        foreach ($fields as $key => $field) {
            $data[$key] = $field['type'] === 'checkbox' ? $request->has($key) : $request->input($key);
        }

        return $data;
    }

    public function index(Request $request)
    {
        [$name, $config] = $this->resource($request);

        [$rows, $pager] = $this->listing($request, "admin/$name", $request->only(['q']));

        return view('admin.resource-index', [
            'name' => $name,
            'config' => $config,
            'rows' => $rows,
            'pager' => $pager,
            'options' => $this->api->get('admin/options'),
            'q' => $request->query('q'),
        ]);
    }

    public function create(Request $request)
    {
        [$name, $config] = $this->resource($request);

        return view('admin.resource-form', [
            'name' => $name, 'config' => $config, 'row' => [], 'id' => null,
            'fields' => $this->fields($config, false), 'options' => $this->api->get('admin/options'),
        ]);
    }

    public function store(Request $request)
    {
        [$name, $config] = $this->resource($request);
        $result = $this->api->post("admin/$name", $this->payload($request, $this->fields($config, false)));

        return redirect()->route("admin.res.$name")->with('status', $result['message']);
    }

    public function edit(Request $request)
    {
        [$name, $config] = $this->resource($request);
        $id = $this->id($request);

        return view('admin.resource-form', [
            'name' => $name, 'config' => $config, 'id' => $id, 'row' => $this->api->get("admin/$name/$id"),
            'fields' => $this->fields($config, true), 'options' => $this->api->get('admin/options'),
        ]);
    }

    public function update(Request $request)
    {
        [$name, $config] = $this->resource($request);
        $result = $this->api->put("admin/$name/".$this->id($request), $this->payload($request, $this->fields($config, true)));

        return redirect()->route("admin.res.$name")->with('status', $result['message']);
    }

    public function destroy(Request $request)
    {
        [$name] = $this->resource($request);

        return $this->done($this->api->delete("admin/$name/".$this->id($request)));
    }

    public function activatePeriod($id)
    {
        return $this->done($this->api->post("admin/periods/$id/activate"));
    }

    public function administration($id)
    {
        return view('admin.administration', ['data' => $this->api->get("admin/administrations/$id")]);
    }

    // ===== Kelas dan jadwal =====

    public function classes(Request $request)
    {
        return view('admin.classes', [
            'data' => $this->api->get('admin/classes', $request->only(['period_id'])),
            'options' => $this->api->get('admin/options'),
        ]);
    }

    public function storeClass(Request $request)
    {
        $result = $this->api->post('admin/classes', $request->only(['course_id', 'academic_period_id', 'class_code', 'quota']));

        return redirect()->route('admin.classes.show', $result['id'])->with('status', 'Kelas dibuka. Lengkapi dosen dan jadwalnya.');
    }

    public function showClass($id)
    {
        return view('admin.class', ['class' => $this->api->get("admin/classes/$id"), 'options' => $this->api->get('admin/options')]);
    }

    public function updateClass(Request $request, $id)
    {
        return $this->done($this->api->put("admin/classes/$id", $request->only(['class_code', 'quota'])));
    }

    public function destroyClass($id)
    {
        $result = $this->api->delete("admin/classes/$id");

        return redirect()->route('admin.classes')->with('status', $result['message']);
    }

    public function addLecturer(Request $request, $id)
    {
        return $this->done($this->api->post("admin/classes/$id/lecturers", $request->only(['lecturer_id', 'role'])));
    }

    public function removeLecturer($id)
    {
        return $this->done($this->api->delete("admin/class-lecturers/$id"));
    }

    public function addSchedule(Request $request, $id)
    {
        return $this->done($this->api->post("admin/classes/$id/schedules", $request->only(['room_id', 'day_of_week', 'start_time', 'end_time'])));
    }

    public function removeSchedule($id)
    {
        return $this->done($this->api->delete("admin/schedules/$id"));
    }

    // ===== Tagihan =====

    public function invoices(Request $request)
    {
        [$invoices, $pager] = $this->listing($request, 'admin/invoices', $request->only(['q', 'status']));

        return view('admin.invoices', [
            'invoices' => $invoices,
            'pager' => $pager,
            'q' => $request->query('q'),
            'status' => $request->query('status'),
        ]);
    }

    public function createInvoice()
    {
        return view('admin.invoice-form', ['invoice' => null, 'options' => $this->api->get('admin/options')]);
    }

    public function showInvoice($id)
    {
        return view('admin.invoice-form', ['invoice' => $this->api->get("admin/invoices/$id"), 'options' => []]);
    }

    private function items(Request $request): array
    {
        return array_values(array_filter(
            $request->input('items', []),
            fn ($item) => ! empty($item['component_name']) || ! empty($item['amount'])
        ));
    }

    public function storeInvoice(Request $request)
    {
        $result = $this->api->post('admin/invoices', $request->only(['student_id', 'academic_period_id', 'invoice_type', 'due_date']) + ['items' => $this->items($request)]);

        return redirect()->route('admin.invoices')->with('status', $result['message']);
    }

    public function updateInvoice(Request $request, $id)
    {
        return $this->done($this->api->put("admin/invoices/$id", $request->only(['due_date']) + ['items' => $this->items($request)]));
    }

    public function cancelInvoice($id)
    {
        return $this->done($this->api->post("admin/invoices/$id/cancel"));
    }

    // ===== Keaktifan =====

    public function activities(Request $request)
    {
        [$rows, $pager] = $this->listing($request, 'admin/activities', $request->only(['q']));

        return view('admin.activities', [
            'rows' => $rows,
            'pager' => $pager,
            'options' => $this->api->get('admin/options'),
            'q' => $request->query('q'),
        ]);
    }

    public function storeActivity(Request $request)
    {
        return $this->done($this->api->post('admin/activities', $request->only(['student_id', 'category_id', 'activity_name', 'activity_date', 'points', 'note'])));
    }

    public function destroyActivity($id)
    {
        return $this->done($this->api->delete("admin/activities/$id"));
    }
}
