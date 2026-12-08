import { toWireTimestamp } from "@/lib/timezone";

export interface RoleRow {
  id: number;
  name: string;
  description: string | null;
  created_at: string;
  updated_at: string;
}

export interface UserRow {
  id: number;
  username: string;
  password: string;
  full_name: string;
  role_id: number;
  role_name: string;
  is_active: number;
  created_at: string;
  updated_at: string;
}

export interface PermissionRow {
  id: number;
  code: string;
  description: string | null;
  created_at: string;
  updated_at: string;
}

export interface UserListRow {
  id: number;
  username: string;
  full_name: string;
  role_id: number;
  role_name: string;
  is_active: number;
  created_at: string;
  updated_at: string;
}

export interface DirectoryRow {
  id: number;
  username: string;
  full_name: string;
  role_name: string;
  is_active: number;
}

/**
 * Memetakan record user Prisma (dengan relasi `role`) ke format wire snake_case.
 * `is_active` dipertahankan bertipe angka 0/1 sesuai kontrak API auth.
 */
export function toUserRow(user: {
  id: number;
  username: string;
  password: string;
  fullName: string;
  roleId: number;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
  role: { name: string };
}): UserRow {
  return {
    id: user.id,
    username: user.username,
    password: user.password,
    full_name: user.fullName,
    role_id: user.roleId,
    role_name: user.role.name,
    is_active: user.isActive ? 1 : 0,
    created_at: toWireTimestamp(user.createdAt) ?? "",
    updated_at: toWireTimestamp(user.updatedAt) ?? "",
  };
}

export function toRoleRow(role: {
  id: number;
  name: string;
  description: string | null;
  createdAt: Date;
  updatedAt: Date;
}): RoleRow {
  return {
    id: role.id,
    name: role.name,
    description: role.description,
    created_at: toWireTimestamp(role.createdAt) ?? "",
    updated_at: toWireTimestamp(role.updatedAt) ?? "",
  };
}

export function toPermissionRow(permission: {
  id: number;
  code: string;
  description: string | null;
  createdAt: Date;
  updatedAt: Date;
}): PermissionRow {
  return {
    id: permission.id,
    code: permission.code,
    description: permission.description,
    created_at: toWireTimestamp(permission.createdAt) ?? "",
    updated_at: toWireTimestamp(permission.updatedAt) ?? "",
  };
}
