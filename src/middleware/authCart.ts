import { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";
import userModel from "../model/userModel";
import { clearAuthCookie } from "../lib/cookies";
import { passwordChangedAfterToken } from "../lib/session-revocation";

interface AuthenticatedRequest extends Request {
  user?: { id: string; email: string };
}

export const authCartMiddleware = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
) => {
  const newToken = req.cookies.authToken;

  if (!newToken) {
    return res.status(401).json({
      message: "Token de autenticação não fornecido ou mal formatado.",
    });
  }

  try {
    const decoded = jwt.verify(newToken, process.env.JWT_SECRET!) as {
      id: string;
      email: string;
      iat?: number;
    };

    if (!decoded.id) {
      clearAuthCookie(res);
      return res
        .status(401)
        .json({
          message: "Token de autenticação não fornecido ou mal formatado.",
        });
    }

    const user = await userModel.findById(decoded.id);

    if (!user) {
      clearAuthCookie(res);
      return res.status(401).json({ message: "Usuário não encontrado." });
    }

    if (passwordChangedAfterToken(user.passwordChangedAt, decoded.iat)) {
      clearAuthCookie(res);
      return res
        .status(401)
        .json({ message: "Sessão expirada. Faça login novamente." });
    }

    if (req.body) {
      req.body.userId = decoded.id;
    }
    req.user = { id: decoded.id, email: decoded.email };

    next();
  } catch (error) {
    console.error("Erro na autenticação do token:", error);
    return res.status(401).json({ error });
  }
};
