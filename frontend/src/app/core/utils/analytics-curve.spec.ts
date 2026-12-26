import { computeAnalyticsCurve, scaleSeriesForPeriod } from './analytics-curve';

describe('analytics-curve (Catégorie 2 - Utilitaires purs)', () => {
  it('calcule une courbe Bézier cubique valide et identifie le pic de scans', () => {
    const geometry = computeAnalyticsCurve(
      [70, 140, 260, 1040, 620],
      ['08 h', '12 h', '16 h', '20 h', '22 h'],
    );

    expect(geometry.points).toHaveLength(5);
    expect(geometry.linePath.startsWith('M ')).toBe(true);
    expect(geometry.linePath).toContain(' C ');
    expect(geometry.areaPath.endsWith(' Z')).toBe(true);
    expect(geometry.gridYs).toHaveLength(4);
    expect(geometry.peak?.label).toBe('20 h');
    expect(geometry.peak?.value).toBe(1040);
  });

  it('retourne une géométrie vide sans planter lorsque la série est vide', () => {
    const geometry = computeAnalyticsCurve([], []);

    expect(geometry.points).toHaveLength(0);
    expect(geometry.linePath).toBe('');
    expect(geometry.areaPath).toBe('');
    expect(geometry.peak).toBeNull();
  });

  it('applique un multiplicateur cohérent selon la période sélectionnée (7j, 30j, all)', () => {
    const base = [100, 200] as const;

    expect(scaleSeriesForPeriod(base, '7j')).toEqual([100, 200]);
    expect(scaleSeriesForPeriod(base, '30j')).toEqual([380, 760]);
    expect(scaleSeriesForPeriod(base, 'all')).toEqual([920, 1840]);
  });
});
