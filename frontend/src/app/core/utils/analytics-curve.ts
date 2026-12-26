import { AnalyticsPeriod } from '../../features/app-home/models/dashboard-analytics.model';

export interface CurvePoint {
  readonly index: number;
  readonly x: number;
  readonly y: number;
  readonly label: string;
  readonly value: number;
}

export interface CurveGeometry {
  readonly width: number;
  readonly height: number;
  readonly padX: number;
  readonly points: readonly CurvePoint[];
  readonly linePath: string;
  readonly areaPath: string;
  readonly gridYs: readonly number[];
  readonly peak: CurvePoint | null;
}

/**
 * Applique un facteur d'échelle purement démonstratif selon la période choisie
 * (données statiques figées ; sera remplacé par les agrégats SQL réels).
 */
export function scaleSeriesForPeriod(
  values: readonly number[],
  period: AnalyticsPeriod,
): readonly number[] {
  let multiplier: number;
  switch (period) {
    case '7j':
      multiplier = 1;
      break;
    case '30j':
      multiplier = 3.8;
      break;
    case 'all':
      multiplier = 9.2;
      break;
    default: {
      const exhaustive: never = period;
      throw new Error(`Période analytique inconnue : ${String(exhaustive)}`);
    }
  }
  return values.map((v) => Math.round(v * multiplier));
}

function buildSmoothCubicPath(points: readonly CurvePoint[]): string {
  if (points.length < 2) {
    return '';
  }
  let path = `M ${points[0].x} ${points[0].y}`;
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[i];
    const p1 = points[i + 1];
    const cx = (p0.x + p1.x) / 2;
    path += ` C ${cx} ${p0.y}, ${cx} ${p1.y}, ${p1.x} ${p1.y}`;
  }
  return path;
}

/**
 * Calcule la géométrie SVG (courbe Bézier cubique lissée, aire sous la courbe,
 * lignes de grille et pic maximal) à partir d'une série de valeurs et libellés.
 */
export function computeAnalyticsCurve(
  values: readonly number[],
  labels: readonly string[],
  width = 800,
  height = 210,
): CurveGeometry {
  const padX = 36;
  const padTop = 20;
  const padBottom = 32;
  const plotW = width - padX * 2;
  const plotH = height - padTop - padBottom;

  const gridYs: readonly number[] = [0.25, 0.5, 0.75, 1].map((fraction) =>
    Math.round(padTop + plotH * (1 - fraction)),
  );

  if (values.length === 0) {
    return {
      width,
      height,
      padX,
      points: [],
      linePath: '',
      areaPath: '',
      gridYs,
      peak: null,
    };
  }

  const maxRaw = Math.max(...values, 1);
  const maxScale = maxRaw * 1.15;
  const denominator = Math.max(values.length - 1, 1);

  const points: readonly CurvePoint[] = values.map((value, index) => ({
    index,
    x: Math.round(padX + (index / denominator) * plotW),
    y: Math.round(padTop + plotH - (value / maxScale) * plotH),
    label: labels[index] ?? '',
    value,
  }));

  const linePath = buildSmoothCubicPath(points);
  const baselineY = padTop + plotH;
  const areaPath =
    points.length >= 2
      ? `${linePath} L ${points[points.length - 1].x} ${baselineY} L ${points[0].x} ${baselineY} Z`
      : '';

  const peak = points.reduce<CurvePoint>(
    (best, current) => (current.value > best.value ? current : best),
    points[0],
  );

  return {
    width,
    height,
    padX,
    points,
    linePath,
    areaPath,
    gridYs,
    peak,
  };
}
