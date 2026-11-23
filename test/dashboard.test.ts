import { describe, expect, it } from 'vitest';
import { summarize, type Day } from '../src/core/dashboard';

const day = (date: string, cost = 2, unpriced = 0): Day => ({ date, cost, unpriced, requests: 1 });
const today = '2026-06-10';
const through = today + 'T12:00:00Z';

describe('dashboard coverage', () => {
  it('distinguishes no sync, a partial first day, and a verified idle day', () => {
    expect(summarize([], today, null, []).month.cost).toBeNull();
    const snapshot = summarize([day(today)], today, through, ['average7']);
    expect(snapshot.today.cost).toBe(2);
    expect(snapshot.week).toMatchObject({ covered: 0, days: 7 });
    expect(snapshot.forecasts[0].projectedMonthTotal).toBeNull();
    expect(summarize([{date: '2026-06-09', cost: 0, requests: 0, unpriced: 0}], today, through, []).week.cost).toBe(0);
  });

  it('uses available days instead of padding missing days with zero', () => {
    const result = summarize([day('2026-06-08'), day('2026-06-09')], today, through, ['average7', 'linear']);
    expect(result.week).toMatchObject({ cost: 4, covered: 2 });
    expect(result.forecasts[0]).toMatchObject({ sampleDays: 2, confidence: 'low', projectedMonthTotal: 60 });
    expect(result.forecasts[1].projectedMonthTotal).toBeNull();
  });

  it('shows a full month of history without padding the current calendar month', () => {
    const dates = Array.from({length: 30}, (_, i) => day(new Date(Date.UTC(2026, 5, 10 - 30 + i)).toISOString().slice(0, 10)));
    const result = summarize(dates, today, through, ['average7', 'average30']);
    expect(result.rollingMonth).toMatchObject({ cost: 60, covered: 30 });
    expect(result.month).toMatchObject({ cost: 18, covered: 9 });
    expect(result.forecasts.map(f => f.sampleDays)).toEqual([7, 30]);
  });

  it('reports missing prices and stops stale or unpriced data from looking forecastable', () => {
    expect(summarize([day('2026-06-09', 0, 1)], today, through, ['runRate']).week).toMatchObject({cost: null, unpriced: 1});
    expect(summarize([day('2026-06-09', 0, 1)], today, through, ['runRate']).forecasts[0].projectedMonthTotal).toBeNull();
    expect(summarize([day('2026-06-08')], today, '2026-06-08T12:00:00Z', ['average7']).forecasts[0].projectedMonthTotal).toBeNull();
  });
});
