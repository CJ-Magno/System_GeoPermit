<?php

namespace App\Http\Controllers;

use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Validation\Rules\Password;

class UserController extends Controller
{
    public function index()
    {
        $users = User::with('role')->orderBy('first_name')->paginate(50);
        $users->getCollection()->transform(fn($u) => $this->formatUser($u));
        return response()->json([
            'data' => $users->items(),
            'meta' => ['current_page' => $users->currentPage(), 'last_page' => $users->lastPage(), 'total' => $users->total(), 'per_page' => $users->perPage()],
        ]);
    }

    public function store(Request $request)
    {
        $data = $request->validate([
            'first_name' => 'required|string|max:100',
            'last_name' => 'required|string|max:100',
            'email' => 'required|email|unique:users,email',
            'role_id' => 'required|exists:roles,role_id',
            'password' => ['required', Password::min(8)],
        ]);

        $user = User::create($data);
        return response()->json($this->formatUser($user->load('role')), 201);
    }

    public function update(Request $request, $id)
    {
        $user = User::findOrFail($id);

        $data = $request->validate([
            'first_name' => 'sometimes|required|string|max:100',
            'last_name' => 'sometimes|required|string|max:100',
            'email' => "sometimes|required|email|unique:users,email,$id,user_id",
            'role_id' => 'sometimes|required|exists:roles,role_id',
            'is_active' => 'sometimes|boolean',
            'password' => ['sometimes', 'nullable', Password::min(8)],
        ]);

        if (isset($data['password']) && empty($data['password'])) {
            unset($data['password']);
        }

        $user->update($data);
        return response()->json($this->formatUser($user->load('role')));
    }

    private function formatUser(User $u): array
    {
        return [
            'user_id' => $u->user_id,
            'role_id' => $u->role_id,
            'role_name' => $u->role?->role_name,
            'first_name' => $u->first_name,
            'last_name' => $u->last_name,
            'email' => $u->email,
            'is_active' => $u->is_active,
            'created_at' => $u->created_at,
            'updated_at' => $u->updated_at,
        ];
    }
}
