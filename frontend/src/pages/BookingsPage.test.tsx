import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { apiError, mockApi } from '../test/mockFetch';
import { ToastProvider } from '../context/ToastContext';
import { BookingsPage } from './BookingsPage';
import type { Booking } from '../types';

const booking = (overrides: Partial<Booking> & { name?: string } = {}): Booking => ({
  id: 1,
  eventId: 1,
  tickets: 2,
  ticketPrice: 500,
  totalPrice: 1000,
  bookedAt: '2026-12-10T10:00:00.000Z',
  status: 'confirmed',
  cancelledAt: null,
  canCancel: true,
  event: { id: 1, code: 'E1', name: overrides.name ?? 'Jazz Night', venue: 'Hall', category: 'concert', date: '2026-12-25T14:00:00.000Z', deleted: false },
  ...overrides,
});

const renderPage = () =>
  render(
    <MemoryRouter>
      <ToastProvider>
        <BookingsPage />
      </ToastProvider>
    </MemoryRouter>,
  );

describe('<BookingsPage />', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('shows an empty state when there are no bookings', async () => {
    mockApi({ 'GET /api/bookings/me': () => ({ body: { bookings: [] } }) });
    renderPage();
    expect(await screen.findByText(/haven’t booked anything yet/i)).toBeInTheDocument();
  });

  it('offers Cancel only on bookings that can still be cancelled', async () => {
    mockApi({
      'GET /api/bookings/me': () => ({
        body: {
          bookings: [
            booking({ id: 1, name: 'Upcoming Show' }),
            booking({ id: 2, name: 'Old Show', canCancel: false }),
            booking({ id: 3, name: 'Gone Show', status: 'cancelled', canCancel: false }),
          ],
        },
      }),
    });
    renderPage();
    await screen.findByText('Upcoming Show');
    expect(screen.getAllByRole('button', { name: /cancel booking/i })).toHaveLength(1);
    expect(screen.getAllByTestId('status').map((s) => s.textContent)).toEqual(['Confirmed', 'Confirmed', 'Cancelled']);
  });

  it('cancels after confirmation and reloads the list', async () => {
    let cancelled = false;
    const fetchMock = mockApi({
      'GET /api/bookings/me': () => ({ body: { bookings: [cancelled ? booking({ status: 'cancelled', canCancel: false }) : booking()] } }),
      'POST /api/bookings/1/cancel': () => {
        cancelled = true;
        return { body: {} };
      },
    });
    renderPage();

    await userEvent.click(await screen.findByRole('button', { name: /^cancel booking$/i }));
    const dialog = await screen.findByRole('dialog');
    await userEvent.click(within(dialog).getByRole('button', { name: /yes, cancel booking/i }));

    await waitFor(() => expect(fetchMock).toHaveBeenCalledWith('/api/bookings/1/cancel', expect.objectContaining({ method: 'POST' })));
    await waitFor(() => expect(screen.getByTestId('status')).toHaveTextContent('Cancelled'));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('keeps the dialog open and shows the reason when the server refuses', async () => {
    mockApi({
      'GET /api/bookings/me': () => ({ body: { bookings: [booking()] } }),
      'POST /api/bookings/1/cancel': () => apiError(409, 'EVENT_STARTED', 'This event has already started'),
    });
    renderPage();

    await userEvent.click(await screen.findByRole('button', { name: /^cancel booking$/i }));
    await userEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: /yes, cancel booking/i }));
    expect(await screen.findByRole('alert')).toHaveTextContent('already started');
  });
});
