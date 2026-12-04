import { betterAuth } from "better-auth";
import { emailOTP } from "better-auth/plugins";

function sendEmail(env, { email, otp, type }) {
  const purpose = {
    "email-verification": "验证你的 AI/HUB 邮箱",
    "forget-password": "重置你的 AI/HUB 密码",
    "sign-in": "登录 AI/HUB"
  }[type] ?? "AI/HUB 验证码";
  const text = `你的验证码是 ${otp}。验证码 10 分钟内有效，请勿转发给任何人。若非本人操作，请忽略此邮件。`;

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
  }).then(response => {
    if (!response.ok) {
      console.error("Email delivery failed with status", response.status);
      throw new Error("Email delivery failed");
    }
  });
}

export function createAuth(env) {
  const required = ["DB", "BETTER_AUTH_URL", "BETTER_AUTH_SECRET", "RESEND_API_KEY", "EMAIL_FROM"];
  const missing = required.filter(key => !env[key]);
  if (missing.length) {
    throw new Error(`Missing authentication configuration: ${missing.join(", ")}`);
  }

  const baseURL = new URL(env.BETTER_AUTH_URL).origin;
  return betterAuth({
    appName: "AI/HUB",
    baseURL,
    basePath: "/api/auth",
    secret: env.BETTER_AUTH_SECRET,
    database: env.DB,
    trustedOrigins: [baseURL],
    emailAndPassword: {
      enabled: true,
      requireEmailVerification: true
    },
    emailVerification: {
      sendOnSignUp: true,
      autoSignInAfterVerification: true
    },
    rateLimit: {
      enabled: true,
      storage: "database",
      window: 60,
      max: 30,
      customRules: {
        "/email-otp/send-verification-otp": { window: 60, max: 2 },
        "/sign-up/email": { window: 3600, max: 5 },
        "/sign-in/email": { window: 60, max: 5 }
      }
    },
    advanced: {
      ipAddress: {
        ipAddressHeaders: ["cf-connecting-ip"]
      }
    },
    plugins: [
      emailOTP({
        overrideDefaultEmailVerification: true,
        sendVerificationOnSignUp: true,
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
