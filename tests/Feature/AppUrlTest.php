<?php

use App\Providers\AppServiceProvider;
use Illuminate\Support\Facades\URL;

afterEach(function () {
    URL::forceRootUrl(null);
    URL::forceScheme(null);
});

it('redirects to the https APP_URL even when the request host is the origin', function () {
    config(['app.url' => 'https://stage.example.org']);
    (new AppServiceProvider(app()))->boot();

    $this->get('http://origin.up.railway.app/admin')
        ->assertRedirect('https://stage.example.org/admin/login');
});

it('keeps the request host when APP_URL is plain http', function () {
    config(['app.url' => 'http://localhost:8000']);
    (new AppServiceProvider(app()))->boot();

    $this->get('http://10.0.2.2:8000/admin')
        ->assertRedirect('http://10.0.2.2:8000/admin/login');
});
