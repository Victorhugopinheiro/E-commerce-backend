import { createHash, randomBytes } from "crypto";
import userModel from "../../model/userModel";
import passwordResetModel from "../../model/passwordResetModel";
import { getRedis } from "../../config/redis";
import { readMailConfig } from "../mail/mail-config";
import { sendPasswordResetMail } from "../mail/send-password-reset-mail";
import {
  RESET_TOKEN_TTL_MINUTES,
  RESET_TOKEN_TTL_MS,
  hashResetToken,
} from "./reset-token";

const RESPONSE_FLOOR_MS = 400;
const WINDOW_SECONDS = 60 * 60;
const IP_LIMIT = 5;
const EMAIL_LIMIT = 3;

export type ForgotPasswordResult = { kind: "sent" } | { kind: "limited" };

function readFrontendUrl(): string | null {
  const value = process.env.FRONTEND_URL?.trim() ?? "";
  if (!value || /[\r\n]/.test(value)) return null;
  return value.replace(/\/+$/, "");
}

function holdResponseFloor(startedAt: number): Promise<void> {
  const remaining = RESPONSE_FLOOR_MS - (Date.now() - startedAt);
  if (remaining <= 0) return Promise.resolve();
  return new Promise((resolve) => {
    setTimeout(resolve, remaining);
  });
}

function emailRateKey(email: string): string {
  const hash = createHash("sha256").update(email).digest("hex");
  return `pwd-reset:email:${hash}`;
}

async function incrementWindow(key: string): Promise<number> {
  const redis = getRedis();
  const count = await redis.incr(key);
  if (count === 1) {
    await redis.expire(key, WINDOW_SECONDS);
    return count;
  }

  const ttl = await redis.ttl(key);
  if (ttl < 0) await redis.expire(key, WINDOW_SECONDS);
  return count;
}

async function isRateLimited(ip: string, email: string): Promise<boolean> {
  const ipCount = await incrementWindow(`pwd-reset:ip:${ip}`);
  const emailCount = await incrementWindow(emailRateKey(email));
  return ipCount > IP_LIMIT || emailCount > EMAIL_LIMIT;
}

class ForgotPasswordService {
  async execute(input: {
    email: string;
    ip: string;
  }): Promise<ForgotPasswordResult> {
    const normalizedEmail = input.email.trim().toLowerCase();

    try {
      const limited = await isRateLimited(input.ip, normalizedEmail);
      if (limited) return { kind: "limited" };
    } catch (error) {
      console.error(
        "Rate limit de redefinição indisponível",
        error instanceof Error ? error.message : "erro desconhecido"
      );
      return { kind: "sent" };
    }

    const startedAt = Date.now();

    try {
      const user = await userModel
        .findOne({ email: normalizedEmail })
        .collation({ locale: "en", strength: 2 });

      if (!user) {
        await holdResponseFloor(startedAt);
        return { kind: "sent" };
      }

      const frontendUrl = readFrontendUrl();
      if (!frontendUrl || !readMailConfig()) {
        console.error("Redefinição de senha não enviada: configuração ausente");
        await holdResponseFloor(startedAt);
        return { kind: "sent" };
      }

      const rawToken = randomBytes(32).toString("base64url");
      const expiresAt = new Date(Date.now() + RESET_TOKEN_TTL_MS);

      await passwordResetModel.deleteMany({ userId: user._id });
      await passwordResetModel.create({
        tokenHash: hashResetToken(rawToken),
        userId: user._id,
        expiresAt,
      });

      const resetUrl =
        `${frontendUrl}/reset-password?token=` + encodeURIComponent(rawToken);

      await sendPasswordResetMail({
        to: user.email,
        resetUrl,
        expiresInMinutes: RESET_TOKEN_TTL_MINUTES,
      });

      await holdResponseFloor(startedAt);
      return { kind: "sent" };
    } catch (error) {
      console.error(
        "Falha ao processar redefinição de senha",
        error instanceof Error ? error.message : "erro desconhecido"
      );
      await holdResponseFloor(startedAt);
      return { kind: "sent" };
    }
  }
}

export default ForgotPasswordService;
