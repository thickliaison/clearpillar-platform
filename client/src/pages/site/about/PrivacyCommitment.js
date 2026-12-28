import { Link } from 'react-router-dom';
import { Trans, useTranslation } from 'react-i18next';
import styles from 'styles/PrivacyCommitment.module.css';

export default function PrivacyCommitment() {
  const { t } = useTranslation('privacyCommitment');
  const sections = t('page.sections', { returnObjects: true });

  return (
    <div className={styles.page} data-privacy-commitment>
      <h1>{t('page.title')}</h1>
      <p className={styles.intro}>{t('page.intro')}</p>

      {sections.map((section, i) => (
        <section key={section.heading} className={styles.section}>
          <h2>{section.heading}</h2>
          {section.paragraphs.map((_, j) => (
            <p key={j}>
              <Trans t={t} i18nKey={`page.sections.${i}.paragraphs.${j}`} components={{ strong: <strong /> }} />
            </p>
          ))}
        </section>
      ))}

      <div className={styles.closing}>
        <div className={styles.tagline}>{t('tagline')}</div>
        <div className={styles.signature}>{t('page.signature')}</div>
        <div>{t('page.date')}</div>
      </div>

      <Link to="/privacy" className={styles.policyLink}>{t('page.policy-link')}</Link>
    </div>
  );
}
