import { ComputedNode, PulseNode } from "@codigos/lane-x";

export const ITEMS = [
  "Espresso",
  "Flat white",
  "Cortado",
  "Matcha latte",
  "Chai latte",
  "Drip coffee",
  "Cold brew",
  "Hot chocolate",
];

export const quantity = new PulseNode(1);
export const unitPrice = new PulseNode(4.5);
export const taxRate = new PulseNode(0.08);
export const query = new PulseNode("");

export const subtotal = new ComputedNode(
  () => quantity.get() * unitPrice.get(),
);

export const total = new ComputedNode(
  () => subtotal.get() * (1 + taxRate.get()),
);

export const matches = new ComputedNode(() => {
  const q = query.get().trim().toLowerCase();
  return q ? ITEMS.filter((name) => name.toLowerCase().includes(q)) : ITEMS;
});
