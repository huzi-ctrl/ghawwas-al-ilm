import type { Metadata } from "next";
import { RoomScreen } from "@/components/screens/RoomScreen";

export const metadata: Metadata = { title: "Live room" };

export default function Page() {
  return <RoomScreen />;
}
