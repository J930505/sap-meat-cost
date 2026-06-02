import { describe, expect, it } from "vitest";
import { summarizeByCategory, summarizeByCut, summarizeOverall } from "./calculations";

const rows = [
  {
    materialCode: "A",
    materialName: "(原)JP-肋眼(冷凍)",
    quantity: 10,
    amount: 1000,
    category: "特選和牛",
    cutName: "肋眼",
    includeInAverage: true
  },
  {
    materialCode: "A",
    materialName: "(原)JP-肋眼(冷凍)",
    quantity: 30,
    amount: 6000,
    category: "特選和牛",
    cutName: "肋眼",
    includeInAverage: true
  },
  {
    materialCode: "B",
    materialName: "(原)JP-鞍下(冷凍)",
    quantity: 5,
    amount: 2500,
    category: "上選和牛",
    cutName: "鞍下",
    includeInAverage: false
  }
];

describe("加權平均成本", () => {
  it("分類平均成本使用總金額除以總重量，不是單價簡單平均", () => {
    const summary = summarizeByCategory(rows).find((item) => item.label === "特選和牛");

    expect(summary?.totalWeight).toBe(40);
    expect(summary?.totalAmount).toBe(7000);
    expect(summary?.averageCost).toBe(175);
  });

  it("全部平均只納入 includeInAverage 的已分類資料", () => {
    const overall = summarizeOverall(rows);

    expect(overall.count).toBe(2);
    expect(overall.averageCost).toBe(175);
  });

  it("部位平均也使用加權平均", () => {
    const cut = summarizeByCut(rows).find((item) => item.label === "肋眼");

    expect(cut?.averageCost).toBe(175);
  });
});
