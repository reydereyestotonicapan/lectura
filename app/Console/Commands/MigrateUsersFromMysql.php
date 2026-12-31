<?php

namespace App\Console\Commands;

use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;

class MigrateUsersFromMysql extends Command
{
    protected $signature = 'db:migrate-users-from-mysql
                            {--dry-run : Show what would happen without writing anything}
                            {--force : Skip the confirmation prompt}';

    protected $description = 'Copy users and their roles from the mysql connection into pgsql_stage';

    public function handle(): int
    {
        if (! config('database.connections.mysql.database')) {
            $this->error('MySQL connection (mysql) is not configured in your .env.');
            return self::FAILURE;
        }

        if (! config('database.connections.pgsql_stage.url')) {
            $this->error('STAGE_DB_URL is not set in your .env file.');
            return self::FAILURE;
        }

        $dry = (bool) $this->option('dry-run');

        if ($dry) {
            $this->warn('DRY-RUN mode — no changes will be written.');
        }

        $mysql = DB::connection('mysql');
        $stage = DB::connection('pgsql_stage');

        // ── 1. Load source data ──────────────────────────────────────────────

        $mysqlUsers = $mysql->table('users')->get()->keyBy('id');
        $mysqlRoles = $mysql->table('roles')->get()->keyBy('id');
        $mysqlPivots = $mysql->table('model_has_roles')
            ->where('model_type', 'App\\Models\\User')
            ->get();

        $this->info("MySQL → {$mysqlUsers->count()} users, {$mysqlPivots->count()} role assignments.");

        if ($mysqlUsers->isEmpty()) {
            $this->warn('No users found in MySQL — nothing to migrate.');
            return self::SUCCESS;
        }

        // ── 2. Confirm ───────────────────────────────────────────────────────

        if (! $dry && ! $this->option('force')) {
            if (! $this->confirm("Write to pgsql_stage? This will upsert users by email and add missing role assignments.")) {
                $this->line('Aborted.');
                return self::SUCCESS;
            }
        }

        // ── 3. Resolve role IDs in pgsql_stage by name ──────────────────────
        // MySQL role IDs may differ from pgsql_stage role IDs — map by name.

        $stageRolesByName = $stage->table('roles')->get()->keyBy('name');

        $missingRoles = [];
        foreach ($mysqlRoles as $role) {
            if (! isset($stageRolesByName[$role->name])) {
                $missingRoles[] = $role->name;
            }
        }

        if (! empty($missingRoles)) {
            $this->warn('The following roles exist in MySQL but not in pgsql_stage:');
            foreach ($missingRoles as $name) {
                $this->line("  - {$name}");
            }
            $this->warn('Users assigned only to these roles will be migrated without a role.');
        }

        // ── 4. Upsert users ──────────────────────────────────────────────────

        $usersInserted = 0;
        $usersUpdated  = 0;
        $usersSkipped  = 0;

        // Snapshot existing stage users by email for conflict resolution.
        $stageUsersByEmail = $stage->table('users')->get()->keyBy('email');

        foreach ($mysqlUsers as $user) {
            // Columns that exist in MySQL and are safe to write on both insert and update.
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

            // firebase_uid was introduced after the MySQL backup was taken.
            // For inserts we set it to null (the user never authenticated via Firebase
            // in the old system). For updates we deliberately omit it so we never
            // overwrite a real firebase_uid that was already set in pgsql_stage.
            $insertPayload = array_merge($coreFields, ['firebase_uid' => null]);
            $updatePayload = $coreFields;

            $exists = isset($stageUsersByEmail[$user->email]);

            if ($dry) {
                $this->line($exists
                    ? "  [UPDATE] {$user->email}"
                    : "  [INSERT] {$user->email}");
                $exists ? $usersUpdated++ : $usersInserted++;
                continue;
            }

            if ($exists) {
                $stage->table('users')
                    ->where('email', $user->email)
                    ->update($updatePayload);
                $usersUpdated++;
            } else {
                $stage->table('users')->insert($insertPayload);
                $usersInserted++;
            }
        }

        // Reload stage users after upsert to get fresh IDs (needed for pivot).
        if (! $dry) {
            $stageUsersByEmail = $stage->table('users')
                ->whereIn('email', $mysqlUsers->pluck('email')->all())
                ->get()
                ->keyBy('email');
        }

        // ── 5. Sync model_has_roles ──────────────────────────────────────────

        $rolesInserted = 0;
        $rolesSkipped  = 0;

        foreach ($mysqlPivots as $pivot) {
            $mysqlUser = $mysqlUsers->get($pivot->model_id);
            if (! $mysqlUser) {
                continue; // Orphaned pivot row in MySQL — skip.
            }

            $mysqlRole = $mysqlRoles->get($pivot->role_id);
            if (! $mysqlRole) {
                continue;
            }

            $stageRole = $stageRolesByName[$mysqlRole->name] ?? null;
            if (! $stageRole) {
                continue; // Role missing in stage, warned above.
            }

            if ($dry) {
                $this->line("  [ROLE] {$mysqlUser->email} → {$mysqlRole->name}");
                $rolesInserted++;
                continue;
            }

            $stageUser = $stageUsersByEmail[$mysqlUser->email] ?? null;
            if (! $stageUser) {
                continue; // Shouldn't happen after the upsert, but be safe.
            }

            $alreadyHasRole = $stage->table('model_has_roles')
                ->where('role_id', $stageRole->id)
                ->where('model_type', 'App\\Models\\User')
                ->where('model_id', $stageUser->id)
                ->exists();

            if ($alreadyHasRole) {
                $rolesSkipped++;
                continue;
            }

            $stage->table('model_has_roles')->insert([
                'role_id'    => $stageRole->id,
                'model_type' => 'App\\Models\\User',
                'model_id'   => $stageUser->id,
            ]);
            $rolesInserted++;
        }

        // ── 6. Reset the users sequence ──────────────────────────────────────

        if (! $dry) {
            $this->resetUsersSequence($stage);
        }

        // ── 7. Summary ───────────────────────────────────────────────────────

        $this->newLine();
        $prefix = $dry ? '[DRY-RUN] ' : '';
        $this->info("{$prefix}Users   → {$usersInserted} inserted, {$usersUpdated} updated.");
        $this->info("{$prefix}Roles   → {$rolesInserted} assigned, {$rolesSkipped} already existed.");

        return self::SUCCESS;
    }

    private function resetUsersSequence(\Illuminate\Database\Connection $stage): void
    {
        try {
            $seq = $stage->selectOne("SELECT pg_get_serial_sequence('users', 'id') AS seq");
            if ($seq?->seq) {
                $stage->statement("SELECT setval(?, COALESCE((SELECT MAX(id) FROM users), 1))", [$seq->seq]);
                $this->line('  → users sequence reset.');
            }
        } catch (\Throwable $e) {
            $this->warn('Could not reset users sequence: ' . $e->getMessage());
        }
    }
}
