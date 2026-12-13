// ແລ່ນຄັ້ງດຽວຕອນ server ເລີ່ມ: ກວດ env ຂອງຊັ້ນເກັບຂໍ້ມູນ ແລະ ແຫຼ່ງຂໍ້ມູນຊ່ອງ (ລາຍລະອຽດຢູ່ instrumentation-node.ts)
export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    const { runStartupChecks } = await import("./instrumentation-node");
    runStartupChecks();
  }
}
