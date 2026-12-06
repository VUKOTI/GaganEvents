/** "corporate-events" -> "Corporate Events" */
export function categoryLabel(slug: string) {
  return slug
    .split("-")
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");
}

/** 4.25 -> "4.3" */
export function formatAverage(average: number) {
  return (Math.round(average * 10) / 10).toFixed(1);
}

/** 1 -> "1 rating", 1200 -> "1,200 ratings" */
export function formatCount(count: number) {
  return `${count.toLocaleString("en-IN")} ${count === 1 ? "rating" : "ratings"}`;
}
