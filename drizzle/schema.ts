import { int, mysqlEnum, mysqlTable, text, timestamp, varchar, float, boolean, json } from "drizzle-orm/mysql-core";
import { relations } from "drizzle-orm";

/**
 * Core user table backing auth flow.
 * Extended with LDAP authentication support.
 */
export const users = mysqlTable("users", {
  id: int("id").autoincrement().primaryKey(),
  openId: varchar("openId", { length: 64 }).notNull().unique(),
  name: text("name"),
  email: varchar("email", { length: 320 }),
  loginMethod: varchar("loginMethod", { length: 64 }),
  role: mysqlEnum("role", ["user", "admin"]).default("user").notNull(),
  // LDAP specific fields
  ldapUsername: varchar("ldapUsername", { length: 128 }),
  ldapDn: text("ldapDn"), // Distinguished Name from LDAP
  department: varchar("department", { length: 128 }),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  lastSignedIn: timestamp("lastSignedIn").defaultNow().notNull(),
});

export type User = typeof users.$inferSelect;
export type InsertUser = typeof users.$inferInsert;

/**
 * Projects table - stores PERT/Gantt project information
 */
export const projects = mysqlTable("projects", {
  id: int("id").autoincrement().primaryKey(),
  name: varchar("name", { length: 255 }).notNull(),
  description: text("description"),
  ownerId: int("ownerId").notNull(), // Foreign key to users
  status: mysqlEnum("status", ["active", "completed", "archived"]).default("active").notNull(),
  startDate: timestamp("startDate"),
  endDate: timestamp("endDate"),
  totalDuration: float("totalDuration"), // Calculated total project duration
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type Project = typeof projects.$inferSelect;
export type InsertProject = typeof projects.$inferInsert;

/**
 * Tasks table - stores individual tasks within projects
 */
export const tasks = mysqlTable("tasks", {
  id: int("id").autoincrement().primaryKey(),
  projectId: int("projectId").notNull(), // Foreign key to projects
  taskId: varchar("taskId", { length: 64 }).notNull(), // User-defined task identifier (e.g., "A", "B", "C")
  taskName: varchar("taskName", { length: 255 }).notNull(),
  description: text("description"),
  duration: float("duration").notNull(), // Task duration
  unit: mysqlEnum("unit", ["hour", "day", "week"]).default("day").notNull(),
  // PERT calculated fields
  es: float("es"), // Earliest Start
  ef: float("ef"), // Earliest Finish
  ls: float("ls"), // Latest Start
  lf: float("lf"), // Latest Finish
  slack: float("slack"), // Slack time
  isCritical: boolean("isCritical").default(false), // Is on critical path
  isCompleted: boolean("isCompleted").default(false), // Task completion status
  completedAt: timestamp("completedAt"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type Task = typeof tasks.$inferSelect;
export type InsertTask = typeof tasks.$inferInsert;

/**
 * Task dependencies table - stores predecessor relationships
 */
export const taskDependencies = mysqlTable("taskDependencies", {
  id: int("id").autoincrement().primaryKey(),
  taskId: int("taskId").notNull(), // Foreign key to tasks (successor)
  predecessorId: int("predecessorId").notNull(), // Foreign key to tasks (predecessor)
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type TaskDependency = typeof taskDependencies.$inferSelect;
export type InsertTaskDependency = typeof taskDependencies.$inferInsert;

/**
 * Project members table - stores team members and their roles
 */
export const projectMembers = mysqlTable("projectMembers", {
  id: int("id").autoincrement().primaryKey(),
  projectId: int("projectId").notNull(), // Foreign key to projects
  userId: int("userId").notNull(), // Foreign key to users
  role: mysqlEnum("role", ["owner", "editor", "viewer"]).default("viewer").notNull(),
  notifyOnMilestone: boolean("notifyOnMilestone").default(true),
  notifyOnCriticalPath: boolean("notifyOnCriticalPath").default(true),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type ProjectMember = typeof projectMembers.$inferSelect;
export type InsertProjectMember = typeof projectMembers.$inferInsert;

/**
 * Exported files table - stores references to exported PERT/Gantt diagrams
 */
export const exportedFiles = mysqlTable("exportedFiles", {
  id: int("id").autoincrement().primaryKey(),
  projectId: int("projectId").notNull(), // Foreign key to projects
  userId: int("userId").notNull(), // User who created the export
  fileType: mysqlEnum("fileType", ["pert_png", "pert_pdf", "gantt_png", "gantt_pdf"]).notNull(),
  fileKey: varchar("fileKey", { length: 512 }).notNull(), // S3 file key
  fileUrl: text("fileUrl").notNull(), // S3 public URL
  fileSize: int("fileSize"), // File size in bytes
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type ExportedFile = typeof exportedFiles.$inferSelect;
export type InsertExportedFile = typeof exportedFiles.$inferInsert;

/**
 * AI generation history table - tracks AI-assisted task generation
 */
export const aiGenerationHistory = mysqlTable("aiGenerationHistory", {
  id: int("id").autoincrement().primaryKey(),
  projectId: int("projectId").notNull(), // Foreign key to projects
  userId: int("userId").notNull(), // User who requested generation
  prompt: text("prompt").notNull(), // User's project description
  generatedTasks: json("generatedTasks"), // JSON array of generated tasks
  accepted: boolean("accepted").default(false), // Whether user accepted the suggestions
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type AiGenerationHistory = typeof aiGenerationHistory.$inferSelect;
export type InsertAiGenerationHistory = typeof aiGenerationHistory.$inferInsert;

// Define relations
export const usersRelations = relations(users, ({ many }) => ({
  projects: many(projects),
  projectMemberships: many(projectMembers),
}));

export const projectsRelations = relations(projects, ({ one, many }) => ({
  owner: one(users, {
    fields: [projects.ownerId],
    references: [users.id],
  }),
  tasks: many(tasks),
  members: many(projectMembers),
  exports: many(exportedFiles),
  aiHistory: many(aiGenerationHistory),
}));

export const tasksRelations = relations(tasks, ({ one, many }) => ({
  project: one(projects, {
    fields: [tasks.projectId],
    references: [projects.id],
  }),
  dependencies: many(taskDependencies, { relationName: "successors" }),
  predecessors: many(taskDependencies, { relationName: "predecessors" }),
}));

export const taskDependenciesRelations = relations(taskDependencies, ({ one }) => ({
  task: one(tasks, {
    fields: [taskDependencies.taskId],
    references: [tasks.id],
    relationName: "successors",
  }),
  predecessor: one(tasks, {
    fields: [taskDependencies.predecessorId],
    references: [tasks.id],
    relationName: "predecessors",
  }),
}));

export const projectMembersRelations = relations(projectMembers, ({ one }) => ({
  project: one(projects, {
    fields: [projectMembers.projectId],
    references: [projects.id],
  }),
  user: one(users, {
    fields: [projectMembers.userId],
    references: [users.id],
  }),
}));
