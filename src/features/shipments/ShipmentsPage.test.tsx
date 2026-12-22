import { screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { resetDb } from '../../api/shipmentsApi';
import { setSimulation } from '../../api/simulation';
import { makeShipment } from '../../test/fixtures';
import { renderApp } from '../../test/renderApp';

const seed = () =>
  resetDb([
    makeShipment({ id: 'CC-101', temps: [5, 9, 9, 5] }), // minor, awaiting
    makeShipment({ id: 'CC-102', temps: [5, -1, 5], carrier: 'MedAir Cargo' }), // critical (froze)
    makeShipment({ id: 'CC-103', temps: [5, 5, 5] }), // clean → auto-cleared
  ]);

const rowIds = () =>
  within(screen.getByRole('table'))
    .getAllByRole('rowheader')
    .map((cell) => within(cell).getByRole('link').textContent);

describe('Excursion review queue', () => {
  it('shows a loading state, then open shipments with the most urgent first', async () => {
    seed();
    renderApp();

    expect(screen.getByText('Loading shipments…')).toBeInTheDocument();
    expect(await screen.findByRole('table')).toBeInTheDocument();
    expect(rowIds()).toEqual(['CC-102', 'CC-101']);
    expect(screen.getByText('Showing 2 of 3 shipments')).toBeInTheDocument();
  });

  it('searches and shows an empty state that can clear the filters', async () => {
    seed();
    const { user, router } = renderApp();
    await screen.findByRole('table');

    await user.type(screen.getByRole('searchbox', { name: 'Search' }), 'no-such-lot');
    expect(await screen.findByRole('heading', { name: 'No shipments match these filters' })).toBeInTheDocument();
    expect(router.state.location.search).toBe('?q=no-such-lot');

    const results = screen.getByRole('region', { name: 'Shipments' });
    await user.click(within(results).getByRole('button', { name: 'Clear filters' }));
    expect(await screen.findByRole('table')).toBeInTheDocument();
    expect(screen.getByRole('searchbox', { name: 'Search' })).toHaveValue('');
  });

  it('restores filters from the URL', async () => {
    seed();
    renderApp('/shipments?review=all&severity=none');
    await screen.findByRole('table');

    expect(rowIds()).toEqual(['CC-103']);
    expect(screen.getByRole('checkbox', { name: 'No excursion' })).toBeChecked();
  });

  it('sorts by a column and exposes the order to assistive tech', async () => {
    seed();
    const { user } = renderApp('/shipments?review=all');
    await screen.findByRole('table');

    await user.click(screen.getByRole('button', { name: /^Shipment/ }));
    expect(rowIds()).toEqual(['CC-101', 'CC-102', 'CC-103']);
    expect(screen.getByRole('columnheader', { name: /^Shipment/ })).toHaveAttribute('aria-sort', 'ascending');

    await user.click(screen.getByRole('button', { name: /^Shipment/ }));
    expect(rowIds()).toEqual(['CC-103', 'CC-102', 'CC-101']);
  });

  it('uses the summary cards as quick filters', async () => {
    seed();
    const { user } = renderApp();
    await screen.findByRole('table');

    const critical = screen.getByRole('button', { name: /critical, still open/i });
    await user.click(critical);
    expect(critical).toHaveAttribute('aria-pressed', 'true');
    expect(rowIds()).toEqual(['CC-102']);
  });

  it('says when the queue is empty', async () => {
    resetDb([makeShipment({ id: 'CC-1', temps: [5, 5] })]);
    renderApp();
    expect(await screen.findByRole('heading', { name: 'All caught up' })).toBeInTheDocument();
  });

  it('shows an error with a working retry', async () => {
    seed();
    setSimulation({ failureRate: 1 });
    const { user } = renderApp();

    expect(await screen.findByRole('heading', { name: 'Could not load shipments' })).toBeInTheDocument();

    setSimulation({ failureRate: 0 });
    await user.click(screen.getByRole('button', { name: 'Try again' }));
    await waitFor(() => expect(screen.getByRole('table')).toBeInTheDocument());
  });
});
