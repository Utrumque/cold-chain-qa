import { Link, Outlet, ScrollRestoration } from 'react-router';
import { CURRENT_USER } from '../api/shipmentsApi';
import { DemoControls } from './DemoControls';
import styles from './AppLayout.module.css';

export function AppLayout() {
  return (
    <div className={styles.shell}>
      <a href="#main" className={styles.skipLink}>
        Skip to main content
      </a>
      <header className={styles.header}>
        <div className={styles.headerInner}>
          <Link to="/shipments" className={styles.brand}>
            <span className={styles.logo} aria-hidden="true" />
            Cold-Chain QA
            <span className={styles.brandSub}>Excursion review</span>
          </Link>
          <span className={styles.user}>Signed in as {CURRENT_USER}</span>
        </div>
      </header>
      <main id="main" className={styles.main} tabIndex={-1}>
        <Outlet />
      </main>
      <footer className={styles.footer}>
        <p>Mock data for demonstration. Shipments, products and carriers are fictional.</p>
        <DemoControls />
      </footer>
      <ScrollRestoration />
    </div>
  );
}
