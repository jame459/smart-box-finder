// ໜ່ວຍນັບທີ່ຕ້ອງເປັນຈຳນວນເຕັມ (ອັນ ຊິ້ນ ...) — ໜ່ວຍວັດ (ແມັດ ກິໂລ ລິດ) ໃຊ້ທົດສະນິຍົມໄດ້
const WHOLE_UNITS: ReadonlySet<string> = new Set(["ອັນ", "ຊິ້ນ", "ເມັດ", "ຕົວ", "ຄູ່", "ໜ່ວຍ", "ແຜ່ນ", "ເສັ້ນ", "ຖົງ", "ກ່ອງ", "ແພັກ", "ມ້ວນ"]);

export function isWholeUnit(unit: string): boolean {
  return WHOLE_UNITS.has(unit.trim());
}
