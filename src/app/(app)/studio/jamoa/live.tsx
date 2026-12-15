"use client";
import { useEffect } from "react";
import { useRouter } from "next/navigation";

/** Jamoa ekrani jonli: agent ishlayotganda har 4 soniyada, aks holda har 15 soniyada yangilanadi */
export default function Live({ busy }: { busy: boolean }) {
  const r = useRouter();
  useEffect(() => { const t = setInterval(() => r.refresh(), busy ? 4000 : 15000); return () => clearInterval(t); }, [busy, r]);
  return null;
}
