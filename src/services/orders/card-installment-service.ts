import CepValidator from "../../utils/cepValidator";
import { priceOrderItems } from "../product/resolve-purchase-line";
import { quoteStoreBox } from "../shipping/quote-shipping";
import AsaasPaymentClient from "./asaas-payment-client";

const cepValidator = new CepValidator();
const QUOTE_FAILURE = "Não foi possível calcular o parcelamento.";
const INSTALLMENT_COUNTS = [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];

export type CheckedInstallmentItem = {
  productId: string;
  quantity: number;
  size?: string;
  model?: string;
};

export type InstallmentOption = {
  count: number;
  total: number;
  installmentValue: number;
  lastInstallmentValue: number;
};

export type InstallmentQuote =
  | { success: true; total: number; installments: InstallmentOption[] }
  | { success: false; message: string };

function cents(value: number) {
  return Math.round(value * 100);
}

function money(centsValue: number) {
  return centsValue / 100;
}

function ceilDiv(numerator: number, denominator: number) {
  return Math.floor((numerator + denominator - 1) / denominator);
}

function grossUp(
  productTotal: number,
  percentage: number,
  operationValue: number
) {
  if (!Number.isFinite(productTotal) || productTotal < 0) return null;
  if (!Number.isFinite(percentage) || percentage < 0 || percentage >= 100) {
    return null;
  }
  if (!Number.isFinite(operationValue) || operationValue < 0) return null;

  const retention = 10000 - Math.round(percentage * 100);
  if (retention <= 0) return null;
  const numerator = (cents(productTotal) + cents(operationValue)) * 10000;
  return money(ceilDiv(numerator, retention));
}

function optionFromInstallment(
  count: number,
  total: number,
  installmentValue: number
): InstallmentOption | null {
  const totalCents = cents(total);
  const eachCents = cents(installmentValue);
  if (eachCents < 0 || count < 1) return null;
  const lastCents = totalCents - eachCents * (count - 1);
  if (lastCents < 0) return null;
  return {
    count,
    total: money(totalCents),
    installmentValue: money(eachCents),
    lastInstallmentValue: money(lastCents),
  };
}

class CardInstallmentService {
  private readonly client = new AsaasPaymentClient();

  async quote(input: {
    items: CheckedInstallmentItem[];
    shippingServiceId?: string;
    zipCode?: string;
  }): Promise<InstallmentQuote> {
    const priced = await priceOrderItems(input.items);
    if (!priced.ok) return { success: false, message: priced.message };

    const shipping = await this.shippingPrice(
      priced.total,
      input.zipCode,
      input.shippingServiceId
    );
    if (!shipping.ok) return { success: false, message: shipping.message };

    const total = Math.round((priced.total + shipping.price) * 100) / 100;
    const pricedCounts = await this.priceCounts(total, INSTALLMENT_COUNTS);
    if (!pricedCounts) return { success: false, message: QUOTE_FAILURE };

    return {
      success: true,
      total,
      installments: [
        {
          count: 1,
          total,
          installmentValue: total,
          lastInstallmentValue: total,
        },
        ...pricedCounts,
      ],
    };
  }

  private async shippingPrice(
    declaredValue: number,
    zipCode?: string,
    serviceId?: string
  ): Promise<{ ok: true; price: number } | { ok: false; message: string }> {
    if (!zipCode || !serviceId) return { ok: true, price: 0 };

    const cepResult = await cepValidator.validate(zipCode);
    if (!cepResult.success || !cepResult.data) {
      return { ok: false, message: cepResult.error || "Erro ao validar CEP" };
    }
    const lookedUp = cepResult.data;
    if (!lookedUp.city || !lookedUp.state || !lookedUp.ibgeCode) {
      return { ok: false, message: "CEP não encontrado." };
    }

    let quotes: Awaited<ReturnType<typeof quoteStoreBox>> = [];
    try {
      quotes = await quoteStoreBox(lookedUp.zipCode, declaredValue);
    } catch (error) {
      console.error(error);
      quotes = [];
    }

    const selected = quotes.find((quote) => quote.serviceId === serviceId);
    if (!selected) {
      return {
        ok: false,
        message: "Frete indisponível para o serviço escolhido.",
      };
    }

    return { ok: true, price: Math.round(selected.price * 100) / 100 };
  }

  async chargedTotal(productTotal: number, count: number) {
    const priced = await this.priceCounts(productTotal, [count]);
    const option = priced?.[0];
    if (!option) return { ok: false as const };
    return { ok: true as const, charged: option.total };
  }

  private async priceCounts(productTotal: number, counts: number[]) {
    const probes = await Promise.all(
      counts.map((count) =>
        this.client.simulateCardCharge({
          value: productTotal,
          installmentCount: count,
        })
      )
    );

    const chargedTotals: number[] = [];
    for (const probe of probes) {
      if (probe.outcome !== "ok") return null;
      const charged = grossUp(
        productTotal,
        probe.data.feePercentage,
        probe.data.operationFee
      );
      if (charged === null) return null;
      chargedTotals.push(charged);
    }

    const confirmed = await Promise.all(
      chargedTotals.map((value, index) => {
        const count = counts[index];
        if (count === undefined) {
          return Promise.resolve({ outcome: "inconclusive" as const });
        }
        return this.client.simulateCardCharge({
          value,
          installmentCount: count,
        });
      })
    );

    const options: InstallmentOption[] = [];
    for (let index = 0; index < counts.length; index += 1) {
      const count = counts[index];
      const simulation = confirmed[index];
      if (count === undefined || !simulation || simulation.outcome !== "ok") {
        return null;
      }
      if (cents(simulation.data.netValue) < cents(productTotal)) return null;
      if (simulation.data.installmentValue === undefined) return null;
      const option = optionFromInstallment(
        count,
        simulation.data.value,
        simulation.data.installmentValue
      );
      if (!option) return null;
      options.push(option);
    }
    return options;
  }
}

export default CardInstallmentService;
