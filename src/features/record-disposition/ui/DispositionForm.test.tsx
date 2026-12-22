import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { DispositionForm, type DispositionFormProps } from './DispositionForm';

function setup(props: Partial<DispositionFormProps> = {}) {
  const onSubmit = vi.fn();
  const user = userEvent.setup();
  render(<DispositionForm status="awaiting_review" severity="minor" onSubmit={onSubmit} {...props} />);
  return { onSubmit, user };
}

describe('DispositionForm', () => {
  it('does not submit without a decision and moves focus to the problem', async () => {
    const { onSubmit, user } = setup();
    await user.click(screen.getByRole('button', { name: 'Record disposition' }));

    expect(onSubmit).not.toHaveBeenCalled();
    expect(screen.getByText('Choose a disposition.')).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: /release/i })).toHaveFocus();
  });

  it('flags a note that is too short and links the error to the field', async () => {
    const { onSubmit, user } = setup();
    await user.click(screen.getByRole('radio', { name: /quarantine/i }));
    await user.type(screen.getByLabelText('Justification'), 'Too short');
    await user.click(screen.getByRole('button', { name: 'Quarantine shipment' }));

    const note = screen.getByLabelText('Justification');
    expect(onSubmit).not.toHaveBeenCalled();
    expect(note).toHaveAttribute('aria-invalid', 'true');
    expect(note).toHaveAccessibleDescription(/at least 10 characters \(currently 9\)/);
    expect(note).toHaveFocus();
  });

  it('submits a valid decision with the trimmed note', async () => {
    const { onSubmit, user } = setup();
    await user.click(screen.getByRole('radio', { name: /release/i }));
    await user.type(screen.getByLabelText('Justification'), '  Within stability data on file.  ');
    await user.click(screen.getByRole('button', { name: 'Release shipment' }));

    expect(onSubmit).toHaveBeenCalledWith({ decision: 'release', note: 'Within stability data on file.' });
  });

  it('disables release for a critical excursion and explains why', () => {
    setup({ severity: 'critical' });
    const release = screen.getByRole('radio', { name: /release/i });
    expect(release).toBeDisabled();
    expect(release).toHaveAccessibleDescription(/cannot be released/i);
  });

  it('keeps what the reviewer typed when saving fails', async () => {
    const { user } = setup({ submitError: 'The server is not responding.' });
    await user.type(screen.getByLabelText('Justification'), 'Draft note');
    expect(screen.getByRole('alert')).toHaveTextContent('Not saved. The server is not responding.');
    expect(screen.getByLabelText('Justification')).toHaveValue('Draft note');
  });

  it('locks the form while saving', () => {
    setup({ isSubmitting: true });
    expect(screen.getByRole('button', { name: 'Saving…' })).toBeDisabled();
    expect(screen.getByLabelText('Justification')).toBeDisabled();
  });
});
