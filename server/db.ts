import { eq, and, desc } from "drizzle-orm";
import { drizzle } from "drizzle-orm/mysql2";
import { 
  InsertUser, 
  users, 
  projects, 
  tasks, 
  taskDependencies, 
  projectMembers,
  exportedFiles,
  aiGenerationHistory,
  InsertProject,
  InsertTask,
  InsertTaskDependency,
  InsertProjectMember,
  InsertExportedFile,
  InsertAiGenerationHistory,
} from "../drizzle/schema";
import { ENV } from './_core/env';

let _db: ReturnType<typeof drizzle> | null = null;

export async function getDb() {
  if (!_db && process.env.DATABASE_URL) {
    try {
      _db = drizzle(process.env.DATABASE_URL);
    } catch (error) {
      console.warn("[Database] Failed to connect:", error);
      _db = null;
    }
  }
  return _db;
}

// ============= User Operations =============

export async function upsertUser(user: InsertUser): Promise<void> {
  if (!user.openId) {
    throw new Error("User openId is required for upsert");
  }

  const db = await getDb();
  if (!db) {
    console.warn("[Database] Cannot upsert user: database not available");
    return;
  }

  try {
    const values: InsertUser = {
      openId: user.openId,
    };
    const updateSet: Record<string, unknown> = {};

    const textFields = ["name", "email", "loginMethod", "ldapUsername", "ldapDn", "department"] as const;
    type TextField = (typeof textFields)[number];

    const assignNullable = (field: TextField) => {
      const value = user[field];
      if (value === undefined) return;
      const normalized = value ?? null;
      values[field] = normalized;
      updateSet[field] = normalized;
    };

    textFields.forEach(assignNullable);

    if (user.lastSignedIn !== undefined) {
      values.lastSignedIn = user.lastSignedIn;
      updateSet.lastSignedIn = user.lastSignedIn;
    }
    if (user.role !== undefined) {
      values.role = user.role;
      updateSet.role = user.role;
    } else if (user.openId === ENV.ownerOpenId) {
      values.role = 'admin';
      updateSet.role = 'admin';
    }

    if (!values.lastSignedIn) {
      values.lastSignedIn = new Date();
    }

    if (Object.keys(updateSet).length === 0) {
      updateSet.lastSignedIn = new Date();
    }

    await db.insert(users).values(values).onDuplicateKeyUpdate({
      set: updateSet,
    });
  } catch (error) {
    console.error("[Database] Failed to upsert user:", error);
    throw error;
  }
}

export async function getUserByOpenId(openId: string) {
  const db = await getDb();
  if (!db) {
    console.warn("[Database] Cannot get user: database not available");
    return undefined;
  }

  const result = await db.select().from(users).where(eq(users.openId, openId)).limit(1);
  return result.length > 0 ? result[0] : undefined;
}

export async function getUserById(userId: number) {
  const db = await getDb();
  if (!db) return undefined;

  const result = await db.select().from(users).where(eq(users.id, userId)).limit(1);
  return result.length > 0 ? result[0] : undefined;
}

// ============= Project Operations =============

export async function createProject(project: InsertProject) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  const result = await db.insert(projects).values(project);
  return result[0].insertId;
}

export async function getProjectById(projectId: number) {
  const db = await getDb();
  if (!db) return undefined;

  const result = await db.select().from(projects).where(eq(projects.id, projectId)).limit(1);
  return result.length > 0 ? result[0] : undefined;
}

export async function getProjectsByUserId(userId: number) {
  const db = await getDb();
  if (!db) return [];

  return await db
    .select()
    .from(projects)
    .where(eq(projects.ownerId, userId))
    .orderBy(desc(projects.updatedAt));
}

export async function getAllProjects() {
  const db = await getDb();
  if (!db) return [];

  return await db.select().from(projects).orderBy(desc(projects.updatedAt));
}

export async function updateProject(projectId: number, updates: Partial<InsertProject>) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  await db.update(projects).set(updates).where(eq(projects.id, projectId));
}

export async function deleteProject(projectId: number) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  // Delete related data first
  await db.delete(taskDependencies).where(
    eq(taskDependencies.taskId, projectId)
  );
  await db.delete(tasks).where(eq(tasks.projectId, projectId));
  await db.delete(projectMembers).where(eq(projectMembers.projectId, projectId));
  await db.delete(exportedFiles).where(eq(exportedFiles.projectId, projectId));
  await db.delete(aiGenerationHistory).where(eq(aiGenerationHistory.projectId, projectId));
  
  // Delete project
  await db.delete(projects).where(eq(projects.id, projectId));
}

// ============= Task Operations =============

export async function createTask(task: InsertTask) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  const result = await db.insert(tasks).values(task);
  return result[0].insertId;
}

export async function getTasksByProjectId(projectId: number) {
  const db = await getDb();
  if (!db) return [];

  return await db.select().from(tasks).where(eq(tasks.projectId, projectId));
}

export async function updateTask(taskId: number, updates: Partial<InsertTask>) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  await db.update(tasks).set(updates).where(eq(tasks.id, taskId));
}

export async function deleteTask(taskId: number) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  // Delete dependencies first
  await db.delete(taskDependencies).where(eq(taskDependencies.taskId, taskId));
  await db.delete(taskDependencies).where(eq(taskDependencies.predecessorId, taskId));
  
  // Delete task
  await db.delete(tasks).where(eq(tasks.id, taskId));
}

// ============= Task Dependency Operations =============

export async function createTaskDependency(dependency: InsertTaskDependency) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  await db.insert(taskDependencies).values(dependency);
}

export async function getTaskDependencies(projectId: number) {
  const db = await getDb();
  if (!db) return [];

  const projectTasks = await getTasksByProjectId(projectId);
  const taskIds = projectTasks.map(t => t.id);

  if (taskIds.length === 0) return [];

  return await db.select().from(taskDependencies);
}

export async function deleteTaskDependencies(taskId: number) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  await db.delete(taskDependencies).where(eq(taskDependencies.taskId, taskId));
}

// ============= Project Member Operations =============

export async function addProjectMember(member: InsertProjectMember) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  await db.insert(projectMembers).values(member);
}

export async function getProjectMembers(projectId: number) {
  const db = await getDb();
  if (!db) return [];

  return await db.select().from(projectMembers).where(eq(projectMembers.projectId, projectId));
}

export async function removeProjectMember(projectId: number, userId: number) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  await db.delete(projectMembers).where(
    and(
      eq(projectMembers.projectId, projectId),
      eq(projectMembers.userId, userId)
    )
  );
}

// ============= Exported File Operations =============

export async function createExportedFile(file: InsertExportedFile) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  const result = await db.insert(exportedFiles).values(file);
  return result[0].insertId;
}

export async function getExportedFilesByProject(projectId: number) {
  const db = await getDb();
  if (!db) return [];

  return await db
    .select()
    .from(exportedFiles)
    .where(eq(exportedFiles.projectId, projectId))
    .orderBy(desc(exportedFiles.createdAt));
}

// ============= AI Generation History Operations =============

export async function createAiGenerationHistory(history: InsertAiGenerationHistory) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  const result = await db.insert(aiGenerationHistory).values(history);
  return result[0].insertId;
}

export async function getAiGenerationHistory(projectId: number) {
  const db = await getDb();
  if (!db) return [];

  return await db
    .select()
    .from(aiGenerationHistory)
    .where(eq(aiGenerationHistory.projectId, projectId))
    .orderBy(desc(aiGenerationHistory.createdAt));
}
