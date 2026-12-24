const projectNameCollator = new Intl.Collator("en", {
  numeric: true,
  sensitivity: "base",
});

export function compareProjectOptionNames(a, b) {
  const nameComparison = projectNameCollator.compare(a.name, b.name);

  if (nameComparison !== 0) {
    return nameComparison;
  }

  return String(a.id ?? "").localeCompare(String(b.id ?? ""));
}
