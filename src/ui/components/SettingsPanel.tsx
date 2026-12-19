/**
 * SettingsPanel.tsx – the "Advanced settings" controls: ayanamsa (presets + every Swiss Ephemeris mode),
 * panchangam method, system (Parashari/KP) and node type. Used in the form and on the report
 * (where changing a setting recalculates instantly).
 */
import { MAIN_AYANAMSAS, OTHER_AYANAMSAS, ayanamsaLabelKey } from '../../engine/ayanamsa';
import { withSystem } from '../../engine/settings';
import type { Settings } from '../../engine/types';
import { useI18n } from '../i18nContext';

interface Props {
  settings: Settings;
  onChange: (s: Settings) => void;
  /** Swiss Ephemeris names for the "More" modes; empty until the engine has loaded. */
  ayanamsaNames: Record<number, string>;
}

export function SettingsPanel({ settings, onChange, ayanamsaNames }: Props) {
  const { t } = useI18n();
  return (
    <div className="settings-grid">
      <label>
        {t('form.system')}
        <select
          value={settings.system}
          onChange={(e) => onChange(withSystem(settings, e.target.value as Settings['system']))}
        >
          <option value="parashari">{t('system.parashari')}</option>
          <option value="kp">{t('system.kp')}</option>
        </select>
      </label>
      <label>
        {t('form.ayanamsa')}
        <select
          value={settings.ayanamsa}
          onChange={(e) => onChange({ ...settings, ayanamsa: Number(e.target.value) })}
        >
          {MAIN_AYANAMSAS.map((m) => (
            <option key={m} value={m}>
              {t(ayanamsaLabelKey(m)!)}
            </option>
          ))}
          <optgroup label={t('form.ayanamsaMore')}>
            {OTHER_AYANAMSAS.map((m) => (
              <option key={m} value={m}>
                {ayanamsaNames[m] ?? `#${m}`}
              </option>
            ))}
          </optgroup>
        </select>
      </label>
      <label>
        {t('form.method')}
        <select value={settings.panchangamMethod} onChange={() => onChange(settings)}>
          <option value="thirukanitha">{t('method.thirukanitha')}</option>
          <option value="vakya" disabled>
            {t('method.vakya')}
          </option>
        </select>
      </label>
      <label>
        {t('form.node')}
        <select
          value={settings.nodeType}
          onChange={(e) => onChange({ ...settings, nodeType: e.target.value as Settings['nodeType'] })}
        >
          <option value="mean">{t('node.mean')}</option>
          <option value="true">{t('node.true')}</option>
        </select>
      </label>
    </div>
  );
}
