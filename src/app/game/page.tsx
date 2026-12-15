import type { Metadata } from "next";
import { GameScreen } from "@/components/screens/GameScreen";

export const metadata: Metadata = { title: "Dive" };

export default function Page() {
  return <GameScreen />;
}
