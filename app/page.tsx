"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import { formatInteger, formatNumber } from "@/lib/format";

type Batch = {
  id: number;
  fileName: string;
  importedAt: string;
  totalRows: number;
  validRows: number;
  excludedRows: number;
  unclassifiedRows: number;
  amountBasis: string;
  periodType: string;
};

type CostSummary = {
  label: string;
  count: number;
  totalWeight: number;
  totalAmount: number;
  averageCost: number;
};

type CutSummary = CostSummary & {
  category: string;
  materialName: string;
};

type UnclassifiedSummary = {
  materialCode: string | null;
  materialName: string;
  count: number;
  totalWeight: number;
  totalAmount: number;
  averageCost: number;
};

type DetailRow = {
  id: number;
  storeCode: string | null;
  storeName: string | null;
  materialCode: string | null;
  materialName: string;
  quantity: number;
  unit: string | null;
  postingDate: string | null;
  amount: number;
  currency: string | null;
  category: string | null;
  cutName: string | null;
  unitCost: number | null;
  includeInAverage: boolean;
};

type ExcludedRow = {
  id: number;
  storeCode: string | null;
  storeName: string | null;
  materialCode: string | null;
  materialName: string;
  quantity: number | null;
  unit: string | null;
  postingDate: string | null;
  amount: number | null;
  currency: string | null;
  invalidReason: string | null;
};

type BatchResult = {
  batch: Batch;
  overall: {
    count: number;
    totalWeight: number;
    totalAmount: number;
    averageCost: number;
  };
  categories: CostSummary[];
  cuts: CutSummary[];
  unclassified: UnclassifiedSummary[];
  validDetails: DetailRow[];
  excludedDetails: ExcludedRow[];
};

type Mapping = {
  id: number;
  category: string;
  materialName: string;
  cutName: string;
  includeInAverage: boolean;
  active: boolean;
};

type MappingForm = {
  id?: number;
  category: string;
  materialName: string;
  cutName: string;
  includeInAverage: boolean;
  active: boolean;
};

const emptyForm: MappingForm = {
  category: "",
  materialName: "",
  cutName: "",
  includeInAverage: true,
  active: true
};

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-lg border border-line bg-paper p-5 shadow-sm">
      <h2 className="mb-4 text-lg font-semibold text-ink">{title}</h2>
      {children}
    </section>
  );
}

function Th({ children }: { children: React.ReactNode }) {
  return <th className="border-b border-line bg-cream px-3 py-2 text-left text-xs font-semibold text-muted">{children}</th>;
}

function Td({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return <td className={`border-b border-slate-100 px-3 py-2 text-sm ${className}`}>{children}</td>;
}

function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div className="max-h-[86vh] w-full max-w-6xl overflow-hidden rounded-lg border border-line bg-paper shadow-xl">
        <div className="flex items-center justify-between border-b border-line bg-cream px-5 py-3">
          <h3 className="text-lg font-semibold text-ink">{title}</h3>
          <button className="rounded-md border border-line bg-white px-3 py-1 text-sm font-semibold" onClick={onClose}>
            關閉
          </button>
        </div>
        <div className="max-h-[72vh] overflow-auto p-5">{children}</div>
      </div>
    </div>
  );
}

export default function Home() {
  const [authenticated, setAuthenticated] = useState(false);
  const [loginAccount, setLoginAccount] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [loginError, setLoginError] = useState<string | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [result, setResult] = useState<BatchResult | null>(null);
  const [mappings, setMappings] = useState<Mapping[]>([]);
  const [savedCategories, setSavedCategories] = useState<string[]>([]);
  const [form, setForm] = useState<MappingForm>(emptyForm);
  const [selectedCut, setSelectedCut] = useState<CutSummary | null>(null);
  const [showExcluded, setShowExcluded] = useState(false);
  const [addingCategory, setAddingCategory] = useState(false);
  const [newCategory, setNewCategory] = useState("");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const hasUnclassified = (result?.unclassified.length ?? 0) > 0;
  const categoryOptions = useMemo(() => {
    const categories = new Set<string>();
    savedCategories.forEach((category) => categories.add(category));
    mappings.forEach((mapping) => categories.add(mapping.category));
    result?.categories.forEach((category) => categories.add(category.label));
    return Array.from(categories).sort((a, b) => a.localeCompare(b, "zh-Hant"));
  }, [mappings, result?.categories, savedCategories]);

  async function fetchMappings() {
    const response = await fetch("/api/mappings");
    const data = await response.json();
    setMappings(data.mappings ?? []);
  }

  async function fetchCategories() {
    const response = await fetch("/api/categories");
    const data = await response.json();
    setSavedCategories(data.categories ?? []);
  }

  async function reloadResult(batchId = result?.batch.id) {
    if (!batchId) return;
    const response = await fetch(`/api/results/${batchId}`);
    const data = await response.json();
    if (!response.ok) throw new Error(data.error ?? "重新計算失敗");
    setResult(data);
  }

  useEffect(() => {
    window.localStorage.removeItem("sap-cost-authenticated");
    fetchMappings().catch(() => setError("讀取品項分類設定失敗。"));
    fetchCategories().catch(() => setError("讀取分類清單失敗。"));
  }, []);

  function handleLogin(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const account = loginAccount.trim().toLowerCase();
    const password = loginPassword.trim().toLowerCase();
    const valid =
      (account === "aa" && password === "aa") ||
      (account === "bb" && password === "bb");

    if (!valid) {
      setLoginError("帳號或密碼錯誤。");
      return;
    }

    setAuthenticated(true);
    setLoginError(null);
    setLoginPassword("");
  }

  function logout() {
    setAuthenticated(false);
    setLoginAccount("");
    setLoginPassword("");
  }

  async function handleImport(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setMessage(null);

    if (!file) {
      setError("請先選擇要上傳的 Excel 檔案。");
      return;
    }

    if (!file.name.toLowerCase().endsWith(".xlsx")) {
      setError("檔案格式需為 .xlsx。");
      return;
    }

    setLoading(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const response = await fetch("/api/import", { method: "POST", body: formData });
      const data = await response.json();

      if (!response.ok) throw new Error(data.error ?? "匯入失敗");

      setResult(data);
      setMessage("匯入完成，已依目前分類設定重新計算。");
    } catch (importError) {
      setError(importError instanceof Error ? importError.message : "匯入失敗");
    } finally {
      setLoading(false);
    }
  }

  function editMapping(mapping: Mapping) {
    setForm({
      id: mapping.id,
      category: mapping.category,
      materialName: mapping.materialName,
      cutName: mapping.cutName,
      includeInAverage: mapping.includeInAverage,
      active: mapping.active
    });
  }

  function startFromUnclassified(item: UnclassifiedSummary) {
    setForm({
      category: "",
      materialName: item.materialName,
      cutName: "",
      includeInAverage: true,
      active: true
    });
    document.getElementById("mapping-form")?.scrollIntoView({ behavior: "smooth", block: "center" });
  }

  async function saveMapping(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setMessage(null);
    setLoading(true);

    try {
      const url = form.id ? `/api/mappings/${form.id}` : "/api/mappings";
      const method = form.id ? "PUT" : "POST";
      const response = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form)
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "儲存分類設定失敗");

      setForm(emptyForm);
      await fetchMappings();
      await reloadResult();
      setMessage("分類設定已儲存，結果已重新計算。");
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "儲存分類設定失敗");
    } finally {
      setLoading(false);
    }
  }

  async function deactivateMapping(mapping: Mapping) {
    setError(null);
    setMessage(null);
    setLoading(true);
    try {
      const response = await fetch(`/api/mappings/${mapping.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ active: false })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "停用分類設定失敗");

      await fetchMappings();
      await reloadResult();
      setMessage("分類設定已停用，結果已重新計算。");
    } catch (deactivateError) {
      setError(deactivateError instanceof Error ? deactivateError.message : "停用分類設定失敗");
    } finally {
      setLoading(false);
    }
  }

  async function toggleMapping(mapping: Mapping) {
    setError(null);
    setMessage(null);
    setLoading(true);
    try {
      const response = await fetch(`/api/mappings/${mapping.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ active: !mapping.active })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "切換分類設定狀態失敗");

      await fetchMappings();
      await reloadResult();
      setMessage(mapping.active ? "分類設定已停用，結果已重新計算。" : "分類設定已啟用，結果已重新計算。");
    } catch (toggleError) {
      setError(toggleError instanceof Error ? toggleError.message : "切換分類設定狀態失敗");
    } finally {
      setLoading(false);
    }
  }

  async function removeMapping(mapping: Mapping) {
    const confirmed = window.confirm(`確定要刪除「${mapping.materialName}」這筆分類設定嗎？`);
    if (!confirmed) return;

    setError(null);
    setMessage(null);
    setLoading(true);
    try {
      const response = await fetch(`/api/mappings/${mapping.id}`, { method: "DELETE" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "刪除分類設定失敗");

      if (form.id === mapping.id) setForm(emptyForm);
      await fetchMappings();
      await reloadResult();
      setMessage("分類設定已刪除，結果已重新計算。");
    } catch (deleteError) {
      setError(deleteError instanceof Error ? deleteError.message : "刪除分類設定失敗");
    } finally {
      setLoading(false);
    }
  }

  function getSelectedCutDetails() {
    if (!selectedCut || !result) return [];
    return result.validDetails.filter(
      (row) => row.category === selectedCut.category && row.cutName === selectedCut.label && row.materialName === selectedCut.materialName
    );
  }

  function formatDate(value: string | null) {
    if (!value) return "-";
    return new Intl.DateTimeFormat("zh-TW", {
      year: "numeric",
      month: "2-digit",
      day: "2-digit"
    }).format(new Date(value));
  }

  async function addCategoryOption() {
    const category = newCategory.trim();
    if (!category) {
      setError("請輸入要新增的分類名稱。");
      return;
    }

    setLoading(true);
    try {
      const response = await fetch("/api/categories", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ category })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "新增分類失敗");

      setSavedCategories(data.categories ?? []);
      setForm({ ...form, category });
      setNewCategory("");
      setAddingCategory(false);
      setError(null);
      setMessage("分類已新增並記錄下來。");
    } catch (categoryError) {
      setError(categoryError instanceof Error ? categoryError.message : "新增分類失敗");
    } finally {
      setLoading(false);
    }
  }

  const importedAt = useMemo(() => {
    if (!result?.batch.importedAt) return "-";
    return new Intl.DateTimeFormat("zh-TW", {
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit"
    }).format(new Date(result.batch.importedAt));
  }, [result?.batch.importedAt]);

  if (!authenticated) {
    return (
      <main className="flex min-h-screen items-center justify-center px-4 py-8">
        <form className="w-full max-w-sm rounded-lg border border-line bg-paper p-6 shadow-xl" onSubmit={handleLogin}>
          <p className="text-sm font-semibold text-brandDark">登入</p>
          <h1 className="mt-1 text-xl font-semibold text-ink">SAP 肉品平均成本計算網站</h1>
          <p className="mt-2 text-sm text-muted">請先登入後使用匯入、計算與分類設定功能。</p>
          <div className="mt-5 flex flex-col gap-3">
            <label className="flex flex-col gap-1 text-sm font-medium">
              帳號
              <input
                className="rounded-md border border-line px-3 py-2 focus:border-brand focus:outline-none focus:ring-2 focus:ring-yellow-200"
                value={loginAccount}
                onChange={(event) => setLoginAccount(event.target.value)}
                autoFocus
              />
            </label>
            <label className="flex flex-col gap-1 text-sm font-medium">
              密碼
              <input
                className="rounded-md border border-line px-3 py-2 focus:border-brand focus:outline-none focus:ring-2 focus:ring-yellow-200"
                type="password"
                value={loginPassword}
                onChange={(event) => setLoginPassword(event.target.value)}
              />
            </label>
          </div>
          {loginError ? <div className="mt-3 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{loginError}</div> : null}
          <button className="mt-5 w-full rounded-md bg-brand px-4 py-2 text-sm font-semibold text-ink shadow-sm hover:bg-yellow-400">
            登入
          </button>
        </form>
      </main>
    );
  }

  return (
    <main className="mx-auto flex max-w-7xl flex-col gap-5 px-4 py-6 sm:px-6 lg:px-8">
      <header className="flex flex-col gap-2 rounded-lg border border-line bg-paper px-5 py-4 shadow-sm sm:flex-row sm:items-start sm:justify-between">
        <div>
          <p className="text-sm font-semibold text-brandDark">SAP Excel 匯入工具</p>
          <h1 className="text-2xl font-semibold text-ink">SAP 肉品平均成本計算網站</h1>
          <p className="max-w-3xl text-sm text-muted">
            上傳 SAP 匯出的 .xlsx，系統會清洗無效列、排除合計列，並依「SAP 物料說明完全相同」的分類設定計算加權平均成本。
          </p>
        </div>
        {authenticated ? (
          <button className="rounded-md border border-line bg-white px-3 py-2 text-sm font-semibold" onClick={logout}>
            登出
          </button>
        ) : null}
      </header>

      {error ? <div className="rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div> : null}
      {message ? <div className="rounded-md border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">{message}</div> : null}
      {hasUnclassified ? (
        <div className="rounded-md border border-yellow-300 bg-yellow-50 px-4 py-3 text-sm font-medium text-warn">
          有 {formatInteger(result?.unclassified.length)} 個未分類品項，請在下方新增分類後重新計算。
        </div>
      ) : result ? (
        <div className="rounded-md border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
          所有品項皆已分類。
        </div>
      ) : null}

      <Section title="首頁 / 匯入頁">
        <form className="flex flex-col gap-3 sm:flex-row sm:items-end" onSubmit={handleImport}>
          <label className="flex flex-1 flex-col gap-2 text-sm font-medium">
            SAP Excel 檔案
            <input
              className="rounded-md border border-line bg-white px-3 py-2 text-sm focus:border-brand focus:outline-none focus:ring-2 focus:ring-yellow-200"
              type="file"
              accept=".xlsx"
              onChange={(event) => setFile(event.target.files?.[0] ?? null)}
            />
          </label>
          <button className="rounded-md bg-brand px-4 py-2 text-sm font-semibold text-ink shadow-sm hover:bg-yellow-400 disabled:opacity-60" disabled={loading}>
            {loading ? "處理中..." : "匯入並計算"}
          </button>
        </form>
      </Section>

      {result ? (
        <>
          <Section title="匯入摘要">
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {[
                ["檔案名稱", result.batch.fileName],
                ["匯入時間", importedAt],
                ["原始資料列數", formatInteger(result.batch.totalRows)],
                ["有效計算列數", formatInteger(result.batch.validRows)],
                ["排除列數", formatInteger(result.batch.excludedRows)],
                ["未分類品項數", formatInteger(result.batch.unclassifiedRows)],
                ["計算期間", result.batch.periodType],
                ["金額基準 / 單位", `${result.batch.amountBasis}，元 / KG`]
              ].map(([label, value]) => (
                <div className="rounded-md border border-line p-3" key={label}>
                  <div className="text-xs text-muted">{label}</div>
                  <div className="mt-1 text-sm font-semibold text-ink">{value}</div>
                  {label === "排除列數" && result.excludedDetails.length > 0 ? (
                    <button className="mt-2 rounded-md border border-brand bg-yellow-50 px-2 py-1 text-xs font-semibold text-brandDark" onClick={() => setShowExcluded(true)}>
                      查看詳細資訊
                    </button>
                  ) : null}
                </div>
              ))}
            </div>
            <div className="mt-4 rounded-md border border-yellow-200 bg-yellow-50 p-4">
              <div className="text-xs text-muted">全部平均成本</div>
              <div className="mt-1 text-2xl font-semibold text-ink">{formatNumber(result.overall.averageCost)} 元/KG</div>
              <div className="mt-1 text-sm text-muted">
                納入平均筆數 {formatInteger(result.overall.count)}，總重量 {formatNumber(result.overall.totalWeight)} KG，總 SAP 成本金額{" "}
                {formatNumber(result.overall.totalAmount)}
              </div>
            </div>
          </Section>

          <Section title="平均成本總覽">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[720px] border-collapse">
                <thead>
                  <tr>
                    <Th>分類</Th>
                    <Th>筆數</Th>
                    <Th>總重量 KG</Th>
                    <Th>總 SAP 成本金額</Th>
                    <Th>平均成本 元/KG</Th>
                  </tr>
                </thead>
                <tbody>
                  {result.categories.map((item) => (
                    <tr key={item.label}>
                      <Td>{item.label}</Td>
                      <Td>{formatInteger(item.count)}</Td>
                      <Td>{formatNumber(item.totalWeight)}</Td>
                      <Td>{formatNumber(item.totalAmount)}</Td>
                      <Td className="font-semibold">{formatNumber(item.averageCost)}</Td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Section>

          <Section title="部位明細">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[900px] border-collapse">
                <thead>
                  <tr>
                    <Th>分類</Th>
                    <Th>部位</Th>
                    <Th>SAP 物料說明</Th>
                    <Th>筆數</Th>
                    <Th>總重量 KG</Th>
                    <Th>總 SAP 成本金額</Th>
                    <Th>平均成本 元/KG</Th>
                    <Th>詳細資訊</Th>
                  </tr>
                </thead>
                <tbody>
                  {result.cuts.map((item) => (
                    <tr key={`${item.category}-${item.label}-${item.materialName}`}>
                      <Td>{item.category}</Td>
                      <Td>{item.label}</Td>
                      <Td>{item.materialName}</Td>
                      <Td>{formatInteger(item.count)}</Td>
                      <Td>{formatNumber(item.totalWeight)}</Td>
                      <Td>{formatNumber(item.totalAmount)}</Td>
                      <Td className="font-semibold">{formatNumber(item.averageCost)}</Td>
                      <Td>
                        <button className="rounded-md border border-brand bg-yellow-50 px-3 py-1 text-xs font-semibold text-brandDark" onClick={() => setSelectedCut(item)}>
                          查看
                        </button>
                      </Td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Section>

          <Section title="未分類品項">
            {result.unclassified.length === 0 ? (
              <p className="text-sm text-muted">所有品項皆已分類。</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[900px] border-collapse">
                  <thead>
                    <tr>
                      <Th>物料</Th>
                      <Th>物料說明</Th>
                      <Th>總重量 KG</Th>
                      <Th>總 SAP 成本金額</Th>
                      <Th>平均成本 元/KG</Th>
                      <Th>操作</Th>
                    </tr>
                  </thead>
                  <tbody>
                    {result.unclassified.map((item) => (
                      <tr key={`${item.materialCode}-${item.materialName}`}>
                        <Td>{item.materialCode ?? "-"}</Td>
                        <Td>{item.materialName}</Td>
                        <Td>{formatNumber(item.totalWeight)}</Td>
                        <Td>{formatNumber(item.totalAmount)}</Td>
                        <Td className="font-semibold">{formatNumber(item.averageCost)}</Td>
                        <Td>
                          <button className="rounded-md border border-brand bg-yellow-50 px-3 py-1 text-xs font-semibold text-brandDark" onClick={() => startFromUnclassified(item)}>
                            新增到分類設定
                          </button>
                        </Td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Section>
        </>
      ) : null}

      <Section title="品項分類設定">
        <form id="mapping-form" className="mb-5 grid gap-3 md:grid-cols-5" onSubmit={saveMapping}>
          <label className="flex flex-col gap-1 text-sm font-medium">
            分類
            <div className="flex gap-2">
              <select
                className="min-w-0 flex-1 rounded-md border border-line px-3 py-2 focus:border-brand focus:outline-none focus:ring-2 focus:ring-yellow-200"
                value={form.category}
                onChange={(event) => setForm({ ...form, category: event.target.value })}
              >
                <option value="">請選擇分類</option>
                {categoryOptions.map((category) => (
                  <option key={category} value={category}>
                    {category}
                  </option>
                ))}
              </select>
              <button
                type="button"
                className="whitespace-nowrap rounded-md border border-brand bg-yellow-50 px-3 py-2 text-xs font-semibold text-brandDark"
                onClick={() => setAddingCategory((value) => !value)}
              >
                新增分類
              </button>
            </div>
            {addingCategory ? (
              <div className="mt-2 flex gap-2">
                <input
                  className="min-w-0 flex-1 rounded-md border border-line px-3 py-2 focus:border-brand focus:outline-none focus:ring-2 focus:ring-yellow-200"
                  placeholder="輸入新分類名稱"
                  value={newCategory}
                  onChange={(event) => setNewCategory(event.target.value)}
                />
                <button
                  type="button"
                  className="rounded-md bg-brand px-3 py-2 text-xs font-semibold text-ink shadow-sm hover:bg-yellow-400"
                  onClick={addCategoryOption}
                >
                  加入
                </button>
              </div>
            ) : null}
          </label>
          <label className="flex flex-col gap-1 text-sm font-medium md:col-span-2">
            SAP 物料說明
            <input
              className="rounded-md border border-line px-3 py-2 focus:border-brand focus:outline-none focus:ring-2 focus:ring-yellow-200"
              value={form.materialName}
              onChange={(event) => setForm({ ...form, materialName: event.target.value })}
            />
          </label>
          <label className="flex flex-col gap-1 text-sm font-medium">
            部位名稱
            <input className="rounded-md border border-line px-3 py-2 focus:border-brand focus:outline-none focus:ring-2 focus:ring-yellow-200" value={form.cutName} onChange={(event) => setForm({ ...form, cutName: event.target.value })} />
          </label>
          <div className="flex items-end gap-3">
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={form.includeInAverage} onChange={(event) => setForm({ ...form, includeInAverage: event.target.checked })} />
              納入平均
            </label>
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={form.active} onChange={(event) => setForm({ ...form, active: event.target.checked })} />
              啟用
            </label>
          </div>
          <div className="flex gap-2 md:col-span-5">
            <button className="rounded-md bg-brand px-4 py-2 text-sm font-semibold text-ink shadow-sm hover:bg-yellow-400 disabled:opacity-60" disabled={loading}>
              {form.id ? "儲存編輯" : "新增分類設定"}
            </button>
            {form.id ? (
              <button type="button" className="rounded-md border border-line px-4 py-2 text-sm font-semibold" onClick={() => setForm(emptyForm)}>
                取消編輯
              </button>
            ) : null}
          </div>
        </form>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[980px] border-collapse">
            <thead>
              <tr>
                <Th>分類</Th>
                <Th>SAP 物料說明</Th>
                <Th>部位名稱</Th>
                <Th>是否納入平均</Th>
                <Th>啟用狀態</Th>
                <Th>編輯</Th>
                <Th>啟用 / 停用</Th>
                <Th>刪除</Th>
              </tr>
            </thead>
            <tbody>
              {mappings.map((mapping) => (
                <tr key={mapping.id} className={mapping.active ? "" : "text-muted"}>
                  <Td>{mapping.category}</Td>
                  <Td>{mapping.materialName}</Td>
                  <Td>{mapping.cutName}</Td>
                  <Td>{mapping.includeInAverage ? "是" : "否"}</Td>
                  <Td>{mapping.active ? "啟用" : "停用"}</Td>
                  <Td>
                    <button className="rounded-md border border-line px-3 py-1 text-xs font-semibold" onClick={() => editMapping(mapping)}>
                      編輯
                    </button>
                  </Td>
                  <Td>
                    <button
                      className="rounded-md border border-brand bg-yellow-50 px-3 py-1 text-xs font-semibold text-brandDark disabled:opacity-50"
                      onClick={() => toggleMapping(mapping)}
                    >
                      {mapping.active ? "停用" : "啟用"}
                    </button>
                  </Td>
                  <Td>
                    <button className="rounded-md border border-red-200 bg-red-50 px-3 py-1 text-xs font-semibold text-red-700" onClick={() => removeMapping(mapping)}>
                      刪除
                    </button>
                  </Td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Section>

      {selectedCut ? (
        <Modal title={`${selectedCut.category} / ${selectedCut.label} 詳細明細`} onClose={() => setSelectedCut(null)}>
          <div className="mb-3 text-sm text-muted">
            {selectedCut.materialName}，筆數 {formatInteger(getSelectedCutDetails().length)}，平均成本 {formatNumber(selectedCut.averageCost)} 元/KG
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1000px] border-collapse">
              <thead>
                <tr>
                  <Th>工廠</Th>
                  <Th>工廠說明</Th>
                  <Th>物料</Th>
                  <Th>物料說明</Th>
                  <Th>過帳日期</Th>
                  <Th>數量 KG</Th>
                  <Th>SAP 成本金額</Th>
                  <Th>幣別</Th>
                  <Th>單筆成本 元/KG</Th>
                </tr>
              </thead>
              <tbody>
                {getSelectedCutDetails().map((row) => (
                  <tr key={row.id}>
                    <Td>{row.storeCode ?? "-"}</Td>
                    <Td>{row.storeName ?? "-"}</Td>
                    <Td>{row.materialCode ?? "-"}</Td>
                    <Td>{row.materialName}</Td>
                    <Td>{formatDate(row.postingDate)}</Td>
                    <Td>{formatNumber(row.quantity)}</Td>
                    <Td>{formatNumber(row.amount)}</Td>
                    <Td>{row.currency ?? "-"}</Td>
                    <Td className="font-semibold">{formatNumber(row.unitCost)}</Td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Modal>
      ) : null}

      {showExcluded && result ? (
        <Modal title="排除列詳細資訊" onClose={() => setShowExcluded(false)}>
          <div className="mb-3 text-sm text-muted">以下列未納入平均成本計算。</div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1100px] border-collapse">
              <thead>
                <tr>
                  <Th>排除原因</Th>
                  <Th>工廠</Th>
                  <Th>工廠說明</Th>
                  <Th>物料</Th>
                  <Th>物料說明</Th>
                  <Th>過帳日期</Th>
                  <Th>數量</Th>
                  <Th>單位</Th>
                  <Th>SAP 成本金額</Th>
                  <Th>幣別</Th>
                </tr>
              </thead>
              <tbody>
                {result.excludedDetails.map((row) => (
                  <tr key={row.id}>
                    <Td className="font-semibold text-warn">{row.invalidReason ?? "-"}</Td>
                    <Td>{row.storeCode ?? "-"}</Td>
                    <Td>{row.storeName ?? "-"}</Td>
                    <Td>{row.materialCode ?? "-"}</Td>
                    <Td>{row.materialName || "-"}</Td>
                    <Td>{formatDate(row.postingDate)}</Td>
                    <Td>{formatNumber(row.quantity)}</Td>
                    <Td>{row.unit ?? "-"}</Td>
                    <Td>{formatNumber(row.amount)}</Td>
                    <Td>{row.currency ?? "-"}</Td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Modal>
      ) : null}
    </main>
  );
}
