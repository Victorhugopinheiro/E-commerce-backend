import { Request, Response } from "express";
import { isEmail } from "validator";
import ForgotPasswordService from "../../services/user/forgot-password-service";

const SENT_MESSAGE =
  "Se existir uma conta para esse e-mail, enviamos um link para redefinir a senha.";

class ForgotPasswordController {
  async handle(request: Request, response: Response) {
    const email =
      typeof request.body?.email === "string" ? request.body.email.trim() : "";

    if (!email) {
      return response
        .status(400)
        .json({ success: false, message: "Email é obrigatório" });
    }

    if (!isEmail(email)) {
      return response
        .status(400)
        .json({ success: false, message: "Email inválido" });
    }

    const result = await new ForgotPasswordService().execute({
      email,
      ip: request.ip || "unknown",
    });

    if (result.kind === "limited") {
      return response.status(429).json({
        success: false,
        message: "Muitas tentativas. Tente novamente mais tarde.",
      });
    }

    return response.status(200).json({
      success: true,
      message: SENT_MESSAGE,
    });
  }
}

export default ForgotPasswordController;
