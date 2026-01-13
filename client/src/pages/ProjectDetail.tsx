import { useAuth } from "@/_core/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { trpc } from "@/lib/trpc";
import { Plus, Save, Trash2, ArrowLeft, Calculator, BarChart3 } from "lucide-react";
import { Link, useRoute } from "wouter";
import { useState, useEffect } from "react";
import { toast } from "sonner";
import MermaidDiagram from "@/components/MermaidDiagram";

interface TaskRow {
  id?: number;
  taskId: string;
  taskName: string;
  duration: number;
  unit: "hour" | "day" | "week";
  predecessorTaskIds: string[];
}

export default function ProjectDetail() {
  const [, params] = useRoute("/project/:id");
  const projectId = params?.id ? parseInt(params.id) : 0;

  const { user } = useAuth();
  const [tasks, setTasks] = useState<TaskRow[]>([]);
  const [showPERT, setShowPERT] = useState(false);
  const [showGantt, setShowGantt] = useState(false);

  const { data: project, isLoading: projectLoading } = trpc.projects.get.useQuery({ id: projectId });
  const { data: tasksData, refetch: refetchTasks } = trpc.tasks.list.useQuery({ projectId });
  const { data: pertResult, refetch: refetchPERT } = trpc.pert.calculate.useQuery(
    { projectId },
    { enabled: showPERT }
  );

  const saveTasks = trpc.tasks.saveBatch.useMutation({
    onSuccess: () => {
      toast.success("任务保存成功");
      refetchTasks();
    },
    onError: (error) => {
      toast.error(`保存失败: ${error.message}`);
    },
  });

  // Load tasks from server
  useEffect(() => {
    if (tasksData?.tasks) {
      const loadedTasks: TaskRow[] = tasksData.tasks.map(task => {
        const deps = tasksData.dependencies
          .filter(d => d.taskId === task.id)
          .map(d => {
            const predTask = tasksData.tasks.find(t => t.id === d.predecessorId);
            return predTask?.taskId || "";
          })
          .filter(id => id !== "");

        return {
          id: task.id,
          taskId: task.taskId,
          taskName: task.taskName,
          duration: task.duration,
          unit: task.unit,
          predecessorTaskIds: deps,
        };
      });
      setTasks(loadedTasks);
    }
  }, [tasksData]);

  const addTask = () => {
    const newTaskId = `T${tasks.length + 1}`;
    setTasks([
      ...tasks,
      {
        taskId: newTaskId,
        taskName: "",
        duration: 1,
        unit: "day",
        predecessorTaskIds: [],
      },
    ]);
  };

  const removeTask = (index: number) => {
    const newTasks = tasks.filter((_, i) => i !== index);
    setTasks(newTasks);
  };

  const updateTask = (index: number, field: keyof TaskRow, value: any) => {
    const newTasks = [...tasks];
    newTasks[index] = { ...newTasks[index], [field]: value };
    setTasks(newTasks);
  };

  const handleSaveTasks = () => {
    if (tasks.some(t => !t.taskName.trim())) {
      toast.error("请填写所有任务名称");
      return;
    }

    saveTasks.mutate({
      projectId,
      tasks: tasks.map(t => ({
        id: t.id,
        taskId: t.taskId,
        taskName: t.taskName,
        duration: t.duration,
        unit: t.unit,
        predecessorTaskIds: t.predecessorTaskIds,
      })),
    });
  };

  const handleCalculatePERT = () => {
    if (tasks.length === 0) {
      toast.error("请先添加任务");
      return;
    }
    setShowPERT(true);
    setTimeout(() => refetchPERT(), 100);
  };

  if (projectLoading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-background via-primary/5 to-accent/5 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary mx-auto"></div>
          <p className="mt-4 text-muted-foreground">加载项目中...</p>
        </div>
      </div>
    );
  }

  if (!project) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-background via-primary/5 to-accent/5 flex items-center justify-center">
        <Card>
          <CardContent className="pt-6">
            <p className="text-center text-muted-foreground">项目未找到</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-background via-primary/5 to-accent/5">
      <div className="container py-8">
        {/* Header */}
        <div className="mb-8">
          <Link href="/projects">
            <Button variant="ghost" className="mb-4">
              <ArrowLeft className="w-4 h-4 mr-2" />
              返回项目列表
            </Button>
          </Link>
          <div className="flex items-start justify-between">
            <div>
              <h1 className="text-4xl font-serif font-bold mb-2">{project.name}</h1>
              <p className="text-muted-foreground">{project.description}</p>
            </div>
            <Badge variant={project.status === 'active' ? 'default' : 'secondary'}>
              {project.status === 'active' ? '进行中' : '已完成'}
            </Badge>
          </div>
        </div>

        {/* Task Input Section */}
        <Card className="mb-8 bg-card/80 backdrop-blur">
          <CardHeader>
            <div className="flex items-center justify-between">
              <div>
                <CardTitle className="font-serif">任务管理</CardTitle>
                <CardDescription>添加任务、设置时间和依赖关系</CardDescription>
              </div>
              <div className="flex gap-2">
                <Button onClick={addTask} variant="outline" size="sm">
                  <Plus className="w-4 h-4 mr-2" />
                  添加任务
                </Button>
                <Button onClick={handleSaveTasks} size="sm" disabled={saveTasks.isPending}>
                  <Save className="w-4 h-4 mr-2" />
                  {saveTasks.isPending ? "保存中..." : "保存任务"}
                </Button>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            {tasks.length > 0 ? (
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="w-24">任务ID</TableHead>
                      <TableHead>任务名称</TableHead>
                      <TableHead className="w-32">持续时间</TableHead>
                      <TableHead className="w-24">单位</TableHead>
                      <TableHead className="w-48">前置任务</TableHead>
                      <TableHead className="w-20">操作</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {tasks.map((task, index) => (
                      <TableRow key={index}>
                        <TableCell>
                          <Input
                            value={task.taskId}
                            onChange={(e) => updateTask(index, "taskId", e.target.value)}
                            placeholder="A"
                            className="w-20"
                          />
                        </TableCell>
                        <TableCell>
                          <Input
                            value={task.taskName}
                            onChange={(e) => updateTask(index, "taskName", e.target.value)}
                            placeholder="任务名称"
                          />
                        </TableCell>
                        <TableCell>
                          <Input
                            type="number"
                            min="0.1"
                            step="0.1"
                            value={task.duration}
                            onChange={(e) => updateTask(index, "duration", parseFloat(e.target.value))}
                            className="w-24"
                          />
                        </TableCell>
                        <TableCell>
                          <Select
                            value={task.unit}
                            onValueChange={(value) => updateTask(index, "unit", value)}
                          >
                            <SelectTrigger className="w-20">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="hour">小时</SelectItem>
                              <SelectItem value="day">天</SelectItem>
                              <SelectItem value="week">周</SelectItem>
                            </SelectContent>
                          </Select>
                        </TableCell>
                        <TableCell>
                          <Input
                            value={task.predecessorTaskIds.join(", ")}
                            onChange={(e) =>
                              updateTask(
                                index,
                                "predecessorTaskIds",
                                e.target.value.split(",").map(s => s.trim()).filter(s => s)
                              )
                            }
                            placeholder="A, B"
                          />
                        </TableCell>
                        <TableCell>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => removeTask(index)}
                          >
                            <Trash2 className="w-4 h-4 text-destructive" />
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            ) : (
              <div className="text-center py-12 text-muted-foreground">
                <p>暂无任务，点击"添加任务"开始</p>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Calculate PERT Button */}
        <div className="flex gap-4 mb-8">
          <Button onClick={handleCalculatePERT} size="lg" className="flex-1">
            <Calculator className="w-5 h-5 mr-2" />
            计算 PERT
          </Button>
          <Button
            onClick={() => setShowGantt(!showGantt)}
            variant="outline"
            size="lg"
            className="flex-1"
            disabled={!pertResult?.isValid}
          >
            <BarChart3 className="w-5 h-5 mr-2" />
            {showGantt ? "隐藏甘特图" : "显示甘特图"}
          </Button>
        </div>

        {/* PERT Results */}
        {showPERT && pertResult && (
          <div className="space-y-8">
            {pertResult.isValid ? (
              <>
                {/* Summary */}
                <Card className="bg-card/80 backdrop-blur">
                  <CardHeader>
                    <CardTitle className="font-serif">PERT 计算结果</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                      <div className="text-center p-4 bg-primary/10 rounded-lg">
                        <p className="text-sm text-muted-foreground mb-1">项目总工期</p>
                        <p className="text-3xl font-bold text-primary">{pertResult.totalDuration.toFixed(1)} 天</p>
                      </div>
                      <div className="text-center p-4 bg-accent/10 rounded-lg">
                        <p className="text-sm text-muted-foreground mb-1">关键路径任务数</p>
                        <p className="text-3xl font-bold text-accent">{pertResult.criticalPath.length}</p>
                      </div>
                      <div className="text-center p-4 bg-secondary/10 rounded-lg">
                        <p className="text-sm text-muted-foreground mb-1">总任务数</p>
                        <p className="text-3xl font-bold text-secondary">{pertResult.tasks.length}</p>
                      </div>
                    </div>
                  </CardContent>
                </Card>

                {/* PERT Network Diagram */}
                <Card className="bg-card/80 backdrop-blur">
                  <CardHeader>
                    <CardTitle className="font-serif">PERT 网络图</CardTitle>
                    <CardDescription>红色节点表示关键路径</CardDescription>
                  </CardHeader>
                  <CardContent>
                    <div className="bg-background/50 p-6 rounded-lg overflow-x-auto">
                      <MermaidDiagram chart={pertResult.mermaidDiagram} />
                    </div>
                  </CardContent>
                </Card>

                {/* Task Details Table */}
                <Card className="bg-card/80 backdrop-blur">
                  <CardHeader>
                    <CardTitle className="font-serif">任务详细信息</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="overflow-x-auto">
                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead>任务</TableHead>
                            <TableHead>ES</TableHead>
                            <TableHead>EF</TableHead>
                            <TableHead>LS</TableHead>
                            <TableHead>LF</TableHead>
                            <TableHead>Slack</TableHead>
                            <TableHead>状态</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {pertResult.tasks.map((task) => (
                            <TableRow key={task.id} className={task.isCritical ? "bg-destructive/10" : ""}>
                              <TableCell className="font-medium">{task.taskName}</TableCell>
                              <TableCell>{task.es.toFixed(1)}</TableCell>
                              <TableCell>{task.ef.toFixed(1)}</TableCell>
                              <TableCell>{task.ls.toFixed(1)}</TableCell>
                              <TableCell>{task.lf.toFixed(1)}</TableCell>
                              <TableCell>{task.slack.toFixed(1)}</TableCell>
                              <TableCell>
                                {task.isCritical && (
                                  <Badge variant="destructive">关键路径</Badge>
                                )}
                              </TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </div>
                  </CardContent>
                </Card>
              </>
            ) : (
              <Card className="bg-destructive/10">
                <CardContent className="pt-6">
                  <h3 className="font-semibold text-destructive mb-2">计算错误</h3>
                  <ul className="list-disc list-inside space-y-1">
                    {pertResult.errors.map((error, i) => (
                      <li key={i} className="text-sm text-destructive">{error}</li>
                    ))}
                  </ul>
                </CardContent>
              </Card>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
