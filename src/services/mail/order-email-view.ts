export type PaymentCode = "PIX" | "BOLETO" | "CREDIT_CARD" | "OTHER";

export type OrderEmailItem = {
  title: string;
  quantity: number;
  unitLabel: string;
  lineLabel: string;
  imageUrl?: string;
};

export type PixBlock = {
  payload: string;
  expiresLabel: string;
  hasQrImage: boolean;
};

export type OrderEmailView = {
  orderId: string;
  firstName: string;
  paymentMethod: PaymentCode;
  items: OrderEmailItem[];
  productsLabel: string;
  freightLabel: string;
  totalLabel: string;
  pix?: PixBlock;
};

export type LoadedOrderEmail = {
  to: string;
  view: OrderEmailView;
};
