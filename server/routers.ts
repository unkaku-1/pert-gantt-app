import { COOKIE_NAME } from "@shared/const";
import { getSessionCookieOptions } from "./_core/cookies";
import { systemRouter } from "./_core/systemRouter";
import { publicProcedure, protectedProcedure, router } from "./_core/trpc";
import { z } from "zod";
import * as db from "./db";
import { calculatePERT, generateMermaidDiagram, type TaskInput } from "./pert";
import { TRPCError } from "@trpc/server";
import { invokeLLM } from "./_core/llm";
import { notifyOwner } from "./_core/notification";
import { exportMermaidToPNG, exportMermaidToPDF, exportGanttToPNG, exportGanttToPDF, generateGanttData } from "./export";

// Admin-only procedure
const adminProcedure = protectedProcedure.use(({ ctx, next }) => {
  if (ctx.user.role !== 'admin') {
    throw new TRPCError({ 
      code: 'FORBIDDEN',
      message: 'Admin access required'
    });
  }
  return next({ ctx });
});

export const appRouter = router({
  system: systemRouter,
  
  auth: router({
    me: publicProcedure.query(opts => opts.ctx.user),
    logout: publicProcedure.mutation(({ ctx }) => {
      const cookieOptions = getSessionCookieOptions(ctx.req);
      ctx.res.clearCookie(COOKIE_NAME, { ...cookieOptions, maxAge: -1 });
      return { success: true } as const;
    }),
  }),

  // Project management routes
  projects: router({
    // List projects (users see their own, admins see all)
    list: protectedProcedure.query(async ({ ctx }) => {
      if (ctx.user.role === 'admin') {
        return await db.getAllProjects();
      }
      return await db.getProjectsByUserId(ctx.user.id);
    }),

    // Get single project
    get: protectedProcedure
      .input(z.object({ id: z.number() }))
      .query(async ({ input, ctx }) => {
        const project = await db.getProjectById(input.id);
        
        if (!project) {
          throw new TRPCError({ code: 'NOT_FOUND', message: 'Project not found' });
        }

        // Check permissions
        if (ctx.user.role !== 'admin' && project.ownerId !== ctx.user.id) {
          throw new TRPCError({ code: 'FORBIDDEN', message: 'Access denied' });
        }

        return project;
      }),

    // Create project
    create: protectedProcedure
      .input(z.object({
        name: z.string().min(1).max(255),
        description: z.string().optional(),
      }))
      .mutation(async ({ input, ctx }) => {
        const projectId = await db.createProject({
          name: input.name,
          description: input.description,
          ownerId: ctx.user.id,
          status: 'active',
        });

        return { id: projectId };
      }),

    // Update project
    update: protectedProcedure
      .input(z.object({
        id: z.number(),
        name: z.string().min(1).max(255).optional(),
        description: z.string().optional(),
        status: z.enum(['active', 'completed', 'archived']).optional(),
      }))
      .mutation(async ({ input, ctx }) => {
        const project = await db.getProjectById(input.id);
        
        if (!project) {
          throw new TRPCError({ code: 'NOT_FOUND', message: 'Project not found' });
        }

        if (ctx.user.role !== 'admin' && project.ownerId !== ctx.user.id) {
          throw new TRPCError({ code: 'FORBIDDEN', message: 'Access denied' });
        }

        const { id, ...updates } = input;
        await db.updateProject(id, updates);

        return { success: true };
      }),

    // Delete project
    delete: protectedProcedure
      .input(z.object({ id: z.number() }))
      .mutation(async ({ input, ctx }) => {
        const project = await db.getProjectById(input.id);
        
        if (!project) {
          throw new TRPCError({ code: 'NOT_FOUND', message: 'Project not found' });
        }

        if (ctx.user.role !== 'admin' && project.ownerId !== ctx.user.id) {
          throw new TRPCError({ code: 'FORBIDDEN', message: 'Access denied' });
        }

        await db.deleteProject(input.id);

        return { success: true };
      }),
  }),

  // Task management routes
  tasks: router({
    // List tasks for a project
    list: protectedProcedure
      .input(z.object({ projectId: z.number() }))
      .query(async ({ input, ctx }) => {
        const project = await db.getProjectById(input.projectId);
        
        if (!project) {
          throw new TRPCError({ code: 'NOT_FOUND', message: 'Project not found' });
        }

        if (ctx.user.role !== 'admin' && project.ownerId !== ctx.user.id) {
          throw new TRPCError({ code: 'FORBIDDEN', message: 'Access denied' });
        }

        const tasks = await db.getTasksByProjectId(input.projectId);
        const dependencies = await db.getTaskDependencies(input.projectId);

        return { tasks, dependencies };
      }),

    // Batch create/update tasks
    saveBatch: protectedProcedure
      .input(z.object({
        projectId: z.number(),
        tasks: z.array(z.object({
          id: z.number().optional(),
          taskId: z.string(),
          taskName: z.string(),
          description: z.string().optional(),
          duration: z.number().positive(),
          unit: z.enum(['hour', 'day', 'week']),
          predecessorTaskIds: z.array(z.string()),
        })),
      }))
      .mutation(async ({ input, ctx }) => {
        const project = await db.getProjectById(input.projectId);
        
        if (!project) {
          throw new TRPCError({ code: 'NOT_FOUND', message: 'Project not found' });
        }

        if (ctx.user.role !== 'admin' && project.ownerId !== ctx.user.id) {
          throw new TRPCError({ code: 'FORBIDDEN', message: 'Access denied' });
        }

        const existingTasks = await db.getTasksByProjectId(input.projectId);
        const taskIdMap = new Map(existingTasks.map(t => [t.taskId, t.id]));
        const newTaskIdMap = new Map<string, number>();

        for (const taskInput of input.tasks) {
          const taskData = {
            projectId: input.projectId,
            taskId: taskInput.taskId,
            taskName: taskInput.taskName,
            description: taskInput.description,
            duration: taskInput.duration,
            unit: taskInput.unit,
          };

          if (taskInput.id) {
            await db.updateTask(taskInput.id, taskData);
            newTaskIdMap.set(taskInput.taskId, taskInput.id);
          } else {
            const newId = await db.createTask(taskData);
            newTaskIdMap.set(taskInput.taskId, newId);
            taskIdMap.set(taskInput.taskId, newId);
          }
        }

        const deletePromises: Promise<void>[] = [];
        newTaskIdMap.forEach((dbId) => {
          deletePromises.push(db.deleteTaskDependencies(dbId));
        });
        await Promise.all(deletePromises);

        for (const taskInput of input.tasks) {
          const taskDbId = taskIdMap.get(taskInput.taskId);
          if (!taskDbId) continue;

          for (const predTaskId of taskInput.predecessorTaskIds) {
            const predDbId = taskIdMap.get(predTaskId);
            if (predDbId) {
              await db.createTaskDependency({
                taskId: taskDbId,
                predecessorId: predDbId,
              });
            }
          }
        }

        return { success: true };
      }),

    // Delete task
    delete: protectedProcedure
      .input(z.object({ id: z.number() }))
      .mutation(async ({ input, ctx }) => {
        const tasks = await db.getTasksByProjectId(0);
        const task = tasks.find(t => t.id === input.id);
        
        if (!task) {
          throw new TRPCError({ code: 'NOT_FOUND', message: 'Task not found' });
        }

        const project = await db.getProjectById(task.projectId);
        
        if (!project) {
          throw new TRPCError({ code: 'NOT_FOUND', message: 'Project not found' });
        }

        if (ctx.user.role !== 'admin' && project.ownerId !== ctx.user.id) {
          throw new TRPCError({ code: 'FORBIDDEN', message: 'Access denied' });
        }

        await db.deleteTask(input.id);

        return { success: true };
      }),

    // Mark task as completed
    complete: protectedProcedure
      .input(z.object({ 
        id: z.number(),
        completed: z.boolean(),
      }))
      .mutation(async ({ input, ctx }) => {
        await db.updateTask(input.id, {
          isCompleted: input.completed,
          completedAt: input.completed ? new Date() : null,
        });

        // Check if this is a critical path task and send notification
        const tasks = await db.getTasksByProjectId(0);
        const task = tasks.find(t => t.id === input.id);
        
        if (task && task.isCritical && input.completed) {
          const project = await db.getProjectById(task.projectId);
          if (project) {
            await notifyOwner({
              title: `关键路径任务完成: ${task.taskName}`,
              content: `项目 "${project.name}" 中的关键路径任务 "${task.taskName}" 已完成。`,
            });
          }
        }

        return { success: true };
      }),
  }),

  // PERT calculation routes
  pert: router({
    // Calculate PERT for a project
    calculate: protectedProcedure
      .input(z.object({ projectId: z.number() }))
      .query(async ({ input, ctx }) => {
        const project = await db.getProjectById(input.projectId);
        
        if (!project) {
          throw new TRPCError({ code: 'NOT_FOUND', message: 'Project not found' });
        }

        if (ctx.user.role !== 'admin' && project.ownerId !== ctx.user.id) {
          throw new TRPCError({ code: 'FORBIDDEN', message: 'Access denied' });
        }

        const tasks = await db.getTasksByProjectId(input.projectId);
        const dependencies = await db.getTaskDependencies(input.projectId);

        const predecessorMap = new Map<number, number[]>();
        for (const dep of dependencies) {
          const preds = predecessorMap.get(dep.taskId) || [];
          preds.push(dep.predecessorId);
          predecessorMap.set(dep.taskId, preds);
        }

        const taskInputs: TaskInput[] = tasks.map(task => ({
          id: task.id,
          taskId: task.taskId,
          taskName: task.taskName,
          duration: task.duration,
          predecessorIds: predecessorMap.get(task.id) || [],
        }));

        const result = calculatePERT(taskInputs);

        if (!result.isValid) {
          return {
            isValid: false,
            errors: result.errors,
            tasks: [],
            criticalPath: [],
            totalDuration: 0,
            mermaidDiagram: '',
          };
        }

        for (const taskResult of result.tasks) {
          await db.updateTask(taskResult.id, {
            es: taskResult.es,
            ef: taskResult.ef,
            ls: taskResult.ls,
            lf: taskResult.lf,
            slack: taskResult.slack,
            isCritical: taskResult.isCritical,
          });
        }

        await db.updateProject(input.projectId, {
          totalDuration: result.totalDuration,
        });

        const mermaidDiagram = generateMermaidDiagram(result);

        return {
          isValid: true,
          errors: [],
          tasks: result.tasks,
          criticalPath: result.criticalPath,
          totalDuration: result.totalDuration,
          mermaidDiagram,
        };
      }),
  }),

  // AI assistance routes
  ai: router({
    // Generate tasks from project description
    generateTasks: protectedProcedure
      .input(z.object({
        projectId: z.number(),
        description: z.string().min(10),
      }))
      .mutation(async ({ input, ctx }) => {
        const project = await db.getProjectById(input.projectId);
        
        if (!project) {
          throw new TRPCError({ code: 'NOT_FOUND', message: 'Project not found' });
        }

        if (ctx.user.role !== 'admin' && project.ownerId !== ctx.user.id) {
          throw new TRPCError({ code: 'FORBIDDEN', message: 'Access denied' });
        }

        try {
          const response = await invokeLLM({
            messages: [
              {
                role: "system",
                content: `你是一个项目管理专家，擅长将项目描述分解为具体的任务。
请根据用户提供的项目描述，生成一个任务列表。每个任务应包含：
- taskId: 简短的任务标识符（如 A, B, C 或 T1, T2, T3）
- taskName: 任务名称
- duration: 估算的持续时间（数字）
- unit: 时间单位（hour, day, 或 week）
- predecessorTaskIds: 前置任务的 taskId 列表（数组）

请以 JSON 格式返回任务列表。`,
              },
              {
                role: "user",
                content: `项目描述：${input.description}`,
              },
            ],
            response_format: {
              type: "json_schema",
              json_schema: {
                name: "task_list",
                strict: true,
                schema: {
                  type: "object",
                  properties: {
                    tasks: {
                      type: "array",
                      items: {
                        type: "object",
                        properties: {
                          taskId: { type: "string" },
                          taskName: { type: "string" },
                          duration: { type: "number" },
                          unit: { type: "string", enum: ["hour", "day", "week"] },
                          predecessorTaskIds: { type: "array", items: { type: "string" } },
                        },
                        required: ["taskId", "taskName", "duration", "unit", "predecessorTaskIds"],
                        additionalProperties: false,
                      },
                    },
                  },
                  required: ["tasks"],
                  additionalProperties: false,
                },
              },
            },
          });

          const content = response.choices[0]?.message?.content;
          if (!content || typeof content !== 'string') {
            throw new Error("No response from AI");
          }

          const parsed = JSON.parse(content);
          
          // Save to AI generation history
          await db.createAiGenerationHistory({
            projectId: input.projectId,
            userId: ctx.user.id,
            prompt: input.description,
            generatedTasks: parsed.tasks,
            accepted: false,
          });

          return {
            success: true,
            tasks: parsed.tasks,
          };
        } catch (error) {
          console.error("[AI] Task generation error:", error);
          throw new TRPCError({
            code: 'INTERNAL_SERVER_ERROR',
            message: 'AI task generation failed',
          });
        }
      }),
  }),

  // Export routes
  export: router({
    // Export PERT diagram
    pert: protectedProcedure
      .input(z.object({
        projectId: z.number(),
        format: z.enum(['png', 'pdf']),
      }))
      .mutation(async ({ input, ctx }) => {
        const project = await db.getProjectById(input.projectId);
        
        if (!project) {
          throw new TRPCError({ code: 'NOT_FOUND', message: 'Project not found' });
        }

        if (ctx.user.role !== 'admin' && project.ownerId !== ctx.user.id) {
          throw new TRPCError({ code: 'FORBIDDEN', message: 'Access denied' });
        }

        const tasks = await db.getTasksByProjectId(input.projectId);
        const dependencies = await db.getTaskDependencies(input.projectId);

        const predecessorMap = new Map<number, number[]>();
        for (const dep of dependencies) {
          const preds = predecessorMap.get(dep.taskId) || [];
          preds.push(dep.predecessorId);
          predecessorMap.set(dep.taskId, preds);
        }

        const taskInputs: TaskInput[] = tasks.map(task => ({
          id: task.id,
          taskId: task.taskId,
          taskName: task.taskName,
          duration: task.duration,
          predecessorIds: predecessorMap.get(task.id) || [],
        }));

        const result = calculatePERT(taskInputs);
        const mermaidDiagram = generateMermaidDiagram(result);

        const filename = `${project.name}-pert`;
        let exportResult;

        if (input.format === 'png') {
          exportResult = await exportMermaidToPNG(mermaidDiagram, filename);
        } else {
          exportResult = await exportMermaidToPDF(mermaidDiagram, filename);
        }

        // Save export record
        await db.createExportedFile({
          projectId: input.projectId,
          userId: ctx.user.id,
          fileType: input.format === 'png' ? 'pert_png' : 'pert_pdf',
          fileKey: exportResult.key,
          fileUrl: exportResult.url,
          fileSize: exportResult.size,
        });

        return {
          success: true,
          url: exportResult.url,
        };
      }),

    // Export Gantt chart
    gantt: protectedProcedure
      .input(z.object({
        projectId: z.number(),
        format: z.enum(['png', 'pdf']),
      }))
      .mutation(async ({ input, ctx }) => {
        const project = await db.getProjectById(input.projectId);
        
        if (!project) {
          throw new TRPCError({ code: 'NOT_FOUND', message: 'Project not found' });
        }

        if (ctx.user.role !== 'admin' && project.ownerId !== ctx.user.id) {
          throw new TRPCError({ code: 'FORBIDDEN', message: 'Access denied' });
        }

        const tasks = await db.getTasksByProjectId(input.projectId);
        const ganttData = generateGanttData(tasks.map(t => ({
          taskId: t.taskId,
          taskName: t.taskName,
          es: t.es || 0,
          ef: t.ef || 0,
          isCritical: t.isCritical || false,
        })));

        const filename = `${project.name}-gantt`;
        let exportResult;

        if (input.format === 'png') {
          exportResult = await exportGanttToPNG(ganttData, filename);
        } else {
          exportResult = await exportGanttToPDF(ganttData, filename);
        }

        // Save export record
        await db.createExportedFile({
          projectId: input.projectId,
          userId: ctx.user.id,
          fileType: input.format === 'png' ? 'gantt_png' : 'gantt_pdf',
          fileKey: exportResult.key,
          fileUrl: exportResult.url,
          fileSize: exportResult.size,
        });

        return {
          success: true,
          url: exportResult.url,
        };
      }),

    // List exported files for a project
    list: protectedProcedure
      .input(z.object({ projectId: z.number() }))
      .query(async ({ input, ctx }) => {
        const project = await db.getProjectById(input.projectId);
        
        if (!project) {
          throw new TRPCError({ code: 'NOT_FOUND', message: 'Project not found' });
        }

        if (ctx.user.role !== 'admin' && project.ownerId !== ctx.user.id) {
          throw new TRPCError({ code: 'FORBIDDEN', message: 'Access denied' });
        }

        return await db.getExportedFilesByProject(input.projectId);
      }),
  }),
});

export type AppRouter = typeof appRouter;
