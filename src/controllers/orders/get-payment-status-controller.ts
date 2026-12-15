import { Request, Response } from "express";
import mongoose from "mongoose";
import GetPaymentStatusService from "../../services/orders/get-payment-status-service";

class GetPaymentStatusController {
  async handle(request: Request, response: Response) {
    const shopper = request.shopper;
    if (!shopper) {
      return response.status(401).json({
        success: false,
        message: "Usuário não identificado",
      });
    }

    const rawId = request.params.orderId;
    const orderId = typeof rawId === "string" ? rawId.trim() : "";
    if (!orderId || !mongoose.isValidObjectId(orderId)) {
      return response.status(400).json({
        success: false,
        message: "Pedido inválido",
      });
    }

    try {
      const service = new GetPaymentStatusService();
      const result = await service.execute(shopper, orderId);
      if (!result) {
        return response.status(404).json({
          success: false,
          message: "Pedido não encontrado",
        });
      }

      return response.status(200).json({
        success: true,
        paymentStatus: result.paymentStatus,
        status: result.status,
      });
    } catch (error) {
      console.error(error);
      return response.status(500).json({
        success: false,
        message: "Erro no servidor",
      });
    }
  }
}

export default GetPaymentStatusController;
