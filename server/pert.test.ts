import { describe, expect, it } from "vitest";
import { calculatePERT, validateDAG, generateMermaidDiagram, type TaskInput } from "./pert";

describe("PERT Engine - DAG Validation", () => {
  it("should validate a simple valid DAG", () => {
    const tasks: TaskInput[] = [
      { id: 1, taskId: "A", taskName: "Task A", duration: 3, predecessorIds: [] },
      { id: 2, taskId: "B", taskName: "Task B", duration: 2, predecessorIds: [1] },
      { id: 3, taskId: "C", taskName: "Task C", duration: 4, predecessorIds: [1] },
    ];

    const result = validateDAG(tasks);
    expect(result.isValid).toBe(true);
    expect(result.errors).toHaveLength(0);
  });

  it("should detect circular dependency", () => {
    const tasks: TaskInput[] = [
      { id: 1, taskId: "A", taskName: "Task A", duration: 3, predecessorIds: [3] },
      { id: 2, taskId: "B", taskName: "Task B", duration: 2, predecessorIds: [1] },
      { id: 3, taskId: "C", taskName: "Task C", duration: 4, predecessorIds: [2] },
    ];

    const result = validateDAG(tasks);
    expect(result.isValid).toBe(false);
    expect(result.errors.length).toBeGreaterThan(0);
    expect(result.errors[0]).toContain("Circular dependency");
  });

  it("should detect non-existent predecessor", () => {
    const tasks: TaskInput[] = [
      { id: 1, taskId: "A", taskName: "Task A", duration: 3, predecessorIds: [] },
      { id: 2, taskId: "B", taskName: "Task B", duration: 2, predecessorIds: [999] },
    ];

    const result = validateDAG(tasks);
    expect(result.isValid).toBe(false);
    expect(result.errors[0]).toContain("non-existent predecessor");
  });
});

describe("PERT Engine - Calculation", () => {
  it("should calculate ES/EF for simple linear tasks", () => {
    const tasks: TaskInput[] = [
      { id: 1, taskId: "A", taskName: "Task A", duration: 3, predecessorIds: [] },
      { id: 2, taskId: "B", taskName: "Task B", duration: 2, predecessorIds: [1] },
      { id: 3, taskId: "C", taskName: "Task C", duration: 4, predecessorIds: [2] },
    ];

    const result = calculatePERT(tasks);
    
    expect(result.isValid).toBe(true);
    expect(result.totalDuration).toBe(9); // 3 + 2 + 4

    const taskA = result.tasks.find(t => t.id === 1);
    expect(taskA?.es).toBe(0);
    expect(taskA?.ef).toBe(3);

    const taskB = result.tasks.find(t => t.id === 2);
    expect(taskB?.es).toBe(3);
    expect(taskB?.ef).toBe(5);

    const taskC = result.tasks.find(t => t.id === 3);
    expect(taskC?.es).toBe(5);
    expect(taskC?.ef).toBe(9);
  });

  it("should calculate LS/LF correctly", () => {
    const tasks: TaskInput[] = [
      { id: 1, taskId: "A", taskName: "Task A", duration: 3, predecessorIds: [] },
      { id: 2, taskId: "B", taskName: "Task B", duration: 2, predecessorIds: [1] },
      { id: 3, taskId: "C", taskName: "Task C", duration: 4, predecessorIds: [2] },
    ];

    const result = calculatePERT(tasks);
    
    const taskA = result.tasks.find(t => t.id === 1);
    expect(taskA?.ls).toBe(0);
    expect(taskA?.lf).toBe(3);

    const taskB = result.tasks.find(t => t.id === 2);
    expect(taskB?.ls).toBe(3);
    expect(taskB?.lf).toBe(5);

    const taskC = result.tasks.find(t => t.id === 3);
    expect(taskC?.ls).toBe(5);
    expect(taskC?.lf).toBe(9);
  });

  it("should identify critical path in linear sequence", () => {
    const tasks: TaskInput[] = [
      { id: 1, taskId: "A", taskName: "Task A", duration: 3, predecessorIds: [] },
      { id: 2, taskId: "B", taskName: "Task B", duration: 2, predecessorIds: [1] },
      { id: 3, taskId: "C", taskName: "Task C", duration: 4, predecessorIds: [2] },
    ];

    const result = calculatePERT(tasks);
    
    // All tasks should be critical in a linear path
    expect(result.tasks.every(t => t.isCritical)).toBe(true);
    expect(result.tasks.every(t => t.slack === 0)).toBe(true);
  });

  it("should handle parallel tasks and identify critical path", () => {
    const tasks: TaskInput[] = [
      { id: 1, taskId: "A", taskName: "Start", duration: 2, predecessorIds: [] },
      { id: 2, taskId: "B", taskName: "Path 1", duration: 5, predecessorIds: [1] },
      { id: 3, taskId: "C", taskName: "Path 2", duration: 3, predecessorIds: [1] },
      { id: 4, taskId: "D", taskName: "End", duration: 2, predecessorIds: [2, 3] },
    ];

    const result = calculatePERT(tasks);
    
    expect(result.isValid).toBe(true);
    expect(result.totalDuration).toBe(9); // 2 + 5 + 2

    // Task A should be critical
    const taskA = result.tasks.find(t => t.id === 1);
    expect(taskA?.isCritical).toBe(true);

    // Task B (longer path) should be critical
    const taskB = result.tasks.find(t => t.id === 2);
    expect(taskB?.isCritical).toBe(true);
    expect(taskB?.slack).toBe(0);

    // Task C (shorter path) should have slack
    const taskC = result.tasks.find(t => t.id === 3);
    expect(taskC?.isCritical).toBe(false);
    expect(taskC?.slack).toBe(2);

    // Task D should be critical
    const taskD = result.tasks.find(t => t.id === 4);
    expect(taskD?.isCritical).toBe(true);
  });

  it("should handle empty task list", () => {
    const result = calculatePERT([]);
    
    expect(result.isValid).toBe(true);
    expect(result.tasks).toHaveLength(0);
    expect(result.totalDuration).toBe(0);
  });
});

describe("PERT Engine - Mermaid Generation", () => {
  it("should generate valid Mermaid diagram", () => {
    const tasks: TaskInput[] = [
      { id: 1, taskId: "A", taskName: "Task A", duration: 3, predecessorIds: [] },
      { id: 2, taskId: "B", taskName: "Task B", duration: 2, predecessorIds: [1] },
    ];

    const result = calculatePERT(tasks);
    const diagram = generateMermaidDiagram(result);
    
    expect(diagram).toContain("graph LR");
    expect(diagram).toContain("Task A");
    expect(diagram).toContain("Task B");
    expect(diagram).toContain("T1");
    expect(diagram).toContain("T2");
    expect(diagram).toContain("-->");
  });

  it("should mark critical path in diagram", () => {
    const tasks: TaskInput[] = [
      { id: 1, taskId: "A", taskName: "Start", duration: 2, predecessorIds: [] },
      { id: 2, taskId: "B", taskName: "Critical", duration: 5, predecessorIds: [1] },
    ];

    const result = calculatePERT(tasks);
    const diagram = generateMermaidDiagram(result);
    
    expect(diagram).toContain(":::critical");
    expect(diagram).toContain("classDef critical");
  });
});
