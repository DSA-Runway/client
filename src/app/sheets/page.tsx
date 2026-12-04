import type { Metadata } from "next";
import { CORE_SHEET } from "@/lib/sheet";
import SheetsView from "./SheetsView";
import "./sheets.css";

export const metadata: Metadata = {
  title: "DSA sheets",
  description: "Problem lists you tick off as you go. The core sheet is open to everyone; the rest unlock with DSR points.",
};

export default function SheetsPage() {
  return <SheetsView rows={CORE_SHEET} />;
}
