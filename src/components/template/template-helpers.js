/** Shared helpers for editable site templates. */

import { defaultImageAtPath } from "@/lib/site-defaults";

export function getPath(obj, path) {
  return path.split(".").reduce((acc, key) => (acc == null ? undefined : acc[key]), obj);
}

export function textStyle(content, path, fallbackColor) {
  const style = content?.styles?.[path] || {};
  return {
    color: style.color || fallbackColor,
    fontSize: style.fontSize || undefined,
    fontWeight: style.fontWeight || undefined,
  };
}

/** Dark label on a pale brand color, white label on a deep one. */
export function onPrimaryText(color, dark = "#14201c", light = "#ffffff") {
  const raw = String(color || "").trim().replace("#", "");
  const hex = raw.length === 3 ? raw.replace(/./g, (ch) => ch + ch) : raw;
  if (!/^[0-9a-fA-F]{6}$/.test(hex)) return light;
  const r = parseInt(hex.slice(0, 2), 16);
  const g = parseInt(hex.slice(2, 4), 16);
  const b = parseInt(hex.slice(4, 6), 16);
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance > 0.62 ? dark : light;
}

export function createTemplateHandlers({ content, editMode, onEdit }) {
  const handle = (path, label, type = "text", fallbackColor) => {
    if (!editMode || !onEdit) return;
    const style = content?.styles?.[path] || {};
    onEdit({
      path,
      label,
      type,
      value: getPath(content, path),
      defaultImage: type === "image" ? defaultImageAtPath(content, path) : "",
      color: style.color || fallbackColor || "",
      fontSize: style.fontSize || "",
      fontWeight: style.fontWeight || "",
    });
  };

  const editable = () =>
    editMode
      ? "cursor-pointer outline outline-2 outline-transparent transition hover:outline-[#c4a574]/70 rounded-sm"
      : "";

  return { handle, editable };
}
