export type ClassifiedRow = {
  materialCode: string | null;
  materialName: string;
  quantity: number;
  amount: number;
  category: string | null;
  cutName: string | null;
  includeInAverage: boolean;
};

export type CostSummary = {
  label: string;
  count: number;
  totalWeight: number;
  totalAmount: number;
  averageCost: number;
};

export type CutSummary = CostSummary & {
  category: string;
  materialName: string;
};

export type UnclassifiedSummary = {
  materialCode: string | null;
  materialName: string;
  count: number;
  totalWeight: number;
  totalAmount: number;
  averageCost: number;
};

function average(totalAmount: number, totalWeight: number) {
  return totalWeight > 0 ? totalAmount / totalWeight : 0;
}

export function summarizeByCategory(rows: ClassifiedRow[]) {
  const groups = new Map<string, CostSummary>();

  for (const row of rows) {
    if (!row.category || !row.includeInAverage) continue;
    const current = groups.get(row.category) ?? {
      label: row.category,
      count: 0,
      totalWeight: 0,
      totalAmount: 0,
      averageCost: 0
    };
    current.count += 1;
    current.totalWeight += row.quantity;
    current.totalAmount += row.amount;
    current.averageCost = average(current.totalAmount, current.totalWeight);
    groups.set(row.category, current);
  }

  return Array.from(groups.values()).sort((a, b) => a.label.localeCompare(b.label, "zh-Hant"));
}

export function summarizeByCut(rows: ClassifiedRow[]) {
  const groups = new Map<string, CutSummary>();

  for (const row of rows) {
    if (!row.category || !row.cutName || !row.includeInAverage) continue;
    const key = `${row.category}::${row.cutName}::${row.materialName}`;
    const current = groups.get(key) ?? {
      label: row.cutName,
      category: row.category,
      materialName: row.materialName,
      count: 0,
      totalWeight: 0,
      totalAmount: 0,
      averageCost: 0
    };
    current.count += 1;
    current.totalWeight += row.quantity;
    current.totalAmount += row.amount;
    current.averageCost = average(current.totalAmount, current.totalWeight);
    groups.set(key, current);
  }

  return Array.from(groups.values()).sort((a, b) => {
    const byCategory = a.category.localeCompare(b.category, "zh-Hant");
    return byCategory || a.label.localeCompare(b.label, "zh-Hant");
  });
}

export function summarizeUnclassified(rows: ClassifiedRow[]) {
  const groups = new Map<string, UnclassifiedSummary>();

  for (const row of rows) {
    if (row.category) continue;
    const key = `${row.materialCode ?? ""}::${row.materialName}`;
    const current = groups.get(key) ?? {
      materialCode: row.materialCode,
      materialName: row.materialName,
      count: 0,
      totalWeight: 0,
      totalAmount: 0,
      averageCost: 0
    };
    current.count += 1;
    current.totalWeight += row.quantity;
    current.totalAmount += row.amount;
    current.averageCost = average(current.totalAmount, current.totalWeight);
    groups.set(key, current);
  }

  return Array.from(groups.values()).sort((a, b) => a.materialName.localeCompare(b.materialName, "zh-Hant"));
}

export function summarizeOverall(rows: ClassifiedRow[]) {
  const included = rows.filter((row) => row.category && row.includeInAverage);
  const totalWeight = included.reduce((sum, row) => sum + row.quantity, 0);
  const totalAmount = included.reduce((sum, row) => sum + row.amount, 0);

  return {
    count: included.length,
    totalWeight,
    totalAmount,
    averageCost: average(totalAmount, totalWeight)
  };
}
