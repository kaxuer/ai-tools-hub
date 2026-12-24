/** 选择并固定 Debian 数据盘后端，避免 OPFS / IndexedDB 来回切换后软件包丢失。 */

export const DISK_BACKEND_KEY = "lx-disk-backend";

export function vdiDiskName(userId, username) {
  const id = String(userId || "").replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 64);
  const name = String(username || "").replace(/[^a-z0-9_-]/g, "").slice(0, 32);
  return id && name ? `kwdata-${id}-${name}` : "kwdata";
}

export function diskLooksSaved(info) {
  if (!info || info.fenced) return false;
  return info.complete === true || info.exists === true;
}

export function chooseDiskBackend({ opfs = false, isolated = false, opfsInfo = null, idbInfo = null, remembered = "" } = {}) {
  const canOpfs = opfs === true && isolated === true;
  const opfsSaved = diskLooksSaved(opfsInfo);
  const idbSaved = diskLooksSaved(idbInfo);
  const idbFenced = idbInfo?.fenced === true;

  if (opfsSaved && canOpfs) return "opfs";
  if (idbSaved) return "idb";
  if (idbFenced && canOpfs) return "opfs";
  if (remembered === "opfs" && canOpfs) return "opfs";
  if (remembered === "idb") return "idb";
  if (canOpfs) return "opfs";
  return "idb";
}

export function rememberDiskBackend(backend) {
  try { localStorage.setItem(DISK_BACKEND_KEY, backend); } catch {}
}

export function readRememberedDiskBackend() {
  try { return localStorage.getItem(DISK_BACKEND_KEY) || ""; } catch { return ""; }
}

export async function resolveDiskBackend(unkernel, { isolated = false, opfs = false, name = "kwdata" } = {}) {
  let opfsInfo = null;
  let idbInfo = null;
  try { if (opfs) opfsInfo = await unkernel.dataDiskInfo({ backend: "opfs", name }); } catch {}
  try { idbInfo = await unkernel.dataDiskInfo({ backend: "idb", name }); } catch {}
  const backend = chooseDiskBackend({
    opfs,
    isolated,
    opfsInfo,
    idbInfo,
    remembered: readRememberedDiskBackend()
  });
  rememberDiskBackend(backend);
  return { backend, opfsInfo, idbInfo };
}

export function diskLogLooksEphemeral(line) {
  return /not attached persistently|in memory only|changes are not saved|fresh disk in memory/i.test(String(line || ""));
}
