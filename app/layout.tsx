import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "SAP 肉品平均成本計算",
  description: "SAP Excel 匯入、品項分類與加權平均成本計算"
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="zh-Hant">
      <body>{children}</body>
    </html>
  );
}
