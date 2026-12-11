const TIMEOUT_MS = 20_000;
const PIX_EXPIRATION_SECONDS = 30 * 60;

export type AsaasOutcome<T> =
  | { outcome: "ok"; data: T }
  | { outcome: "refused" }
  | { outcome: "inconclusive" };

export type AsaasPayment = {
  id: string;
  status?: string;
  dueDate?: string;
  bankSlipUrl?: string;
  billingType?: string;
  threeDSecureChallengeUrl?: string;
};

export type AsaasPixQr = {
  encodedImage: string;
  payload: string;
  expirationDate: string;
};

export type AsaasStaticPixQr = AsaasPixQr & {
  id: string;
};

export type AsaasIdentification = {
  identificationField: string;
  barCode: string;
};

export type AsaasCardSimulation = {
  value: number;
  netValue: number;
  feePercentage: number;
  operationFee: number;
  installmentValue?: number;
};

export type AsaasChargeRequest = {
  customer: string;
  billingType: "PIX" | "BOLETO" | "CREDIT_CARD";
  dueDate: string;
  externalReference: string;
  value?: number;
  installmentCount?: number;
  totalValue?: number;
  fine?: { value: number };
  interest?: { value: number };
  creditCard?: {
    holderName: string;
    number: string;
    expiryMonth: string;
    expiryYear: string;
    ccv: string;
  };
  creditCardHolderInfo?: {
    name: string;
    email: string;
    cpfCnpj: string;
    postalCode: string;
    addressNumber: string;
    phone: string;
  };
  remoteIp?: string;
};

type CallResult =
  { ok: true; body: unknown } | { ok: false; kind: "refused" | "inconclusive" };

function asRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  return value as Record<string, unknown>;
}

function hasErrors(value: unknown) {
  const record = asRecord(value);
  return Array.isArray(record?.errors);
}

function text(value: unknown) {
  return typeof value === "string" && value.trim() ? value : undefined;
}

function finiteNumber(value: unknown) {
  if (typeof value !== "number" || !Number.isFinite(value)) return undefined;
  return value;
}

function rate(value: unknown) {
  const numeric = finiteNumber(value);
  if (numeric === undefined || numeric < 0 || numeric >= 100) return undefined;
  return numeric;
}

function feeAmount(value: unknown) {
  const numeric = finiteNumber(value);
  if (numeric === undefined || numeric < 0) return undefined;
  return numeric;
}

function cardSimulationFrom(value: unknown): AsaasCardSimulation | null {
  const record = asRecord(value);
  const creditCard = asRecord(record?.creditCard);
  if (!record || !creditCard) return null;
  const amount = feeAmount(record.value);
  const netValue = feeAmount(creditCard.netValue);
  const feePercentage = rate(creditCard.feePercentage);
  const operationFee = feeAmount(creditCard.operationFee);
  if (
    amount === undefined ||
    netValue === undefined ||
    feePercentage === undefined ||
    operationFee === undefined
  ) {
    return null;
  }
  const installmentValue = feeAmount(
    asRecord(creditCard.installment)?.paymentValue
  );
  return {
    value: amount,
    netValue,
    feePercentage,
    operationFee,
    ...(installmentValue === undefined ? {} : { installmentValue }),
  };
}

function paymentFrom(value: unknown): AsaasPayment | null {
  const record = asRecord(value);
  const id = text(record?.id);
  if (!record || !id) return null;
  return {
    id,
    status: text(record.status),
    dueDate: text(record.dueDate),
    bankSlipUrl: text(record.bankSlipUrl),
    billingType: text(record.billingType),
    threeDSecureChallengeUrl: text(record.threeDSecureChallengeUrl),
  };
}

class AsaasPaymentClient {
  private static activePixAddressKey: string | undefined;

  private readonly baseUrl =
    process.env.ASAAS_BASE_URL || "https://api-sandbox.asaas.com/v3";

  async activePixKey(): Promise<AsaasOutcome<{ key: string }>> {
    const cached = AsaasPaymentClient.activePixAddressKey;
    if (cached) return { outcome: "ok", data: { key: cached } };

    const params = new URLSearchParams({ status: "ACTIVE", limit: "1" });
    const result = await this.request(
      "GET",
      `/pix/addressKeys?${params.toString()}`
    );
    if (!result.ok) return { outcome: result.kind };

    const data = asRecord(result.body)?.data;
    const key = Array.isArray(data) ? text(asRecord(data[0])?.key) : undefined;
    if (!key) return { outcome: "refused" };

    AsaasPaymentClient.activePixAddressKey = key;
    return { outcome: "ok", data: { key } };
  }

  async createStaticPixQr(input: {
    addressKey: string;
    value: number;
    externalReference: string;
  }): Promise<AsaasOutcome<AsaasStaticPixQr>> {
    const result = await this.request("POST", "/pix/qrCodes/static", {
      addressKey: input.addressKey,
      description: input.externalReference,
      value: input.value,
      format: "ALL",
      expirationSeconds: PIX_EXPIRATION_SECONDS,
      allowsMultiplePayments: false,
      externalReference: input.externalReference,
    });
    if (!result.ok) return { outcome: result.kind };

    const record = asRecord(result.body);
    const id = text(record?.id);
    const encodedImage = text(record?.encodedImage);
    const payload = text(record?.payload);
    const expirationDate = text(record?.expirationDate);
    if (!id || !encodedImage || !payload || !expirationDate) {
      return { outcome: "inconclusive" };
    }
    return {
      outcome: "ok",
      data: { id, encodedImage, payload, expirationDate },
    };
  }

  async createCustomer(input: {
    name: string;
    email: string;
    cpfCnpj: string;
    mobilePhone: string;
  }): Promise<AsaasOutcome<{ id: string }>> {
    const result = await this.request("POST", "/customers", input);
    if (!result.ok) return { outcome: result.kind };
    const id = text(asRecord(result.body)?.id);
    if (!id) return { outcome: "inconclusive" };
    return { outcome: "ok", data: { id } };
  }

  async createPayment(
    body: AsaasChargeRequest
  ): Promise<AsaasOutcome<AsaasPayment>> {
    const result = await this.request("POST", "/payments", body);
    if (!result.ok) return { outcome: result.kind };
    const payment = paymentFrom(result.body);
    if (!payment) return { outcome: "inconclusive" };
    return { outcome: "ok", data: payment };
  }

  async getPayment(id: string): Promise<AsaasOutcome<AsaasPayment>> {
    const result = await this.request(
      "GET",
      `/payments/${encodeURIComponent(id)}`
    );
    if (!result.ok) return { outcome: "inconclusive" };
    const payment = paymentFrom(result.body);
    if (!payment) return { outcome: "inconclusive" };
    return { outcome: "ok", data: payment };
  }

  async getPixQrCode(id: string): Promise<AsaasOutcome<AsaasPixQr>> {
    const result = await this.request(
      "GET",
      `/payments/${encodeURIComponent(id)}/pixQrCode`
    );
    if (!result.ok) return { outcome: "inconclusive" };
    const record = asRecord(result.body);
    const encodedImage = text(record?.encodedImage);
    const payload = text(record?.payload);
    const expirationDate = text(record?.expirationDate);
    if (!encodedImage || !payload || !expirationDate) {
      return { outcome: "inconclusive" };
    }
    return {
      outcome: "ok",
      data: { encodedImage, payload, expirationDate },
    };
  }

  async getIdentificationField(
    id: string
  ): Promise<AsaasOutcome<AsaasIdentification>> {
    const result = await this.request(
      "GET",
      `/payments/${encodeURIComponent(id)}/identificationField`
    );
    if (!result.ok) return { outcome: "inconclusive" };
    const record = asRecord(result.body);
    const identificationField = text(record?.identificationField);
    const barCode = text(record?.barCode);
    if (!identificationField || !barCode) return { outcome: "inconclusive" };
    return { outcome: "ok", data: { identificationField, barCode } };
  }

  async listByExternalReference(
    externalReference: string
  ): Promise<AsaasOutcome<AsaasPayment[]>> {
    const params = new URLSearchParams({ externalReference });
    const result = await this.request("GET", `/payments?${params.toString()}`);
    if (!result.ok) return { outcome: "inconclusive" };
    const data = asRecord(result.body)?.data;
    if (!Array.isArray(data)) return { outcome: "inconclusive" };
    return {
      outcome: "ok",
      data: data.flatMap((item) => {
        const payment = paymentFrom(item);
        return payment ? [payment] : [];
      }),
    };
  }

  async deletePayment(id: string) {
    await this.request("DELETE", `/payments/${encodeURIComponent(id)}`);
  }

  async simulateCardCharge(input: {
    value: number;
    installmentCount: number;
  }): Promise<AsaasOutcome<AsaasCardSimulation>> {
    const result = await this.request("POST", "/payments/simulate", {
      value: Number(input.value.toFixed(2)),
      installmentCount: input.installmentCount,
      billingTypes: ["CREDIT_CARD"],
    });
    if (!result.ok) return { outcome: result.kind };
    const simulation = cardSimulationFrom(result.body);
    if (!simulation) return { outcome: "inconclusive" };
    return { outcome: "ok", data: simulation };
  }

  private headers() {
    const apiKey = process.env.ASAAS_SANDBOX_API_KEY;
    if (!apiKey) return null;
    return {
      accept: "application/json",
      "User-Agent": "NomeDaSuaAplicacao/1.0.0",
      "content-type": "application/json",
      access_token: apiKey,
    };
  }

  private async request(
    method: string,
    path: string,
    body?: unknown
  ): Promise<CallResult> {
    const headers = this.headers();
    if (!headers) return { ok: false, kind: "inconclusive" };

    try {
      const response = await fetch(`${this.baseUrl}${path}`, {
        method,
        headers,
        body: body === undefined ? undefined : JSON.stringify(body),
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });

      if (response.status >= 500) {
        await response.text().catch(() => "");
        return { ok: false, kind: "inconclusive" };
      }

      if (!response.ok) {
        await response.text().catch(() => "");
        return {
          ok: false,
          kind: method === "GET" ? "inconclusive" : "refused",
        };
      }

      const parsed = await response.json().catch(() => null);
      if (hasErrors(parsed)) {
        return {
          ok: false,
          kind: method === "GET" ? "inconclusive" : "refused",
        };
      }

      return { ok: true, body: parsed };
    } catch {
      return { ok: false, kind: "inconclusive" };
    }
  }
}

export default AsaasPaymentClient;
