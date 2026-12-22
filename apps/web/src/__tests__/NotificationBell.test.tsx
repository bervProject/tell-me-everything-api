import React from 'react';
import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import '@testing-library/jest-dom';

let mockAuthenticated = true;

jest.mock('react-admin', () => ({
  Admin: ({ layout: Layout }: { layout: React.ComponentType }) => <Layout />,
  Resource: () => null,
  Layout: ({ appBar: AppBarComp }: { appBar: React.ComponentType }) => (
    <header>
      <AppBarComp />
    </header>
  ),
  AppBar: ({ children }: { children: React.ReactNode }) => (
    <div data-testid="app-bar">{children}</div>
  ),
  TitlePortal: () => null,
  useAuthState: () => ({ authenticated: mockAuthenticated }),
}));

jest.mock('ra-data-feathers', () => ({
  restClient: () => ({}),
  authClient: () => ({}),
}));
jest.mock('../Dashboard', () => ({ __esModule: true, default: () => null }));
jest.mock('../services/Users', () => ({ UsersList: () => null }));
jest.mock('../services/Message', () => ({
  MessageList: () => null,
  MessageInsert: () => null,
  MessageShow: () => null,
}));

const mockFind = jest.fn();
const mockListeners: Record<string, Array<() => void>> = {};
jest.mock('../feathersClient', () => ({
  __esModule: true,
  default: {
    service: () => ({
      find: (...args: unknown[]) => mockFind(...args),
      on: (event: string, fn: () => void) => {
        (mockListeners[event] = mockListeners[event] || []).push(fn);
      },
      removeListener: (event: string, fn: () => void) => {
        mockListeners[event] = (mockListeners[event] || []).filter(
          (f) => f !== fn,
        );
      },
    }),
  },
}));

import App from '../App';
import NotificationBell from '../components/NotificationBell';

const emit = async (event: string) => {
  await act(async () => {
    (mockListeners[event] || []).forEach((fn) => fn());
  });
};

describe('NotificationBell', () => {
  beforeEach(() => {
    mockFind.mockReset();
    mockAuthenticated = true;
    Object.keys(mockListeners).forEach((k) => delete mockListeners[k]);
  });

  it('is placed in the app bar when signed in', async () => {
    mockFind.mockResolvedValue({ total: 0, data: [] });
    render(<App />);
    const bar = screen.getByTestId('app-bar');
    expect(bar.querySelector('button')).toBeInTheDocument();
    expect(bar.querySelector('[data-testid="NotificationsIcon"]')).toBeTruthy();
    await waitFor(() => expect(mockFind).toHaveBeenCalled());
  });

  it('is not rendered when signed out', () => {
    mockAuthenticated = false;
    render(<App />);
    expect(screen.getByTestId('app-bar').querySelector('button')).toBeNull();
    expect(mockFind).not.toHaveBeenCalled();
  });

  it('loads the unread count on mount and shows badge and label', async () => {
    mockFind.mockResolvedValue({ total: 3, data: [] });
    render(<NotificationBell />);
    expect(await screen.findByText('3')).toBeInTheDocument();
    expect(mockFind).toHaveBeenCalledWith({
      query: { openedAt: null, $limit: 0 },
    });
    expect(screen.getByRole('button').getAttribute('aria-label')).toMatch(/3/);
  });

  it('shows 99+ for counts above 99', async () => {
    mockFind.mockResolvedValue({ total: 150, data: [] });
    render(<NotificationBell />);
    expect(await screen.findByText('99+')).toBeInTheDocument();
  });

  it('refreshes the count on created and patched events', async () => {
    mockFind.mockResolvedValue({ total: 1, data: [] });
    render(<NotificationBell />);
    expect(await screen.findByText('1')).toBeInTheDocument();

    mockFind.mockResolvedValue({ total: 2, data: [] });
    await emit('created');
    expect(await screen.findByText('2')).toBeInTheDocument();

    mockFind.mockResolvedValue({ total: 0, data: [] });
    await emit('patched');
    await waitFor(() => expect(screen.queryByText('2')).toBeNull());
  });

  it('keeps the previous count when a refresh fails', async () => {
    mockFind.mockResolvedValue({ total: 4, data: [] });
    render(<NotificationBell />);
    expect(await screen.findByText('4')).toBeInTheDocument();

    mockFind.mockRejectedValue(new Error('network'));
    const calls = mockFind.mock.calls.length;
    await emit('created');
    await waitFor(() => expect(mockFind.mock.calls.length).toBe(calls + 1));
    expect(screen.getByText('4')).toBeInTheDocument();
  });

  it('lists unread messages on click', async () => {
    mockFind.mockResolvedValue({
      total: 2,
      data: [
        { id: 1, createdBy: 'a@x.com' },
        { id: 2, createdBy: 'b@x.com' },
      ],
    });
    render(<NotificationBell />);
    await screen.findByText('2');
    await userEvent.click(screen.getByRole('button'));
    expect(await screen.findByText('Message from a@x.com')).toBeInTheDocument();
    expect(screen.getByText('Message from b@x.com')).toBeInTheDocument();
  });

  it('shows an empty state when there are no unread messages', async () => {
    mockFind.mockResolvedValue({ total: 0, data: [] });
    render(<NotificationBell />);
    await userEvent.click(screen.getByRole('button'));
    expect(await screen.findByText('No unread messages')).toBeInTheDocument();
  });
});
