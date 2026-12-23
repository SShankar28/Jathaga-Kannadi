/**
 * Porutham.tsx – the matching flow: bride's form → groom's form → result.
 * Both birth inputs live only in this component's memory; leaving the page clears them.
 */
import { useState } from 'react';
import type { Ephemeris } from '../../engine/ephemeris';
import type { BirthInput, Settings } from '../../engine/types';
import { StarLookup } from '../components/StarLookup';
import { useI18n } from '../i18nContext';
import { JathagamForm } from './JathagamForm';
import { PoruthamReport } from './PoruthamReport';

type Step = 'bride' | 'groom' | 'result';

interface Props {
  settings: Settings;
  onSettingsChange: (s: Settings) => void;
  ayanamsaNames: Record<number, string>;
  eph: Ephemeris | null;
  /** Today, for the timing-fit check. */
  nowJd: number;
  onStartAgain: () => void;
}

export function Porutham({ settings, onSettingsChange, ayanamsaNames, eph, nowJd, onStartAgain }: Props) {
  const { t } = useI18n();
  const [step, setStep] = useState<Step>('bride');
  const [bride, setBride] = useState<BirthInput | null>(null);
  const [groom, setGroom] = useState<BirthInput | null>(null);
  // Owner's methodology document: the other person must know and agree to their details being used.
  const [consent, setConsent] = useState(false);
  const go = (s: Step) => {
    setStep(s);
    window.scrollTo(0, 0);
  };

  if (step === 'result' && bride && groom) {
    if (!eph) return <p className="note">{t('loading.engine')}</p>;
    return (
      <PoruthamReport
        bride={bride}
        groom={groom}
        settings={settings}
        eph={eph}
        nowJd={nowJd}
        onEditBride={() => go('bride')}
        onEditGroom={() => go('groom')}
        onStartAgain={onStartAgain}
      />
    );
  }

  const isBride = step === 'bride';
  return (
    <>
      <section className="porutham-intro">
        <h2>{t('porutham.title')}</h2>
        <p>{t('porutham.intro')}</p>
        {isBride && <StarLookup />}
        <p className="note">{t('porutham.step', { n: isBride ? 1 : 2 })}</p>
        <label className="check">
          <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} />{' '}
          {t('porutham.consent')}
        </label>
      </section>
      {consent && (
        <JathagamForm
          key={step}
          initial={isBride ? bride : groom}
          settings={settings}
          onSettingsChange={onSettingsChange}
          ayanamsaNames={ayanamsaNames}
          titleKey={isBride ? 'porutham.brideDetails' : 'porutham.groomDetails'}
          fixedGender={isBride ? 'female' : 'male'}
          confirmLabelKey={isBride ? 'porutham.next' : 'porutham.check'}
          onConfirm={(input) => {
            if (isBride) {
              setBride(input);
              go(groom ? 'result' : 'groom');
            } else {
              setGroom(input);
              go('result');
            }
          }}
        />
      )}
    </>
  );
}
