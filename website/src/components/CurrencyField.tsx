import { useId } from 'react';
import { t } from '../i18n/locale';
import { CURRENCIES, isCurrency, type Currency } from '../model/currency';

export function CurrencyField({ value, onChange }: { value: Currency; onChange: (value: Currency) => void }) {
  const selectId = useId();
  return (
    <label className="field currency-field" htmlFor={selectId}>
      {t('currency.label')}
      <select id={selectId} name="currency" value={value} onChange={(event) => {
        if (isCurrency(event.target.value)) onChange(event.target.value);
      }}>
        {CURRENCIES.map((code) => <option key={code} value={code}>{code}</option>)}
      </select>
    </label>
  );
}
