#pragma once
// ============================================================================
//  Smart Box Finder — ຜັງຂາ ຕົ້ນແບບ 1 ຊ່ອງ  (SSN32 / ESP32)
//  ຢືນຢັນການຕໍ່ສາຍແລ້ວ 28 ພະຈິກ 2026
// ============================================================================

// --- LED ບອກສະຖານະ (ຜ່ານ R 220-330 Ohm ລົງ GND ທຸກດວງ) ---
#define PIN_LED_RED      18   // ແດງ
#define PIN_LED_YELLOW   19   // ເຫຼືອງ
#define PIN_LED_BLUE     22   // ຟ້າ  (SSN32 ບໍ່ມີ GPIO 23 ຈຶ່ງໃຊ້ 22)
#define PIN_LED_ONBOARD   2   // LED ເທິງບອດ = ໄຟບອກວ່າລະບົບເຮັດວຽກຢູ່

// ຖ້າຊື້ LED ຂຽວເພີ່ມພາຍຫຼັງ ສຽບທີ່ GPIO 27 ແລ້ວປ່ຽນເປັນ 1
#define HAS_LED_GREEN     0
#define PIN_LED_GREEN    27

// --- ສຽງ / ປຸ່ມ ---
#define PIN_BUZZER       26   // buzzer 3 ຂາ: VCC->3.3V, GND->GND, S->26

// ໂມດູນ buzzer 3 ຂາບາງລຸ້ນ "ດັງເມື່ອ S = LOW" (active-low) ຖ້າບູດແລ້ວດັງຄ້າງ
// ບໍ່ຢຸດ ໃຫ້ປ່ຽນເປັນ 1  (ຫຼື ພິມຄຳສັ່ງ inv ທົດລອງກ່ອນໄດ້)
#define BUZZER_ACTIVE_LOW 0
#define PIN_BUTTON       21   // ປຸ່ມລົງ GND + INPUT_PULLUP (ກົດ = LOW)

// --- Ultrasonic (HC-SR04) ---
#define PIN_US_TRIG      25
#define PIN_US_ECHO      33   // ຖ້າເປັນລຸ້ນ 5V ຕ້ອງຜ່ານຕົວແບ່ງແຮງດັນ 1k/2k

// ຂາທີ່ຫ້າມໃຊ້: 0 (BOOT/config portal), 2 (LED ເທິງບອດ), 12, 15 (boot strap),
//               6-11 (flash), 34-39 (input ເທົ່ານັ້ນ ບໍ່ມີ pull-up)
// ໝາຍເຫດ: ຖ້າໃນອະນາຄົດໃສ່ MCP23017 ເຊິ່ງໃຊ້ I2C ທີ່ 21/22 ຕ້ອງຍ້າຍປຸ່ມກັບ LED ຟ້າກ່ອນ
