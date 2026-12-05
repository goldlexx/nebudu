import { t } from '../i18n/locale.ts';
import { MANIFEST_ITEMS } from '../content/siteContent';

export function ManifestSection() {
  return (
    <div className="manifest">
      <div className="container">
        <ul aria-label={t('ManifestSection.label')}>
          {MANIFEST_ITEMS.map((item) => (
            <li key={item}>
              {item}
              <i className="stop" aria-hidden="true" />
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
