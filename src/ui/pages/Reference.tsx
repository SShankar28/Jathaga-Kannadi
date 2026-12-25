/**
 * Reference.tsx – the guide's third section as a page: the rasi, natchathiram and graham tables
 * (Parts 2 and 8), the star match lookup (Part 19), worked examples (Part 16), blank forms (Part 17),
 * the quick reference (Part 18) and the limits the guide sets. Tables come from the same data the
 * calculations use. No personal data.
 */
import type { ReactNode } from 'react';
import nakshatraData from '../../data/nakshatras.json';
import rasiData from '../../data/rasis.json';
import type { BirthInput, GrahaId } from '../../engine/types';
import { PrintPortal, usePrint } from '../../report/usePrint';
import { rasisOf } from '../../rules/porutham/lookup';
import tables from '../../rules/porutham/tables.json';
import { StarLookup } from '../components/StarLookup';
import { useI18n } from '../i18nContext';

const STARS = Array.from({ length: 27 }, (_, i) => i);
const RASIS = Array.from({ length: 12 }, (_, i) => i);
const GRAHAS: GrahaId[] = ['Sun', 'Moon', 'Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn', 'Rahu', 'Ketu'];
const DIRECTIONS = ['east', 'south', 'west', 'north'];
/** Which end of each rasi rises first (guide, Part 2). */
const RISING = [
  'back',
  'back',
  'head',
  'back',
  'head',
  'head',
  'head',
  'head',
  'back',
  'back',
  'head',
  'both',
];
/** Weekday (0 = Sunday) and number of each graham (guide, Part 2). Rahu and Ketu have no day. */
const DAY: Partial<Record<GrahaId, number>> = {
  Sun: 0,
  Moon: 1,
  Mars: 2,
  Mercury: 3,
  Jupiter: 4,
  Venus: 5,
  Saturn: 6,
};
const NUMBER: Record<GrahaId, number> = {
  Sun: 1,
  Moon: 2,
  Mars: 9,
  Mercury: 5,
  Jupiter: 3,
  Venus: 6,
  Saturn: 8,
  Rahu: 4,
  Ketu: 7,
};

const place = (name: string, latitude: number, longitude: number) => ({
  name,
  latitude,
  longitude,
  timeZone: 'Asia/Kolkata',
});
const born = (
  gender: 'female' | 'male',
  [year, month, day, hour, minute]: number[],
  where: ReturnType<typeof place>,
): BirthInput => ({ gender, local: { year, month, day, hour, minute }, place: where });
/** The guide's invented practice couples (Part 16, Examples 1 and 3). */
export const EXAMPLES: { key: string; bride: BirthInput; groom: BirthInput }[] = [
  {
    key: 'ref.example.suitable',
    bride: born('female', [1997, 11, 2, 10, 20], place('Coimbatore, Tamil Nadu, IN', 11.0168, 76.9558)),
    groom: born('male', [1996, 5, 28, 20, 30], place('Tiruchirappalli, Tamil Nadu, IN', 10.7905, 78.7047)),
  },
  {
    key: 'ref.example.failed',
    bride: born('female', [1998, 6, 14, 10, 20], place('Chennai, Tamil Nadu, IN', 13.0878, 80.2785)),
    groom: born('male', [1995, 2, 9, 6, 45], place('Madurai, Tamil Nadu, IN', 9.9252, 78.1198)),
  },
];

interface Props {
  onExample: (bride: BirthInput, groom: BirthInput) => void;
  onHome: () => void;
}

export function Reference({ onExample, onHome }: Props) {
  const { t } = useI18n();
  const { printing, print } = usePrint();

  const table = (head: string[], rows: ReactNode[][]) => (
    <div className="table-scroll">
      <table className="data">
        <thead>
          <tr>
            {head.map((h, i) => (
              <th key={i}>{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, i) => (
            <tr key={i}>
              {row.map((c, j) =>
                j === 0 ? (
                  <th key={j} scope="row">
                    {c}
                  </th>
                ) : (
                  <td key={j}>{c}</td>
                ),
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
  const col = (...keys: string[]) => keys.map((k) => t(`ref.col.${k}`));
  const section = (title: string, body: ReactNode) => (
    <details className="card">
      <summary>{t(title)}</summary>
      {body}
    </details>
  );
  const list = (prefix: string, n: number) => (
    <ul>
      {Array.from({ length: n }, (_, i) => (
        <li key={i}>{t(`${prefix}.${i}`)}</li>
      ))}
    </ul>
  );

  return (
    <section className="reference">
      <h2>{t('home.three.title')}</h2>
      <p>{t('ref.intro')}</p>

      <div className="card">
        <h3>{t('ref.examples.title')}</h3>
        <p>{t('ref.examples.note')}</p>
        <p className="actions">
          {EXAMPLES.map((e) => (
            <button
              key={e.key}
              type="button"
              className="secondary"
              onClick={() => onExample(e.bride, e.groom)}
            >
              {t(e.key)}
            </button>
          ))}
        </p>
      </div>

      {section(
        'ref.rasi.title',
        table(
          col('rasi', 'lord', 'mode', 'element', 'direction', 'body', 'rising'),
          RASIS.map((r) => [
            t(`rasi.${r}`),
            t(`planet.${rasiData.rasis[r].lord}`),
            t(`ref.mode.${rasiData.rasis[r].modality}`),
            t(`ref.element.${rasiData.rasis[r].element}`),
            t(`good.direction.${DIRECTIONS[r % 4]}`),
            t(`ref.body.${r}`),
            t(`ref.rising.${RISING[r]}`),
          ]),
        ),
      )}

      {section(
        'ref.star.title',
        table(
          col('star', 'rasi', 'lord', 'deity', 'letters', 'nature'),
          STARS.map((s) => [
            t(`nakshatra.${s}`),
            rasisOf(s)
              .map((r) => t(`rasiShort.${r}`))
              .join(' / '),
            t(`planet.${nakshatraData.vimshottariOrder[s % 9]}`),
            t(`deity.${s}`),
            nakshatraData.namingLetters[s].join(', '),
            t(`ref.nature.${s}`),
          ]),
        ),
      )}

      {section(
        'ref.match.title',
        table(
          col('star', 'ganam', 'yoni', 'sex', 'rajju', 'nadi', 'tree'),
          STARS.map((s) => {
            const direction = nakshatraData.rajjuDirection[s];
            return [
              t(`nakshatra.${s}`),
              t(`ganam.${nakshatraData.ganam[s]}`),
              t(`yoni.${nakshatraData.yoni[s].animal}`),
              t(`ref.sex.${nakshatraData.yoni[s].sex}`),
              `${t(`rajju.${nakshatraData.rajju[s]}`)}${direction ? (direction === 'up' ? ' ↑' : ' ↓') : ''}`,
              t(`porutham.nadi.${nakshatraData.nadi[s]}`),
              `${t(`tree.${s}`)} (${nakshatraData.milkTree[s] ? 'A' : 'B'})`,
            ];
          }),
        ),
      )}

      {section(
        'ref.vasiyam.title',
        table(
          col('girlRasi', 'lord', 'boyRasi'),
          RASIS.map((r) => [
            t(`rasi.${r}`),
            t(`planet.${rasiData.rasis[r].lord}`),
            (tables.vasiyam.table as Record<string, number[]>)[String(r)]
              .map((x) => t(`rasi.${x}`))
              .join(', '),
          ]),
        ),
      )}

      {section(
        'ref.karaka.title',
        <>
          {table(
            [t('col.planet'), ...col('signifies', 'day', 'colour', 'gem', 'number')],
            GRAHAS.map((g) => [
              t(`planet.${g}`),
              t(`ref.signifies.${g}`),
              DAY[g] === undefined ? '—' : t(`weekday.${DAY[g]}`),
              t(`ref.colour.${g}`),
              t(`ref.gem.${g}`),
              NUMBER[g],
            ]),
          )}
          <p className="note">{t('ref.gemNote')}</p>
        </>,
      )}

      {section('ref.lookup.title', <StarLookup />)}

      {section(
        'ref.differ.title',
        table(
          [t('ref.differ.col.topic'), t('ref.differ.col.here'), t('ref.differ.col.other')],
          Array.from({ length: 18 }, (_, i) => [
            t(`ref.differ.${i}.topic`),
            t(`ref.differ.${i}.here`),
            t(`ref.differ.${i}.other`),
          ]),
        ),
      )}

      {section(
        'ref.mistakes.title',
        <>
          <h4>{t('ref.mistakes.jathagam')}</h4>
          {list('ref.mistake.j', 5)}
          <h4>{t('ref.mistakes.porutham')}</h4>
          {list('ref.mistake.p', 11)}
        </>,
      )}

      {section(
        'ref.faq.title',
        <dl>
          {Array.from({ length: 9 }, (_, i) => (
            <div key={i}>
              <dt>
                <strong>{t(`ref.faq.${i}.q`)}</strong>
              </dt>
              <dd>{t(`ref.faq.${i}.a`)}</dd>
            </div>
          ))}
        </dl>,
      )}

      {section(
        'ref.glossary.title',
        <dl>
          {Array.from({ length: 32 }, (_, i) => (
            <div key={i}>
              <dt>
                <strong>{t(`ref.glossary.${i}.term`)}</strong>
              </dt>
              <dd>{t(`ref.glossary.${i}.meaning`)}</dd>
            </div>
          ))}
        </dl>,
      )}

      <div className="card">
        <h3>{t('ref.forms.title')}</h3>
        <p className="actions">
          <button type="button" className="secondary" onClick={() => print('jathaga-kannadi-forms')}>
            {t('ref.forms.print')}
          </button>
        </p>
        <p className="note">{t('print.hint')}</p>
      </div>
      {printing && (
        <PrintPortal>
          <BlankForms />
        </PrintPortal>
      )}

      {section('ref.limits.title', list('ref.limit', 4))}

      <button type="button" className="secondary" onClick={onHome}>
        {t('palan.home')}
      </button>
    </section>
  );
}

/** The four forms of Part 17, empty, one to a page. */
function BlankForms() {
  const { t } = useI18n();
  const form = (n: number, items: number, columns: string[]) => (
    <section className="print-section" key={n}>
      <h2>{t(`ref.forms.${n}`)}</h2>
      <table className="data blank-form">
        <thead>
          <tr>
            <th>{t('ref.forms.item')}</th>
            {columns.map((c) => (
              <th key={c}>{t(`ref.forms.${c}`)}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {Array.from({ length: items }, (_, i) => (
            <tr key={i}>
              <th scope="row">{t(`ref.form${n}.${i}`)}</th>
              {columns.map((c) => (
                <td key={c} />
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
  return (
    <>
      {form(1, 14, ['entry'])}
      {form(2, 13, ['girl', 'boy'])}
      {form(3, 13, ['working', 'mark'])}
      {form(4, 14, ['girl', 'boy', 'result'])}
    </>
  );
}
