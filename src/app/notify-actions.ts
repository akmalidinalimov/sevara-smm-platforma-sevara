"use server";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";

/** F35: bildirishnomani o'qildi deb belgilash (faqat o'ziniki) */
export async function readNotifications(ids: number[] | "all") {
  const u = await requireUser();
  await db.notification.updateMany({
    where: { userId: u.id, readAt: null, ...(ids === "all" ? {} : { id: { in: ids.filter(Number.isInteger) } }) },
    data: { readAt: new Date() },
  });
  revalidatePath("/", "layout");
}
