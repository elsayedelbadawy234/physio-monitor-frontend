/** Parses one line of sensor output from the serial port. */

export interface SerialReading {
  hr?: number;
  spo2?: number;
  sys?: number;
  dia?: number;
  temp?: number;
  fall?: boolean;
}

const KEY_PATTERNS: Record<keyof Omit<SerialReading, "fall">, RegExp> = {
  hr: /(?:^|[\s,;{])(?:hr|heart(?:_?rate)?|pulse|bpm)\s*[:=]\s*(-?\d+(?:\.\d+)?)/i,
  spo2: /(?:^|[\s,;{])(?:spo2|sp_o2|o2|oxygen|saturation)\s*[:=]\s*(-?\d+(?:\.\d+)?)/i,
  sys: /(?:^|[\s,;{])(?:sys|systolic|sbp|bp_sys)\s*[:=]\s*(-?\d+(?:\.\d+)?)/i,
  dia: /(?:^|[\s,;{])(?:dia|diastolic|dbp|bp_dia)\s*[:=]\s*(-?\d+(?:\.\d+)?)/i,
  temp: /(?:^|[\s,;{])(?:temp|temperature|body_temp)\s*[:=]\s*(-?\d+(?:\.\d+)?)/i,
};

const FALL_PATTERN = /(?:^|[\s,;{])(?:fall|fall_detected|fallDetected)\s*[:=]\s*(true|false|1|0|yes|no)/i;

/**
 * Reads a sensor line. Accepts key:value pairs (HR:98 SpO2:96), a JSON object,
 * or five comma-separated numbers in the order heart rate, SpO2, systolic,
 * diastolic, temperature. Returns only the values the line carried.
 */
export function parseSerialLine(line: string): SerialReading | null {
  const text = line.trim();
  if (!text) return null;

  if (text.startsWith("{")) {
    try {
      const parsed = JSON.parse(text) as Record<string, unknown>;
      const pick = (...keys: string[]): number | undefined => {
        for (const key of keys) {
          const value = Number(parsed[key]);
          if (Number.isFinite(value)) return value;
        }
        return undefined;
      };
      const reading: SerialReading = {
        hr: pick("hr", "heartRate", "heart_rate", "bpm", "pulse"),
        spo2: pick("spo2", "SpO2", "o2", "oxygen"),
        sys: pick("sys", "systolic", "sbp"),
        dia: pick("dia", "diastolic", "dbp"),
        temp: pick("temp", "temperature"),
      };
      const fall = parsed.fall ?? parsed.fallDetected;
      if (fall !== undefined) reading.fall = fall === true || fall === 1 || fall === "yes";
      return Object.values(reading).some((v) => v !== undefined) ? reading : null;
    } catch {
      return null;
    }
  }

  const reading: SerialReading = {};
  (Object.keys(KEY_PATTERNS) as Array<keyof typeof KEY_PATTERNS>).forEach((key) => {
    const match = text.match(KEY_PATTERNS[key]);
    if (match) reading[key] = Number(match[1]);
  });
  const fallMatch = text.match(FALL_PATTERN);
  if (fallMatch) reading.fall = /true|1|yes/i.test(fallMatch[1]);

  if (Object.values(reading).some((v) => v !== undefined)) return reading;

  // Positional fallback: five numbers, comma or whitespace separated.
  const numbers = text.match(/-?\d+(?:\.\d+)?/g);
  if (numbers && numbers.length >= 5) {
    return {
      hr: Number(numbers[0]),
      spo2: Number(numbers[1]),
      sys: Number(numbers[2]),
      dia: Number(numbers[3]),
      temp: Number(numbers[4]),
    };
  }
  return null;
}
