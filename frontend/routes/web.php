<?php

use App\Http\Controllers\AdminController;
use App\Http\Controllers\AuthController;
use App\Http\Controllers\LecturerController;
use App\Http\Controllers\ReportController;
use App\Http\Controllers\StudentController;
use Illuminate\Support\Facades\Route;

Route::get('/', [AuthController::class, 'root'])->name('root');
Route::get('/login', [AuthController::class, 'showLogin'])->name('login');
Route::post('/login', [AuthController::class, 'login'])->name('login.store');
Route::get('/forgot-password', [AuthController::class, 'showForgot'])->name('password.forgot');
Route::post('/forgot-password', [AuthController::class, 'forgot'])->name('password.email');
Route::get('/reset-password', [AuthController::class, 'showReset'])->name('password.reset');
Route::post('/reset-password', [AuthController::class, 'reset'])->name('password.update');

Route::middleware('role:ANY')->group(function () {
    Route::post('/logout', [AuthController::class, 'logout'])->name('logout');
    Route::get('/password', [AuthController::class, 'editPassword'])->name('password.edit');
    Route::post('/password', [AuthController::class, 'changePassword'])->name('password.change');
    Route::get('/reports/schedule', [ReportController::class, 'schedule'])->name('reports.schedule');
    Route::get('/reports/schedule/download', [ReportController::class, 'schedulePdf'])->name('reports.schedule.pdf');
    Route::get('/reports/payments', [ReportController::class, 'payments'])->name('reports.payments');
    Route::get('/reports/payments/download', [ReportController::class, 'paymentsPdf'])->name('reports.payments.pdf');
});

Route::middleware('role:STUDENT')->prefix('student')->name('student.')->controller(StudentController::class)->group(function () {
    Route::get('/home', 'home')->name('home');
    Route::post('/home', 'saveAdministration')->name('home.save');
    Route::get('/guide', 'guide')->name('guide');
    Route::get('/reregistration', 'reregistration')->name('reregistration');
    Route::post('/reregistration', 'register')->name('reregistration.store');
    Route::get('/courses', 'courses')->name('courses');
    Route::post('/courses', 'enroll')->name('courses.enroll');
    Route::delete('/enrollments/{id}', 'cancel')->name('enrollments.cancel')->whereNumber('id');
    Route::get('/study-card', 'studyCard')->name('card');
    Route::get('/study-results', 'studyResults')->name('results');
    Route::get('/schedule', 'schedule')->name('schedule');
    Route::get('/classes/{id}', 'classDetail')->name('class')->whereNumber('id');
    Route::get('/classes/{id}/participants', 'participants')->name('participants')->whereNumber('id');
    Route::post('/meetings/{id}/attend', 'attend')->name('attend')->whereNumber('id');
    Route::put('/meetings/{id}/feedback', 'feedback')->name('feedback')->whereNumber('id');
    Route::get('/transcript', 'transcript')->name('transcript');
    Route::get('/invoices', 'invoices')->name('invoices');
    Route::post('/invoices/{id}/va', 'requestVa')->name('invoices.va')->whereNumber('id');
    Route::post('/va/{id}/simulate', 'simulate')->name('va.simulate')->whereNumber('id');
    Route::get('/activities', 'activities')->name('activities');
    Route::get('/download/study-card', 'cardPdf')->name('card.pdf');
    Route::get('/download/study-results', 'resultsPdf')->name('results.pdf');
    Route::get('/download/transcript', 'transcriptPdf')->name('transcript.pdf');
    Route::get('/download/invoices/{id}', 'invoicePdf')->name('invoices.pdf')->whereNumber('id');
    Route::get('/download/files/{id}', 'file')->name('file')->whereNumber('id');
});

Route::middleware('role:LECTURER')->prefix('lecturer')->name('lecturer.')->controller(LecturerController::class)->group(function () {
    Route::get('/classes', 'classes')->name('classes');
    Route::get('/classes/{id}', 'classDetail')->name('class')->whereNumber('id');
    Route::post('/classes/{id}/meetings', 'storeMeeting')->name('meetings.store')->whereNumber('id');
    Route::post('/meetings/{id}/open', 'openAttendance')->name('meetings.open')->whereNumber('id');
    Route::post('/meetings/{id}/close', 'closeAttendance')->name('meetings.close')->whereNumber('id');
    Route::get('/meetings/{id}', 'attendance')->name('attendance')->whereNumber('id');
    Route::put('/meetings/{id}', 'updateMeeting')->name('meetings.update')->whereNumber('id');
    Route::put('/meetings/{id}/attendance', 'saveAttendance')->name('attendance.save')->whereNumber('id');
    Route::post('/classes/{id}/files', 'upload')->name('files.store')->whereNumber('id');
    Route::get('/files/{id}', 'file')->name('file')->whereNumber('id');
    Route::delete('/files/{id}', 'deleteFile')->name('files.destroy')->whereNumber('id');
    Route::put('/classes/{id}/grades', 'saveGrades')->name('grades.save')->whereNumber('id');
    Route::get('/advisees', 'advisees')->name('advisees');
    Route::get('/advisees/{id}', 'advisee')->name('advisee')->whereNumber('id');
    Route::get('/advisees/{id}/kkm/{submission}/file', 'adviseeKkmFile')->name('advisee.kkm.file')->whereNumber(['id', 'submission']);
    Route::post('/advisees/{id}', 'decide')->name('advisee.decide')->whereNumber('id');
});

Route::middleware('role:ADMIN')->prefix('admin')->name('admin.')->controller(AdminController::class)->group(function () {
    Route::get('/', 'dashboard')->name('dashboard');

    foreach (['accounts', 'students', 'lecturers', 'faculties', 'study-programs', 'courses', 'rooms', 'grade-scales', 'periods', 'activity-categories'] as $name) {
        Route::get("/$name", 'index')->name("res.$name")->defaults('resource', $name);
        Route::get("/$name/create", 'create')->name("res.$name.create")->defaults('resource', $name);
        Route::post("/$name", 'store')->name("res.$name.store")->defaults('resource', $name);
        Route::get("/$name/{id}/edit", 'edit')->name("res.$name.edit")->defaults('resource', $name)->whereNumber('id');
        Route::put("/$name/{id}", 'update')->name("res.$name.update")->defaults('resource', $name)->whereNumber('id');
        Route::delete("/$name/{id}", 'destroy')->name("res.$name.destroy")->defaults('resource', $name)->whereNumber('id');
    }
    Route::post('/periods/{id}/activate', 'activatePeriod')->name('periods.activate')->whereNumber('id');
    Route::get('/students/{id}/administration', 'administration')->name('administration')->whereNumber('id');

    Route::get('/classes', 'classes')->name('classes');
    Route::post('/classes', 'storeClass')->name('classes.store');
    Route::get('/classes/{id}', 'showClass')->name('classes.show')->whereNumber('id');
    Route::put('/classes/{id}', 'updateClass')->name('classes.update')->whereNumber('id');
    Route::delete('/classes/{id}', 'destroyClass')->name('classes.destroy')->whereNumber('id');
    Route::post('/classes/{id}/lecturers', 'addLecturer')->name('classes.lecturers')->whereNumber('id');
    Route::delete('/class-lecturers/{id}', 'removeLecturer')->name('lecturers.remove')->whereNumber('id');
    Route::post('/classes/{id}/schedules', 'addSchedule')->name('classes.schedules')->whereNumber('id');
    Route::delete('/schedules/{id}', 'removeSchedule')->name('schedules.remove')->whereNumber('id');

    Route::get('/invoices', 'invoices')->name('invoices');
    Route::get('/invoices/create', 'createInvoice')->name('invoices.create');
    Route::post('/invoices', 'storeInvoice')->name('invoices.store');
    Route::get('/invoices/{id}', 'showInvoice')->name('invoices.show')->whereNumber('id');
    Route::put('/invoices/{id}', 'updateInvoice')->name('invoices.update')->whereNumber('id');
    Route::post('/invoices/{id}/cancel', 'cancelInvoice')->name('invoices.cancel')->whereNumber('id');

    Route::get('/activities', 'activities')->name('activities');
    Route::post('/activities', 'storeActivity')->name('activities.store');
    Route::delete('/activities/{id}', 'destroyActivity')->name('activities.destroy')->whereNumber('id');
});

// Pengajuan Poin KKM
Route::middleware('role:STUDENT')->prefix('student')->name('student.')->controller(\App\Http\Controllers\KkmController::class)->group(function () {
    Route::get('/activities/submissions', 'index')->name('activities.submissions');
    Route::get('/activities/submissions/new', 'create')->name('activities.create');
    Route::post('/activities/submissions', 'store')->name('activities.store');
    Route::get('/download/activity-proofs/{id}', 'file')->name('activities.proof')->whereNumber('id');
});

// Verifikasi Pengajuan KKM
Route::middleware('role:ADMIN')->prefix('admin')->name('admin.')->controller(\App\Http\Controllers\AdminKkmController::class)->group(function () {
    Route::get('/kkm', 'index')->name('kkm');
    Route::get('/kkm/{id}/file', 'file')->name('kkm.file')->whereNumber('id');
    Route::post('/kkm/{id}/review', 'review')->name('kkm.review')->whereNumber('id');
});
