#pragma once
// ============================================================================
//  Smart Box Finder — ผังขา prototype 1 ช่อง  (SSN32 / ESP32)
//  ยืนยันการต่อสายแล้ว 28 พ.ย. 2026
// ============================================================================

// --- LED บอกสถานะ (ผ่าน R 220-330 Ohm ลง GND ทุกดวง) ---
#define PIN_LED_RED      18   // แดง
#define PIN_LED_YELLOW   19   // เหลือง
#define PIN_LED_BLUE     22   // ฟ้า  (SSN32 ไม่มี GPIO 23 จึงใช้ 22)
#define PIN_LED_ONBOARD   2   // LED บนบอร์ด = ไฟบอกว่าระบบทำงานอยู่

// ถ้าซื้อ LED เขียวเพิ่มทีหลัง เสียบที่ GPIO 27 แล้วเปลี่ยนเป็น 1
#define HAS_LED_GREEN     0
#define PIN_LED_GREEN    27

// --- เสียง / ปุ่ม ---
#define PIN_BUZZER       26   // buzzer 3 ขา: VCC->3.3V, GND->GND, S->26

// โมดูล buzzer 3 ขาบางรุ่น "ดังเมื่อ S = LOW" (active-low) ถ้าบูตแล้วดังค้าง
// ไม่หยุด ให้เปลี่ยนเป็น 1  (หรือพิมพ์คำสั่ง inv ทดลองก่อนได้)
#define BUZZER_ACTIVE_LOW 0
#define PIN_BUTTON       21   // ปุ่มลง GND + INPUT_PULLUP (กด = LOW)

// --- Ultrasonic (HC-SR04) ---
#define PIN_US_TRIG      25
#define PIN_US_ECHO      33   // ถ้าเป็นรุ่น 5V ต้องผ่านตัวแบ่งแรงดัน 1k/2k

// ขาที่ห้ามใช้: 0 (BOOT/config portal), 2 (LED บนบอร์ด), 12, 15 (boot strap),
//               6-11 (flash), 34-39 (input เท่านั้น ไม่มี pull-up)
// หมายเหตุ: ถ้าอนาคตใส่ MCP23017 ซึ่งใช้ I2C ที่ 21/22 ต้องย้ายปุ่มกับ LED ฟ้าก่อน
