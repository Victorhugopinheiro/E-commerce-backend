const brl = new Intl.NumberFormat("pt-BR", {
  style: "currency",
  currency: "BRL",
});

export function roundMoney(value: number): number {
  return Math.round(value * 100) / 100;
}

export function formatBrl(value: number): string {
  return brl.format(value);
}
