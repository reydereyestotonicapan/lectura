<?php

namespace App\Console\Commands;

use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;

class MigrateUsersFromStage extends Command
{
    protected $signature = 'db:migrate-users-from-stage
                            {--dry-run : Show what would happen without writing anything}
                            {--force : Skip the confirmation prompt}';

    protected $description = 'Copy users and their roles from pgsql_stage into pgsql_prod';

    public function handle(): int
    {
        if (! config('database.connections.pgsql_stage.url')) {
            $this->error('STAGE_DB_URL is not set in your .env file.');
            return self::FAILURE;
        }

        if (! config('database.connections.pgsql_prod.url')) {
            $this->error('PROD_DB_URL is not set in your .env file.');
            return self::FAILURE;
        }

        $dry = (bool) $this->option('dry-run');

        if ($dry) {
            $this->warn('DRY-RUN mode — no changes will be written.');
        }

        $stage = DB::connection('pgsql_stage');
        $prod  = DB::connection('pgsql_prod');

        // ── 1. Load source data ──────────────────────────────────────────────

        $stageUsers  = $stage->table('users')->get()->keyBy('id');
        $stageRoles  = $stage->table('roles')->get()->keyBy('id');
        $stagePivots = $stage->table('model_has_roles')
            ->where('model_type', 'App\\Models\\User')
            ->get();

        $this->info("Stage → {$stageUsers->count()} users, {$stagePivots->count()} role assignments.");

        if ($stageUsers->isEmpty()) {
            $this->warn('No users found in stage — nothing to migrate.');
            return self::SUCCESS;
        }

        // ── 2. Confirm ───────────────────────────────────────────────────────

        if (! $dry && ! $this->option('force')) {
            if (! $this->confirm('Write to pgsql_prod? This will upsert users by email and add missing role assignments.')) {
                $this->line('Aborted.');
                return self::SUCCESS;
            }
        }

        // ── 3. Resolve role IDs in pgsql_prod by name ───────────────────────
        // Stage role IDs may differ from prod role IDs — map by name.

        $prodRolesByName = $prod->table('roles')->get()->keyBy('name');

        $missingRoles = [];
        foreach ($stageRoles as $role) {
            if (! isset($prodRolesByName[$role->name])) {
                $missingRoles[] = $role->name;
            }
        }

        if (! empty($missingRoles)) {
            $this->warn('The following roles exist in stage but not in prod:');
            foreach ($missingRoles as $name) {
                $this->line("  - {$name}");
            }
            $this->warn('Users assigned only to these roles will be migrated without a role.');
        }

        // ── 4. Upsert users ──────────────────────────────────────────────────

        $usersInserted = 0;
        $usersUpdated  = 0;

        $prodUsersByEmail = $prod->table('users')->get()->keyBy('email');

        foreach ($stageUsers as $user) {
            $coreFields = [
                'name'              => $user->name,
                'email'             => $user->email,
                'password'          => $user->password,
                'settings'          => $user->settings ?? null,
                'email_verified_at' => $user->email_verified_at,
                'remember_token'    => $user->remember_token ?? null,
                'created_at'        => $user->created_at,
                'updated_at'        => $user->updated_at,
            ];

            // Never overwrite an existing firebase_uid in prod.
            $insertPayload = array_merge($coreFields, ['firebase_uid' => $user->firebase_uid ?? null]);
            $updatePayload = $coreFields;

            $exists = isset($prodUsersByEmail[$user->email]);

            if ($dry) {
                $this->line($exists
                    ? "  [UPDATE] {$user->email}"
                    : "  [INSERT] {$user->email}");
                $exists ? $usersUpdated++ : $usersInserted++;
                continue;
            }

            if ($exists) {
                $prod->table('users')
                    ->where('email', $user->email)
                    ->update($updatePayload);
                $usersUpdated++;
            } else {
                $prod->table('users')->insert($insertPayload);
                $usersInserted++;
            }
        }

        // Reload prod users after upsert to get fresh IDs (needed for pivot).
        if (! $dry) {
            $prodUsersByEmail = $prod->table('users')
                ->whereIn('email', $stageUsers->pluck('email')->all())
                ->get()
                ->keyBy('email');
        }

        // ── 5. Sync model_has_roles ──────────────────────────────────────────

        $rolesInserted = 0;
        $rolesSkipped  = 0;

        foreach ($stagePivots as $pivot) {
            $stageUser = $stageUsers->get($pivot->model_id);
            if (! $stageUser) {
                continue;
            }

            $stageRole = $stageRoles->get($pivot->role_id);
            if (! $stageRole) {
                continue;
            }

            $prodRole = $prodRolesByName[$stageRole->name] ?? null;
            if (! $prodRole) {
                continue;
            }

            if ($dry) {
                $this->line("  [ROLE] {$stageUser->email} → {$stageRole->name}");
                $rolesInserted++;
                continue;
            }

            $prodUser = $prodUsersByEmail[$stageUser->email] ?? null;
            if (! $prodUser) {
                continue;
            }

            $alreadyHasRole = $prod->table('model_has_roles')
                ->where('role_id', $prodRole->id)
                ->where('model_type', 'App\\Models\\User')
                ->where('model_id', $prodUser->id)
                ->exists();

            if ($alreadyHasRole) {
                $rolesSkipped++;
                continue;
            }

            $prod->table('model_has_roles')->insert([
                'role_id'    => $prodRole->id,
                'model_type' => 'App\\Models\\User',
                'model_id'   => $prodUser->id,
            ]);
            $rolesInserted++;
        }

        // ── 6. Reset the users sequence ──────────────────────────────────────

        if (! $dry) {
            $this->resetUsersSequence($prod);
        }

        // ── 7. Summary ───────────────────────────────────────────────────────

        $this->newLine();
        $prefix = $dry ? '[DRY-RUN] ' : '';
        $this->info("{$prefix}Users   → {$usersInserted} inserted, {$usersUpdated} updated.");
        $this->info("{$prefix}Roles   → {$rolesInserted} assigned, {$rolesSkipped} already existed.");

        return self::SUCCESS;
    }

    private function resetUsersSequence(\Illuminate\Database\Connection $prod): void
    {
        try {
            $seq = $prod->selectOne("SELECT pg_get_serial_sequence('users', 'id') AS seq");
            if ($seq?->seq) {
                $prod->statement("SELECT setval(?, COALESCE((SELECT MAX(id) FROM users), 1))", [$seq->seq]);
                $this->line('  → users sequence reset.');
            }
        } catch (\Throwable $e) {
            $this->warn('Could not reset users sequence: ' . $e->getMessage());
        }
    }
}
