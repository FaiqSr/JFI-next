/**
 * Barrel akses data Prisma untuk tabel auth (users, roles, permissions).
 * Mempertahankan nama ekspor tunggal agar seluruh route dan mock unit test tetap kompatibel.
 */
export type {
  RoleRow,
  UserRow,
  PermissionRow,
  UserListRow,
  DirectoryRow,
} from "./repo/mappers";

export {
  findUserByUsername,
  findUserById,
  listUsers,
  createUser,
  updateUser,
  deleteUser,
  setUserActive,
  listDirectory,
  allUserNames,
} from "./repo/users.repo";

export {
  findRoleById,
  findRoleByName,
  listRoles,
  createRole,
  updateRole,
  deleteRole,
  roleNamesByIds,
} from "./repo/roles.repo";

export {
  listPermissions,
  findPermissionByCode,
  rolePermissionCodes,
  userOverrides,
  rolePermissionMap,
  replaceRolePermissions,
  replaceUserOverrides,
} from "./repo/permissions.repo";
