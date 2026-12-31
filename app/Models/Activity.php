<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Casts\Attribute;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Storage;

class Activity extends Model
{
    use HasFactory;

    public const IMAGE_DISK = 's3';

    public const IMAGE_URL_TTL_MINUTES = 60;

    protected $fillable = [
        'name',
        'place',
        'scheduled_at',
        'ends_at',
        'link_url',
        'image',
        'ministry_id',
        'created_by',
    ];

    protected $casts = [
        'scheduled_at' => 'datetime',
        'ends_at' => 'datetime',
    ];

    public function ministry(): BelongsTo
    {
        return $this->belongsTo(Ministry::class);
    }

    public function creator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by');
    }

    public function readers(): BelongsToMany
    {
        return $this->belongsToMany(User::class)->withPivot('read_at');
    }

    public function scopeSoonestFirst(Builder $builder): Builder
    {
        return $builder->orderBy('scheduled_at');
    }

    /**
     * Activities whose day has not passed yet: visible until the end of the day
     * they finish (ends_at when set, otherwise the day of scheduled_at), so an
     * activity stays listed all day long even after it starts.
     */
    public function scopeUpcoming(Builder $builder, ?Carbon $now = null): Builder
    {
        $startOfToday = ($now ?? Carbon::now())->copy()->startOfDay();

        return $builder->where(static fn (Builder $query) => $query
            ->where('ends_at', '>=', $startOfToday)
            ->orWhere(static fn (Builder $query) => $query
                ->whereNull('ends_at')
                ->where('scheduled_at', '>=', $startOfToday)));
    }

    /**
     * Adds `is_read` for the given user. Guests have no read state to track,
     * so for them every activity comes back as read (no unread markers).
     */
    public function scopeWithIsReadFor(Builder $builder, ?User $user): Builder
    {
        if ($user === null) {
            return $builder->selectRaw($builder->getQuery()->from.'.*, 1 as is_read');
        }

        $userId = $user->getKey();

        return $builder->withExists([
            'readers as is_read' => static fn (Builder $query) => $query->whereKey($userId),
        ]);
    }

    public function scopeUnreadFor(Builder $builder, User $user): Builder
    {
        $userId = $user->getKey();

        return $builder->whereDoesntHave(
            'readers',
            static fn (Builder $query) => $query->whereKey($userId)
        );
    }

    public function markAsReadBy(User $user): void
    {
        if ($this->readers()->whereKey($user->getKey())->exists()) {
            return;
        }

        try {
            $this->readers()->attach($user->getKey(), ['read_at' => now()]);
        } catch (UniqueConstraintViolationException) {
            // A concurrent request already stored the read state; keep its original read_at.
        }
    }

    /**
     * @return Attribute<?string, never>
     */
    protected function imageUrl(): Attribute
    {
        return Attribute::get(fn (): ?string => $this->image
            ? Storage::disk(self::IMAGE_DISK)->temporaryUrl(
                $this->image,
                now()->addMinutes(self::IMAGE_URL_TTL_MINUTES)
            )
            : null);
    }
}
