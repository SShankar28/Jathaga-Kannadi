/**
 * SouthIndianChart.tsx – the South Indian square chart, drawn as SVG.
 *
 * Fixed rasi positions on a 4×4 grid (Meenam top-left, then clockwise):
 *   top row L→R: Meenam, Mesham, Rishabam, Mithunam · right column T→B: Kadagam, Simmam
 *   bottom row R→L: Kanni, Thulam, Viruchigam, Dhanusu · left column B→T: Magaram, Kumbam
 * The centre 2×2 shows the chart name. The lagna square gets a diagonal line and "ல"/"Asc".
 * Planets are written in short form; retrograde planets get "(வ)"/"(R)"; degrees are optional.
 * Each square has an aria-label listing its contents, for screen readers.
 */
import type { ChartSquares, PlanetId, PlanetPosition } from '../../engine/types';
import { useI18n } from '../i18nContext';

/** [column, row] of each rasi 0–11 on the 4×4 grid. */
export const RASI_CELL: [number, number][] = [
  [1, 0], // 0 Mesham
  [2, 0], // 1 Rishabam
  [3, 0], // 2 Mithunam
  [3, 1], // 3 Kadagam
  [3, 2], // 4 Simmam
  [3, 3], // 5 Kanni
  [2, 3], // 6 Thulam
  [1, 3], // 7 Viruchigam
  [0, 3], // 8 Dhanusu
  [0, 2], // 9 Magaram
  [0, 1], // 10 Kumbam
  [0, 0], // 11 Meenam
];

const CELL = 100;

interface Props {
  titleKey: 'chart.rasi' | 'chart.navamsa' | 'varga';
  /** Shown in the centre instead of t(titleKey) (divisional charts: "D10"). */
  title?: string;
  squares: ChartSquares;
  planets: PlanetPosition[];
  showDegrees: boolean;
  hidden: PlanetId[];
}

export function SouthIndianChart({ titleKey, title, squares, planets, showDegrees, hidden }: Props) {
  const { t } = useI18n();
  const byId = new Map(planets.map((p) => [p.id, p]));
  // Degrees are meaningful in the Rasi chart only (divisional positions have no degree of their own).
  const isNavamsa = titleKey !== 'chart.rasi';
  const heading = title ?? t(titleKey);

  return (
    <svg className="si-chart" viewBox={`0 0 ${CELL * 4} ${CELL * 4}`} role="group" aria-label={heading}>
      <rect x="0.5" y="0.5" width={CELL * 4 - 1} height={CELL * 4 - 1} className="si-frame" />
      <rect x={CELL} y={CELL} width={CELL * 2} height={CELL * 2} className="si-centre" />
      <text x={CELL * 2} y={CELL * 2 + 6} className="si-title" textAnchor="middle">
        {heading}
      </text>

      {RASI_CELL.map(([col, row], rasi) => {
        const x = col * CELL;
        const y = row * CELL;
        const ids = squares.occupants[rasi].filter((id) => !hidden.includes(id));
        const isLagna = squares.lagnaRasi === rasi;
        const tokens = ids.map((id) => {
          const p = byId.get(id)!;
          const retro = p.retrograde ? t('chart.retro') : '';
          // Degrees are meaningful in the Rasi chart only (navamsa positions have no degree of their own).
          const deg = showDegrees && !isNavamsa ? ` ${Math.floor(p.degreeInRasi)}°` : '';
          return `${t(`planetShort.${id}`)}${retro}${deg}`;
        });
        const spoken = [
          ...(isLagna ? [t('chart.lagnaHere')] : []),
          ...ids.map(
            (id) => `${t(`planet.${id}`)}${byId.get(id)!.retrograde ? ` ${t('chart.retroWord')}` : ''}`,
          ),
        ];
        const label = t('chart.squareLabel', {
          rasi: t(`rasiShort.${rasi}`),
          contents: spoken.length ? spoken.join(', ') : t('chart.empty'),
        });
        const perLine = showDegrees && !isNavamsa ? 2 : 3;
        const lines: string[] = [];
        for (let i = 0; i < tokens.length; i += perLine) lines.push(tokens.slice(i, i + perLine).join(' '));
        const lineHeight = lines.length > 3 ? 15 : 18;
        const firstY = y + CELL / 2 - ((lines.length - 1) * lineHeight) / 2 + 5;

        return (
          <g key={rasi} role="img" aria-label={label}>
            <rect x={x} y={y} width={CELL} height={CELL} className="si-cell" />
            {isLagna && (
              <>
                <line x1={x} y1={y} x2={x + 26} y2={y + 26} className="si-lagna-line" />
                <text x={x + 26} y={y + 17} className="si-lagna">
                  {t('chart.asc')}
                </text>
              </>
            )}
            <text x={x + CELL - 5} y={y + CELL - 6} className="si-rasi" textAnchor="end">
              {t(`rasiShort.${rasi}`)}
            </text>
            {lines.map((line, i) => (
              <text
                key={i}
                x={x + CELL / 2}
                y={firstY + i * lineHeight}
                className="si-planets"
                textAnchor="middle"
              >
                {line}
              </text>
            ))}
          </g>
        );
      })}
    </svg>
  );
}
