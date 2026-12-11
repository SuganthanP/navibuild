/*
 * NAVIBUILD — physical model LED controller (BLE)
 *
 * Port of the original BluetoothSerial sketch to BLE GATT.
 *
 * WHY THE CHANGE: Web Bluetooth, which is how a browser talks to hardware,
 * speaks BLE GATT only. It cannot open a Bluetooth Classic serial port, so
 * the BluetoothSerial version can never be reached from the kiosk web app
 * no matter how it is paired. The command set, colours, brightness and
 * auto-timeout below are unchanged — only the transport is different.
 *
 * Protocol — one ASCII character per command:
 *   '1'..'8'  light that department's block of twelve LEDs
 *   '0'       clear every LED
 *   'C'/'c'   clear every LED
 * The kiosk appends a newline, which is ignored.
 *
 * Replies are sent as notifications on the TX characteristic:
 *   ACTIVE_DEPT:<n>   a block was lit
 *   CLEARED           the strip was cleared
 *
 * Board: ESP32 Dev Module. Libraries: Adafruit NeoPixel. BLE comes with the
 * ESP32 Arduino core — nothing extra to install.
 */

#include <BLEDevice.h>
#include <BLEServer.h>
#include <BLEUtils.h>
#include <BLE2902.h>
#include <Adafruit_NeoPixel.h>

// ── Hardware configuration ─────────────────────────────────────────────
//
// The strip is laid along the walking path, not in room-number order, so the
// blocks run in the order a visitor would pass them:
//
//   block 1  Emergency    LEDs  0-11     block 5  Neurology     LEDs 48-59
//   block 2  ENT          LEDs 12-23     block 6  Cardiology    LEDs 60-71
//   block 3  Gynaecology  LEDs 24-35     block 7  Radiology     LEDs 72-83
//   block 4  Ophthalmology LEDs 36-47    block 8  Orthopaedics  LEDs 84-95
//
// Power: only one block of twelve is ever lit, so draw stays near 0.7 A at
// this brightness even though the strip itself is 96 LEDs long.
#define LED_PIN        2    // D2 on ESP32 (GPIO 2)
#define TOTAL_LEDS     96   // LEDs on the physical strip
#define NUM_DEPTS      8    // Department blocks
#define LEDS_PER_DEPT  12   // LEDs per department title board

// ── Nordic UART Service ────────────────────────────────────────────────
// A de-facto standard for "serial over BLE". The kiosk looks for exactly
// these UUIDs, so do not change them without changing modelLink.ts too.
#define NUS_SERVICE_UUID "6e400001-b5a3-f393-e0a9-e50e24dcca9e"
#define NUS_RX_UUID      "6e400002-b5a3-f393-e0a9-e50e24dcca9e"  // kiosk writes here
#define NUS_TX_UUID      "6e400003-b5a3-f393-e0a9-e50e24dcca9e"  // we notify here

// The kiosk filters on this prefix when it opens the device chooser.
//
// Kept short on purpose. A BLE advertising packet is 31 bytes total, and a
// 128-bit service UUID eats 18 of them. A long name does not fit in what is
// left, and the ESP32 silently drops it — which looks exactly like "the
// device has no name" in Chrome's chooser. The name goes in the scan
// response below, which gets its own 31 bytes.
#define DEVICE_NAME "NAVIBUILD"

Adafruit_NeoPixel strip(TOTAL_LEDS, LED_PIN, NEO_GRB + NEO_KHZ800);

BLECharacteristic *txCharacteristic = nullptr;
bool clientConnected = false;

// Auto-clear so the board resets itself for the next visitor.
unsigned long lastSelectionTime = 0;
const unsigned long TIMEOUT_MS = 30000;
bool ledActive = false;

void clearAllLEDs() {
  strip.clear();
  strip.show();
  ledActive = false;
}

void notify(const String &message) {
  if (txCharacteristic != nullptr && clientConnected) {
    txCharacteristic->setValue(message.c_str());
    txCharacteristic->notify();
  }
  Serial.println(message);
}

// Light the twelve LEDs belonging to one department.
void highlightDepartment(int dept) {
  strip.clear();

  int startLED = (dept - 1) * LEDS_PER_DEPT;
  int endLED = startLED + LEDS_PER_DEPT;
  if (endLED > TOTAL_LEDS) endLED = TOTAL_LEDS;

  uint32_t deptColor;
  switch (dept) {
    case 1: deptColor = strip.Color(255, 0, 0);   break; // Emergency      red
    case 2: deptColor = strip.Color(255, 180, 0); break; // ENT            amber
    case 3: deptColor = strip.Color(255, 90, 160); break; // Gynaecology   rose
    case 4: deptColor = strip.Color(0, 200, 255); break; // Ophthalmology  cyan
    case 5: deptColor = strip.Color(150, 0, 255); break; // Neurology      violet
    case 6: deptColor = strip.Color(255, 0, 120); break; // Cardiology     pink
    case 7: deptColor = strip.Color(0, 90, 255);  break; // Radiology      blue
    case 8: deptColor = strip.Color(0, 255, 90);  break; // Orthopaedics   green
    default: deptColor = strip.Color(255, 255, 255); break;
  }

  for (int i = startLED; i < endLED; i++) {
    strip.setPixelColor(i, deptColor);
  }

  strip.show();
  lastSelectionTime = millis();
  ledActive = true;
}

void handleCommand(char command) {
  if (command == '\n' || command == '\r' || command == '\0') return;

  Serial.print("Received command: ");
  Serial.println(command);

  if (command >= '1' && command <= ('0' + NUM_DEPTS)) {
    int deptNumber = command - '0';
    highlightDepartment(deptNumber);
    notify(String("ACTIVE_DEPT:") + deptNumber);
  } else if (command == '0' || command == 'C' || command == 'c') {
    clearAllLEDs();
    notify("CLEARED");
  }
}

class ServerCallbacks : public BLEServerCallbacks {
  void onConnect(BLEServer *server) override {
    clientConnected = true;
    Serial.println("Kiosk connected.");
  }

  void onDisconnect(BLEServer *server) override {
    clientConnected = false;
    Serial.println("Kiosk disconnected — advertising again.");
    // Dark board rather than a stale route pointing at nothing.
    clearAllLEDs();
    server->startAdvertising();
  }
};

class RxCallbacks : public BLECharacteristicCallbacks {
  void onWrite(BLECharacteristic *characteristic) override {
    // `auto` on purpose: this returns std::string on ESP32 core 2.x and
    // Arduino String on 3.x. Both support length() and operator[].
    auto value = characteristic->getValue();
    // A write may carry several characters; each is handled in turn.
    for (size_t i = 0; i < value.length(); i++) {
      handleCommand(value[i]);
    }
  }
};

void setup() {
  Serial.begin(115200);

  strip.begin();
  strip.setBrightness(150);  // Keep near 150 to limit current draw
  strip.clear();
  strip.show();

  BLEDevice::init(DEVICE_NAME);
  BLEServer *server = BLEDevice::createServer();
  server->setCallbacks(new ServerCallbacks());

  BLEService *service = server->createService(NUS_SERVICE_UUID);

  txCharacteristic = service->createCharacteristic(
      NUS_TX_UUID, BLECharacteristic::PROPERTY_NOTIFY);
  txCharacteristic->addDescriptor(new BLE2902());

  BLECharacteristic *rxCharacteristic = service->createCharacteristic(
      NUS_RX_UUID,
      BLECharacteristic::PROPERTY_WRITE | BLECharacteristic::PROPERTY_WRITE_NR);
  rxCharacteristic->setCallbacks(new RxCallbacks());

  service->start();

  // Split the payload deliberately rather than letting the stack guess:
  // service UUID in the advertisement so the kiosk's filter matches, name in
  // the scan response so it always has room to appear.
  BLEAdvertisementData advertisementData;
  advertisementData.setFlags(0x06);  // LE General Discoverable, BR/EDR not supported
  advertisementData.setCompleteServices(BLEUUID(NUS_SERVICE_UUID));

  BLEAdvertisementData scanResponseData;
  scanResponseData.setName(DEVICE_NAME);

  BLEAdvertising *advertising = BLEDevice::getAdvertising();
  advertising->setAdvertisementData(advertisementData);
  advertising->setScanResponseData(scanResponseData);
  advertising->setMinPreferred(0x06);  // helps some central stacks negotiate
  advertising->setMinPreferred(0x12);
  BLEDevice::startAdvertising();

  Serial.print("BLE ready. Advertising as '");
  Serial.print(DEVICE_NAME);
  Serial.print("' at ");
  Serial.println(BLEDevice::getAddress().toString().c_str());
  Serial.println("Service " NUS_SERVICE_UUID);
  Serial.println("Waiting for the kiosk to connect...");
}

void loop() {
  if (ledActive && (millis() - lastSelectionTime >= TIMEOUT_MS)) {
    clearAllLEDs();
    Serial.println("Auto-timeout: LEDs turned off.");
  }
  delay(20);
}
