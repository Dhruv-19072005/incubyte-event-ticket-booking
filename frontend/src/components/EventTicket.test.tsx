import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { EventTicket } from './EventTicket';
import type { EventItem } from '../types';

const NOW = new Date('2026-12-12T10:00:00Z');
const make = (overrides: Partial<EventItem> = {}): EventItem => ({
  id: 1,
  code: 'CON-1',
  name: 'Jazz Night',
  venue: 'Riverfront',
  category: 'concert',
  date: '2026-12-20T14:00:00.000Z',
  price: 899,
  seatsAvailable: 50,
  ...overrides,
});

describe('<EventTicket />', () => {
  it('shows event details and an enabled Book button', () => {
    render(<EventTicket event={make()} now={NOW} onBook={() => {}} />);
    expect(screen.getByRole('heading', { name: 'Jazz Night' })).toBeInTheDocument();
    expect(screen.getByText('Riverfront')).toBeInTheDocument();
    expect(screen.getByText(/₹899/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /book tickets for jazz night/i })).toBeEnabled();
  });

  it('calls onBook with the event when Book is clicked', async () => {
    const onBook = vi.fn();
    const event = make();
    render(<EventTicket event={event} now={NOW} onBook={onBook} />);
    await userEvent.click(screen.getByRole('button', { name: /book/i }));
    expect(onBook).toHaveBeenCalledWith(event);
  });

  it('disables the button when the event is sold out', () => {
    render(<EventTicket event={make({ seatsAvailable: 0 })} now={NOW} onBook={() => {}} />);
    const button = screen.getByRole('button');
    expect(button).toBeDisabled();
    expect(button).toHaveTextContent('Sold out');
  });

  it('disables the button when the event has already started', () => {
    render(<EventTicket event={make({ date: '2026-12-12T09:00:00.000Z' })} now={NOW} onBook={() => {}} />);
    const button = screen.getByRole('button');
    expect(button).toBeDisabled();
    expect(button).toHaveTextContent('Already started');
  });

  it('warns when seats are nearly gone', () => {
    render(<EventTicket event={make({ seatsAvailable: 3 })} now={NOW} onBook={() => {}} />);
    expect(screen.getByText('Only 3 left')).toBeInTheDocument();
  });
});
