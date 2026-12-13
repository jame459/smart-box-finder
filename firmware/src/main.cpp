// ============================================================================
//  Smart Box Finder — ຕົ້ນແບບ 1 ຊ່ອງ
//  ຂັ້ນທີ 4: ລອຈິກຄົບວົງຈອນ find / store / ຕັດສິນຖືກ-ຜິດເທິງບອດເອງ
//
//  ທຸກຢ່າງບໍ່ໃຊ້ delay() ຍາວໃນ loop() ໃຊ້ millis() ຕາມແພັດເທີນໂມດູນ 4
//  ເພາະໂຄດຊຸດນີ້ຈະຖືກເອົາໄປຕໍ່ກັບ MQTT ພາຍຫຼັງ (ບລັອກ loop = ຫຼຸດ offline)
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

static Led ledRed    {PIN_LED_RED,     "ແດງ"};
static Led ledYellow {PIN_LED_YELLOW,  "ເຫຼືອງ"};
static Led ledBlue   {PIN_LED_BLUE,    "ຟ້າ"};
static Led ledBoard  {PIN_LED_ONBOARD, "ເທິງບອດ"};
#if HAS_LED_GREEN
static Led ledGreen  {PIN_LED_GREEN,   "ຂຽວ"};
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
// beep(ms) ສັ່ງແລ້ວກັບຄືນທັນທີ update() ເປັນຕົວປິດສຽງເມື່ອຄົບເວລາ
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

    // ສຳລັບ buzzer ແບບ passive (ຕ້ອງປ້ອນຄວາມຖີ່ຈຶ່ງຈະດັງ)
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
// debounce 50 ms  ກວດຕອນບູດວ່າປຸ່ມທີ່ບໍ່ໄດ້ກົດອ່ານໄດ້ລະດັບໃດ ແລ້ວຖືວ່າລະດັບກົງກັນຂ້າມ
// ຄື "ກົດ" ຈຶ່ງໃຊ້ໄດ້ທັງປຸ່ມ 2 ຂາ (ລົງ GND) ແລະ ໂມດູນປຸ່ມ 3 ຂາ (VCC/GND/OUT)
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
// ຍິງເທື່ອລະຄັ້ງຫ່າງກັນ >= 70 ms (ກັນສຽງສະທ້ອນຮອບກ່ອນ) ເກັບ 3 ຄ່າລ່າສຸດແລ້ວໃຊ້ຄ່າກາງ
// pulseIn timeout 25 ms (~4 m) ຈຶ່ງບລັອກ loop ສັ້ນຫຼາຍ ບໍ່ກະທົບ MQTT ພາຍຫຼັງ
// ມີກ່ອງ/ບໍ່ມີກ່ອງ ໃຊ້ hysteresis + ຕ້ອງນິ່ງ 300 ms ກັນໄຟກະພິບສະຫຼັບໄປມາ
enum BoxEvent { BOX_NONE, BOX_PLACED, BOX_REMOVED };

struct Sonar {
    uint8_t  trig, echo;
    float    buf[3]      = {999, 999, 999};
    uint8_t  idx         = 0;
    float    cm          = 999;     // ຄ່າກາງລ່າສຸດ (999 = ບໍ່ມີສຽງສະທ້ອນ / ໄກເກີນ)
    uint32_t lastPingMs  = 0;
    uint16_t noEchoCount = 0;
    float    thresholdCm = 10;      // ໃກ້ກວ່ານີ້ = ມີກ່ອງ
    bool     present     = false;   // ສະຖານະທີ່ຢືນຢັນແລ້ວ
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

        // hysteresis 3 cm: ເຂົ້າ < th, ອອກ > th+3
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
static bool  sonarLive = false;     // ຄຳສັ່ງ live: ພິມລະຍະທຸກ 200 ms

// ============================================================= ສະຖານະຂອງຊ່ອງ
// ສີຕາມ §3.3 ຂອງເອກະສານ  ຍັງບໍ່ມີ LED ຂຽວ ຈຶ່ງໃຊ້ "ຟ້າຄ້າງ" ແທນຂຽວ (store)
// ແລະ "ເຫຼືອງຄ້າງ" ແທນຂຽວ (ຖືກຕ້ອງ)
//
//  ຕັດສິນຖືກ/ຜິດເທິງບອດເອງທັນທີ ບໍ່ຕ້ອງລໍຄລາວ (§5 ຂອງເອກະສານທີມ)
//   IDLE  --find-->  FIND  --ຍົກກ່ອງ-->  OK (2 ວິ) --> IDLE     [ເບີກຖືກ]
//   IDLE  --store--> STORE --ວາງກ່ອງ--> OK (2 ວິ) --> IDLE     [ເກັບຖືກ]
//   ຍົກກ່ອງອອກເອງໂດຍບໍ່ໄດ້ສັ່ງ find  --> WRONG (ແດງ+ບີບຍາວ)
//        ວາງຄືນພາຍໃນ 10 ວິ --> IDLE   /  ບໍ່ຄືນ --> LOST (ເຫຼືອງກະພິບ) + ແຈ້ງເຕືອນ
//   ວາງກ່ອງໃນຊ່ອງທີ່ບໍ່ໄດ້ສັ່ງ store --> WRONG  ຍົກອອກ --> IDLE
//   ເບີກແລ້ວວາງຄືນຊ່ອງເດີມ --> RETURNED (ກະພິບ 2 ຄັ້ງ) "ເປີດໃຊ້ແລ້ວວາງຄືນ"
//   ປຸ່ມ: ຍົກເລີກ find/store, ຢືນຢັນ OK, ຮັບຊາບ WRONG/LOST
enum SlotState { ST_IDLE, ST_FIND, ST_STORE, ST_OK, ST_RETURNED, ST_WRONG, ST_LOST };
static const char* STATE_NAME[] = {"IDLE", "FIND", "STORE", "OK", "RETURNED", "WRONG", "LOST"};

static const uint8_t  SLOT_ID        = 1;
static const uint32_t TASK_TIMEOUT_MS = 60000;   // find/store ຄ້າງເກີນນີ້ ຍົກເລີກເອງ
static const uint32_t OK_SHOW_MS      = 2000;
static const uint32_t RETURNED_MS     = 800;
static const uint32_t WRONG_ALERT_MS  = 10000;   // ຫຍິບຜິດແລ້ວບໍ່ຄືນພາຍໃນນີ້ -> ແຈ້ງເຕືອນ

static SlotState state      = ST_IDLE;
static uint32_t  stateSince = 0;
static bool      hasBox     = false;   // ລະບົບເຊື່ອວ່າມີກ່ອງທີ່ລົງທະບຽນຢູ່ໃນຊ່ອງ
static bool      boxOut     = false;   // ກ່ອງຖືກເບີກດ້ວຍ find ແລ້ວ (ຖ້າວາງຄືນ = ເປີດໃຊ້ແລ້ວວາງຄືນ)
static bool      wrongPick  = false;   // WRONG ເພາະຫຍິບອອກ (true) ຫຼື ວາງຜິດ (false)
static bool      armed      = false;   // ລໍ sensor ນິ່ງຕອນບູດກ່ອນເລີ່ມຕັດສິນ
static bool      simMode    = false;   // ຈຳລອງກ່ອງດ້ວຍຄຳສັ່ງ put/take
static bool      simPresent = false;

static bool boxPresent() { return simMode ? simPresent : sonar.present; }

// ຮູບແບບດຽວກັບ §5 ຂອງເອກະສານ  ຂັ້ນທີ 5 ຈະສົ່ງແຖວນີ້ຂຶ້ນ MQTT ແທນການພິມ
static void emitEvent(const char* ev, bool correct) {
    Serial.printf("EVT {\"slot\":%d,\"event\":\"%s\",\"correct\":%s}\n",
                  SLOT_ID, ev, correct ? "true" : "false");
}

// ສະຖານະແບບເຄື່ອງອ່ານໄດ້ ໃຫ້ໜ້າເວັບ (Web Serial) ຮູ້ວ່າໄຟເທິງບອດເປັນແນວໃດ
static void emitState() {
    Serial.printf("STATE {\"slot\":%d,\"state\":\"%s\",\"hasBox\":%s,\"boxOut\":%s,\"wrongPick\":%s,\"present\":%s}\n",
                  SLOT_ID, STATE_NAME[state],
                  hasBox ? "true" : "false", boxOut ? "true" : "false",
                  wrongPick ? "true" : "false", boxPresent() ? "true" : "false");
}

static void setState(SlotState s) {
    state = s;
    stateSince = millis();
    allOff();
    emitState();
    switch (s) {
        case ST_IDLE:  Serial.printf("[ສະຖານະ] ປົກກະຕິ - ດັບທຸກດວງ (ຊ່ອງ%s)\n", hasBox ? "ມີກ່ອງ" : "ວ່າງ"); break;
        case ST_FIND:  ledBlue.blink(350);   buzzer.beep(120);
                       Serial.println("[ສະຖານະ] FIND ກ່ອງຢູ່ຊ່ອງນີ້ - ຟ້າກະພິບ  >> ຍົກກ່ອງອອກໄດ້ເລີຍ"); break;
        case ST_STORE: ledBlue.on();
                       Serial.println("[ສະຖານະ] STORE ວາງກ່ອງຊ່ອງນີ້ - ຟ້າຄ້າງ (ແທນຂຽວ)"); break;
        case ST_OK:
#if HAS_LED_GREEN
                       ledGreen.on();
#else
                       ledYellow.on();
#endif
                       buzzer.beep(80);
                       Serial.println("[ສະຖານະ] OK ຖືກຕ້ອງ - ໄຟຕິດ 2 ວິ (ກົດປຸ່ມເພື່ອຢືນຢັນໄວຂຶ້ນ)"); break;
        case ST_RETURNED:
#if HAS_LED_GREEN
                       ledGreen.blink(150);
#else
                       ledYellow.blink(150);
#endif
                       Serial.println("[ສະຖານະ] ເປີດໃຊ້ແລ້ວວາງຄືນ - ກະພິບ 2 ຄັ້ງ"); break;
        case ST_WRONG: ledRed.blink(200);    buzzer.beep(900);
                       Serial.println(wrongPick
                           ? "[ສະຖານະ] WRONG ຫຍິບຜິດ! (ບໍ່ໄດ້ສັ່ງ find)  >> ວາງຄືນພາຍໃນ 10 ວິ ຫຼື ກົດປຸ່ມຮັບຊາບ"
                           : "[ສະຖານະ] WRONG ວາງຜິດຊ່ອງ! (ບໍ່ໄດ້ສັ່ງ store)  >> ຍົກອອກ ຫຼື ກົດປຸ່ມຮັບຊາບ"); break;
        case ST_LOST:  ledYellow.blink(600);
                       Serial.println("[ສະຖານະ] LOST ກ່ອງຫາຍໂດຍບໍ່ໄດ້ບັນທຶກ - ເຫຼືອງກະພິບ  >> ວາງຄືນ ຫຼື ກົດປຸ່ມຮັບຊາບ"); break;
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
            if (!wrongPick) {               // ເອົາກ່ອງທີ່ວາງຜິດອອກແລ້ວ
                emitEvent("removed", true);
                setState(ST_IDLE);
            }
            break;
        case ST_LOST:
            break;
        default:                            // IDLE / STORE / OK / RETURNED: ຍົກອອກໂດຍບໍ່ໄດ້ສັ່ງ
            if (!hasBox) break;             // ບໍ່ມີກ່ອງລົງທະບຽນຢູ່ແລ້ວ ບໍ່ຕ້ອງສົນໃຈ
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
            if (state == ST_LOST || wrongPick) {   // ເອົາກ່ອງທີ່ຫຍິບຜິດ/ຫາຍ ມາຄືນແລ້ວ
                hasBox = true;
                emitEvent("placed", true);
                setState(ST_IDLE);
            }
            break;
        case ST_FIND:
            break;
        default:                                    // IDLE / OK / RETURNED
            if (hasBox) break;
            if (boxOut) {                           // ເບີກໄປແລ້ວເອົາມາຄືນບ່ອນເດີມ
                hasBox = true; boxOut = false;
                emitEvent("returned", true);
                setState(ST_RETURNED);
            } else {                                // ບໍ່ມີໃຜສັ່ງໃຫ້ວາງຊ່ອງນີ້
                wrongPick = false;
                emitEvent("placed", false);
                setState(ST_WRONG);
            }
            break;
    }
}

static void onButton() {
    switch (state) {
        case ST_FIND:  Serial.println("> ປຸ່ມ: ຍົກເລີກ find");  setState(ST_IDLE); break;
        case ST_STORE: Serial.println("> ປຸ່ມ: ຍົກເລີກ store"); setState(ST_IDLE); break;
        case ST_OK:    Serial.println("> ປຸ່ມ: ຢືນຢັນ");       setState(ST_IDLE); break;
        case ST_WRONG:
        case ST_LOST:
            hasBox = boxPresent(); boxOut = false;
            emitEvent("ack", true);
            Serial.println("> ປຸ່ມ: ຮັບຊາບ ປັບຂໍ້ມູນຕາມຂອງຈິງໃນຊ່ອງແລ້ວ");
            setState(ST_IDLE);
            break;
        default:
            Serial.printf("> ສະຖານະ %s  ຊ່ອງ%s%s\n", STATE_NAME[state],
                          hasBox ? "ມີກ່ອງ" : "ວ່າງ", boxOut ? " (ກ່ອງຖືກເບີກອອກໄປໃຊ້)" : "");
            break;
    }
}

static void slotTick() {
    uint32_t t = millis() - stateSince;
    switch (state) {
        case ST_FIND:
        case ST_STORE:
            if (t >= TASK_TIMEOUT_MS) { Serial.println("> ໝົດເວລາ 60 ວິ ຍົກເລີກຄຳສັ່ງ"); setState(ST_IDLE); }
            break;
        case ST_OK:       if (t >= OK_SHOW_MS)  setState(ST_IDLE); break;
        case ST_RETURNED: if (t >= RETURNED_MS) setState(ST_IDLE); break;
        case ST_WRONG:
            if (wrongPick && t >= WRONG_ALERT_MS) {
                Serial.println("[ແຈ້ງເຕືອນ] ຫຍິບຜິດແລ້ວບໍ່ວາງຄືນພາຍໃນ 10 ວິ -> ແຈ້ງຫົວໜ້າສາງ");
                emitEvent("alert_lost", false);
                setState(ST_LOST);
            }
            break;
        default: break;
    }
}

static void cmdFind() {
    if (!hasBox) { Serial.println("> find ບໍ່ໄດ້: ຊ່ອງນີ້ບໍ່ມີກ່ອງລົງທະບຽນ"); return; }
    setState(ST_FIND);
}
static void cmdStore() {
    if (hasBox) { Serial.println("> store ບໍ່ໄດ້: ຊ່ອງນີ້ມີກ່ອງຢູ່ແລ້ວ"); return; }
    setState(ST_STORE);
}

// ================================================================ self tests
static void ledSelfTest() {
    Serial.println("\n--- ທົດສອບ LED ໄລ່ເທື່ອລະດວງ ---");
    allOff();
    for (uint8_t i = 0; i < LED_COUNT; i++) {
        Serial.printf("  ເປີດ: %s (GPIO %d)\n", allLeds[i]->name, allLeds[i]->pin);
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
    Serial.println("--- ທົດສອບ buzzer: ບີບສັ້ນ 2 ຄັ້ງ ---");
    for (uint8_t k = 0; k < 2; k++) {
        buzzer.write(true);  delay(120);
        buzzer.write(false); delay(200);
    }
    Serial.println("  ຖ້າບໍ່ໄດ້ຍິນ: ພິມ tone (buzzer ແບບ passive)");
    Serial.println("  ຖ້າດັງຄ້າງບໍ່ຢຸດ: ພິມ inv (buzzer ແບບ active-low)");
}

static void printMenu() {
    Serial.println(
        "\n================ ຄຳສັ່ງ (ພິມແລ້ວກົດ Enter) ================\n"
        " LED     1/2/3 ເປີດ-ປິດ ແດງ/ເຫຼືອງ/ຟ້າ   b1/b2/b3 ກະພິບ   0 ດັບໝົດ\n"
        " ສຽງ     beep ສັ້ນ   long ຍາວ   tone 2kHz (passive)   inv ສະຫຼັບຂົ້ວ\n"
        " ປຸ່ມ     btn ເບິ່ງສະຖານະປຸ່ມຕອນນີ້ (ຫຼື ກົດປຸ່ມແທ້ເບິ່ງໄດ້ເລີຍ)\n"
        " ລະຍະ    dist ອ່ານຄັ້ງດຽວ   live ເປີດ/ປິດພິມລະຍະສົດ   th 10 ຕັ້ງລະຍະມີກ່ອງ(cm)\n"
        " ລອຈິກ   find ຊອກກ່ອງ   store ເກັບກ່ອງ   cancel ຍົກເລີກ   ack = ກົດປຸ່ມ   s ສະຖານະ\n"
        " ຈຳລອງ   sim ເປີດ/ປິດໂໝດຈຳລອງ  put ວາງກ່ອງ  take ຍົກກ່ອງ (ໃຊ້ແທນ ultrasonic)\n"
        " ອື່ນໆ     t ທົດສອບໃໝ່ທັງໝົດ   ? ເມນູ\n"
        "============================================================");
}

// ===================================================================== setup
void setup() {
    Serial.begin(115200);
    delay(300);
    Serial.printf("\n[Proto] Smart Box Finder - ຂັ້ນທີ 4 ລອຈິກ (fw %s)\n",
                  FIRMWARE_VERSION);

    for (uint8_t i = 0; i < LED_COUNT; i++) allLeds[i]->begin();
    buzzer.begin();
    button.begin();
    sonar.begin();

    Serial.printf("[Proto] buzzer GPIO %d (%s)   ປຸ່ມ GPIO %d ວ່າງ=%s -> ກົດ=%s\n",
                  PIN_BUZZER, buzzer.activeLow ? "active-low" : "active-high",
                  PIN_BUTTON,
                  button.pressedLevel == LOW ? "HIGH" : "LOW",
                  button.pressedLevel == LOW ? "LOW"  : "HIGH");

    ledSelfTest();
    buzzerSelfTest();
    printMenu();
    Serial.printf("[Proto] ultrasonic TRIG %d / ECHO %d  ມີກ່ອງເມື່ອ < %.0f cm  (ພິມ live ເບິ່ງລະຍະສົດ)\n",
                  PIN_US_TRIG, PIN_US_ECHO, sonar.thresholdCm);
    Serial.println(">> ລໍ sensor ນິ່ງ 2 ວິ ແລ້ວຈະເລີ່ມເຮັດວຽກ  (ຍັງບໍ່ຕໍ່ ECHO? ພິມ sim)");
}

// ====================================================================== loop
static void handleCommand(String cmd) {
    cmd.trim();
    cmd.toLowerCase();
    if (cmd.length() == 0) return;

    if      (cmd == "1")     { ledRed.toggle();    Serial.println("> ສະຫຼັບ LED ແດງ");    }
    else if (cmd == "2")     { ledYellow.toggle(); Serial.println("> ສະຫຼັບ LED ເຫຼືອງ"); }
    else if (cmd == "3")     { ledBlue.toggle();   Serial.println("> ສະຫຼັບ LED ຟ້າ");    }
    else if (cmd == "b1")    { ledRed.blink();     Serial.println("> ແດງກະພິບ");       }
    else if (cmd == "b2")    { ledYellow.blink();  Serial.println("> ເຫຼືອງກະພິບ");    }
    else if (cmd == "b3")    { ledBlue.blink();    Serial.println("> ຟ້າກະພິບ");       }
    else if (cmd == "0")     { allOff(); buzzer.stop(); Serial.println("> ດັບທຸກດວງ + ງຽບ"); }
    else if (cmd == "beep")  { buzzer.beep(150);   Serial.println("> ບີບສັ້ນ");         }
    else if (cmd == "long")  { buzzer.beep(900);   Serial.println("> ບີບຍາວ");          }
    else if (cmd == "tone")  { buzzer.tone2k(500); Serial.println("> tone 2 kHz 0.5 ວິ (ສຳລັບ passive buzzer)"); }
    else if (cmd == "inv")   {
        buzzer.activeLow = !buzzer.activeLow;
        buzzer.stop();
        Serial.printf("> ສະຫຼັບຂົ້ວ buzzer ເປັນ %s  (ຖ້າແກ້ບັນຫາໄດ້ ຕັ້ງ BUZZER_ACTIVE_LOW %d ໃນ pins.h)\n",
                      buzzer.activeLow ? "active-low" : "active-high", buzzer.activeLow ? 1 : 0);
    }
    else if (cmd == "btn")   { Serial.printf("> ປຸ່ມຕອນນີ້: %s (ອ່ານຂາໄດ້ %s) ກົດໄປແລ້ວ %lu ຄັ້ງ\n",
                                             button.rawPressed() ? "ກົດຢູ່" : "ບໍ່ໄດ້ກົດ",
                                             digitalRead(PIN_BUTTON) ? "HIGH" : "LOW",
                                             (unsigned long)button.count); }
    else if (cmd == "dist")  {
        if (sonar.cm >= 999) Serial.println("> ລະຍະ: ບໍ່ມີສຽງສະທ້ອນ (ໄກເກີນ ຫຼື ສາຍ ECHO/VCC ບໍ່ໄດ້ຕໍ່)");
        else Serial.printf("> ລະຍະ: %.1f cm  -> %s\n", sonar.cm, sonar.present ? "ມີກ່ອງ" : "ຊ່ອງວ່າງ");
    }
    else if (cmd == "live")  { sonarLive = !sonarLive; Serial.printf("> ພິມລະຍະສົດ: %s\n", sonarLive ? "ເປີດ" : "ປິດ"); }
    else if (cmd.startsWith("th ")) {
        float v = cmd.substring(3).toFloat();
        if (v >= 2 && v <= 200) { sonar.thresholdCm = v; Serial.printf("> ຕັ້ງລະຍະມີກ່ອງ < %.1f cm\n", v); }
        else Serial.println("> ໃສ່ຄ່າ 2-200 cm ເຊັ່ນ th 12");
    }
    else if (cmd == "t")     { ledSelfTest(); buzzerSelfTest(); }
    else if (cmd == "find")  { cmdFind();  }
    else if (cmd == "store") { cmdStore(); }
    else if (cmd == "cancel"){ Serial.println("> ຍົກເລີກ"); setState(ST_IDLE); }
    else if (cmd == "ack")   { onButton(); }
    else if (cmd == "s")     {
        Serial.printf("> ສະຖານະ %s  ຊ່ອງ%s%s  sensor:%s%s\n", STATE_NAME[state],
                      hasBox ? "ມີກ່ອງ" : "ວ່າງ", boxOut ? " (ເບີກອອກໄປໃຊ້)" : "",
                      boxPresent() ? "ເຫັນກ່ອງ" : "ວ່າງ", simMode ? " [ຈຳລອງ]" : "");
        emitState();
    }
    else if (cmd == "sim")   {
        simMode = !simMode;
        simPresent = simMode ? hasBox : simPresent;
        Serial.printf("> ໂໝດຈຳລອງ: %s%s\n", simMode ? "ເປີດ" : "ປິດ",
                      simMode ? "  (put = ວາງກ່ອງ, take = ຍົກກ່ອງ)" : "  ກັບໄປໃຊ້ ultrasonic");
        if (!simMode) { hasBox = sonar.present; boxOut = false; setState(ST_IDLE); }
    }
    else if (cmd == "put" || cmd == "take") {
        if (!simMode) { Serial.println("> ຕ້ອງເປີດໂໝດຈຳລອງກ່ອນ: ພິມ sim"); return; }
        bool want = (cmd == "put");
        if (want == simPresent) { Serial.println(want ? "> ມີກ່ອງຢູ່ແລ້ວ" : "> ຊ່ອງວ່າງຢູ່ແລ້ວ"); return; }
        simPresent = want;
        Serial.println(want ? "[ກ່ອງ] (ຈຳລອງ) ວາງເຂົ້າຊ່ອງ" : "[ກ່ອງ] (ຈຳລອງ) ຖືກຍົກອອກ");
        if (armed) { want ? onBoxPlaced() : onBoxRemoved(); }
    }
    else if (cmd == "?")     { printMenu();        }
    else Serial.printf("> ບໍ່ຮູ້ຈັກຄຳສັ່ງ: \"%s\"  (ພິມ ? ເບິ່ງເມນູ)\n", cmd.c_str());
}

void loop() {
    // 1) ຄຳສັ່ງຈາກ Serial (ບໍ່ບລັອກ)
    static String line;
    while (Serial.available()) {
        char c = (char)Serial.read();
        if (c == '\n' || c == '\r') {
            if (line.length()) { handleCommand(line); line = ""; }
        } else if (line.length() < 32) {
            line += c;
        }
    }

    // 2) ປຸ່ມກົດ = ຢືນຢັນ / ຍົກເລີກ / ຮັບຊາບ
    switch (button.update()) {
        case BTN_PRESS:
            buzzer.beep(60);
            if (armed) onButton();
            break;
        default: break;
    }

    // 3) ultrasonic: ກວດກ່ອງເຂົ້າ/ອອກ
    switch (sonar.update()) {
        case BOX_PLACED:
            if (simMode) break;
            Serial.printf("[ກ່ອງ] ວາງເຂົ້າຊ່ອງ (%.1f cm)\n", sonar.cm);
            if (armed) onBoxPlaced();
            break;
        case BOX_REMOVED:
            if (simMode) break;
            if (sonar.cm >= 999) Serial.println("[ກ່ອງ] ຖືກຍົກອອກ (ບໍ່ມີສຽງສະທ້ອນ)");
            else Serial.printf("[ກ່ອງ] ຖືກຍົກອອກ (%.1f cm)\n", sonar.cm);
            if (armed) onBoxRemoved();
            break;
        default: break;
    }
    static uint32_t lastLive = 0, lastWarn = 0;
    if (sonarLive && millis() - lastLive >= 200) {
        lastLive = millis();
        if (sonar.cm >= 999) Serial.println("  ລະຍະ: --- (ບໍ່ມີສຽງສະທ້ອນ)");
        else Serial.printf("  ລະຍະ: %6.1f cm  %s\n", sonar.cm, sonar.present ? "[ມີກ່ອງ]" : "");
    }
    if (!simMode && sonar.noEchoCount >= 30 && millis() - lastWarn >= 30000) {   // ~2 ວິ ບໍ່ມີສຽງສະທ້ອນເລີຍ
        lastWarn = millis();
        Serial.println("[ເຕືອນ] ultrasonic ບໍ່ມີສຽງສະທ້ອນ - ກວດສາຍ VCC(5V)/GND/TRIG 25/ECHO 33");
    }

    // 4) ເລີ່ມເຮັດວຽກເມື່ອ sensor ນິ່ງແລ້ວ: ຖືວ່າຂອງທີ່ຢູ່ໃນຊ່ອງຕອນບູດຄືກ່ອງທີ່ລົງທະບຽນໄວ້
    if (!armed && millis() >= 2000) {
        armed = true;
        hasBox = boxPresent();
        Serial.printf(">> ພ້ອມເຮັດວຽກ  ຊ່ອງ %d %s  (ພິມ find ຫຼື store)\n",
                      SLOT_ID, hasBox ? "ມີກ່ອງ" : "ວ່າງ");
        setState(ST_IDLE);
    }
    if (armed) slotTick();

    // 5) ຂັບໄຟກະພິບ + ປິດສຽງເມື່ອຄົບເວລາ
    for (uint8_t i = 0; i < LED_COUNT; i++) allLeds[i]->update();
    buzzer.update();

    delay(5);
}
