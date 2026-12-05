// ============================================================================
//  Smart Box Finder — prototype 1 ช่อง
//  ขั้นที่ 4: ลอจิกครบวงจร find / store / ตัดสินถูก-ผิดบนบอร์ดเอง
//
//  ทุกอย่างไม่ใช้ delay() ยาวใน loop() ใช้ millis() ตามแพตเทิร์นโมดูล 4
//  เพราะโค้ดชุดนี้จะถูกเอาไปต่อกับ MQTT ภายหลัง (บล็อก loop = หลุด offline)
// ============================================================================

#include <Arduino.h>
#include "pins.h"

// ======================================================================= LED
struct Led {
    uint8_t     pin;
    const char* name;
    bool        blinking = false;
    uint16_t    periodMs = 400;
    bool        level    = false;
    uint32_t    lastMs   = 0;

    void begin() { pinMode(pin, OUTPUT); off(); }
    void write(bool on) { level = on; digitalWrite(pin, on ? HIGH : LOW); }
    void on()  { blinking = false; write(true);  }
    void off() { blinking = false; write(false); }
    void blink(uint16_t p = 400) { blinking = true; periodMs = p; lastMs = millis(); write(true); }
    void toggle() { (blinking || level) ? off() : on(); }

    void update() {
        if (!blinking) return;
        if (millis() - lastMs >= periodMs) { lastMs = millis(); write(!level); }
    }
};

static Led ledRed    {PIN_LED_RED,     "แดง"};
static Led ledYellow {PIN_LED_YELLOW,  "เหลือง"};
static Led ledBlue   {PIN_LED_BLUE,    "ฟ้า"};
static Led ledBoard  {PIN_LED_ONBOARD, "บนบอร์ด"};
#if HAS_LED_GREEN
static Led ledGreen  {PIN_LED_GREEN,   "เขียว"};
#endif

static Led* allLeds[] = {
    &ledRed, &ledYellow, &ledBlue, &ledBoard,
#if HAS_LED_GREEN
    &ledGreen,
#endif
};
static const uint8_t LED_COUNT = sizeof(allLeds) / sizeof(allLeds[0]);

static void allOff() { for (uint8_t i = 0; i < LED_COUNT; i++) allLeds[i]->off(); }

// ==================================================================== BUZZER
// beep(ms) สั่งแล้วกลับทันที update() เป็นคนปิดเสียงเมื่อครบเวลา
struct Buzzer {
    uint8_t  pin;
    bool     activeLow;
    bool     sounding = false;
    bool     toneMode = false;
    uint32_t offAt    = 0;

    void begin() { pinMode(pin, OUTPUT); write(false); }
    void write(bool on) {
        sounding = on;
        digitalWrite(pin, (on != activeLow) ? HIGH : LOW);
    }
    void stop() {
        if (toneMode) { noTone(pin); toneMode = false; pinMode(pin, OUTPUT); }
        write(false);
    }
    void beep(uint16_t ms) { stop(); write(true); offAt = millis() + ms; }

    // สำหรับ buzzer แบบ passive (ต้องป้อนความถี่ถึงจะดัง)
    void tone2k(uint16_t ms) {
        stop();
        tone(pin, 2000);
        toneMode = true;
        sounding = true;
        offAt = millis() + ms;
    }
    void update() {
        if (sounding && (int32_t)(millis() - offAt) >= 0) stop();
    }
};

static Buzzer buzzer {PIN_BUZZER, BUZZER_ACTIVE_LOW != 0};

// ==================================================================== BUTTON
// debounce 50 ms  ตรวจตอนบูตว่าปุ่มว่างอ่านได้ระดับไหน แล้วถือว่าระดับตรงข้าม
// คือ "กด" จึงใช้ได้ทั้งปุ่ม 2 ขา (ลง GND) และโมดูลปุ่ม 3 ขา (VCC/GND/OUT)
enum BtnEvent { BTN_NONE, BTN_PRESS, BTN_RELEASE, BTN_LONG };

struct Button {
    uint8_t  pin;
    int      pressedLevel = LOW;
    bool     rawLast   = false;
    bool     stable    = false;
    uint32_t changedAt = 0;
    uint32_t pressedAt = 0;
    bool     longFired = false;
    uint32_t count     = 0;

    static const uint16_t DEBOUNCE_MS = 50;
    static const uint16_t LONG_MS     = 1000;

    void begin() {
        pinMode(pin, INPUT_PULLUP);
        delay(5);
        pressedLevel = (digitalRead(pin) == HIGH) ? LOW : HIGH;
    }
    bool rawPressed() const { return digitalRead(pin) == pressedLevel; }

    BtnEvent update() {
        uint32_t now = millis();
        bool raw = rawPressed();
        if (raw != rawLast) { rawLast = raw; changedAt = now; }

        if (raw != stable && now - changedAt >= DEBOUNCE_MS) {
            stable = raw;
            if (stable) { pressedAt = now; longFired = false; count++; return BTN_PRESS; }
            return BTN_RELEASE;
        }
        if (stable && !longFired && now - pressedAt >= LONG_MS) {
            longFired = true;
            return BTN_LONG;
        }
        return BTN_NONE;
    }
};

static Button button {PIN_BUTTON};

// ================================================================ ULTRASONIC
// ยิงทีละครั้งห่างกัน >= 70 ms (กันเสียงสะท้อนรอบก่อน) เก็บ 3 ค่าล่าสุดแล้วใช้ค่ากลาง
// pulseIn timeout 25 ms (~4 m) จึงบล็อก loop สั้นสุด ๆ ไม่กระทบ MQTT ภายหลัง
// มีกล่อง/ไม่มีกล่อง ใช้ hysteresis + ต้องนิ่ง 300 ms กันไฟกระพริบสลับไปมา
enum BoxEvent { BOX_NONE, BOX_PLACED, BOX_REMOVED };

struct Sonar {
    uint8_t  trig, echo;
    float    buf[3]      = {999, 999, 999};
    uint8_t  idx         = 0;
    float    cm          = 999;     // ค่ากลางล่าสุด (999 = ไม่มีเสียงสะท้อน / ไกลเกิน)
    uint32_t lastPingMs  = 0;
    uint16_t noEchoCount = 0;
    float    thresholdCm = 10;      // ใกล้กว่านี้ = มีกล่อง
    bool     present     = false;   // สถานะที่ยืนยันแล้ว
    bool     candidate   = false;
    uint32_t candSince   = 0;

    static const uint16_t PING_MS   = 70;
    static const uint16_t STABLE_MS = 300;

    void begin() { pinMode(trig, OUTPUT); digitalWrite(trig, LOW); pinMode(echo, INPUT); }

    float pingOnce() {
        digitalWrite(trig, LOW);  delayMicroseconds(3);
        digitalWrite(trig, HIGH); delayMicroseconds(10);
        digitalWrite(trig, LOW);
        unsigned long us = pulseIn(echo, HIGH, 25000UL);
        if (us == 0) return 999;
        return us / 58.0f;
    }

    static float median3(float a, float b, float c) {
        if ((a <= b && b <= c) || (c <= b && b <= a)) return b;
        if ((b <= a && a <= c) || (c <= a && a <= b)) return a;
        return c;
    }

    BoxEvent update() {
        uint32_t now = millis();
        if (now - lastPingMs < PING_MS) return BOX_NONE;
        lastPingMs = now;

        float d = pingOnce();
        noEchoCount = (d >= 999) ? noEchoCount + 1 : 0;
        buf[idx] = d; idx = (idx + 1) % 3;
        cm = median3(buf[0], buf[1], buf[2]);

        // hysteresis 3 cm: เข้า < th, ออก > th+3
        bool want = present ? (cm < thresholdCm + 3) : (cm < thresholdCm);
        if (want != candidate) { candidate = want; candSince = now; }
        if (candidate != present && now - candSince >= STABLE_MS) {
            present = candidate;
            return present ? BOX_PLACED : BOX_REMOVED;
        }
        return BOX_NONE;
    }
};

static Sonar sonar {PIN_US_TRIG, PIN_US_ECHO};
static bool  sonarLive = false;     // คำสั่ง live: พิมพ์ระยะทุก 200 ms

// ============================================================= สถานะของช่อง
// สีตาม §3.3 ของเอกสาร  ยังไม่มี LED เขียว จึงใช้ "ฟ้าค้าง" แทนเขียว (store)
// และ "เหลืองค้าง" แทนเขียว (ถูกต้อง)
//
//  ตัดสินถูก/ผิดบนบอร์ดเองทันที ไม่ต้องรอคลาวด์ (§5 ของเอกสารทีม)
//   IDLE  --find-->  FIND  --ยกกล่อง-->  OK (2 วิ) --> IDLE     [เบิกถูก]
//   IDLE  --store--> STORE --วางกล่อง--> OK (2 วิ) --> IDLE     [เก็บถูก]
//   ยกกล่องออกเองโดยไม่ได้สั่ง find  --> WRONG (แดง+บี๊บยาว)
//        วางคืนภายใน 10 วิ --> IDLE   /  ไม่คืน --> LOST (เหลืองกะพริบ) + แจ้งเตือน
//   วางกล่องในช่องที่ไม่ได้สั่ง store --> WRONG  ยกออก --> IDLE
//   เบิกแล้ววางคืนช่องเดิม --> RETURNED (กะพริบ 2 ครั้ง) "เปิดใช้แล้ววางคืน"
//   ปุ่ม: ยกเลิก find/store, ยืนยัน OK, รับทราบ WRONG/LOST
enum SlotState { ST_IDLE, ST_FIND, ST_STORE, ST_OK, ST_RETURNED, ST_WRONG, ST_LOST };
static const char* STATE_NAME[] = {"IDLE", "FIND", "STORE", "OK", "RETURNED", "WRONG", "LOST"};

static const uint8_t  SLOT_ID        = 1;
static const uint32_t TASK_TIMEOUT_MS = 60000;   // find/store ค้างเกินนี้ ยกเลิกเอง
static const uint32_t OK_SHOW_MS      = 2000;
static const uint32_t RETURNED_MS     = 800;
static const uint32_t WRONG_ALERT_MS  = 10000;   // หยิบผิดแล้วไม่คืนภายในนี้ -> แจ้งเตือน

static SlotState state      = ST_IDLE;
static uint32_t  stateSince = 0;
static bool      hasBox     = false;   // ระบบเชื่อว่ามีกล่องลงทะเบียนอยู่ในช่อง
static bool      boxOut     = false;   // กล่องถูกเบิกด้วย find แล้ว (ถ้าวางคืน = เปิดใช้แล้ววางคืน)
static bool      wrongPick  = false;   // WRONG เพราะหยิบออก (true) หรือวางผิด (false)
static bool      armed      = false;   // รอ sensor นิ่งตอนบูตก่อนเริ่มตัดสิน
static bool      simMode    = false;   // จำลองกล่องด้วยคำสั่ง put/take
static bool      simPresent = false;

static bool boxPresent() { return simMode ? simPresent : sonar.present; }

// รูปแบบเดียวกับ §5 ของเอกสาร  ขั้นที่ 5 จะส่งบรรทัดนี้ขึ้น MQTT แทนการพิมพ์
static void emitEvent(const char* ev, bool correct) {
    Serial.printf("EVT {\"slot\":%d,\"event\":\"%s\",\"correct\":%s}\n",
                  SLOT_ID, ev, correct ? "true" : "false");
}

static void setState(SlotState s) {
    state = s;
    stateSince = millis();
    allOff();
    switch (s) {
        case ST_IDLE:  Serial.printf("[สถานะ] ปกติ - ดับทุกดวง (ช่อง%s)\n", hasBox ? "มีกล่อง" : "ว่าง"); break;
        case ST_FIND:  ledBlue.blink(350);   buzzer.beep(120);
                       Serial.println("[สถานะ] FIND กล่องอยู่ช่องนี้ - ฟ้ากะพริบ  >> ยกกล่องออกได้เลย"); break;
        case ST_STORE: ledBlue.on();
                       Serial.println("[สถานะ] STORE วางกล่องช่องนี้ - ฟ้าค้าง (แทนเขียว)"); break;
        case ST_OK:
#if HAS_LED_GREEN
                       ledGreen.on();
#else
                       ledYellow.on();
#endif
                       buzzer.beep(80);
                       Serial.println("[สถานะ] OK ถูกต้อง - ไฟติด 2 วิ (กดปุ่มเพื่อยืนยันเร็วขึ้น)"); break;
        case ST_RETURNED:
#if HAS_LED_GREEN
                       ledGreen.blink(150);
#else
                       ledYellow.blink(150);
#endif
                       Serial.println("[สถานะ] เปิดใช้แล้ววางคืน - กะพริบ 2 ครั้ง"); break;
        case ST_WRONG: ledRed.blink(200);    buzzer.beep(900);
                       Serial.println(wrongPick
                           ? "[สถานะ] WRONG หยิบผิด! (ไม่ได้สั่ง find)  >> วางคืนภายใน 10 วิ หรือกดปุ่มรับทราบ"
                           : "[สถานะ] WRONG วางผิดช่อง! (ไม่ได้สั่ง store)  >> ยกออก หรือกดปุ่มรับทราบ"); break;
        case ST_LOST:  ledYellow.blink(600);
                       Serial.println("[สถานะ] LOST กล่องหายโดยไม่บันทึก - เหลืองกะพริบ  >> วางคืน หรือกดปุ่มรับทราบ"); break;
    }
}

static void onBoxRemoved() {
    switch (state) {
        case ST_FIND:
            hasBox = false; boxOut = true;
            emitEvent("removed", true);
            setState(ST_OK);
            break;
        case ST_WRONG:
            if (!wrongPick) {               // เอากล่องที่วางผิดออกแล้ว
                emitEvent("removed", true);
                setState(ST_IDLE);
            }
            break;
        case ST_LOST:
            break;
        default:                            // IDLE / STORE / OK / RETURNED: ยกออกโดยไม่ได้สั่ง
            if (!hasBox) break;             // ไม่มีกล่องลงทะเบียนอยู่แล้ว ไม่ต้องสนใจ
            hasBox = false;
            wrongPick = true;
            emitEvent("removed", false);
            setState(ST_WRONG);
            break;
    }
}

static void onBoxPlaced() {
    switch (state) {
        case ST_STORE:
            hasBox = true; boxOut = false;
            emitEvent("placed", true);
            setState(ST_OK);
            break;
        case ST_WRONG:
        case ST_LOST:
            if (state == ST_LOST || wrongPick) {   // เอากล่องที่หยิบผิด/หาย มาคืนแล้ว
                hasBox = true;
                emitEvent("placed", true);
                setState(ST_IDLE);
            }
            break;
        case ST_FIND:
            break;
        default:                                    // IDLE / OK / RETURNED
            if (hasBox) break;
            if (boxOut) {                           // เบิกไปแล้วเอามาคืนที่เดิม
                hasBox = true; boxOut = false;
                emitEvent("returned", true);
                setState(ST_RETURNED);
            } else {                                // ไม่มีใครสั่งให้วางช่องนี้
                wrongPick = false;
                emitEvent("placed", false);
                setState(ST_WRONG);
            }
            break;
    }
}

static void onButton() {
    switch (state) {
        case ST_FIND:  Serial.println("> ปุ่ม: ยกเลิก find");  setState(ST_IDLE); break;
        case ST_STORE: Serial.println("> ปุ่ม: ยกเลิก store"); setState(ST_IDLE); break;
        case ST_OK:    Serial.println("> ปุ่ม: ยืนยัน");       setState(ST_IDLE); break;
        case ST_WRONG:
        case ST_LOST:
            hasBox = boxPresent(); boxOut = false;
            emitEvent("ack", true);
            Serial.println("> ปุ่ม: รับทราบ ปรับข้อมูลตามของจริงในช่องแล้ว");
            setState(ST_IDLE);
            break;
        default:
            Serial.printf("> สถานะ %s  ช่อง%s%s\n", STATE_NAME[state],
                          hasBox ? "มีกล่อง" : "ว่าง", boxOut ? " (กล่องถูกเบิกออกไปใช้)" : "");
            break;
    }
}

static void slotTick() {
    uint32_t t = millis() - stateSince;
    switch (state) {
        case ST_FIND:
        case ST_STORE:
            if (t >= TASK_TIMEOUT_MS) { Serial.println("> หมดเวลา 60 วิ ยกเลิกคำสั่ง"); setState(ST_IDLE); }
            break;
        case ST_OK:       if (t >= OK_SHOW_MS)  setState(ST_IDLE); break;
        case ST_RETURNED: if (t >= RETURNED_MS) setState(ST_IDLE); break;
        case ST_WRONG:
            if (wrongPick && t >= WRONG_ALERT_MS) {
                Serial.println("[แจ้งเตือน] หยิบผิดแล้วไม่วางคืนภายใน 10 วิ -> แจ้งหัวหน้าคลัง");
                emitEvent("alert_lost", false);
                setState(ST_LOST);
            }
            break;
        default: break;
    }
}

static void cmdFind() {
    if (!hasBox) { Serial.println("> find ไม่ได้: ช่องนี้ไม่มีกล่องลงทะเบียน"); return; }
    setState(ST_FIND);
}
static void cmdStore() {
    if (hasBox) { Serial.println("> store ไม่ได้: ช่องนี้มีกล่องอยู่แล้ว"); return; }
    setState(ST_STORE);
}

// ================================================================ self tests
static void ledSelfTest() {
    Serial.println("\n--- ทดสอบ LED ไล่ทีละดวง ---");
    allOff();
    for (uint8_t i = 0; i < LED_COUNT; i++) {
        Serial.printf("  เปิด: %s (GPIO %d)\n", allLeds[i]->name, allLeds[i]->pin);
        allLeds[i]->on();  delay(800);
        allLeds[i]->off(); delay(150);
    }
    for (uint8_t k = 0; k < 3; k++) {
        for (uint8_t i = 0; i < LED_COUNT; i++) allLeds[i]->write(true);
        delay(250);
        for (uint8_t i = 0; i < LED_COUNT; i++) allLeds[i]->write(false);
        delay(250);
    }
}

static void buzzerSelfTest() {
    Serial.println("--- ทดสอบ buzzer: บี๊บสั้น 2 ครั้ง ---");
    for (uint8_t k = 0; k < 2; k++) {
        buzzer.write(true);  delay(120);
        buzzer.write(false); delay(200);
    }
    Serial.println("  ถ้าไม่ได้ยิน: พิมพ์ tone (buzzer แบบ passive)");
    Serial.println("  ถ้าดังค้างไม่หยุด: พิมพ์ inv (buzzer แบบ active-low)");
}

static void printMenu() {
    Serial.println(
        "\n================ คำสั่ง (พิมพ์แล้วกด Enter) ================\n"
        " LED     1/2/3 เปิด-ปิด แดง/เหลือง/ฟ้า   b1/b2/b3 กะพริบ   0 ดับหมด\n"
        " เสียง   beep สั้น   long ยาว   tone 2kHz (passive)   inv สลับขั้ว\n"
        " ปุ่ม    btn ดูสถานะปุ่มตอนนี้ (หรือกดปุ่มจริงดูได้เลย)\n"
        " ระยะ    dist อ่านครั้งเดียว   live เปิด/ปิดพิมพ์ระยะสด   th 10 ตั้งระยะมีกล่อง(cm)\n"
        " ลอจิก   find หากล่อง   store เก็บกล่อง   cancel ยกเลิก   ack = กดปุ่ม   s สถานะ\n"
        " จำลอง   sim เปิด/ปิดโหมดจำลอง  put วางกล่อง  take ยกกล่อง (ใช้แทน ultrasonic)\n"
        " อื่นๆ    t ทดสอบใหม่ทั้งหมด   ? เมนู\n"
        "============================================================");
}

// ===================================================================== setup
void setup() {
    Serial.begin(115200);
    delay(300);
    Serial.printf("\n[Proto] Smart Box Finder - ขั้นที่ 4 ลอจิก (fw %s)\n",
                  FIRMWARE_VERSION);

    for (uint8_t i = 0; i < LED_COUNT; i++) allLeds[i]->begin();
    buzzer.begin();
    button.begin();
    sonar.begin();

    Serial.printf("[Proto] buzzer GPIO %d (%s)   ปุ่ม GPIO %d ว่าง=%s -> กด=%s\n",
                  PIN_BUZZER, buzzer.activeLow ? "active-low" : "active-high",
                  PIN_BUTTON,
                  button.pressedLevel == LOW ? "HIGH" : "LOW",
                  button.pressedLevel == LOW ? "LOW"  : "HIGH");

    ledSelfTest();
    buzzerSelfTest();
    printMenu();
    Serial.printf("[Proto] ultrasonic TRIG %d / ECHO %d  มีกล่องเมื่อ < %.0f cm  (พิมพ์ live ดูระยะสด)\n",
                  PIN_US_TRIG, PIN_US_ECHO, sonar.thresholdCm);
    Serial.println(">> รอ sensor นิ่ง 2 วิ แล้วจะเริ่มทำงาน  (ยังไม่ต่อ ECHO? พิมพ์ sim)");
}

// ====================================================================== loop
static void handleCommand(String cmd) {
    cmd.trim();
    cmd.toLowerCase();
    if (cmd.length() == 0) return;

    if      (cmd == "1")     { ledRed.toggle();    Serial.println("> สลับ LED แดง");    }
    else if (cmd == "2")     { ledYellow.toggle(); Serial.println("> สลับ LED เหลือง"); }
    else if (cmd == "3")     { ledBlue.toggle();   Serial.println("> สลับ LED ฟ้า");    }
    else if (cmd == "b1")    { ledRed.blink();     Serial.println("> แดงกะพริบ");       }
    else if (cmd == "b2")    { ledYellow.blink();  Serial.println("> เหลืองกะพริบ");    }
    else if (cmd == "b3")    { ledBlue.blink();    Serial.println("> ฟ้ากะพริบ");       }
    else if (cmd == "0")     { allOff(); buzzer.stop(); Serial.println("> ดับทุกดวง + เงียบ"); }
    else if (cmd == "beep")  { buzzer.beep(150);   Serial.println("> บี๊บสั้น");         }
    else if (cmd == "long")  { buzzer.beep(900);   Serial.println("> บี๊บยาว");          }
    else if (cmd == "tone")  { buzzer.tone2k(500); Serial.println("> tone 2 kHz 0.5 วิ (สำหรับ passive buzzer)"); }
    else if (cmd == "inv")   {
        buzzer.activeLow = !buzzer.activeLow;
        buzzer.stop();
        Serial.printf("> สลับขั้ว buzzer เป็น %s  (ถ้าแก้ปัญหาได้ ตั้ง BUZZER_ACTIVE_LOW %d ใน pins.h)\n",
                      buzzer.activeLow ? "active-low" : "active-high", buzzer.activeLow ? 1 : 0);
    }
    else if (cmd == "btn")   { Serial.printf("> ปุ่มตอนนี้: %s (อ่านขาได้ %s) กดไปแล้ว %lu ครั้ง\n",
                                             button.rawPressed() ? "กดอยู่" : "ไม่ได้กด",
                                             digitalRead(PIN_BUTTON) ? "HIGH" : "LOW",
                                             (unsigned long)button.count); }
    else if (cmd == "dist")  {
        if (sonar.cm >= 999) Serial.println("> ระยะ: ไม่มีเสียงสะท้อน (ไกลเกิน หรือสาย ECHO/VCC ไม่ได้ต่อ)");
        else Serial.printf("> ระยะ: %.1f cm  -> %s\n", sonar.cm, sonar.present ? "มีกล่อง" : "ช่องว่าง");
    }
    else if (cmd == "live")  { sonarLive = !sonarLive; Serial.printf("> พิมพ์ระยะสด: %s\n", sonarLive ? "เปิด" : "ปิด"); }
    else if (cmd.startsWith("th ")) {
        float v = cmd.substring(3).toFloat();
        if (v >= 2 && v <= 200) { sonar.thresholdCm = v; Serial.printf("> ตั้งระยะมีกล่อง < %.1f cm\n", v); }
        else Serial.println("> ใส่ค่า 2-200 cm เช่น th 12");
    }
    else if (cmd == "t")     { ledSelfTest(); buzzerSelfTest(); }
    else if (cmd == "find")  { cmdFind();  }
    else if (cmd == "store") { cmdStore(); }
    else if (cmd == "cancel"){ Serial.println("> ยกเลิก"); setState(ST_IDLE); }
    else if (cmd == "ack")   { onButton(); }
    else if (cmd == "s")     {
        Serial.printf("> สถานะ %s  ช่อง%s%s  sensor:%s%s\n", STATE_NAME[state],
                      hasBox ? "มีกล่อง" : "ว่าง", boxOut ? " (เบิกออกไปใช้)" : "",
                      boxPresent() ? "เห็นกล่อง" : "ว่าง", simMode ? " [จำลอง]" : "");
    }
    else if (cmd == "sim")   {
        simMode = !simMode;
        simPresent = simMode ? hasBox : simPresent;
        Serial.printf("> โหมดจำลอง: %s%s\n", simMode ? "เปิด" : "ปิด",
                      simMode ? "  (put = วางกล่อง, take = ยกกล่อง)" : "  กลับไปใช้ ultrasonic");
        if (!simMode) { hasBox = sonar.present; boxOut = false; setState(ST_IDLE); }
    }
    else if (cmd == "put" || cmd == "take") {
        if (!simMode) { Serial.println("> ต้องเปิดโหมดจำลองก่อน: พิมพ์ sim"); return; }
        bool want = (cmd == "put");
        if (want == simPresent) { Serial.println(want ? "> มีกล่องอยู่แล้ว" : "> ช่องว่างอยู่แล้ว"); return; }
        simPresent = want;
        Serial.println(want ? "[กล่อง] (จำลอง) วางเข้าช่อง" : "[กล่อง] (จำลอง) ถูกยกออก");
        if (armed) { want ? onBoxPlaced() : onBoxRemoved(); }
    }
    else if (cmd == "?")     { printMenu();        }
    else Serial.printf("> ไม่รู้จักคำสั่ง: \"%s\"  (พิมพ์ ? ดูเมนู)\n", cmd.c_str());
}

void loop() {
    // 1) คำสั่งจาก Serial (ไม่บล็อก)
    static String line;
    while (Serial.available()) {
        char c = (char)Serial.read();
        if (c == '\n' || c == '\r') {
            if (line.length()) { handleCommand(line); line = ""; }
        } else if (line.length() < 32) {
            line += c;
        }
    }

    // 2) ปุ่มกด = ยืนยัน / ยกเลิก / รับทราบ
    switch (button.update()) {
        case BTN_PRESS:
            buzzer.beep(60);
            if (armed) onButton();
            break;
        default: break;
    }

    // 3) ultrasonic: ตรวจกล่องเข้า/ออก
    switch (sonar.update()) {
        case BOX_PLACED:
            if (simMode) break;
            Serial.printf("[กล่อง] วางเข้าช่อง (%.1f cm)\n", sonar.cm);
            if (armed) onBoxPlaced();
            break;
        case BOX_REMOVED:
            if (simMode) break;
            if (sonar.cm >= 999) Serial.println("[กล่อง] ถูกยกออก (ไม่มีเสียงสะท้อน)");
            else Serial.printf("[กล่อง] ถูกยกออก (%.1f cm)\n", sonar.cm);
            if (armed) onBoxRemoved();
            break;
        default: break;
    }
    static uint32_t lastLive = 0, lastWarn = 0;
    if (sonarLive && millis() - lastLive >= 200) {
        lastLive = millis();
        if (sonar.cm >= 999) Serial.println("  ระยะ: --- (ไม่มีเสียงสะท้อน)");
        else Serial.printf("  ระยะ: %6.1f cm  %s\n", sonar.cm, sonar.present ? "[มีกล่อง]" : "");
    }
    if (!simMode && sonar.noEchoCount >= 30 && millis() - lastWarn >= 30000) {   // ~2 วิ ไม่มีเสียงสะท้อนเลย
        lastWarn = millis();
        Serial.println("[เตือน] ultrasonic ไม่มีเสียงสะท้อน - เช็กสาย VCC(5V)/GND/TRIG 25/ECHO 33");
    }

    // 4) เริ่มทำงานเมื่อ sensor นิ่งแล้ว: ถือว่าของที่อยู่ในช่องตอนบูตคือกล่องที่ลงทะเบียนไว้
    if (!armed && millis() >= 2000) {
        armed = true;
        hasBox = boxPresent();
        Serial.printf(">> พร้อมทำงาน  ช่อง %d %s  (พิมพ์ find หรือ store)\n",
                      SLOT_ID, hasBox ? "มีกล่อง" : "ว่าง");
        setState(ST_IDLE);
    }
    if (armed) slotTick();

    // 5) ขับไฟกะพริบ + ปิดเสียงเมื่อครบเวลา
    for (uint8_t i = 0; i < LED_COUNT; i++) allLeds[i]->update();
    buzzer.update();

    delay(5);
}
