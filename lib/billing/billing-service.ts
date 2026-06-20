export type PlanId = "free" | "pro" | "premium" | "institution";
export type SubscriptionStatus = "trialing" | "active" | "past_due" | "canceled" | "expired";
export type BillingInterval = "monthly" | "yearly";

export interface Plan {
  id: PlanId;
  name: string;
  priceCents: number;
  currency: "CNY" | "USD";
  interval: BillingInterval;
  limits: {
    aiCallsPerMonth: number;
    fileUploadsPerMonth: number;
    examGenerationsPerMonth: number;
    seats: number;
  };
  features: string[];
}

export interface Subscription {
  id: string;
  userId: string;
  planId: PlanId;
  status: SubscriptionStatus;
  currentPeriodStart: string;
  currentPeriodEnd: string;
  cancelAtPeriodEnd: boolean;
  providerCustomerId?: string;
  providerSubscriptionId?: string;
}

export interface UsageCounter {
  userId: string;
  period: string;
  aiCalls: number;
  fileUploads: number;
  examGenerations: number;
}

export interface PlanAccessResult {
  allowed: boolean;
  plan: Plan;
  subscription?: Subscription;
  reason?: string;
  remaining?: number;
}

export interface BillingStore {
  saveSubscription(subscription: Subscription): Promise<Subscription>;
  findSubscriptionByUserId(userId: string): Promise<Subscription | null>;
  updateSubscription(subscription: Subscription): Promise<Subscription>;
  getUsage(userId: string, period: string): Promise<UsageCounter>;
  saveUsage(usage: UsageCounter): Promise<UsageCounter>;
}

export const plans: Record<PlanId, Plan> = {
  free: {
    id: "free",
    name: "Free",
    priceCents: 0,
    currency: "CNY",
    interval: "monthly",
    limits: {
      aiCallsPerMonth: 100,
      fileUploadsPerMonth: 10,
      examGenerationsPerMonth: 5,
      seats: 1
    },
    features: ["基础 AI 问答", "资料分析", "基础复习任务", "少量模拟训练"]
  },
  pro: {
    id: "pro",
    name: "Pro",
    priceCents: 3900,
    currency: "CNY",
    interval: "monthly",
    limits: {
      aiCallsPerMonth: 2000,
      fileUploadsPerMonth: 200,
      examGenerationsPerMonth: 100,
      seats: 1
    },
    features: ["RAG 推理", "可信度评分", "考试智能", "训练计划", "导师人格"]
  },
  premium: {
    id: "premium",
    name: "Premium",
    priceCents: 9900,
    currency: "CNY",
    interval: "monthly",
    limits: {
      aiCallsPerMonth: 10000,
      fileUploadsPerMonth: 1000,
      examGenerationsPerMonth: 500,
      seats: 1
    },
    features: ["高频 AI 推理", "高级模拟考试", "深度训练闭环", "优先模型资源"]
  },
  institution: {
    id: "institution",
    name: "Institution",
    priceCents: 299000,
    currency: "CNY",
    interval: "yearly",
    limits: {
      aiCallsPerMonth: 200000,
      fileUploadsPerMonth: 20000,
      examGenerationsPerMonth: 10000,
      seats: 100
    },
    features: ["机构席位", "班级与教师端预留", "集中用量池", "商业部署支持"]
  }
};

function periodKey(date = new Date()) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
}

function addInterval(date: Date, interval: BillingInterval) {
  const next = new Date(date);
  if (interval === "yearly") {
    next.setFullYear(next.getFullYear() + 1);
  } else {
    next.setMonth(next.getMonth() + 1);
  }
  return next;
}

function createSubscriptionId() {
  return `sub_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

function defaultUsage(userId: string, period = periodKey()): UsageCounter {
  return {
    userId,
    period,
    aiCalls: 0,
    fileUploads: 0,
    examGenerations: 0
  };
}

function isSubscriptionUsable(subscription: Subscription | null): subscription is Subscription {
  if (!subscription) return false;
  if (subscription.status !== "active" && subscription.status !== "trialing") return false;
  return new Date(subscription.currentPeriodEnd).getTime() > Date.now();
}

class InMemoryBillingStore implements BillingStore {
  private readonly subscriptionsByUser = new Map<string, Subscription>();
  private readonly usageByUserPeriod = new Map<string, UsageCounter>();

  async saveSubscription(subscription: Subscription) {
    this.subscriptionsByUser.set(subscription.userId, subscription);
    return subscription;
  }

  async findSubscriptionByUserId(userId: string) {
    return this.subscriptionsByUser.get(userId) ?? null;
  }

  async updateSubscription(subscription: Subscription) {
    this.subscriptionsByUser.set(subscription.userId, subscription);
    return subscription;
  }

  async getUsage(userId: string, period: string) {
    return this.usageByUserPeriod.get(`${userId}:${period}`) ?? defaultUsage(userId, period);
  }

  async saveUsage(usage: UsageCounter) {
    this.usageByUserPeriod.set(`${usage.userId}:${usage.period}`, usage);
    return usage;
  }
}

export class BillingService {
  constructor(private readonly store: BillingStore = new InMemoryBillingStore()) {}

  getPlan(planId: PlanId) {
    return plans[planId];
  }

  listPlans() {
    return Object.values(plans);
  }

  async getSubscription(userId: string) {
    return this.store.findSubscriptionByUserId(userId);
  }

  async createSubscription(input: {
    userId: string;
    planId: PlanId;
    status?: SubscriptionStatus;
    providerCustomerId?: string;
    providerSubscriptionId?: string;
  }) {
    const plan = this.getPlan(input.planId);
    const now = new Date();
    const subscription: Subscription = {
      id: createSubscriptionId(),
      userId: input.userId,
      planId: input.planId,
      status: input.status ?? (input.planId === "free" ? "active" : "trialing"),
      currentPeriodStart: now.toISOString(),
      currentPeriodEnd: addInterval(now, plan.interval).toISOString(),
      cancelAtPeriodEnd: false,
      providerCustomerId: input.providerCustomerId,
      providerSubscriptionId: input.providerSubscriptionId
    };

    return this.store.saveSubscription(subscription);
  }

  async changePlan(userId: string, planId: PlanId) {
    const existing = await this.store.findSubscriptionByUserId(userId);
    if (!existing) {
      return this.createSubscription({ userId, planId });
    }

    const plan = this.getPlan(planId);
    const now = new Date();
    return this.store.updateSubscription({
      ...existing,
      planId,
      status: "active",
      currentPeriodStart: now.toISOString(),
      currentPeriodEnd: addInterval(now, plan.interval).toISOString(),
      cancelAtPeriodEnd: false
    });
  }

  async cancelSubscription(userId: string, cancelAtPeriodEnd = true) {
    const subscription = await this.store.findSubscriptionByUserId(userId);
    if (!subscription) throw new Error("未找到订阅。");

    return this.store.updateSubscription({
      ...subscription,
      status: cancelAtPeriodEnd ? subscription.status : "canceled",
      cancelAtPeriodEnd
    });
  }

  async getEffectivePlan(userId: string) {
    const subscription = await this.store.findSubscriptionByUserId(userId);
    if (!isSubscriptionUsable(subscription)) return plans.free;
    return this.getPlan(subscription.planId);
  }

  async getBillingStatus(userId: string) {
    const subscription = await this.store.findSubscriptionByUserId(userId);
    const plan = await this.getEffectivePlan(userId);
    const usage = await this.store.getUsage(userId, periodKey());

    return {
      plan,
      subscription,
      usage,
      paid: plan.id !== "free" && isSubscriptionUsable(subscription),
      status: subscription?.status ?? "active"
    };
  }

  async recordUsage(userId: string, type: "aiCalls" | "fileUploads" | "examGenerations", amount = 1) {
    const period = periodKey();
    const usage = await this.store.getUsage(userId, period);
    const nextUsage = {
      ...usage,
      [type]: usage[type] + Math.max(0, amount)
    };

    return this.store.saveUsage(nextUsage);
  }

  async checkAccess(userId: string, feature: "aiCalls" | "fileUploads" | "examGenerations"): Promise<PlanAccessResult> {
    const subscription = await this.store.findSubscriptionByUserId(userId);
    const plan = await this.getEffectivePlan(userId);
    const usage = await this.store.getUsage(userId, periodKey());
    const used = usage[feature];
    const limit = plan.limits[`${feature}PerMonth` as keyof Plan["limits"]];

    if (typeof limit !== "number") {
      return { allowed: false, plan, subscription: subscription ?? undefined, reason: "未知用量类型。" };
    }

    if (used >= limit) {
      return {
        allowed: false,
        plan,
        subscription: subscription ?? undefined,
        reason: `${plan.name} 计划本月 ${feature} 用量已达上限。`,
        remaining: 0
      };
    }

    return {
      allowed: true,
      plan,
      subscription: subscription ?? undefined,
      remaining: limit - used
    };
  }
}

export const billingService = new BillingService();
