<?php

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;

uses(RefreshDatabase::class);

beforeEach(function () {
    config(['app.default_user_role' => null]); // role doesn't exist in test DB
});

it('says the email is invalid instead of already registered', function () {
    $this->postJson('/api/auth/register', [
        'name' => 'Prueba',
        'email' => 'correo-sin-arroba',
        'password' => 'secreto123',
        'password_confirmation' => 'secreto123',
    ])
        ->assertStatus(422)
        ->assertJsonPath('errors.email.0', 'Escribe un correo válido, por ejemplo nombre@correo.com.');

    expect(User::count())->toBe(0);
});

it('says the email is already registered when it is taken', function () {
    User::factory()->create(['email' => 'usado@example.com']);

    $this->postJson('/api/auth/register', [
        'name' => 'Prueba',
        'email' => 'usado@example.com',
        'password' => 'secreto123',
        'password_confirmation' => 'secreto123',
    ])
        ->assertStatus(422)
        ->assertJsonPath('errors.email.0', 'Este correo ya está registrado. Inicia sesión.');
});

it('says when the passwords do not match', function () {
    $this->postJson('/api/auth/register', [
        'name' => 'Prueba',
        'email' => 'nuevo@example.com',
        'password' => 'secreto123',
        'password_confirmation' => 'otro12345',
    ])
        ->assertStatus(422)
        ->assertJsonPath('errors.password.0', 'Las contraseñas no coinciden.');
});

it('creates the account and returns a token', function () {
    $this->postJson('/api/auth/register', [
        'name' => 'Prueba',
        'email' => 'nuevo@example.com',
        'password' => 'secreto123',
        'password_confirmation' => 'secreto123',
    ])
        ->assertStatus(201)
        ->assertJsonStructure(['token', 'user' => ['id', 'name', 'email']]);
});
