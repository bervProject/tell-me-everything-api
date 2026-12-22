import React from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom';

jest.mock('react-admin', () => ({
  Title: ({ title }: { title: string }) => <div>{title}</div>,
}));

const mockFind = jest.fn();
jest.mock('../feathersClient', () => ({
  __esModule: true,
  default: {
    service: () => ({ find: (...args: unknown[]) => mockFind(...args) }),
  },
}));

import Dashboard from '../Dashboard';

describe('Dashboard', () => {
  beforeEach(() => {
    mockFind.mockReset();
  });

  it('queries the message total with $limit 0 and displays it', async () => {
    mockFind.mockResolvedValue({ total: 7 });
    render(<Dashboard />);

    expect(
      await screen.findByText('Your total messages: 7'),
    ).toBeInTheDocument();
    expect(mockFind).toHaveBeenCalledWith({ query: { $limit: 0 } });
    expect(
      screen.getByText('Welcome to Tell Secret Message for Someone'),
    ).toBeInTheDocument();
  });

  it('shows a failure snackbar and keeps 0 when the request fails', async () => {
    const errorSpy = jest.spyOn(console, 'error').mockImplementation(() => {});
    mockFind.mockRejectedValue(new Error('boom'));
    render(<Dashboard />);

    await waitFor(() =>
      expect(screen.getByText('Failed to open message')).toBeInTheDocument(),
    );
    expect(screen.getByText('Your total messages: 0')).toBeInTheDocument();
    errorSpy.mockRestore();
  });
});
