<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\LoginRequest;
use App\Http\Resources\UserResource;
use App\Models\BuildingActivityLog;
use App\Models\Role;
use App\Models\User;
use App\Traits\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Http;
use Illuminate\Validation\Rule;

class AuthController extends Controller
{
    use ApiResponse;

    public function login(LoginRequest $request): JsonResponse
    {
        if (! Auth::attempt($request->only('email', 'password'))) {
            $attempted = User::where('email', $request->email)->first();
            if ($attempted) {
                BuildingActivityLog::write($attempted->user_id, 'auth_failed', [
                    'entity_type' => 'auth',
                    'description' => 'Failed login attempt for: ' . $request->email,
                ]);
            }
            return $this->unauthorized('Invalid username or password.');
        }

        $user = Auth::user();

        if (! $user->is_active) {
            Auth::logout();
            BuildingActivityLog::write($user->user_id, 'auth_failed', [
                'entity_type' => 'auth',
                'description' => 'Login blocked — inactive account: ' . $user->email,
            ]);
            return $this->forbidden('Your account is inactive. Please contact an administrator.');
        }

        $token = $user->createToken('api-token', $this->tokenAbilities($user))->plainTextToken;

        BuildingActivityLog::write($user->user_id, 'auth_login', [
            'entity_type' => 'auth',
            'description' => $user->role_name . ' signed in',
        ]);

        return $this->success([
            'token' => $token,
            'user'  => new UserResource($user),
        ], 'Login successful.');
    }

    private function tokenAbilities(User $user): array
    {
        return match ($user->role_name) {
            'System Administrator' => ['*'],
            'MEO Management'       => ['building:read', 'building:write', 'permit:read', 'permit:write', 'report:read', 'log:read'],
            default                => ['building:read', 'permit:read', 'report:read'],
        };
    }

    public function me(Request $request): JsonResponse
    {
        return $this->success(new UserResource($request->user()));
    }

    public function logout(Request $request): JsonResponse
    {
        $user = $request->user();

        BuildingActivityLog::write($user->user_id, 'auth_logout', [
            'entity_type' => 'auth',
            'description' => $user->role_name . ' signed out',
        ]);

        $user->currentAccessToken()->delete();

        return $this->success(null, 'Logged out successfully.');
    }

    public function register(Request $request): JsonResponse
    {
        $data = $request->validate([
            'first_name'            => 'required|string|max:100',
            'last_name'             => 'required|string|max:100',
            'email'                 => 'required|email|max:255|unique:users,email',
            'password'              => 'required|string|min:8|confirmed',
            'password_confirmation' => 'required',
            'role_name'             => ['sometimes', 'string', Rule::in(['MEO Personnel', 'MEO Management', 'System Administrator'])],
        ]);

        $roleName = $data['role_name'] ?? 'MEO Personnel';
        $role = Role::where('role_name', $roleName)->first();

        User::create([
            'first_name' => $data['first_name'],
            'last_name'  => $data['last_name'],
            'email'      => $data['email'],
            'password'   => $data['password'],
            'role_id'    => $role?->role_id,
            'is_active'  => false,
        ]);

        return $this->success(null, 'Account request submitted. An administrator must activate your account before you can sign in.');
    }

    public function googleLogin(Request $request): JsonResponse
    {
        $request->validate(['access_token' => 'required|string']);

        $response = Http::get('https://www.googleapis.com/oauth2/v3/userinfo', [
            'access_token' => $request->access_token,
        ]);

        if (! $response->successful()) {
            return $this->unauthorized('Google sign-in failed. Please try again.');
        }

        $info = $response->json();

        if (empty($info['email']) || ! ($info['email_verified'] ?? false)) {
            return $this->unauthorized('Google account email is not verified.');
        }

        $user = User::where('email', $info['email'])->first();

        if (! $user) {
            return $this->error('No GeoPermit account found for this Google account. Please register first or contact your administrator.', 404);
        }

        if (! $user->is_active) {
            return $this->forbidden('Your account is inactive. Please contact an administrator.');
        }

        $token = $user->createToken('api-token', $this->tokenAbilities($user))->plainTextToken;

        BuildingActivityLog::write($user->user_id, 'auth_login', [
            'entity_type' => 'auth',
            'description' => $user->role_name . ' signed in via Google',
        ]);

        return $this->success([
            'token' => $token,
            'user'  => new UserResource($user),
        ], 'Login successful.');
    }

    public function forgotPassword(Request $request): JsonResponse
    {
        $request->validate(['email' => 'required|email']);

        $user = User::where('email', $request->email)->first();

        if ($user) {
            DB::table('admin_password_reset_requests')->upsert([
                'user_id'    => $user->user_id,
                'email'      => $user->email,
                'created_at' => now(),
            ], ['email']);
        }

        return $this->success(null, 'Your request has been submitted. Please contact your System Administrator to reset your password.');
    }

    public function updateProfile(Request $request): JsonResponse
    {
        $user = $request->user();

        $data = $request->validate([
            'first_name' => ['sometimes', 'string', 'max:100'],
            'last_name'  => ['sometimes', 'string', 'max:100'],
            'email'      => ['sometimes', 'email', 'max:255', Rule::unique('users', 'email')->ignore($user->user_id, 'user_id')],
        ]);

        $user->update($data);

        return $this->success(new UserResource($user->fresh('role')), 'Profile updated successfully.');
    }

    public function changePassword(Request $request): JsonResponse
    {
        $user = $request->user();

        $request->validate([
            'current_password'      => ['required', 'string'],
            'password'              => ['required', 'string', 'min:8', 'confirmed'],
            'password_confirmation' => ['required'],
        ]);

        if (! Hash::check($request->input('current_password'), $user->password)) {
            return $this->error('Current password is incorrect.', 422);
        }

        $user->update(['password' => Hash::make($request->input('password'))]);

        return $this->success(null, 'Password changed successfully.');
    }
}
