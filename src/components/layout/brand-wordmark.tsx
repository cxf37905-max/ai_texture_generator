import styles from './brand-wordmark.module.css';

export function BrandWordmark({ name }: { name: string }) {
  const [prefix, subject = '', ...descriptor] = name.split(' ');
  const accentIndex = subject.indexOf('x');

  return (
    <span className={styles.wordmark}>
      <span className={styles.prefix}>{prefix}</span>{' '}
      <span className={styles.subject}>
        {accentIndex === -1 ? (
          subject
        ) : (
          <>
            {subject.slice(0, accentIndex)}
            <span className={styles.accent}>{subject[accentIndex]}</span>
            {subject.slice(accentIndex + 1)}
          </>
        )}
      </span>{' '}
      <span className={styles.descriptor}>{descriptor.join(' ')}</span>
    </span>
  );
}
