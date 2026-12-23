import assert from "node:assert/strict";
import { test } from "node:test";
import { chooseDiskBackend, diskLooksSaved, diskLogLooksEphemeral, vdiDiskName } from "../linux/persist.js";
import { kernelAttempts } from "../linux/boot-error.js";

test("saved disks stay on the backend that already holds them", () => {
  assert.equal(diskLooksSaved({ exists: true, complete: true }), true);
  assert.equal(diskLooksSaved({ exists: true, fenced: true }), false);
  assert.equal(chooseDiskBackend({
    opfs: true,
    isolated: true,
    opfsInfo: { complete: true },
    idbInfo: { complete: true }
  }), "opfs");
  assert.equal(chooseDiskBackend({
    opfs: true,
    isolated: true,
    opfsInfo: { exists: false },
    idbInfo: { complete: true }
  }), "idb");
  assert.equal(chooseDiskBackend({
    opfs: true,
    isolated: true,
    idbInfo: { fenced: true }
  }), "opfs");
  assert.equal(chooseDiskBackend({ opfs: false, isolated: true }), "idb");
});

test("debian data disk names follow the website user and system username", () => {
  assert.equal(vdiDiskName("user-1", "debian"), "kwdata-user-1-debian");
  assert.equal(vdiDiskName("", "debian"), "kwdata");
});

test("kernel fallbacks keep the chosen data disk backend", () => {
  const opfs = kernelAttempts({ isolated: true, opfs: true, backend: "opfs" });
  assert.deepEqual(opfs.map((item) => item.backend), ["opfs", "opfs"]);
  assert.equal(opfs[1].id, "no-gpu");
  const idb = kernelAttempts({ isolated: true, opfs: true, backend: "idb" });
  assert.ok(idb.every((item) => item.backend === "idb"));
  assert.match(diskLogLooksEphemeral("[host] data disk: not attached persistently: DiskInUseError") ? "yes" : "no", /yes/);
});
