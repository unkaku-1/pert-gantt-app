import { useAuth } from "@/_core/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { getLoginUrl } from "@/const";
import { ArrowRight, Calendar, TrendingUp, Zap, CheckCircle2 } from "lucide-react";
import { Link } from "wouter";

export default function Home() {
  const { user, isAuthenticated } = useAuth();

  return (
    <div className="min-h-screen bg-gradient-to-br from-background via-primary/5 to-accent/5">
      {/* Hero Section */}
      <div className="container py-20">
        <div className="max-w-4xl mx-auto text-center">
          {/* Decorative elements */}
          <div className="mb-8 flex justify-center">
            <div className="relative">
              <div className="absolute inset-0 bg-primary/20 blur-3xl rounded-full"></div>
              <div className="relative bg-gradient-to-br from-primary via-accent to-secondary p-6 rounded-2xl">
                <TrendingUp className="w-16 h-16 text-white" />
              </div>
            </div>
          </div>

          <h1 className="text-6xl md:text-7xl font-serif font-bold mb-6 bg-gradient-to-r from-primary via-accent to-secondary bg-clip-text text-transparent">
            让时间自己走路
          </h1>
          
          <p className="text-xl md:text-2xl text-muted-foreground mb-4 max-w-2xl mx-auto leading-relaxed">
            从"人工画图 + 手动计算"进化为"描述 + 推导"
          </p>
          
          <p className="text-lg text-muted-foreground/80 mb-12 max-w-xl mx-auto">
            PERT 和甘特图自动生成应用 · 一次输入，自动推导，自动可视化
          </p>

          {isAuthenticated ? (
            <div className="flex flex-col sm:flex-row gap-4 justify-center">
              <Link href="/projects">
                <Button size="lg" className="text-lg px-8 py-6 gap-2">
                  进入项目
                  <ArrowRight className="w-5 h-5" />
                </Button>
              </Link>
            </div>
          ) : (
            <div className="flex flex-col sm:flex-row gap-4 justify-center">
              <a href={getLoginUrl()}>
                <Button size="lg" className="text-lg px-8 py-6 gap-2">
                  开始使用
                  <ArrowRight className="w-5 h-5" />
                </Button>
              </a>
            </div>
          )}
        </div>
      </div>

      {/* Features Section */}
      <div className="container py-20">
        <div className="max-w-6xl mx-auto">
          <h2 className="text-4xl font-serif font-bold text-center mb-16">核心特性</h2>
          
          <div className="grid md:grid-cols-3 gap-8">
            {/* Feature 1 */}
            <div className="group relative">
              <div className="absolute inset-0 bg-gradient-to-br from-primary/10 to-accent/10 rounded-2xl blur-xl group-hover:blur-2xl transition-all"></div>
              <div className="relative bg-card/80 backdrop-blur border-2 border-border hover:border-primary/50 rounded-2xl p-8 transition-all hover:scale-[1.02]">
                <div className="w-14 h-14 bg-primary/10 rounded-xl flex items-center justify-center mb-6">
                  <Zap className="w-7 h-7 text-primary" />
                </div>
                <h3 className="text-2xl font-serif font-semibold mb-4">自动 DAG 校验</h3>
                <p className="text-muted-foreground leading-relaxed">
                  智能检测循环依赖，确保任务关系构成有向无环图，防止逻辑错误
                </p>
              </div>
            </div>

            {/* Feature 2 */}
            <div className="group relative">
              <div className="absolute inset-0 bg-gradient-to-br from-accent/10 to-secondary/10 rounded-2xl blur-xl group-hover:blur-2xl transition-all"></div>
              <div className="relative bg-card/80 backdrop-blur border-2 border-border hover:border-accent/50 rounded-2xl p-8 transition-all hover:scale-[1.02]">
                <div className="w-14 h-14 bg-accent/10 rounded-xl flex items-center justify-center mb-6">
                  <TrendingUp className="w-7 h-7 text-accent" />
                </div>
                <h3 className="text-2xl font-serif font-semibold mb-4">关键路径识别</h3>
                <p className="text-muted-foreground leading-relaxed">
                  自动计算 ES/EF/LS/LF/Slack，精准识别关键路径，优化项目管理
                </p>
              </div>
            </div>

            {/* Feature 3 */}
            <div className="group relative">
              <div className="absolute inset-0 bg-gradient-to-br from-secondary/10 to-primary/10 rounded-2xl blur-xl group-hover:blur-2xl transition-all"></div>
              <div className="relative bg-card/80 backdrop-blur border-2 border-border hover:border-secondary/50 rounded-2xl p-8 transition-all hover:scale-[1.02]">
                <div className="w-14 h-14 bg-secondary/10 rounded-xl flex items-center justify-center mb-6">
                  <Calendar className="w-7 h-7 text-secondary" />
                </div>
                <h3 className="text-2xl font-serif font-semibold mb-4">联动可视化</h3>
                <p className="text-muted-foreground leading-relaxed">
                  PERT 网络图与甘特图联动生成，多维度展示项目进度和依赖关系
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* How It Works */}
      <div className="container py-20">
        <div className="max-w-4xl mx-auto">
          <h2 className="text-4xl font-serif font-bold text-center mb-16">工作流程</h2>
          
          <div className="space-y-8">
            <div className="flex gap-6 items-start">
              <div className="flex-shrink-0 w-12 h-12 bg-primary/10 rounded-full flex items-center justify-center">
                <span className="text-xl font-bold text-primary">1</span>
              </div>
              <div>
                <h3 className="text-xl font-semibold mb-2">输入任务信息</h3>
                <p className="text-muted-foreground">
                  添加任务名称、持续时间和前置任务依赖关系
                </p>
              </div>
            </div>

            <div className="flex gap-6 items-start">
              <div className="flex-shrink-0 w-12 h-12 bg-accent/10 rounded-full flex items-center justify-center">
                <span className="text-xl font-bold text-accent">2</span>
              </div>
              <div>
                <h3 className="text-xl font-semibold mb-2">自动计算推导</h3>
                <p className="text-muted-foreground">
                  系统自动进行 DAG 校验、正向反向推导，计算关键路径
                </p>
              </div>
            </div>

            <div className="flex gap-6 items-start">
              <div className="flex-shrink-0 w-12 h-12 bg-secondary/10 rounded-full flex items-center justify-center">
                <span className="text-xl font-bold text-secondary">3</span>
              </div>
              <div>
                <h3 className="text-xl font-semibold mb-2">生成可视化图表</h3>
                <p className="text-muted-foreground">
                  一键生成 PERT 网络图和甘特图，直观展示项目时间线
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* CTA Section */}
      <div className="container py-20">
        <div className="max-w-4xl mx-auto">
          <div className="relative">
            <div className="absolute inset-0 bg-gradient-to-r from-primary via-accent to-secondary rounded-3xl blur-2xl opacity-20"></div>
            <div className="relative bg-card/80 backdrop-blur border-2 border-border rounded-3xl p-12 text-center">
              <h2 className="text-4xl font-serif font-bold mb-6">
                准备好开始了吗？
              </h2>
              <p className="text-xl text-muted-foreground mb-8 max-w-2xl mx-auto">
                让项目管理从"画图 + 计算"进化为"描述 + 推导"
              </p>
              {isAuthenticated ? (
                <Link href="/projects">
                  <Button size="lg" className="text-lg px-8 py-6 gap-2">
                    创建第一个项目
                    <ArrowRight className="w-5 h-5" />
                  </Button>
                </Link>
              ) : (
                <a href={getLoginUrl()}>
                  <Button size="lg" className="text-lg px-8 py-6 gap-2">
                    立即开始
                    <ArrowRight className="w-5 h-5" />
                  </Button>
                </a>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Footer */}
      <div className="border-t border-border/50">
        <div className="container py-8">
          <p className="text-center text-sm text-muted-foreground">
            PERT 和甘特图自动生成应用 · 让时间自己走路
          </p>
        </div>
      </div>
    </div>
  );
}
