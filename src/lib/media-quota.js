export const IMAGE_PACK_ID = "media_pack_25";
export const IMAGE_PACK_SIZE = 25;

const IMAGE_LIMITS = {
  free: 5,
  starter: 10,
  custom: 15,
  domain: 20,
  pro: 25,
};

function activePlanId(user) {
  if (!user || user.role === "admin") return user?.role === "admin" ? "pro" : "free";
  const status = String(user.subscriptionStatus || "none").toLowerCase();
  const periodEnd = user.currentPeriodEnd ? new Date(user.currentPeriodEnd).getTime() : 0;
  const inWindow = !periodEnd || periodEnd > Date.now();
  const active = (status === "active" && inWindow) || (status === "canceled" && periodEnd > Date.now());
  if (!active) return "free";
  const id = String(user.planId || "free").toLowerCase();
  return id === "live" ? "custom" : id;
}

export function includedImageLimit(planId) {
  const id = String(planId || "free").toLowerCase();
  return IMAGE_LIMITS[id === "live" ? "custom" : id] || IMAGE_LIMITS.free;
}

export function imageAllowance(user) {
  if (!user) return { included: 0, extra: 0, allowance: 0 };
  if (user.role === "admin") return { included: IMAGE_LIMITS.pro, extra: 0, allowance: 10000 };
  const included = includedImageLimit(activePlanId(user));
  const extra = Math.max(0, Number(user.extraImages) || 0);
  return { included, extra, allowance: included + extra };
}

export function collectContentUrls(value, into = new Set()) {
  if (typeof value === "string") {
    const text = value.trim();
    if (
      text.startsWith("https://") ||
      text.startsWith("http://") ||
      text.startsWith("/uploads/")
    ) {
      into.add(text);
    }
    return into;
  }
  if (Array.isArray(value)) {
    for (const item of value) collectContentUrls(item, into);
    return into;
  }
  if (value && typeof value === "object") {
    for (const item of Object.values(value)) collectContentUrls(item, into);
  }
  return into;
}
