import { screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { peekShipment, resetDb } from '../../api/shipmentsApi';
import { setSimulation } from '../../api/simulation';
import { makeShipment } from '../../test/fixtures';
import { renderApp } from '../../test/renderApp';

const seed = () =>
  resetDb([
    makeShipment({ id: 'CC-201', temps: [5, 9, 9, 5] }), // minor
    makeShipment({ id: 'CC-202', temps: [5, 9, 5] }), // minor, next in queue
  ]);

async function recordDecision(user: ReturnType<typeof renderApp>['user'], decision: RegExp, note: string) {
  await user.click(screen.getByRole('radio', { name: decision }));
  await user.type(screen.getByLabelText('Justification'), note);
  await user.click(screen.getByRole('button', { name: /shipment$/ }));
}

describe('Shipment detail', () => {
  it('opens from the queue and returns to it with the same filters', async () => {
    seed();
    const { user, router } = renderApp('/shipments?q=CC-201');

    await user.click(await screen.findByRole('link', { name: 'CC-201' }));
    const heading = await screen.findByRole('heading', { level: 1, name: /CC-201/ });
    expect(heading).toHaveFocus();
    expect(screen.getByRole('img', { name: /logger temperature over time/i })).toBeInTheDocument();

    await user.click(screen.getByRole('link', { name: '← Back to queue' }));
    expect(router.state.location.pathname).toBe('/shipments');
    expect(router.state.location.search).toBe('?q=CC-201');
  });

  it('records a disposition, updates the audit trail and offers the next shipment', async () => {
    seed();
    const { user } = renderApp('/shipments/CC-201');
    await screen.findByRole('heading', { level: 1, name: /CC-201/ });

    await recordDecision(user, /release/i, 'Within stability data on file.');

    const confirmation = await screen.findByText('CC-201 released.');
    expect(confirmation.closest('[role="status"]')).toHaveFocus();
    expect(screen.getByRole('link', { name: /review next: CC-202/i })).toBeInTheDocument();
    expect(peekShipment('CC-201')?.reviewStatus).toBe('released');

    const audit = screen.getByRole('region', { name: 'Audit trail' });
    expect(within(audit).getByText('Within stability data on file.')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Released' })).toBeInTheDocument();
  });

  it('keeps the form open after quarantine so the case can be closed later', async () => {
    seed();
    const { user } = renderApp('/shipments/CC-201');
    await screen.findByRole('heading', { level: 1, name: /CC-201/ });

    await recordDecision(user, /quarantine/i, 'Stability query sent to the manufacturer.');

    await screen.findByText('CC-201 quarantined.');
    expect(screen.getByRole('radio', { name: /quarantine/i })).toBeDisabled();
    expect(screen.getByRole('radio', { name: /release/i })).toBeEnabled();
    expect(screen.getByLabelText('Justification')).toHaveValue('');
  });

  it('keeps the note and explains when saving fails', async () => {
    seed();
    const { user } = renderApp('/shipments/CC-201');
    await screen.findByRole('heading', { level: 1, name: /CC-201/ });

    setSimulation({ failureRate: 1 });
    await recordDecision(user, /release/i, 'Within stability data on file.');

    expect(await screen.findByRole('alert')).toHaveTextContent(/not saved/i);
    expect(screen.getByLabelText('Justification')).toHaveValue('Within stability data on file.');
    expect(peekShipment('CC-201')?.reviewStatus).toBe('awaiting_review');
  });

  it('shows a not-found state for an unknown shipment', async () => {
    seed();
    renderApp('/shipments/CC-999');
    expect(await screen.findByRole('heading', { name: 'Shipment not found' })).toBeInTheDocument();
  });
});
