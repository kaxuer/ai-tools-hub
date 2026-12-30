/** VDI 选择页、登录门槛，以及 ReactOS 占位页。 */

export const VDI_CHOICE_KEY = "lx-vdi-choice";
export const VDI_RETURN_KEY = "lx-vdi-return";
export const VDI_RESUME_KEY = "lx-vdi-resume";

export function readVdiChoice() {
  try {
    const value = localStorage.getItem(VDI_CHOICE_KEY);
    return value === "linux" || value === "windows" ? value : "";
  } catch {
    return "";
  }
}

export function writeVdiChoice(choice) {
  try {
    if (choice === "linux" || choice === "windows") localStorage.setItem(VDI_CHOICE_KEY, choice);
  } catch {}
}

export function markVdiLoginReturn() {
  try {
    sessionStorage.setItem(VDI_RETURN_KEY, "/linux");
    sessionStorage.setItem(VDI_RESUME_KEY, "1");
  } catch {}
}

export function consumeVdiResume() {
  try {
    const resume = sessionStorage.getItem(VDI_RESUME_KEY) === "1";
    sessionStorage.removeItem(VDI_RESUME_KEY);
    return resume;
  } catch {
    return false;
  }
}

export async function fetchSignedIn(fetchImpl = fetch) {
  try {
    const response = await fetchImpl("/api/account", { credentials: "same-origin" });
    return response.ok;
  } catch {
    return false;
  }
}

export async function fetchVdiSystemAccount(fetchImpl = fetch) {
  try {
    const response = await fetchImpl("/api/vdi/system-account", { credentials: "same-origin" });
    const data = await response.json().catch(() => ({}));
    return { ok: response.ok, status: response.status, data };
  } catch {
    return { ok: false, status: 0, data: {} };
  }
}

export async function saveVdiSystemAccount(payload, fetchImpl = fetch) {
  try {
    const response = await fetchImpl("/api/vdi/system-account", {
      method: "POST",
      credentials: "same-origin",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    });
    const data = await response.json().catch(() => ({}));
    return { ok: response.ok, status: response.status, data };
  } catch {
    return { ok: false, status: 0, data: {} };
  }
}

export async function fetchAccountUser(fetchImpl = fetch) {
  try {
    const response = await fetchImpl("/api/account", { credentials: "same-origin" });
    if (!response.ok) return null;
    const data = await response.json();
    return data?.user || null;
  } catch {
    return null;
  }
}

export function isMacosTestAccount(email) {
  return String(email || "").trim().toLowerCase() === "xukai_998@163.com";
}

export function isPhoneLayout() {
  return window.matchMedia("(max-width: 720px)").matches || window.matchMedia("(pointer: coarse)").matches;
}
