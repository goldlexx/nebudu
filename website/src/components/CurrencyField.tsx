import { t } from '../i18n/locale';
import { CURRENCIES, isCurrency, type Currency } from '../model/currency';

export function CurrencyField({ value, onChange }: { value: Currency; onChange: (value: Currency) => void }) {
  return (
    <label className="field currency-field">
      {t('currency.label')}
      <select value={value} onChange={(event) => {
        if (isCurrency(event.target.value)) onChange(event.target.value);
      }}>
        {CURRENCIES.map((code) => <option key={code} value={code}>{code}</option>)}
      </select>
    </label>
  );
}
