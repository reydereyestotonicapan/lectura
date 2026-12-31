<?php

namespace App\Providers;

use App\Models\DayChapter;
use App\Observers\DayChapterObserver;
use Illuminate\Auth\Middleware\Authenticate;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;
use Illuminate\Support\Facades\URL;
use Illuminate\Support\ServiceProvider;

class AppServiceProvider extends ServiceProvider
{
    /**
     * Register any application services.
     */
    public function register(): void
    {
        //
    }

    /**
     * Bootstrap any application services.
     */
    public function boot(): void
    {
        Model::preventLazyLoading();

        // Behind CloudFront, Railway rewrites Host and X-Forwarded-Host to its own
        // domain, so links are built from APP_URL instead of the request host.
        $appUrl = (string) config('app.url');
        if (str_starts_with($appUrl, 'https://')) {
            URL::forceRootUrl($appUrl);
            URL::forceScheme('https');
        }

        // Register observers
        DayChapter::observe(DayChapterObserver::class);

        // Register route model binding for chapter parameter to DayChapter model
        Route::model('chapter', DayChapter::class);

        Authenticate::redirectUsing(function (Request $request) {
            if ($request->is('api/*')) {
                return null;
            }

            return route('filament.admin.auth.login');
        });
    }
}
