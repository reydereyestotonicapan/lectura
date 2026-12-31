<?php

it('serves the support WhatsApp number to guests, digits only', function () {
    config(['support.whatsapp_number' => '+502 5457-7749']);

    $this->getJson('/api/support')
        ->assertOk()
        ->assertExactJson(['data' => ['whatsapp_number' => '50254577749']]);
});

it('returns null when no support number is configured', function () {
    config(['support.whatsapp_number' => '']);

    $this->getJson('/api/support')
        ->assertOk()
        ->assertJsonPath('data.whatsapp_number', null);
});
