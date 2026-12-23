<?php

namespace App\Filament\Resources\ActivityResource\Pages;

use App\Filament\Resources\ActivityResource;
use Filament\Actions;
use Filament\Resources\Pages\EditRecord;

class EditActivity extends EditRecord
{
    protected static string $resource = ActivityResource::class;

    protected function mutateFormDataBeforeFill(array $data): array
    {
        return ActivityResource::fillScheduleFields($data);
    }

    protected function mutateFormDataBeforeSave(array $data): array
    {
        return ActivityResource::mergeScheduleFields($data);
    }

    protected function getHeaderActions(): array
    {
        return [
            Actions\DeleteAction::make(),
        ];
    }
}
