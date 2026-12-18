import { Request, Response } from "express";
import { clearAuthCookie } from "../../lib/cookies";
import ResetPasswordService from "../../services/user/reset-password-service";

const BCRYPT_MAX_BYTES = 72;

class ResetPasswordController {
  async handle(request: Request, response: Response) {
    const token =
      typeof request.body?.token === "string" ? request.body.token.trim() : "";
    const password =
      typeof request.body?.password === "string" ? request.body.password : "";

    if (!token || !password) {
      return response.status(400).json({
        success: false,
        message: "Token e senha são obrigatórios",
      });
    }

    if (password.length < 8) {
      return response.status(400).json({
        success: false,
        message: "A senha deve ter pelo menos 8 caracteres",
      });
    }

    if (Buffer.byteLength(password, "utf8") > BCRYPT_MAX_BYTES) {
      return response.status(400).json({
        success: false,
        message: "A senha é muito longa",
      });
    }

    const result = await new ResetPasswordService().execute({
      token,
      password,
    });

    if (!result.ok && result.reason === "invalid") {
      return response.status(400).json({
        success: false,
        message: "Link inválido ou expirado.",
      });
    }

    if (!result.ok) {
      return response
        .status(500)
        .json({ success: false, message: "Erro no servidor" });
    }

    clearAuthCookie(response);

    return response.status(200).json({
      success: true,
      message: "Senha redefinida. Faça login novamente.",
    });
  }
}

export default ResetPasswordController;
