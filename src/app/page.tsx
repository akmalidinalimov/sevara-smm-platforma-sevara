import { redirect } from "next/navigation";
import { homePath } from "@/lib/ui-flags";

export default function Home() {
  redirect(homePath());
}
