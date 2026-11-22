<?php

namespace App\Policies;

use App\Models\Permit;
use App\Models\User;

class PermitPolicy
{
    public function viewAny(User $user): bool
    {
        return true;
    }

    public function view(User $user, Permit $permit): bool
    {
        return true;
    }

    public function create(User $user): bool
    {
        return $user->canEdit();
    }

    public function update(User $user, Permit $permit): bool
    {
        return $user->canEdit();
    }

    public function delete(User $user, Permit $permit): bool
    {
        return $user->isAdmin();
    }
}
