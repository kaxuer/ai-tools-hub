/** 把平台保存的系统账号落到浏览器里的 Debian 用户。密码只走 stdin，不进命令行。 */

const USERNAME_RE = /^[a-z_][a-z0-9_-]{0,31}$/;

export function isLinuxUsername(username) {
  return USERNAME_RE.test(String(username || ""));
}

export async function guestUserExists(vm, username) {
  const result = await vm.exec("id", ["-u", username], { user: "root", timeout: 15000 });
  return result?.exitCode === 0;
}

export async function provisionLinuxGuestAccount(vm, { username, displayName = "", password = "" } = {}) {
  if (!isLinuxUsername(username)) throw new Error("系统用户名无效");
  const exists = await guestUserExists(vm, username);
  if (!exists) {
    if (!password) {
      const error = new Error("NEED_PASSWORD");
      error.code = "NEED_PASSWORD";
      throw error;
    }
    const gecos = String(displayName || username).replace(/[:\n\r]/g, " ").slice(0, 80);
    const created = await vm.exec("useradd", ["-m", "-s", "/bin/bash", "-c", gecos, username], {
      user: "root",
      timeout: 20000
    });
    if (created?.exitCode !== 0) throw new Error("无法创建 Debian 用户");
    try {
      await vm.exec("usermod", ["-aG", "sudo", username], { user: "root", timeout: 15000 });
    } catch {}
  }
  if (password) {
    const changed = await vm.exec("chpasswd", [], {
      user: "root",
      timeout: 15000,
      input: `${username}:${password}\n`
    });
    if (changed?.exitCode !== 0) throw new Error("无法设置 Debian 登录密码");
  }
  return { username, created: !exists };
}
