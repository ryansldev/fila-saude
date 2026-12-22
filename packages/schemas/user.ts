import z from "zod";

// RN-PERF-04, RN-PERF-06, RN-PERF-07. Listas iguais às do domínio (`staff.ts`, `permissions.ts`).
export const occupationSchema = z.enum([
  "physician",
  "nurse",
  "nursing_technician",
  "dentist",
  "oral_health_assistant",
  "community_health_agent",
  "pharmacist",
  "psychologist",
  "physiotherapist",
  "nutritionist",
  "social_worker",
]);

/** RN-PERF-06: as permissões que a gestão municipal combina nos papéis (iguais a `GRANTABLE`, do domínio). */
export const grantablePermissionSchema = z.enum([
  "receive_patients",
  "schedule_waitlist",
  "call_patients",
  "manage_sessions",
  "configure_unit",
  "view_metrics",
  "manage_team",
]);

/** Todas as da matriz: as dos papéis, as dos papéis fixos do município e as que vêm da profissão. */
export const permissionSchema = z.enum([
  ...grantablePermissionSchema.options,
  "manage_municipality",
  "regulate",
  "classify_risk",
  "nursing_answers",
  "refer_outside",
]);

export const staffRoleInputSchema = z.object({
  name: z.string().trim().min(1).max(60),
  permissions: z.array(grantablePermissionSchema).min(1),
});
/** `permissions` vazio: papel fixo do município, que não se ajusta. */
export const staffRoleSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  permissions: z.array(grantablePermissionSchema),
});

/** Um papel da pessoa e onde ele vale; `unitId: null` é o município todo. */
export const roleGrantSchema = z.object({ roleId: z.uuid(), unitId: z.uuid().nullable() });
export const scopedPermissionSchema = z.object({ permission: permissionSchema, unitId: z.uuid().nullable() });

export const assignmentsSchema = z.object({
  occupation: occupationSchema.nullable(),
  roles: z.array(roleGrantSchema),
});

// O plugin username do better-auth só aceita esses caracteres no login: fora deles a conta nasceria
// sem conseguir entrar.
export const loginSchema = z
  .string()
  .trim()
  .min(3)
  .max(30)
  .regex(/^[a-zA-Z0-9_.]+$/, "use só letras sem acento, números, ponto ou _");

export const staffUserInputSchema = assignmentsSchema.extend({
  login: loginSchema,
  name: z.string().trim().min(1).max(200),
  password: z.string().min(8),
});

export const staffUserSchema = assignmentsSchema.extend({
  id: z.string(),
  login: z.string(),
  name: z.string(),
});

export type Occupation = z.infer<typeof occupationSchema>;
export type StaffRole = z.infer<typeof staffRoleSchema>;
export type StaffRoleInput = z.infer<typeof staffRoleInputSchema>;
export type ScopedPermission = z.infer<typeof scopedPermissionSchema>;
export type AssignmentsInput = z.infer<typeof assignmentsSchema>;
export type StaffUserInput = z.infer<typeof staffUserInputSchema>;
export type StaffUser = z.infer<typeof staffUserSchema>;
