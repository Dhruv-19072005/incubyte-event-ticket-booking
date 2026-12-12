import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { apiError, mockApi } from '../test/mockFetch';
import { BookModal } from './BookModal';
import type { EventItem } from '../types';

const event: EventItem = {
  id: 7,
  code: 'X-1',
  name: 'Tech Summit',
  venue: 'Mahatma Mandir',
  category: 'conference',
  date: '2026-12-30T04:00:00.000Z',
  price: 100,
  seatsAvailable: 3,
};

describe('<BookModal />', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('starts at 1 ticket and updates the total as the quantity changes', async () => {
    render(<BookModal event={event} onClose={() => {}} onBooked={() => {}} />);
    expect(screen.getByTestId('total')).toHaveTextContent('₹100');
    await userEvent.click(screen.getByRole('button', { name: /more tickets/i }));
    expect(screen.getByLabelText(/number of tickets/i)).toHaveValue(2);
    expect(screen.getByTestId('total')).toHaveTextContent('₹200');
  });

  it('cannot go below 1 or above the seats available', async () => {
    render(<BookModal event={event} onClose={() => {}} onBooked={() => {}} />);
    expect(screen.getByRole('button', { name: /fewer tickets/i })).toBeDisabled();
    const more = screen.getByRole('button', { name: /more tickets/i });
    await userEvent.click(more);
    await userEvent.click(more);
    expect(screen.getByLabelText(/number of tickets/i)).toHaveValue(3);
    expect(more).toBeDisabled();
  });

  it('clamps a typed quantity to the available seats', async () => {
    render(<BookModal event={event} onClose={() => {}} onBooked={() => {}} />);
    const input = screen.getByLabelText(/number of tickets/i);
    await userEvent.clear(input);
    await userEvent.type(input, '99');
    expect(input).toHaveValue(3);
  });

  it('sends the chosen quantity and reports the confirmed booking', async () => {
    const booking = { id: 1, tickets: 2 };
    const fetchMock = mockApi({ 'POST /api/events/7/book': () => ({ status: 201, body: { booking, event: { ...event, seatsAvailable: 1 } } }) });
    const onBooked = vi.fn();
    render(<BookModal event={event} onClose={() => {}} onBooked={onBooked} />);

    await userEvent.click(screen.getByRole('button', { name: /more tickets/i }));
    await userEvent.click(screen.getByRole('button', { name: /book 2 tickets/i }));

    await waitFor(() => expect(onBooked).toHaveBeenCalledWith(booking, { ...event, seatsAvailable: 1 }));
    expect(JSON.parse(String(fetchMock.mock.calls[0][1]?.body))).toEqual({ tickets: 2 });
  });

  it('shows the server error and stays open when booking fails', async () => {
    mockApi({ 'POST /api/events/7/book': () => apiError(409, 'SOLD_OUT', 'This event is sold out') });
    const onBooked = vi.fn();
    render(<BookModal event={event} onClose={() => {}} onBooked={onBooked} />);

    await userEvent.click(screen.getByRole('button', { name: /book 1 ticket/i }));
    expect(await screen.findByRole('alert')).toHaveTextContent('This event is sold out');
    expect(onBooked).not.toHaveBeenCalled();
    expect(screen.getByRole('dialog')).toBeInTheDocument();
  });

  it('closes on Escape', async () => {
    const onClose = vi.fn();
    render(<BookModal event={event} onClose={onClose} onBooked={() => {}} />);
    await userEvent.keyboard('{Escape}');
    expect(onClose).toHaveBeenCalled();
  });
});
