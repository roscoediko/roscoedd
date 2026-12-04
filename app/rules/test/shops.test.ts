import { describe, expect, it } from "vitest";
import { newShop, shopBuys, shopWares, SHOP_TEMPLATES } from "../src";
import { data } from "./fixtures";

describe("shops", () => {
  const has = (kind: string, ...names: string[]) => { const w = shopWares(data, newShop(data, "x", kind)); return names.map((n) => w.some((x) => x.name.toLowerCase().includes(n))); };
  it("each kind of merchant stocks the right things", () => {
    expect(has("general", "torch", "lantern", "spring water", "longsword")).toEqual([true, true, true, false]);
    expect(has("blacksmith", "longsword", "plate", "shield", "longbow", "torch")).toEqual([true, true, true, false, false]);
    expect(has("bowyer", "longbow", "rifle", "rough arrow", "quiver", "greatsword")).toEqual([true, true, true, true, false]);
    expect(has("alchemist", "healing potion", "mana potion", "torch")).toEqual([true, true, false]);
    expect(shopWares(data, newShop(data, "x", "custom"))).toEqual([]);
    expect(SHOP_TEMPLATES.length).toBeGreaterThan(8);
  });
  it("prices follow the shop's markup unless an item has its own; stock is kept", () => {
    const s = newShop(data, "x", "general");
    const torch = shopWares(data, s).find((w) => w.name === "Torch")!;
    s.markup = 300;
    expect(shopWares(data, s).find((w) => w.ref === torch.ref)!.price).toBe(torch.listPrice * 3);
    s.items = s.items.map((i) => (i.ref === torch.ref ? { ...i, price: 7, stock: 2 } : i));
    expect(shopWares(data, s).find((w) => w.ref === torch.ref)).toMatchObject({ price: 7, stock: 2 });
  });
  it("buys anything, or only what it sells", () => {
    const s = newShop(data, "x", "blacksmith");
    expect(shopBuys(data, s, "light:torch")).toBe(true);
    s.buysAll = false;
    expect(shopBuys(data, s, "light:torch")).toBe(false);
    expect(shopBuys(data, s, s.items[0].ref)).toBe(true);
  });
});
