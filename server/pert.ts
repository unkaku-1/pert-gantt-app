/**
 * PERT Calculation Engine
 * 
 * This module implements the core PERT (Program Evaluation and Review Technique) algorithms:
 * - DAG (Directed Acyclic Graph) validation
 * - Forward pass (ES/EF calculation)
 * - Backward pass (LS/LF calculation)
 * - Critical path identification
 */

export interface TaskInput {
  id: number;
  taskId: string; // User-defined identifier
  taskName: string;
  duration: number;
  predecessorIds: number[]; // Array of predecessor task IDs
}

export interface TaskResult extends TaskInput {
  es: number; // Earliest Start
  ef: number; // Earliest Finish
  ls: number; // Latest Start
  lf: number; // Latest Finish
  slack: number; // Slack time (LS - ES)
  isCritical: boolean; // Is on critical path
}

export interface PERTResult {
  tasks: TaskResult[];
  criticalPath: number[]; // Array of task IDs on critical path
  totalDuration: number;
  isValid: boolean;
  errors: string[];
}

/**
 * Validate that the task graph is a DAG (no cycles)
 * Uses DFS-based cycle detection
 */
export function validateDAG(tasks: TaskInput[]): { isValid: boolean; errors: string[] } {
  const errors: string[] = [];
  const taskMap = new Map<number, TaskInput>();
  
  // Build task map
  for (const task of tasks) {
    taskMap.set(task.id, task);
  }

  // Validate all predecessors exist
  for (const task of tasks) {
    for (const predId of task.predecessorIds) {
      if (!taskMap.has(predId)) {
        errors.push(`Task "${task.taskName}" references non-existent predecessor ID ${predId}`);
      }
    }
  }

  if (errors.length > 0) {
    return { isValid: false, errors };
  }

  // Check for cycles using DFS
  const WHITE = 0; // Not visited
  const GRAY = 1;  // Being visited (in current DFS path)
  const BLACK = 2; // Fully visited

  const color = new Map<number, number>();
  const parent = new Map<number, number>();

  for (const task of tasks) {
    color.set(task.id, WHITE);
  }

  function dfs(taskId: number): boolean {
    color.set(taskId, GRAY);
    const task = taskMap.get(taskId);
    
    if (!task) return false;

    for (const predId of task.predecessorIds) {
      const predColor = color.get(predId);
      
      if (predColor === GRAY) {
        // Found a cycle
        const cycle: string[] = [];
        let current: number | undefined = taskId;
        
        while (current !== undefined && current !== predId) {
          const t = taskMap.get(current);
          if (t) cycle.push(t.taskName);
          current = parent.get(current);
        }
        
        const predTask = taskMap.get(predId);
        if (predTask) cycle.push(predTask.taskName);
        
        errors.push(`Circular dependency detected: ${cycle.reverse().join(' → ')}`);
        return true;
      }
      
      if (predColor === WHITE) {
        parent.set(predId, taskId);
        if (dfs(predId)) return true;
      }
    }

    color.set(taskId, BLACK);
    return false;
  }

  // Run DFS from each unvisited node
  for (const task of tasks) {
    if (color.get(task.id) === WHITE) {
      if (dfs(task.id)) {
        return { isValid: false, errors };
      }
    }
  }

  return { isValid: true, errors: [] };
}

/**
 * Perform topological sort on tasks
 * Returns tasks in dependency order (predecessors before successors)
 */
function topologicalSort(tasks: TaskInput[]): TaskInput[] {
  const taskMap = new Map<number, TaskInput>();
  const inDegree = new Map<number, number>();
  const adjList = new Map<number, number[]>();

  // Initialize
  for (const task of tasks) {
    taskMap.set(task.id, task);
    inDegree.set(task.id, 0);
    adjList.set(task.id, []);
  }

  // Build adjacency list and calculate in-degrees
  for (const task of tasks) {
    for (const predId of task.predecessorIds) {
      const list = adjList.get(predId);
      if (list) {
        list.push(task.id);
      }
      inDegree.set(task.id, (inDegree.get(task.id) || 0) + 1);
    }
  }

  // Kahn's algorithm
  const queue: number[] = [];
  const sorted: TaskInput[] = [];

  // Add all tasks with no predecessors
  inDegree.forEach((degree, taskId) => {
    if (degree === 0) {
      queue.push(taskId);
    }
  });

  while (queue.length > 0) {
    const taskId = queue.shift()!;
    const task = taskMap.get(taskId);
    if (task) {
      sorted.push(task);
    }

    const successors = adjList.get(taskId) || [];
    for (const succId of successors) {
      const newDegree = (inDegree.get(succId) || 0) - 1;
      inDegree.set(succId, newDegree);
      if (newDegree === 0) {
        queue.push(succId);
      }
    }
  }

  return sorted;
}

/**
 * Calculate PERT values for all tasks
 */
export function calculatePERT(tasks: TaskInput[]): PERTResult {
  // Validate DAG first
  const validation = validateDAG(tasks);
  if (!validation.isValid) {
    return {
      tasks: [],
      criticalPath: [],
      totalDuration: 0,
      isValid: false,
      errors: validation.errors,
    };
  }

  if (tasks.length === 0) {
    return {
      tasks: [],
      criticalPath: [],
      totalDuration: 0,
      isValid: true,
      errors: [],
    };
  }

  // Sort tasks topologically
  const sortedTasks = topologicalSort(tasks);

  // Initialize results
  const results = new Map<number, TaskResult>();
  const taskMap = new Map<number, TaskInput>();

  for (const task of tasks) {
    taskMap.set(task.id, task);
    results.set(task.id, {
      ...task,
      es: 0,
      ef: 0,
      ls: 0,
      lf: 0,
      slack: 0,
      isCritical: false,
    });
  }

  // Forward pass: Calculate ES and EF
  for (const task of sortedTasks) {
    const result = results.get(task.id)!;
    
    // ES = max(predecessor EF values)
    if (task.predecessorIds.length === 0) {
      result.es = 0;
    } else {
      result.es = Math.max(
        ...task.predecessorIds.map(predId => {
          const pred = results.get(predId);
          return pred ? pred.ef : 0;
        })
      );
    }
    
    // EF = ES + duration
    result.ef = result.es + task.duration;
  }

  // Find project completion time (max EF)
  const totalDuration = Math.max(...Array.from(results.values()).map(r => r.ef));

  // Backward pass: Calculate LS and LF
  // Process tasks in reverse topological order
  const reversedTasks = [...sortedTasks].reverse();

  for (const task of reversedTasks) {
    const result = results.get(task.id)!;
    
    // Find all successors
    const successors = sortedTasks.filter(t => 
      t.predecessorIds.includes(task.id)
    );

    // LF = min(successor LS values), or project end time if no successors
    if (successors.length === 0) {
      result.lf = totalDuration;
    } else {
      result.lf = Math.min(
        ...successors.map(succ => {
          const succResult = results.get(succ.id);
          return succResult ? succResult.ls : totalDuration;
        })
      );
    }
    
    // LS = LF - duration
    result.ls = result.lf - task.duration;
    
    // Slack = LS - ES
    result.slack = result.ls - result.es;
    
    // Critical if slack is 0 (or very close to 0 due to floating point)
    result.isCritical = Math.abs(result.slack) < 0.001;
  }

  // Find critical path
  const criticalPath: number[] = [];
  
  function findCriticalPath(taskId: number, path: number[]): boolean {
    const result = results.get(taskId);
    if (!result) return false;
    
    path.push(taskId);
    
    // If this is an end task (no successors on critical path)
    const successors = sortedTasks.filter(t => 
      t.predecessorIds.includes(taskId) && results.get(t.id)?.isCritical
    );
    
    if (successors.length === 0 && Math.abs(result.ef - totalDuration) < 0.001) {
      return true;
    }
    
    // Try each critical successor
    for (const succ of successors) {
      if (findCriticalPath(succ.id, path)) {
        return true;
      }
    }
    
    path.pop();
    return false;
  }

  // Start from critical tasks with no predecessors
  for (const task of sortedTasks) {
    const result = results.get(task.id);
    if (result?.isCritical && task.predecessorIds.length === 0) {
      const path: number[] = [];
      if (findCriticalPath(task.id, path)) {
        criticalPath.push(...path);
        break;
      }
    }
  }

  return {
    tasks: Array.from(results.values()),
    criticalPath,
    totalDuration,
    isValid: true,
    errors: [],
  };
}

/**
 * Generate Mermaid diagram code for PERT network
 */
export function generateMermaidDiagram(result: PERTResult): string {
  if (!result.isValid || result.tasks.length === 0) {
    return 'graph LR\n  A[No tasks]';
  }

  const lines: string[] = ['graph LR'];
  const criticalSet = new Set(result.criticalPath);

  // Add nodes
  for (const task of result.tasks) {
    const nodeId = `T${task.id}`;
    const label = `${task.taskName}\\nES:${task.es.toFixed(1)} EF:${task.ef.toFixed(1)}\\nLS:${task.ls.toFixed(1)} LF:${task.lf.toFixed(1)}`;
    
    if (task.isCritical) {
      lines.push(`  ${nodeId}["${label}"]:::critical`);
    } else {
      lines.push(`  ${nodeId}["${label}"]`);
    }
  }

  // Add edges
  for (const task of result.tasks) {
    const nodeId = `T${task.id}`;
    for (const predId of task.predecessorIds) {
      const predNodeId = `T${predId}`;
      
      if (criticalSet.has(task.id) && criticalSet.has(predId)) {
        lines.push(`  ${predNodeId} -->|Critical| ${nodeId}`);
      } else {
        lines.push(`  ${predNodeId} --> ${nodeId}`);
      }
    }
  }

  // Add styling
  lines.push('  classDef critical fill:#ff6b6b,stroke:#c92a2a,stroke-width:3px,color:#fff');

  return lines.join('\n');
}
