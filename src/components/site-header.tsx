import Link from 'next/link';
import styles from './site-header.module.css';

const LINKS = [
  { href: '/', label: 'Providers' },
  { href: '/request-service', label: 'Request a service' },
  { href: '/dashboard', label: 'Dashboard' },
  { href: '/test-tools', label: 'Test tools' },
];

export function SiteHeader() {
  return (
    <header className={styles.header}>
      <span className={styles.brand}>Prowider</span>
      <nav className={styles.nav} aria-label="Main">
        {LINKS.map(({ href, label }) => (
          <Link key={href} href={href}>
            {label}
          </Link>
        ))}
      </nav>
    </header>
  );
}
