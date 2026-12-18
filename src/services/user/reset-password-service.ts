import bcrypt from "bcrypt";
import mongoose from "mongoose";
import passwordResetModel from "../../model/passwordResetModel";
import userModel from "../../model/userModel";
import { hashResetToken } from "./reset-token";

export type ResetPasswordResult =
  { ok: true } | { ok: false; reason: "invalid" | "error" };

class InvalidResetTokenError extends Error {
  constructor() {
    super("Link inválido ou expirado.");
    this.name = "InvalidResetTokenError";
  }
}

class ResetPasswordService {
  async execute(input: {
    token: string;
    password: string;
  }): Promise<ResetPasswordResult> {
    const tokenHash = hashResetToken(input.token);
    let session: mongoose.ClientSession | null = null;

    try {
      session = await mongoose.startSession();
      const activeSession = session;
      await activeSession.withTransaction(async () => {
        const tokenDoc = await passwordResetModel.findOneAndDelete(
          { tokenHash, expiresAt: { $gt: new Date() } },
          { session: activeSession }
        );

        if (!tokenDoc) throw new InvalidResetTokenError();

        const salt = await bcrypt.genSalt(10);
        const hashedPassword = await bcrypt.hash(input.password, salt);
        const updated = await userModel.updateOne(
          { _id: tokenDoc.userId },
          {
            $set: {
              password: hashedPassword,
              passwordChangedAt: new Date(),
            },
          },
          { session: activeSession }
        );

        if (updated.matchedCount === 0) throw new InvalidResetTokenError();

        await passwordResetModel.deleteMany(
          { userId: tokenDoc.userId },
          { session: activeSession }
        );
      });

      return { ok: true };
    } catch (error) {
      if (error instanceof InvalidResetTokenError) {
        return { ok: false, reason: "invalid" };
      }

      console.error(
        "Erro ao redefinir senha",
        error instanceof Error ? error.message : "erro desconhecido"
      );
      return { ok: false, reason: "error" };
    } finally {
      await session?.endSession();
    }
  }
}

export default ResetPasswordService;
