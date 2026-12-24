<?php

it('serves the virtual prayer status to guests', function () {
    $this->getJson('/api/virtual-prayer')
        ->assertOk()
        ->assertJsonStructure(['data' => ['is_open', 'meet_url', 'message']]);
});
