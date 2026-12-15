import type { Metadata } from "next";
import { ResultsScreen } from "@/components/screens/ResultsScreen";

export const metadata: Metadata = { title: "Diving report" };

export default function Page() {
  return <ResultsScreen />;
}
