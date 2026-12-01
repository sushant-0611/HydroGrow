// Parses crop requirement ranges like "5.5-6.5", "18-25 °C", "150–250 µmol/m²/s".

export function parseRequirementRange(value) {
  if (value === null || value === undefined || value === "") {
    return null;
  }

  if (typeof value === "number") {
    return Number.isFinite(value)
      ? { min: value, max: value }
      : null;
  }

  const text = String(value)
    .replace(/,/g, "")
    .replace(/[–—]/g, "-")
    .replace(/\bto\b/gi, " ")
    .replace(/(\d)\s*-\s*(\d)/g, "$1 $2")
    .trim();

  const numbers = (text.match(/-?\d+(?:\.\d+)?/g) || [])
    .map(Number)
    .filter((number) => Number.isFinite(number));

  if (numbers.length === 0) {
    return null;
  }

  if (numbers.length === 1) {
    return { min: numbers[0], max: numbers[0] };
  }

  return {
    min: Math.min(numbers[0], numbers[1]),
    max: Math.max(numbers[0], numbers[1]),
  };
}