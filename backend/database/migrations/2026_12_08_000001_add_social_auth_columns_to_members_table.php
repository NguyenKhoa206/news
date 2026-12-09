<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('members', function (Blueprint $table) {
            if (! Schema::hasColumn('members', 'oauth_provider')) {
                $table->string('oauth_provider', 30)->nullable()->after('password_hash');
            }
            if (! Schema::hasColumn('members', 'oauth_provider_id')) {
                $table->string('oauth_provider_id', 120)->nullable()->after('oauth_provider');
            }
            $table->index(['oauth_provider', 'oauth_provider_id'], 'members_oauth_provider_id_index');
        });
    }

    public function down(): void
    {
        Schema::table('members', function (Blueprint $table) {
            $table->dropIndex('members_oauth_provider_id_index');
            $table->dropColumn(['oauth_provider', 'oauth_provider_id']);
        });
    }
};
