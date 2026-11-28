import { MANIFEST_ITEMS } from '../content/siteContent';

export function ManifestSection() {
  return (
    <div className="manifest">
      <div className="container">
        <ul aria-label="Принципы проекта">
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
