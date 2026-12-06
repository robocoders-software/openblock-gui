// The sketch behind the prebuilt test firmware in static/firmwares/ (rebuild with scripts/build-esp-firmwares.js).
module.exports = `// RoboCoders test firmware: blinks the on-board LED and prints a heartbeat.
#include <Arduino.h>
void setup() {
  Serial.begin(115200);
  pinMode(2, OUTPUT);
}
void loop() {
  digitalWrite(2, HIGH);
  delay(500);
  digitalWrite(2, LOW);
  delay(500);
  Serial.println("RoboCoders test firmware running");
}
`;
