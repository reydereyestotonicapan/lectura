<?php

namespace App\Filament\Resources;

use App\Filament\Resources\ActivityResource\Pages;
use App\Models\Activity;
use Closure;
use Filament\Forms;
use Filament\Forms\Form;
use Filament\Forms\Get;
use Filament\Forms\Set;
use Filament\Resources\Resource;
use Filament\Tables;
use Filament\Tables\Filters\SelectFilter;
use Filament\Tables\Table;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Arr;
use Illuminate\Support\Carbon;

class ActivityResource extends Resource
{
    public const TIME_INTERVAL_MINUTES = 60;

    public const MINUTES_PER_HOUR = 60;

    public const MINUTES_PER_DAY = 1440;

    public const TIME_FORMAT = 'H:i';

    public const DATE_FORMAT = 'Y-m-d';

    public const DATE_DISPLAY_FORMAT = 'd/m/Y';

    public const DATE_TIME_DISPLAY_FORMAT = 'd/m/Y H:i';

    public const DATE_TIME_STORAGE_FORMAT = 'Y-m-d H:i:s';

    public const TIME_FORMAT_HINT = 'Formato de 24 horas (00:00 a 23:59)';

    public const END_BEFORE_START_MESSAGE = 'La hora de fin debe ser posterior a la hora de inicio.';

    public const INVALID_TIME_MESSAGE = 'Seleccione una hora de la lista.';

    public const LINK_URL_MAX_LENGTH = 2048;

    public const LINK_URL_RULES = ['url:https'];

    public const LINK_VALIDATION_MESSAGE = 'El enlace debe ser una URL válida que empiece con https://';

    public const LINK_TOO_LONG_MESSAGE = 'El enlace no puede tener más de 2048 caracteres.';

    public const LINK_HELPER_TEXT = 'Opcional. Enlace de YouTube, Facebook, Google Meet u otro. Debe empezar con https://';

    protected static ?string $model = Activity::class;

    protected static ?string $navigationIcon = 'heroicon-o-calendar-days';

    protected static ?string $modelLabel = 'Actividad';

    protected static ?string $pluralModelLabel = 'Actividades';

    protected static ?string $navigationLabel = 'Actividades';

    public static function form(Form $form): Form
    {
        return $form
            ->schema([
                Forms\Components\Grid::make(2)
                    ->schema([
                        Forms\Components\Section::make()
                            ->schema([
                                Forms\Components\TextInput::make('name')
                                    ->label('Nombre')
                                    ->required()
                                    ->maxLength(255),
                                Forms\Components\TextInput::make('place')
                                    ->label('Lugar')
                                    ->required()
                                    ->maxLength(255),
                                Forms\Components\Grid::make(3)
                                    ->schema([
                                        Forms\Components\DatePicker::make('date')
                                            ->label('Fecha')
                                            ->required()
                                            ->native(false)
                                            ->displayFormat(self::DATE_DISPLAY_FORMAT)
                                            ->format(self::DATE_FORMAT)
                                            ->closeOnDateSelection(),
                                        Forms\Components\Select::make('start_time')
                                            ->label('Hora de inicio')
                                            ->required()
                                            ->native(false)
                                            ->searchable()
                                            ->live()
                                            ->options(static fn (?Model $record): array => self::startTimeOptions($record))
                                            ->in(static fn (?Model $record): array => array_keys(self::startTimeOptions($record)))
                                            ->validationMessages(['in' => self::INVALID_TIME_MESSAGE])
                                            ->helperText(self::TIME_FORMAT_HINT)
                                            ->afterStateUpdated(static function (Get $get, Set $set): void {
                                                if (! self::endTimeIsAfterStart($get('start_time'), $get('end_time'))) {
                                                    $set('end_time', null);
                                                }
                                            }),
                                        Forms\Components\Select::make('end_time')
                                            ->label('Hora de fin (opcional)')
                                            ->native(false)
                                            ->searchable()
                                            ->options(static fn (Get $get, ?Model $record): array => self::endTimeOptions($get('start_time'), $record))
                                            ->in(static fn (Get $get, ?Model $record): array => array_keys(self::endTimeOptions($get('start_time'), $record)))
                                            ->validationMessages(['in' => self::INVALID_TIME_MESSAGE])
                                            ->rule(static fn (Get $get): Closure => static function (string $attribute, mixed $value, Closure $fail) use ($get): void {
                                                if (! self::endTimeIsAfterStart($get('start_time'), $value)) {
                                                    $fail(self::END_BEFORE_START_MESSAGE);
                                                }
                                            })
                                            ->helperText(self::TIME_FORMAT_HINT),
                                    ]),
                                Forms\Components\TextInput::make('link_url')
                                    ->label('Enlace')
                                    ->type('url')
                                    ->maxLength(self::LINK_URL_MAX_LENGTH)
                                    ->rules(self::LINK_URL_RULES)
                                    ->validationMessages([
                                        'url' => self::LINK_VALIDATION_MESSAGE,
                                        'max' => self::LINK_TOO_LONG_MESSAGE,
                                    ])
                                    ->helperText(self::LINK_HELPER_TEXT)
                                    ->dehydrateStateUsing(static fn (?string $state): ?string => filled($state) ? $state : null),
                                Forms\Components\Select::make('ministry_id')
                                    ->label('Ministerio que invita')
                                    ->relationship('ministry', 'ministry_name')
                                    ->searchable()
                                    ->preload()
                                    ->required(),
                            ])
                            ->columnSpan(1),

                        Forms\Components\Section::make('Imagen')
                            ->schema([
                                Forms\Components\FileUpload::make('image')
                                    ->label('Imagen de la actividad')
                                    ->image()
                                    ->disk('s3')
                                    ->directory('activities')
                                    ->visibility('private')
                                    ->imagePreviewHeight('300')
                                    ->panelLayout('integrated')
                                    ->uploadingMessage('Subiendo imagen...')
                                    ->removeUploadedFileButtonPosition('top-right'),
                            ])
                            ->columnSpan(1),
                    ]),
            ]);
    }

    /**
     * @return array<string, string>
     */
    public static function buildTimeOptions(int $intervalMinutes = self::TIME_INTERVAL_MINUTES): array
    {
        return collect(range(0, self::MINUTES_PER_DAY - 1, $intervalMinutes))
            ->mapWithKeys(static function (int $minuteOfDay): array {
                $time = sprintf('%02d:%02d', intdiv($minuteOfDay, self::MINUTES_PER_HOUR), $minuteOfDay % self::MINUTES_PER_HOUR);

                return [$time => $time];
            })
            ->all();
    }

    /**
     * @param  array<string, string>  $options
     * @return array<string, string>
     */
    public static function optionsAfter(?string $startTime, array $options): array
    {
        if (blank($startTime)) {
            return [];
        }

        return array_filter($options, static fn (string $time): bool => $time > $startTime);
    }

    /**
     * @param  array<string, string>  $options
     * @return array<string, string>
     */
    public static function includeStoredTime(array $options, ?string $storedTime): array
    {
        if (blank($storedTime)) {
            return $options;
        }

        $options[$storedTime] = $storedTime;
        ksort($options);

        return $options;
    }

    public static function extractDate(mixed $dateTime): ?string
    {
        return blank($dateTime)
            ? null
            : Carbon::parse($dateTime)->setTimezone(config('app.timezone'))->format(self::DATE_FORMAT);
    }

    public static function extractTime(mixed $dateTime): ?string
    {
        return blank($dateTime)
            ? null
            : Carbon::parse($dateTime)->setTimezone(config('app.timezone'))->format(self::TIME_FORMAT);
    }

    public static function combineDateAndTime(?string $date, ?string $time): ?string
    {
        if (blank($date) || blank($time)) {
            return null;
        }

        return Carbon::parse("{$date} {$time}", config('app.timezone'))->format(self::DATE_TIME_STORAGE_FORMAT);
    }

    public static function endTimeIsAfterStart(?string $startTime, ?string $endTime): bool
    {
        return blank($endTime) || blank($startTime) || $endTime > $startTime;
    }

    /**
     * @return array<string, string>
     */
    public static function startTimeOptions(?Model $record): array
    {
        return self::includeStoredTime(self::buildTimeOptions(), self::extractTime($record?->scheduled_at));
    }

    /**
     * @return array<string, string>
     */
    public static function endTimeOptions(?string $startTime, ?Model $record): array
    {
        $options = self::includeStoredTime(self::buildTimeOptions(), self::extractTime($record?->ends_at));

        return self::optionsAfter($startTime, $options);
    }

    /**
     * @param  array<string, mixed>  $data
     * @return array<string, mixed>
     */
    public static function fillScheduleFields(array $data): array
    {
        return [
            ...$data,
            'date' => self::extractDate($data['scheduled_at'] ?? null),
            'start_time' => self::extractTime($data['scheduled_at'] ?? null),
            'end_time' => self::extractTime($data['ends_at'] ?? null),
        ];
    }

    /**
     * @param  array<string, mixed>  $data
     * @return array<string, mixed>
     */
    public static function mergeScheduleFields(array $data): array
    {
        $data['scheduled_at'] = self::combineDateAndTime($data['date'] ?? null, $data['start_time'] ?? null);
        $data['ends_at'] = self::combineDateAndTime($data['date'] ?? null, $data['end_time'] ?? null);

        return Arr::except($data, ['date', 'start_time', 'end_time']);
    }

    public static function table(Table $table): Table
    {
        return $table
            ->columns([
                Tables\Columns\TextColumn::make('name')
                    ->label('Nombre')
                    ->searchable()
                    ->sortable(),
                Tables\Columns\TextColumn::make('place')
                    ->label('Lugar')
                    ->searchable(),
                Tables\Columns\TextColumn::make('scheduled_at')
                    ->label('Fecha y hora de inicio (24 h)')
                    ->dateTime(self::DATE_TIME_DISPLAY_FORMAT)
                    ->sortable(),
                Tables\Columns\TextColumn::make('ends_at')
                    ->label('Hora de fin (24 h)')
                    ->dateTime(self::TIME_FORMAT)
                    ->placeholder('Sin hora de fin'),
                Tables\Columns\TextColumn::make('ministry.ministry_name')
                    ->label('Ministerio')
                    ->sortable(),
                Tables\Columns\ImageColumn::make('image')
                    ->label('Imagen')
                    ->disk('s3'),
            ])
            ->filters([
                SelectFilter::make('ministry')
                    ->label('Ministerio')
                    ->relationship('ministry', 'ministry_name')
                    ->searchable()
                    ->preload(),
            ])
            ->defaultSort('scheduled_at', 'desc')
            ->actions([
                Tables\Actions\EditAction::make(),
                Tables\Actions\DeleteAction::make(),
            ]);
    }

    public static function getRelations(): array
    {
        return [
            //
        ];
    }

    public static function getPages(): array
    {
        return [
            'index' => Pages\ListActivities::route('/'),
            'create' => Pages\CreateActivity::route('/create'),
            'edit' => Pages\EditActivity::route('/{record}/edit'),
        ];
    }

    public static function getEloquentQuery(): Builder
    {
        return parent::getEloquentQuery()->with('ministry');
    }

    protected static function isLeader(): bool
    {
        return auth()->user()?->hasRole('leader') ?? false;
    }

    public static function shouldRegisterNavigation(): bool
    {
        return static::isLeader();
    }

    public static function canViewAny(): bool
    {
        return static::isLeader();
    }

    public static function canCreate(): bool
    {
        return static::isLeader();
    }

    public static function canView($record): bool
    {
        return static::isLeader();
    }

    public static function canEdit($record): bool
    {
        return static::isLeader();
    }

    public static function canDelete($record): bool
    {
        return static::isLeader();
    }
}
