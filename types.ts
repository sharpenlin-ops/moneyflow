export type Priority = 'high' | 'medium' | 'low';

export interface UserSettings {
  salaryType: 'annual' | 'monthly';
  salaryAmount: number;
  weeklyHours: number;
  workDaysPerWeek: number; 
  startTimeHour: number; 
  currencySymbol: string;
  dailyGoalType: 'earnings' | 'hours';
  dailyGoalValue: number;
  privacyMode: boolean; // Hide sensitive numbers
  carryOverAmount: number; // New: Surplus from previous years
}

export interface WishItem {
  id: string;
  name: string;
  price: number;
  priority: Priority;
  completed: boolean;
  celebrated: boolean;
  order: number; // For manual sorting
  createdAt: number; // Timestamp
  completedAt: number | null; // Timestamp
}

export interface EarningsState {
  perSecond: number;
  perMinute: number;
  perHour: number;
  perDay: number;
  earnedToday: number;
  earnedYear: number;
  secondsWorkedToday: number;
  workingDaysInMonth: number;
}

export interface OvertimeLog {
  start: number;
  end: number | null;
}

export interface WorkRecord {
  date: string; // YYYY-MM-DD
  startTime: number; // Timestamp
  endTime: number | null; // Timestamp
  overtimeLogs: OvertimeLog[];
  actualDurationHours: number;
  dailyWageFixed: number;
  realHourlyRate: number;
  isStandardMet: boolean;
}