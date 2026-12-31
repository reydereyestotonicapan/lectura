<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class ActivityResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'name' => $this->name,
            'place' => $this->place,
            'scheduled_at' => $this->scheduled_at->toIso8601String(),
            'ends_at' => $this->ends_at?->toIso8601String(),
            'link_url' => $this->link_url,
            'image_url' => $this->image_url,
            'ministry' => $this->ministry
                ? ['id' => $this->ministry->id, 'name' => $this->ministry->ministry_name]
                : null,
            'is_read' => (bool) $this->is_read,
        ];
    }
}
