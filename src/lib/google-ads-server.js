import { headers } from "next/headers";
import { gtmContainerId, isBuilderAppHost } from "@/lib/google-ads";

function firstHostname(value) {
  return String(value || "")
    .split(",")[0]
    .split(":")[0]
    .trim()
    .toLowerCase();
}

export async function requestHostname() {
  const headerList = await headers();
  return firstHostname(
    headerList.get("x-tn-forwarded-host") ||
      headerList.get("x-forwarded-host") ||
      headerList.get("host") ||
      "",
  );
}

export async function builderGtmIdForRequest() {
  const gtmId = gtmContainerId();
  if (!gtmId) return "";
  const hostname = await requestHostname();
  return isBuilderAppHost(hostname) ? gtmId : "";
}
