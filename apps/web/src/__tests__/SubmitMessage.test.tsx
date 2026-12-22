import React from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import '@testing-library/jest-dom';

let mockRecord: Record<string, unknown> | undefined;

jest.mock('react-admin', () => ({
  useRecordContext: () => mockRecord,
}));

const mockGet = jest.fn();
jest.mock('../feathersClient', () => ({
  __esModule: true,
  default: {
    service: () => ({ get: (...args: unknown[]) => mockGet(...args) }),
  },
}));

import SubmitMessage from '../components/SubmitMessage';

describe('SubmitMessage', () => {
  beforeEach(() => {
    mockGet.mockReset();
    mockRecord = { id: 1, text: 'encrypted' };
  });

  it('renders nothing without a record', () => {
    mockRecord = undefined;
    const { container } = render(<SubmitMessage source="text" />);
    expect(container).toBeEmptyDOMElement();
  });

  it('opens the password dialog', async () => {
    render(<SubmitMessage source="text" />);
    await userEvent.click(screen.getByText('Show Message'));
    expect(
      await screen.findByText('Please Input Password'),
    ).toBeInTheDocument();
  });

  it('fetches the message with the key header and shows the text', async () => {
    mockGet.mockResolvedValue({ text: 'hello secret' });
    render(<SubmitMessage source="text" />);
    await userEvent.click(screen.getByText('Show Message'));
    await userEvent.type(await screen.findByLabelText('Password'), 'pw');
    await userEvent.click(screen.getByText('Open'));

    expect(await screen.findByText('hello secret')).toBeInTheDocument();
    expect(mockGet).toHaveBeenCalledWith(1, { headers: { key: 'pw' } });
  });

  it('shows a failure snackbar when the request fails', async () => {
    mockGet.mockRejectedValue(new Error('Forbidden'));
    render(<SubmitMessage source="text" />);
    await userEvent.click(screen.getByText('Show Message'));
    await userEvent.type(await screen.findByLabelText('Password'), 'bad');
    await userEvent.click(screen.getByText('Open'));

    await waitFor(() =>
      expect(screen.getByText('Failed to open message')).toBeInTheDocument(),
    );
  });
});
