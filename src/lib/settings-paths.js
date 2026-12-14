const SECTION_BY_KEY = {
  account: "account",
  website: "website",
  websites: "website",
  templates: "templates",
  security: "security",
  plan: "plan",
  billing: "billing",
  media: "media",
  password: "security",
  "2fa": "security",
  coupons: "account",
  profile: "account",
};

export function settingsSectionFromValue(value) {
  const first = String(value || "account")
    .toLowerCase()
    .split("#")
    .map((part) => part.trim())
    .filter(Boolean)[0];
  return SECTION_BY_KEY[first] || "account";
}

export function settingsPath(value) {
  return `/settings/${settingsSectionFromValue(value)}`;
}

export function hashFromSettingsSection(section) {
  const key = settingsSectionFromValue(section);
  if (key === "website") return "#websites";
  return `#${key}`;
}

const ADMIN_SECTION = {
  pricing: "pricing",
  packages: "pricing",
  region: "pricing",
  regions: "pricing",
  "region-pricing": "pricing",
  "2fa": "2fa",
  authenticator: "2fa",
  totp: "2fa",
  discounts: "discounts",
  coupons: "discounts",
  coupon: "discounts",
  templates: "templates",
  template: "templates",
};

export function adminSettingsSection(value) {
  const first =
    String(value || "pricing")
      .toLowerCase()
      .split("#")
      .map((part) => part.trim())
      .filter(Boolean)[0] || "pricing";
  return ADMIN_SECTION[first] || "pricing";
}

export function adminSettingsPath(value) {
  return `/admin/settings/${adminSettingsSection(value)}`;
}

export function adminHashFromSection(section) {
  return `#${adminSettingsSection(section)}`;
}
