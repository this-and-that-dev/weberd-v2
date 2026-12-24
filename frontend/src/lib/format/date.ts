export function formatDateTime(date: Date) {
  const hour = String(date.getHours()).padStart(2, "0");
  const minute = String(date.getMinutes()).padStart(2, "0");
  const today = new Date();
  const targetDate = startOfDay(date);
  const todayDate = startOfDay(today);
  const dayDiff = Math.round((todayDate.getTime() - targetDate.getTime()) / 86_400_000);

  if (dayDiff === 0) {
    return `오늘 ${hour}:${minute}`;
  }

  if (dayDiff === 1) {
    return `어제 ${hour}:${minute}`;
  }

  return `${date.getMonth() + 1}월 ${date.getDate()}일 ${weekdayLabels[date.getDay()]} ${hour}:${minute}`;
}

export function formatCompactDateTime(date: Date) {
  return formatDateTime(date);
}

const weekdayLabels = ["일", "월", "화", "수", "목", "금", "토"];

function startOfDay(date: Date) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}
