import { betterAuth } from "better-auth";
import { emailOTP } from "better-auth/plugins";
import { waitUntil } from "cloudflare:workers";
import { authBaseConfig } from "./site.js";

export const REQUIRED_CONFIG = ["DB", "BETTER_AUTH_URL", "BETTER_AUTH_SECRET", "RESEND_API_KEY", "EMAIL_FROM"];

export class AuthConfigError extends Error {
  constructor(missing) {
    super(`Missing authentication configuration: ${missing.join(", ")}`);
    this.name = "AuthConfigError";
    this.missing = missing;
  }
}

export const missingConfig = env => REQUIRED_CONFIG.filter(key => !env[key]);

function sendEmail(env, { email, otp, type, url }) {
  const purpose = {
    "email-verification": "激活你的 AI/HUB 账号",
    "forget-password": "重置你的 AI/HUB 密码",
    "sign-in": "登录 AI/HUB"
  }[type] ?? "AI/HUB 验证码";
  const text = url
    ? `请点击以下链接激活你的 AI/HUB 账号：\n${url}\n\n如果这不是你的操作，请忽略此邮件。`
    : `你的验证码是 ${otp}。验证码 10 分钟内有效，请勿转发给任何人。若非本人操作，请忽略此邮件。`;

  return fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${env.RESEND_API_KEY}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      from: env.EMAIL_FROM,
      to: [email],
      subject: purpose,
      text
    })
  }).then(async response => {
    if (!response.ok) {
      // 只记录 Resend 返回的错误类型和说明（不含密钥），方便在 Cloudflare 日志里定位原因
      let detail = "";
      try {
        const body = await response.json();
        detail = [body.name, body.message].filter(Boolean).join(": ");
      } catch {}
      console.error("Resend rejected the email:", response.status, detail);
      throw new Error("Email delivery failed");
    }
  });
}

export function createAuth(env) {
  const missing = missingConfig(env);
  if (missing.length) throw new AuthConfigError(missing);

  return betterAuth({
    appName: "AI/HUB",
    // allowedHosts 会同时成为受信任来源。发信地址仍是 EMAIL_FROM（no-reply@toai.work）。
    baseURL: authBaseConfig(env.BETTER_AUTH_URL),
    basePath: "/api/auth",
    secret: env.BETTER_AUTH_SECRET,
    database: env.DB,
    emailAndPassword: {
      enabled: true,
      requireEmailVerification: true
    },
    emailVerification: {
      sendOnSignUp: true,
      sendOnSignIn: true,
      autoSignInAfterVerification: true,
      async sendVerificationEmail({ user, url }) {
        await sendEmail(env, {
          email: user.email,
          type: "email-verification",
          url
        });
      }
    },
    rateLimit: {
      enabled: true,
      storage: "database",
      window: 60,
      max: 30,
      customRules: {
        "/email-otp/request-password-reset": { window: 60, max: 2 },
        "/sign-up/email": { window: 3600, max: 5 },
        "/sign-in/email": { window: 60, max: 5 }
      }
    },
    advanced: {
      // Cloudflare Workers 在返回响应后会终止未等待的任务；
      // 交给 waitUntil，认证邮件才不会被中途丢弃
      backgroundTasks: { handler: waitUntil },
      ipAddress: {
        ipAddressHeaders: ["cf-connecting-ip"]
      }
    },
    plugins: [
      emailOTP({
        overrideDefaultEmailVerification: false,
        sendVerificationOnSignUp: false,
        otpLength: 6,
        expiresIn: 600,
        allowedAttempts: 5,
        storeOTP: "hashed",
        async sendVerificationOTP(data) {
          await sendEmail(env, data);
        }
      })
    ]
  });
}
