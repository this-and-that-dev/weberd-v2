const KOREA_TIME_ZONE = "Asia/Seoul";

function isValidDate(date) {
  return date instanceof Date && Number.isFinite(date.getTime());
}

function getDateParts(date) {
  const parts = new Intl.DateTimeFormat("ko-KR", {
    timeZone: KOREA_TIME_ZONE,
    year: "numeric",
    month: "numeric",
    day: "numeric",
    weekday: "short",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);

  return Object.fromEntries(parts.map((part) => [part.type, part.value]));
}

function getDayStart(date) {
  const parts = getDateParts(date);
  return new Date(Number(parts.year), Number(parts.month) - 1, Number(parts.day));
}

export function formatDashboardDateTime(date, now = new Date()) {
  if (!isValidDate(date) || !isValidDate(now)) {
    return "-";
  }

  const dateParts = getDateParts(date);
  const nowParts = getDateParts(now);
  const dayDifference = Math.round((getDayStart(now).getTime() - getDayStart(date).getTime()) / 86_400_000);
  const timeText = `${dateParts.hour}:${dateParts.minute}`;

  if (dayDifference === 0) {
    return `오늘 ${timeText}`;
  }

  if (dayDifference === 1) {
    return `어제 ${timeText}`;
  }

  if (dateParts.year === nowParts.year) {
    return `${Number(dateParts.month)}월 ${Number(dateParts.day)}일 ${dateParts.weekday} ${timeText}`;
  }

  return `${dateParts.year}년 ${Number(dateParts.month)}월 ${Number(dateParts.day)}일 ${dateParts.weekday} ${timeText}`;
}
