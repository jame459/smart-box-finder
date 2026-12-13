import { notFound } from "next/navigation";

// ສະເພາະ dev — production ຕອບ 404
// ໃຊ້ if/else ທີ່ NODE_ENV ເປັນຄ່າຄົງທີ່ ເພື່ອໃຫ້ bundler ຕັດ import ຂອງ DevUiClient ອອກຈາກ build production
export default async function DevUiPage() {
  if (process.env.NODE_ENV === "production") {
    notFound();
  } else {
    const { DevUiClient } = await import("./DevUiClient");
    return <DevUiClient />;
  }
}
