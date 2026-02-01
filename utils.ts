import { UserSettings, EarningsState, WorkRecord } from './types';

export const formatCurrency = (amount: number, symbol: string = '¥'): string => {
  return `${symbol}${amount.toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
};

export const calculateDaysBetween = (start: number, end: number): number => {
  const diffTime = Math.abs(end - start);
  const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24)); 
  return diffDays;
};

const STATUTORY_DAYS_2025: Record<number, number> = {
  0: 17, 1: 20, 2: 21, 3: 22, 4: 20, 5: 21, 
  6: 23, 7: 21, 8: 22, 9: 18, 10: 21, 11: 22,
};

export const getWorkingDaysInMonth = (date: Date): number => {
  const month = date.getMonth();
  const year = date.getFullYear();
  if (year === 2025) return STATUTORY_DAYS_2025[month] || 21.75;
  
  // Simple fallback logic for other years
  let count = 0;
  const cur = new Date(year, month, 1);
  while (cur.getMonth() === month) {
    const day = cur.getDay();
    if (day !== 0 && day !== 6) count++;
    cur.setDate(cur.getDate() + 1);
  }
  return count;
};

export const isSameDay = (d1: Date, d2: Date): boolean => {
  return d1.getFullYear() === d2.getFullYear() &&
         d1.getMonth() === d2.getMonth() &&
         d1.getDate() === d2.getDate();
};

// Calculate total hours from a record including overtime
export const calculateTotalHours = (record: WorkRecord): number => {
  let totalMs = 0;

  // Regular time
  if (record.endTime) {
    totalMs += record.endTime - record.startTime;
  } else if (record.startTime > 0) {
    // Currently working regular shift (if not punched out)
    // However, usually we only calculate "duration" when finalized or for display.
    // For live tracking:
    totalMs += Date.now() - record.startTime;
  }

  // Overtime
  if (record.overtimeLogs) {
      record.overtimeLogs.forEach(log => {
        if (log.end) {
          totalMs += log.end - log.start;
        } else {
          // Currently working overtime
          totalMs += Date.now() - log.start;
        }
      });
  }

  return Math.max(0, totalMs / (1000 * 60 * 60));
};

export const calculateBenchmark = (settings: UserSettings): number => {
  const annual = settings.salaryType === 'annual' ? settings.salaryAmount : settings.salaryAmount * 12;
  const totalAnnualHours = settings.weeklyHours * 52;
  if (totalAnnualHours <= 0) return 0;
  return annual / totalAnnualHours;
};

export const calculateFixedDailyWage = (settings: UserSettings, date: Date): number => {
  const annual = settings.salaryType === 'annual' ? settings.salaryAmount : settings.salaryAmount * 12;
  const monthlySalary = annual / 12;
  const workingDays = getWorkingDaysInMonth(date);
  return monthlySalary / workingDays;
};

export const calculateEarnings = (settings: UserSettings): EarningsState => {
  const now = new Date();
  const annual = settings.salaryType === 'annual' ? settings.salaryAmount : settings.salaryAmount * 12;
  const workingDaysInMonth = getWorkingDaysInMonth(now);

  // UNIFIED LOGIC: Use Statutory Days for Per Day/Hour calculation
  // Monthly Salary
  const monthlySalary = annual / 12;
  
  // Fixed Daily Wage (based on current month's statutory days)
  const perDay = monthlySalary / workingDaysInMonth;
  
  // Hourly (Based on Daily / (WeeklyHours / DaysPerWeek))
  // e.g. Daily / 8 hours
  const dailyHours = settings.weeklyHours / settings.workDaysPerWeek;
  const perHour = perDay / (dailyHours || 8);
  const perMinute = perHour / 60;
  const perSecond = perMinute / 60;

  // Year Earnings (Psychological)
  const startOfYear = new Date(now.getFullYear(), 0, 1);
  const dayOfYear = Math.floor((now.getTime() - startOfYear.getTime()) / (1000 * 60 * 60 * 24));
  const earnedYear = (dayOfYear / 365) * annual;

  // Today Earnings (Real-time ticker based on Work Hours settings)
  const startOfWorkDay = new Date();
  startOfWorkDay.setHours(settings.startTimeHour, 0, 0, 0);
  const endOfWorkDay = new Date(startOfWorkDay.getTime() + dailyHours * 60 * 60 * 1000);
  
  let earnedToday = 0;
  let secondsWorkedToday = 0;

  if (now < startOfWorkDay) {
    earnedToday = 0;
    secondsWorkedToday = 0;
  } else if (now > endOfWorkDay) {
    earnedToday = perDay;
    secondsWorkedToday = dailyHours * 3600;
  } else {
    secondsWorkedToday = (now.getTime() - startOfWorkDay.getTime()) / 1000;
    earnedToday = secondsWorkedToday * perSecond;
  }

  return {
    perSecond,
    perMinute,
    perHour,
    perDay,
    earnedToday,
    earnedYear,
    secondsWorkedToday,
    workingDaysInMonth
  };
};

export const getTodayStr = () => {
  const now = new Date();
  // Ensure we get local YYYY-MM-DD
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};