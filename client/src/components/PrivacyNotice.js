import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import styles from 'styles/PrivacyNotice.module.css';

export default function PrivacyNotice() {
  const { t } = useTranslation('privacyCommitment');

  return (
    <aside className={styles.notice} data-privacy-notice>
      <h2 className={styles.title}>{t('notice.title')}</h2>
      <p className={styles.body}>{t('notice.body')}</p>
      <Link to="/privacy-commitment" className={styles.link}>{t('notice.link')}</Link>
    </aside>
  );
}
