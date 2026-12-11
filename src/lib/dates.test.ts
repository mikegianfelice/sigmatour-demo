import { describe, expect, it } from "vitest";
import {
  formatLocalYmd,
  getDefaultAlternativeDate,
  getDefaultPreferredDate,
  getNextUpcomingWeekend,
  refreshStaleTourDates,
} from "./dates";

function localDate(
  year: number,
  monthIndex: number,
  day: number,
  hour = 12
): Date {
  return new Date(year, monthIndex, day, hour, 0, 0, 0);
}

describe("getNextUpcomingWeekend", () => {
  it("picks this week's Sat/Sun on weekdays (Mon–Fri)", () => {
    // Mon Dec 14, 2026 → Sat Dec 19 / Sun Dec 20
    expect(getNextUpcomingWeekend(localDate(2026, 11, 14))).toEqual({
      saturday: "2026-12-19",
      sunday: "2026-12-20",
    });
    // Wed Dec 16, 2026
    expect(getNextUpcomingWeekend(localDate(2026, 11, 16))).toEqual({
      saturday: "2026-12-19",
      sunday: "2026-12-20",
    });
    // Fri Dec 18, 2026
    expect(getNextUpcomingWeekend(localDate(2026, 11, 18))).toEqual({
      saturday: "2026-12-19",
      sunday: "2026-12-20",
    });
  });

  it("on Saturday picks the following weekend (never today)", () => {
    // Sat Dec 19, 2026 → Sat Dec 26 / Sun Dec 27
    expect(getNextUpcomingWeekend(localDate(2026, 11, 19))).toEqual({
      saturday: "2026-12-26",
      sunday: "2026-12-27",
    });
  });

  it("on Sunday picks the following weekend (never today)", () => {
    // Sun Dec 20, 2026 → Sat Dec 26 / Sun Dec 27
    expect(getNextUpcomingWeekend(localDate(2026, 11, 20))).toEqual({
      saturday: "2026-12-26",
      sunday: "2026-12-27",
    });
  });

  it("rolls across month boundaries", () => {
    // Fri Jan 30, 2026 → Sat Jan 31 / Sun Feb 1
    expect(getNextUpcomingWeekend(localDate(2026, 0, 30))).toEqual({
      saturday: "2026-01-31",
      sunday: "2026-02-01",
    });
  });

  it("rolls across year boundaries", () => {
    // Wed Dec 30, 2026 → Sat Jan 2 / Sun Jan 3, 2027
    expect(getNextUpcomingWeekend(localDate(2026, 11, 30))).toEqual({
      saturday: "2027-01-02",
      sunday: "2027-01-03",
    });
  });
});

describe("default preferred / alternative dates", () => {
  it("align with the next upcoming weekend helper", () => {
    const from = localDate(2026, 11, 15); // Tuesday
    expect(getDefaultPreferredDate(from)).toBe("2026-12-19");
    expect(getDefaultAlternativeDate(from)).toBe("2026-12-20");
  });

  it("formats as local YYYY-MM-DD", () => {
    expect(formatLocalYmd(localDate(2026, 0, 5))).toBe("2026-01-05");
  });
});

describe("refreshStaleTourDates", () => {
  it("refreshes past preferred/alternative to the next weekend", () => {
    const today = localDate(2026, 11, 15);
    const refreshed = refreshStaleTourDates(
      {
        preferredDate: "2020-01-04",
        alternativeDate: "2020-01-05",
      },
      today
    );
    expect(refreshed.preferredDate).toBe("2026-12-19");
    expect(refreshed.alternativeDate).toBe("2026-12-20");
  });

  it("leaves future dates alone", () => {
    const today = localDate(2026, 11, 15);
    const same = refreshStaleTourDates(
      {
        preferredDate: "2026-12-19",
        alternativeDate: "2026-12-20",
      },
      today
    );
    expect(same.preferredDate).toBe("2026-12-19");
    expect(same.alternativeDate).toBe("2026-12-20");
  });
});
