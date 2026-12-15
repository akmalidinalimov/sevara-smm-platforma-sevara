// Server ishga tushganda bir marta: Kontent zavodi ichki jadvali (F76). FACTORY_SCHEDULER=0 — o'chiq.
export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    const { startScheduler } = await import("./lib/factory/scheduler");
    startScheduler();
  }
}
